// Monta o "dataset" que a plataforma espera a partir das tabelas de entrada.
// ONDE está cada informação vem do arquivo ligacao.json (nome da tabela ou view e, se preciso,
// o nome das colunas). Para ligar no banco da Consigaz, a TI muda só esse arquivo.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { consultar } from './banco.js';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const ARQ_LIGACAO = process.env.ARQUIVO_LIGACAO || path.join(AQUI, 'ligacao.json');
function ligacao() {
  try { return JSON.parse(fs.readFileSync(ARQ_LIGACAO, 'utf8')); } catch { return { tabelas: {}, colunas: {} }; }
}
const nomeSeguro = (t) => /^[A-Za-z0-9_.\[\]"]+$/.test(t);

const b = v => v === true || v === 1 || v === '1' || v === 't' || v === 'true';
const n = v => (v === null || v === undefined || v === '' ? 0 : Number(v));
const d = v => (v ? (v instanceof Date ? v.toISOString().slice(0, 10) : String(v).slice(0, 10)) : null);
const s = v => (v === null || v === undefined ? null : String(v));

/** Situação de cada tabela na última leitura (para a TI conferir a ligação na tela Integrações e em /api/diagnostico). */
export let ultimoDiagnostico = { lidoEm: null, tabelas: [] };

export async function montarDataset() {
  const lig = ligacao();
  const diag = [];
  // Uma tabela com problema (view ainda não criada, permissão, coluna) NÃO derruba as outras: vira linha no diagnóstico.
  const q = async t => {
    const origem = lig.tabelas?.[t] ?? `entrada.${t}`;
    if (!origem) { diag.push({ tabela: t, origem: '', situacao: 'nao_ligada', linhas: 0 }); return []; }
    try {
      if (!nomeSeguro(origem)) throw new Error(`Nome inválido em ligacao.json: ${origem}`);
      const r = await lerTabela(t, origem);
      diag.push({ tabela: t, origem, situacao: 'ok', linhas: r.length });
      return r;
    } catch (e) {
      const erro = String(e?.message ?? e).slice(0, 300);
      diag.push({ tabela: t, origem, situacao: 'erro', linhas: 0, erro });
      console.error(`ligação ${t} (${origem}):`, erro);
      return [];
    }
  };
  const lerTabela = async (t, origem) => {
    const linhas = await consultar(`select * from ${origem}`);
    const ren = lig.colunas?.[t] ?? {};                       // { nome_esperado: nome_na_base }
    const pares = Object.entries(ren).filter(([, v]) => v);
    if (!pares.length) return linhas.map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k.toLowerCase(), v])));
    return linhas.map(r => {
      const o = Object.fromEntries(Object.entries(r).map(([k, v]) => [k.toLowerCase(), v]));
      for (const [esperado, naBase] of pares) o[esperado] = r[naBase] ?? o[String(naBase).toLowerCase()];
      return o;
    });
  };
  const [regionais, bases, equipes, prof, contas, caps, os, reps, pecas, ocs, ocEq, recip, fat, metas, acordos, posicoes, dsrLoc, transf, pagosH, licMes, licContratos, vendasRev, revEquipe, revMetas, revMetasCons, revLanc, licEquipe] = await Promise.all([
    q('regionais'), q('bases'), q('equipes'), q('profissionais'), q('contas'), q('captacoes'), q('ordens_servico'),
    q('representantes'), q('oportunidades_pecas'), q('ocorrencias'), q('ocorrencias_equipe'), q('recipientes'), q('faturamento'), q('metas_pv'),
    q('acordos'), q('posicoes_equipe'), q('dsr_localidade'), q('transferencias_equipe'), q('pagamentos_historicos'),
    q('licitacao_mes'), q('licitacao_contratos'), q('vendas_revenda'),
    q('revenda_equipe'), q('revenda_metas'), q('revenda_metas_consultor'), q('revenda_lancamentos'), q('licitacao_equipe'),
  ]);
  ultimoDiagnostico = { lidoEm: new Date().toISOString(), tabelas: diag.sort((a, b) => a.tabela.localeCompare(b.tabela)) };
  // Banco fora do ar (nenhuma tabela lida): erro de verdade, para não entregar nem fotografar uma base vazia.
  if (!diag.some(x => x.situacao === 'ok')) throw new Error('Sem acesso ao banco: nenhuma tabela de entrada pôde ser lida (veja /api/diagnostico)');
  const ocorrenciasSup = {};
  for (const r of ocEq) (ocorrenciasSup[r.equipe_id] ??= {})[r.competencia] = n(r.pct_no_prazo);
  const metasPV = {};
  for (const r of metas) (metasPV[r.matricula] ??= {})[r.competencia] = n(r.meta_lucro_bruto);
  return {
    regionais: regionais.map(r => ({ id: s(r.id), nome: s(r.nome) })),
    bases: bases.map(r => ({ id: s(r.id), nome: s(r.nome), uf: s(r.uf), regionalId: s(r.regional_id) })),
    equipes: equipes.map(r => ({ id: s(r.id), nome: s(r.nome), modulo: s(r.modulo), baseId: s(r.base_id) ?? undefined, regionalId: s(r.regional_id), supervisorId: s(r.supervisor_matricula), posicoes: n(r.posicoes) })),
    profissionais: prof.map(r => ({
      id: s(r.matricula), matricula: s(r.matricula), nome: s(r.nome), cargo: s(r.cargo), modulo: s(r.modulo) ?? undefined, titulo: s(r.titulo),
      baseId: s(r.base_id) ?? undefined, regionalId: s(r.regional_id) ?? undefined, equipeId: s(r.equipe_id) ?? undefined,
      codSF: s(r.usuario_salesforce) ?? undefined, codTotvs: s(r.codigo_representante) ?? undefined, email: s(r.email), localidade: s(r.localidade) ?? undefined,
      ativo: b(r.ativo), desligado: !!r.data_desligamento || !b(r.ativo),
    })),
    contas: contas.map(r => ({ id: s(r.id), codTotvs: s(r.codigo_cliente_totvs), nome: s(r.nome), documento: s(r.documento), segmento: s(r.segmento), tipoRegistro: s(r.tipo_registro) ?? undefined, cidade: s(r.cidade), baseId: s(r.base_id), endereco: s(r.endereco), cep: s(r.cep) })),
    captacoes: caps.map(r => ({ id: s(r.id), contaId: s(r.conta_id), vendedorSF: s(r.vendedor_salesforce), recipiente: s(r.recipiente), qtd: n(r.quantidade), consumo: n(r.consumo_kg_mes), contratoMeses: n(r.contrato_meses), nf: s(r.nf_numero), dataNf: d(r.nf_data), assinado: b(r.assinado), dataAssinatura: d(r.data_assinatura), novaCaptacao: b(r.nova_captacao), criadoEm: d(r.criado_em), sync: true })),
    oportunidades: pecas.map(r => ({ id: s(r.id), contaId: s(r.conta_id), ownerSF: s(r.vendedor_salesforce), tipo: 'pecas', descricao: s(r.descricao), valor: n(r.valor), desconto: n(r.desconto_pct), parcelas: n(r.parcelas), proposta: s(r.proposta), fechamento: d(r.data_fechamento), osRef: s(r.os_numero), sync: true })),
    ocorrencias: ocs.map(r => ({ id: s(r.id), numero: s(r.numero), contaId: s(r.conta_id), ownerSF: s(r.proprietario_salesforce), tipo: s(r.tipo), abertura: d(r.abertura), conclusao: d(r.conclusao), noPrazo: b(r.no_prazo), recipiente: s(r.recipiente), qtd: r.quantidade == null ? undefined : n(r.quantidade), baseKg: r.base_kg == null ? undefined : n(r.base_kg), precoKg: r.preco_kg == null ? undefined : n(r.preco_kg), valor: r.valor == null ? undefined : n(r.valor), consumoKgMes: r.consumo_kg_mes == null ? undefined : n(r.consumo_kg_mes), clienteOriginal: s(r.cliente_original), sync: true })),
    acordos: acordos.map(r => ({ nr: s(r.numero), codCliente: s(r.codigo_cliente), situacao: s(r.situacao), dtConclusao: d(r.data_conclusao), valor: n(r.valor_servico), codRepres: s(r.codigo_representante), parcelas: r.parcelas == null ? undefined : n(r.parcelas), desconto: r.desconto_pct == null ? undefined : n(r.desconto_pct), osRef: s(r.os_numero), sync: true })),
    os: os.map(r => ({ nr: s(r.numero), codCliente: s(r.codigo_cliente), motivo: n(r.motivo), situacao: s(r.situacao), dtConclusao: d(r.data_conclusao), item: s(r.item), recipiente: s(r.recipiente), qt: n(r.quantidade), codRepres: s(r.codigo_representante), sync: true })),
    representantes: reps.map(r => ({ cod: s(r.codigo), nome: s(r.nome), ativo: b(r.ativo), departamento: s(r.departamento), supervisorCod: s(r.codigo_supervisor) })),
    faturamento: fat.map(r => ({ codRepres: s(r.codigo_representante), mes: s(r.competencia), kg: n(r.kg), valor: n(r.valor), custo: n(r.custo) })),
    recipientes: Object.fromEntries(recip.map(r => [s(r.codigo), n(r.capacidade_kg)])),
    vendasRevenda: vendasRev.map(r => ({ chave: [r.competencia, r.cod_estabel, r.cod_cliente, r.cod_rep, r.cod_canal, String(r.item ?? '').toUpperCase()].map(s).join('|'), competencia: s(r.competencia), codEstabel: s(r.cod_estabel), codCliente: s(r.cod_cliente), codRep: s(r.cod_rep), codRep2: s(r.cod_rep2) ?? undefined, codCanal: s(r.cod_canal), item: s(r.item), quantidade: n(r.quantidade), valor: n(r.valor) })),
    revendaEquipe: revEquipe.map(r => ({ chave: `${s(r.cod_estabel)}|${s(r.cod_rep)}`, codEstabel: s(r.cod_estabel), codRep: s(r.cod_rep), funcao: s(r.funcao), nome: s(r.nome), matricula: s(r.matricula), ativo: r.ativo == null ? true : b(r.ativo) })),
    revendaMetas: revMetas.map(r => ({ chave: `${s(r.competencia)}|${s(r.cod_estabel)}`, competencia: s(r.competencia), codEstabel: s(r.cod_estabel), metaP13: n(r.meta_p13), metaP20: n(r.meta_p20), metaP45: n(r.meta_p45), metaIndKg: r.meta_ind_kg == null ? null : n(r.meta_ind_kg), lbOrcadoP13: n(r.lb_orcado_p13), lbOrcadoInd: n(r.lb_orcado_ind), margemRealP13: r.margem_real_p13 == null ? null : n(r.margem_real_p13), margemRealInd: r.margem_real_ind == null ? null : n(r.margem_real_ind) })),
    revendaMetasConsultor: revMetasCons.map(r => ({ chave: `${s(r.competencia)}|${s(r.cod_rep)}`, competencia: s(r.competencia), codRep: s(r.cod_rep), P13: n(r.meta_p13), P20: n(r.meta_p20), P45: n(r.meta_p45), P90: n(r.meta_p90) })),
    revendaLancamentos: revLanc.map(r => ({ chave: `${s(r.competencia)}|${s(r.cod_rep)}|${s(r.tipo)}|${n(r.seq)}`, competencia: s(r.competencia), codRep: s(r.cod_rep), tipo: s(r.tipo), seq: n(r.seq), quantidade: n(r.quantidade), valor: n(r.valor), classe: s(r.classe), cliente: s(r.cliente), observacao: s(r.observacao) })),
    licitacaoEquipe: licEquipe.map(r => ({ matricula: s(r.matricula), nome: s(r.nome), papel: s(r.papel), localidade: s(r.localidade), ativo: r.ativo == null ? true : b(r.ativo) })),
    licitacaoMes: licMes.map(r => ({ competencia: s(r.competencia), tabela: n(r.tabela), objetivoKg: n(r.objetivo_kg) })),
    licitacaoContratos: licContratos.map(r => ({
      competencia: s(r.competencia), bloco: s(r.bloco), seq: n(r.seq), codCliente: s(r.cod_cliente) ?? undefined, cliente: s(r.cliente), tipo: s(r.tipo) ?? undefined,
      preco: r.preco == null ? undefined : n(r.preco),
      tanques: { b190: n(r.b190), b500: n(r.b500), b1000: n(r.b1000), b2000: n(r.b2000), b4000: n(r.b4000) },
      p13: n(r.p13), p20: n(r.p20), p45: n(r.p45), p90: n(r.p90),
      vigenciaMeses: r.vigencia_meses == null ? undefined : n(r.vigencia_meses),
      precoAnterior: r.preco_anterior == null ? undefined : n(r.preco_anterior), precoMajorado: r.preco_majorado == null ? undefined : n(r.preco_majorado),
      consumoRestanteKg: r.consumo_restante_kg == null ? undefined : n(r.consumo_restante_kg),
      valor: r.valor == null ? undefined : n(r.valor), nf: s(r.nf) ?? undefined, descricao: s(r.descricao) ?? undefined,
    })),
    metasPV, ocorrenciasSup,
    posicoesMes: posicoes.reduce((o, r) => { (o[r.equipe_id] ??= {})[r.competencia] = n(r.posicoes); return o; }, {}),
    dsrLocalidade: dsrLoc.reduce((o, r) => { (o[r.localidade] ??= {})[r.competencia] = n(r.pct_dsr); return o; }, {}),
    transferenciasEquipe: transf.map(r => ({ profId: s(r.matricula), equipeOrigem: s(r.equipe_origem), equipeDestino: s(r.equipe_destino), vigencia: s(r.vigencia), observacao: s(r.observacao) ?? undefined })),
    pagosHistoricos: pagosH.map(r => ({ tipo: s(r.tipo), comp: s(r.competencia), parcela: s(r.parcela), codCliente: s(r.codigo_cliente) ?? undefined, endereco: s(r.endereco) ?? undefined, cep: s(r.cep) ?? undefined, recipiente: s(r.recipiente) ?? undefined, ocorrencia: s(r.ocorrencia) ?? undefined, proposta: s(r.proposta) ?? undefined, os: s(r.os_numero) ?? undefined, acordo: s(r.acordo) ?? undefined })),
  };
}
