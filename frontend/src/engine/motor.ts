// Motor de cálculo: recebe os registros sincronizados das fontes, a versão de regras
// e o livro de pagamentos anteriores; devolve lançamentos com memória e resultados.
import type {
  Dataset, Lancamento, Origem, Profissional, RegraVersao, ResultadoCompetencia, ResultadoProf, SFCaptacao, TotvsOS,
} from './types';
import {
  calcCaptacao, calcLucroBrutoPV, calcNovoNegocio, calcPecas, calcPremioGranel, calcPremioMeta,
  calcSupervisorCom, calcTransferido, fmt, type SituacaoCaptacao,
} from './calculos';
import { compDe, dsrDaCompetencia, nomeComp, r2 } from './calendario';
import { MOTIVOS_CENTRAL, MOTIVO_NOVA_INSTALACAO, segmentoPeloNome } from './regras';

export interface OpcoesMotor { planilha?: boolean }

const NN_TIPOS = ['consumo_extra', 'reativacao', 'indicacao', 'fid_contasim', 'fid_pitstop', 'fid_granel', 'comodato'];
const DESIGNACOES = /\b(galpao|galpão|modulo|módulo|aviario|aviário|setor|nucleo|núcleo|barracao|barracão|pavilhao|pavilhão|granja|lote|quadra|bloco|torre|unidade|ponto|sala|sede|anexo|box|deposito|depósito|central)\s*\w{0,3}\b/gi;

export function normalizarEndereco(endereco: string, cep: string) {
  const rua = endereco.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(DESIGNACOES, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  return `${rua}|${cep.replace(/\D/g, '').slice(0, 5)}`;
}

export function chaveCaptacao(codCliente: string, endKey: string, recipiente: string) {
  return `CAP|${codCliente}|${endKey}|${recipiente}`;
}

export function calcularCompetencia(
  ds: Dataset, versao: RegraVersao, comp: string, pagos: Record<string, string>, opts: OpcoesMotor = {},
): ResultadoCompetencia {
  ds = resolverEquipes(ds, comp);
  const p = versao.params;
  const planilha = !!opts.planilha;
  const lanc: Lancamento[] = [];
  const pagosNovos: Record<string, string> = {};

  const profBySF = new Map(ds.profissionais.filter(x => x.codSF).map(x => [x.codSF!, x]));
  const contaById = new Map(ds.contas.map(c => [c.id, c]));
  const repByCod = new Map(ds.representantes.map(r => [r.cod, r]));
  const equipeById = new Map(ds.equipes.map(e => [e.id, e]));
  const osPorCliente = new Map<string, TotvsOS[]>();
  for (const o of ds.os) {
    if (!o.sync) continue;
    const l = osPorCliente.get(o.codCliente) ?? [];
    l.push(o); osPorCliente.set(o.codCliente, l);
  }
  const osByNr = new Map(ds.os.filter(o => o.sync).map(o => [o.nr, o]));
  const dsrInfo = planilha
    ? { pct: 0.3043, memoria: 'Planilha: DSR digitado (30,43%)', referencia: comp }
    : dsrDaCompetencia(comp, p.dsr.manual, p.dsr.modo);

  const jaPago = (chave: string, parcelas: string[]) => {
    if (planilha) return null;
    for (const pa of parcelas) if (pagos[`${chave}#${pa}`]) return nomeComp(pagos[`${chave}#${pa}`]);
    return null;
  };
  const equipeComDaBase = (baseId: string) => ds.equipes.find(e => e.modulo === 'COM' && e.baseId === baseId);
  const ordemNaEquipe = (prof: Profissional) => {
    const membros = ds.profissionais.filter(x => x.equipeId === prof.equipeId && x.cargo === 'consultor' && !x.desligado)
      .sort((a, b) => a.id.localeCompare(b.id));
    return membros.findIndex(x => x.id === prof.id);
  };
  const [ano, mes] = comp.split('-').map(Number);
  const fimMes = `${comp}-${String(new Date(Date.UTC(ano, mes, 0)).getUTCDate()).padStart(2, '0')}`;
  const add = (l: Omit<Lancamento, 'id' | 'comp' | 'regraVersao' | 'data'> & { data?: string }) => {
    const L: Lancamento = { ...l, data: l.data ?? fimMes, origemIds: l.origemIds ?? l.memoria.origem.map(o => o.id), id: `${comp}|${l.tipo}|${l.chave}|${l.profId}|${lanc.length}`, comp, regraVersao: versao.id };
    lanc.push(L);
    return L;
  };

  // ---------------- Captações (Comercial) ----------------
  const chavesNoMes = new Set<string>();
  const captsOrdenadas = ds.captacoes.filter(c => c.sync).sort((a, b) => a.criadoEm.localeCompare(b.criadoEm) || a.id.localeCompare(b.id));
  // Especificação §4.4: mesmo cliente + mesmo endereço + mesmo modelo no mesmo mês = UMA captação (soma quantidade e consumo).
  // Só agrupa quando a OS do mês confirma a quantidade somada; senão é registro duplicado (bloqueado mais abaixo).
  const somadas = new Map<string, { qtd: number; consumo: number; ids: string[] }>();
  const absorvidas = new Map<string, string>();
  if (!planilha) {
    const grupos = new Map<string, SFCaptacao[]>();
    for (const c of captsOrdenadas) {
      const conta = contaById.get(c.contaId);
      if (!conta?.codTotvs || compDe(c.criadoEm) !== comp) continue;
      const k = `${chaveCaptacao(conta.codTotvs, normalizarEndereco(conta.endereco, conta.cep), c.recipiente)}|${c.novaCaptacao}`;
      grupos.set(k, [...(grupos.get(k) ?? []), c]);
    }
    for (const g of grupos.values()) {
      if (g.length < 2) continue;
      const conta = contaById.get(g[0].contaId)!;
      const qtdOS = (osPorCliente.get(conta.codTotvs!) ?? []).filter(o => o.recipiente === g[0].recipiente && compDe(o.dtConclusao) === comp && o.item.startsWith('Tanque')).reduce((s, o) => s + o.qt, 0);
      const soma = g.reduce((s, c) => s + c.qtd, 0);
      if (qtdOS >= soma) {
        somadas.set(g[0].id, { qtd: soma, consumo: g.reduce((s, c) => s + c.consumo, 0), ids: g.map(c => c.id) });
        for (const c of g.slice(1)) absorvidas.set(c.id, g[0].id);
      }
    }
  }
  for (const c0 of captsOrdenadas) {
    if (absorvidas.has(c0.id)) continue;
    const sm = somadas.get(c0.id);
    const c = sm ? { ...c0, qtd: sm.qtd, consumo: sm.consumo } : c0;
    const conta = contaById.get(c.contaId);
    const prof = profBySF.get(c.vendedorSF);
    const equipeId = prof?.equipeId ?? (conta ? equipeComDaBase(conta.baseId)?.id : undefined) ?? 'sem-equipe';
    if (!conta || !conta.codTotvs) {
      if (compDe(c.criadoEm) === comp) add({
        profId: prof?.id ?? `sem-id:${c.vendedorSF}`, equipeId, modulo: 'COM', tipo: 'captacao', categoria: 'Captações',
        chave: `CAP|sem-cliente|${c.id}`, parcela: '1/1', valor: 0, data: c.criadoEm, origemIds: [c.id], classificacao: 'bloqueado',
        motivos: ['Cliente sem código TOTVS: não é possível cruzar com a OS'], situacao: 'Cliente sem identificação',
        clienteNome: conta?.nome, memoria: { formula: 'Sem cálculo', passos: ['Cliente sem identificação no TOTVS'], origem: [{ sistema: 'Salesforce', tipo: 'Captação', id: c.id, desc: conta?.nome ?? c.contaId }] },
      });
      continue;
    }
    const osTanques = (osPorCliente.get(conta.codTotvs) ?? [])
      .filter(o => o.item.startsWith('Tanque') && o.recipiente === c.recipiente && o.dtConclusao)
      .sort((a, b) => a.dtConclusao!.localeCompare(b.dtConclusao!));
    const osDoMes = osTanques.find(o => compDe(o.dtConclusao) === comp);
    const endKey = normalizarEndereco(conta.endereco, conta.cep);
    const chave = chaveCaptacao(conta.codTotvs, endKey, c.recipiente);
    const primeiraOS = osTanques[0];

    let situacao: SituacaoCaptacao | null = null;
    let parcela = '1/1';
    let osRef: TotvsOS | undefined;
    const assinadoAte = (cmp: string) => c.assinado && (!c.dataAssinatura || compDe(c.dataAssinatura)! <= cmp);

    if (osDoMes && (primeiraOS === osDoMes || !c.novaCaptacao || compDe(c.criadoEm) === comp)) {
      osRef = osDoMes;
      if (!c.novaCaptacao) situacao = 'Captação em outra linha';
      else if (assinadoAte(comp)) situacao = 'Captação Completa';
      else { situacao = 'Captação c/ Pendência'; parcela = '1/2'; }
    } else if (c.novaCaptacao && c.assinado && compDe(c.dataAssinatura) === comp && pagos[`${chave}#1/2`] && pagos[`${chave}#1/2`] < comp) {
      situacao = 'Receber Diferença Ass.'; parcela = '2/2'; osRef = primeiraOS;
    }

    // Especificação §4.2: precisa de OS de central (motivos 1, 2, 3, 29, 45) ou de nova instalação/virada (46)
    // concluída até o fim do mês. A central pode ter sido concluída antes; o tanque precisa ser do mês.
    if (!planilha && situacao && situacao !== 'Receber Diferença Ass.') {
      const temCentral = (osPorCliente.get(conta.codTotvs) ?? []).some(o => o.dtConclusao && o.dtConclusao <= fimMes
        && (MOTIVOS_CENTRAL.includes(o.motivo) || o.motivo === MOTIVO_NOVA_INSTALACAO));
      if (!temCentral) {
        add({
          profId: prof?.id ?? `sem-id:${c.vendedorSF}`, equipeId, modulo: 'COM', tipo: 'captacao', categoria: 'Captações',
          chave: `${chave}|semcentral`, parcela: '-', valor: 0, data: osRef?.dtConclusao ?? c.criadoEm, origemIds: [c.id, ...(osRef ? [osRef.nr] : [])], classificacao: 'atencao', situacao: 'Aguardando OS',
          motivos: ['Tanque entregue, mas falta a OS de central (motivos 1, 2, 3, 29 ou 45) ou de nova instalação/virada (46) concluída até o fim do mês'], clienteNome: conta.nome,
          memoria: { formula: 'Sem cálculo até a OS de central ou de nova instalação ser concluída', passos: ['Regra da central e da nova instalação (especificação §4.2)'], origem: [{ sistema: 'Salesforce', tipo: 'Captação', id: c.id, desc: conta.nome }] },
        });
        continue;
      }
    }

    if (!situacao) {
      if (compDe(c.criadoEm) === comp && osTanques.length === 0) add({
        profId: prof?.id ?? `sem-id:${c.vendedorSF}`, equipeId, modulo: 'COM', tipo: 'captacao', categoria: 'Captações',
        chave: `${chave}|aguardando`, parcela: '-', valor: 0, data: c.criadoEm, origemIds: [c.id], classificacao: 'atencao', situacao: 'Aguardando OS',
        motivos: ['Captação registrada sem OS de instalação concluída no TOTVS (só é paga após a conclusão)'], clienteNome: conta.nome,
        memoria: { formula: 'Sem cálculo até a OS ser concluída', passos: ['Elegibilidade exige OS de tanque com data de conclusão do serviço no mês'], origem: [{ sistema: 'Salesforce', tipo: 'Captação', id: c.id, desc: conta.nome }] },
      });
      continue;
    }

    const seg = planilha ? { segmento: conta.segmento, ajustado: false as const } : segmentoPeloNome(conta.nome, conta.segmento);
    const calc = calcCaptacao({ recipiente: c.recipiente, qtd: c.qtd, consumo: c.consumo, contratoMeses: c.contratoMeses, segmento: seg.segmento, situacao }, p, { planilha });
    const motivos: string[] = [];
    let classificacao = 'liberado' as Lancamento['classificacao'];
    let valor = calc.valor;
    let kgRanking = calc.kgRanking;
    const bloquear = (m: string) => { motivos.push(m); classificacao = 'bloqueado'; };
    const atencao = (m: string) => { motivos.push(m); if (classificacao !== 'bloqueado') classificacao = 'atencao'; };

    if (!prof) bloquear(`Matrícula não localizada para o vendedor ${c.vendedorSF} do Salesforce`);
    if (!c.nf || !c.dataNf) bloquear('Campo obrigatório faltando: nota fiscal');
    const pago = parcela === '2/2' ? jaPago(chave, ['2/2', '1/1']) : jaPago(chave, ['1/1', '1/2']);
    if (pago) bloquear(`Já pago em ${pago}: pagamento em duplicidade bloqueado pelo livro de comissões`);
    if (!planilha && chavesNoMes.has(`${chave}#${parcela}`)) bloquear('Registro duplicado na mesma carga do Salesforce');
    chavesNoMes.add(`${chave}#${parcela}`);
    if (calc.foraTabela) atencao(`Recipiente ${c.recipiente} fora da tabela de recipientes`);
    if (osRef && osRef.qt !== c.qtd) atencao(`Divergência Salesforce × TOTVS: ${c.qtd} equipamento(s) no Salesforce, ${osRef.qt} na OS ${osRef.nr}`);
    if (prof && osRef && prof.codTotvs && osRef.codRepres !== prof.codTotvs) atencao(`Vendedor do Salesforce diferente do representante da OS (${osRef.codRepres})`);
    if (prof?.codTotvs && repByCod.get(prof.codTotvs) && !repByCod.get(prof.codTotvs)!.ativo && !prof.desligado) atencao('Representante inativo no TOTVS (ESCD0114) com venda no mês');
    if (sm) motivos.push(`Captação única por endereço: ${sm.ids.length} registros do mesmo modelo somados em uma linha (${sm.qtd} equipamentos)`);
    if (calc.giroBaixo) motivos.push('Giro baixo: capacidade considerada pela metade no ranking');
    if (seg.ajustado) atencao(`Segmento ajustado para Condomínio pelo nome do cliente ("${(seg as any).palavra}"); se for exceção, cadastre na lista de exceções`);
    if (!planilha && prof?.codTotvs) {
      const rep = repByCod.get(prof.codTotvs);
      const supEscd = rep?.supervisorCod ? ds.profissionais.find(x => x.codTotvs === rep.supervisorCod) : undefined;
      if (supEscd && supEscd.baseId && prof.baseId && supEscd.baseId !== prof.baseId) {
        atencao(`Conflito ESCD0114 × quadro: no TOTVS o supervisor é ${supEscd.nome} (outra base); vale o quadro`);
      }
    }
    if (planilha && situacao === 'Receber Diferença Ass.' && prof && ordemNaEquipe(prof) > 0) {
      valor = 0; motivos.push('Planilha: abas CONSULTOR 2–4 usam a coluna P e zeram a 2ª parcela');
    }
    if (classificacao === 'bloqueado') { valor = 0; kgRanking = 0; }

    const origem: Origem[] = [{ sistema: 'Salesforce', tipo: 'Captação', id: c.id, desc: `${conta.nome} · ${c.qtd}× ${c.recipiente} · ${c.contratoMeses} meses · NF ${c.nf ?? '—'}` }];
    if (osRef) origem.push({ sistema: 'TOTVS', tipo: 'OS ESOS0301', id: osRef.nr, desc: `${osRef.item} · motivo ${osRef.motivo} · concluída em ${osRef.dtConclusao?.split('-').reverse().join('/')}` });
    const granel = c.recipiente.startsWith('B') && c.novaCaptacao && (situacao === 'Captação Completa' || situacao === 'Captação c/ Pendência');
    add({
      profId: prof?.id ?? `sem-id:${c.vendedorSF}`, equipeId, modulo: 'COM', tipo: 'captacao', categoria: 'Captações',
      data: (situacao === 'Receber Diferença Ass.' ? c.dataAssinatura : osRef?.dtConclusao) ?? undefined, origemIds: [c.id, ...(osRef ? [osRef.nr] : [])],
      chave, parcela, valor, kgRanking, granel: granel && classificacao !== 'bloqueado', situacao, classificacao, motivos, clienteNome: conta.nome,
      memoria: { formula: situacao === 'Captação c/ Pendência' || situacao === 'Receber Diferença Ass.' ? 'meses ÷ 12 × 0,35 × kg ÷ 2 + adicional' : 'meses ÷ 12 × 0,35 × kg + adicional', passos: calc.passos, origem },
    });
    if (classificacao !== 'bloqueado') pagosNovos[`${chave}#${parcela}`] = comp;
  }

  // ---------------- Transferidos ao Pós-Vendas ----------------
  for (const oc of ds.ocorrencias) {
    if (!oc.sync || oc.tipo !== 'transferencia' || compDe(oc.conclusao) !== comp) continue;
    const prof = profBySF.get(oc.ownerSF);
    const conta = contaById.get(oc.contaId);
    const chave = `TRF|${oc.numero}`;
    // Especificação §4.9: equipamento por casamento EXATO de nome: Matriz do mês → Matrizes anteriores → "Cliente original".
    let equip = oc.recipiente ?? null, qtdEq = oc.qtd ?? 1, ondeAchou = '';
    if (!equip && !planilha && conta) {
      const nomeN = (n: string) => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
      const buscar = (nome: string) => {
        const contasMesmoNome = ds.contas.filter(c => nomeN(c.nome) === nomeN(nome));
        const porCidade = contasMesmoNome.filter(c => c.cidade === conta.cidade);
        const alvo = (porCidade.length ? porCidade : contasMesmoNome).map(c => c.id);
        const caps = ds.captacoes.filter(c => c.sync && alvo.includes(c.contaId)).sort((a, b) => (compDe(b.criadoEm) === comp ? 1 : 0) - (compDe(a.criadoEm) === comp ? 1 : 0) || b.criadoEm.localeCompare(a.criadoEm));
        return caps[0];
      };
      const achado = buscar(conta.nome) ?? (oc.clienteOriginal ? buscar(oc.clienteOriginal) : undefined);
      if (achado) { equip = achado.recipiente; qtdEq = achado.qtd; ondeAchou = `Equipamento localizado na Matriz de ${achado.criadoEm.slice(0, 4)}${achado.contaId !== conta.id ? ' (pelo cliente original)' : ''}: ${achado.qtd}× ${achado.recipiente}`; }
    }
    const t = calcTransferido(equip, qtdEq, p, { planilha });
    const motivos: string[] = [];
    if (ondeAchou) { motivos.push(ondeAchou); t.passos.unshift(ondeAchou); }
    let classificacao = 'liberado' as Lancamento['classificacao'];
    let valor = t.valor;
    if (t.semEquip) { classificacao = 'atencao'; motivos.push('Transferência sem equipamento identificado'); }
    const pago = jaPago(chave, ['1/1']);
    if (pago) { classificacao = 'bloqueado'; motivos.push(`Transferido já pago em ${pago}`); valor = 0; }
    if (!prof) { classificacao = 'bloqueado'; motivos.push(`Proprietário ${oc.ownerSF} sem matrícula`); valor = 0; }
    add({
      profId: prof?.id ?? `sem-id:${oc.ownerSF}`, equipeId: prof?.equipeId ?? 'sem-equipe', modulo: 'COM', tipo: 'transferido',
      categoria: 'Transferidos', chave, parcela: '1/1', valor, classificacao, motivos, clienteNome: conta?.nome, data: oc.conclusao!, origemIds: [oc.id, oc.numero],
      memoria: { formula: 'R$ 0,25 × capacidade × quantidade', passos: t.passos, origem: [{ sistema: 'Salesforce', tipo: 'Ocorrência (transferência ao Pós-Vendas)', id: oc.numero, desc: `${conta?.nome ?? ''} · concluída em ${oc.conclusao?.split('-').reverse().join('/')}` }] },
    });
    if (classificacao !== 'bloqueado') pagosNovos[`${chave}#1/1`] = comp;
  }

  // ---------------- Peças e serviços (Comercial e Pós-Vendas) ----------------
  for (const op of ds.oportunidades) {
    if (!op.sync || compDe(op.fechamento) !== comp) continue;
    const prof = profBySF.get(op.ownerSF);
    const conta = contaById.get(op.contaId);
    const chave = `PEC|${op.proposta}|${op.osRef ?? '-'}`;
    const calc = calcPecas(op.valor, op.desconto, op.parcelas, p, { planilha });
    const motivos: string[] = [];
    let classificacao = 'liberado' as Lancamento['classificacao'];
    let valor = calc.valor;
    const os = op.osRef ? osByNr.get(op.osRef) : undefined;
    if (!os || !os.dtConclusao) { classificacao = 'bloqueado'; motivos.push(`OS ${op.osRef ?? '(não informada)'} sem conclusão no TOTVS`); valor = 0; }
    const pago = jaPago(chave, ['1/1']);
    if (pago) { classificacao = 'bloqueado'; motivos.push(`Peça já paga em ${pago}`); valor = 0; }
    if (!prof) { classificacao = 'bloqueado'; motivos.push(`Responsável ${op.ownerSF} sem matrícula`); valor = 0; }
    const origem: Origem[] = [{ sistema: 'Salesforce', tipo: 'Oportunidade ganha', id: op.proposta, desc: `${op.descricao} · ${fmt.brl(op.valor)} · desconto ${fmt.pct(op.desconto)} · ${op.parcelas}x` }];
    if (os) origem.push({ sistema: 'TOTVS', tipo: 'OS ESOS0301', id: os.nr, desc: `${os.item} · ${os.dtConclusao ? 'concluída em ' + os.dtConclusao.split('-').reverse().join('/') : 'aberta'}` });
    add({
      profId: prof?.id ?? `sem-id:${op.ownerSF}`, equipeId: prof?.equipeId ?? 'sem-equipe', modulo: prof?.modulo ?? 'COM', tipo: 'pecas',
      categoria: 'Peças e serviços', chave, parcela: '1/1', valor, classificacao, motivos, clienteNome: conta?.nome, data: op.fechamento, origemIds: [op.id, op.proposta, ...(op.osRef ? [op.osRef] : [])],
      memoria: { formula: '20% sem desconto e até 5x; 10% com desconto de até 20% ou a partir de 6x; acima de 20% de desconto, sem comissão', passos: calc.passos, origem },
    });
    if (classificacao !== 'bloqueado') pagosNovos[`${chave}#1/1`] = comp;
  }

  // ---------------- Acordos comerciais ESOS0306 (peças e serviços de condomínio) ----------------
  // Especificação §4.7: situação "Atendida" com conclusão no mês; Nº Proposta = acordo; premissa de 1 parcela e 0% de
  // desconto (20%) salvo informação em contrário; não duplicar OS já lançada pelo Salesforce; sem equipe = não considerado.
  const osJaLancadas = new Set(ds.oportunidades.filter(o => o.sync && o.osRef).map(o => o.osRef!));
  const profByTotvs = new Map(ds.profissionais.filter(x => x.codTotvs).map(x => [x.codTotvs!, x]));
  const contaByTotvs = new Map(ds.contas.filter(c => c.codTotvs).map(c => [c.codTotvs!, c]));
  for (const ac of ds.acordos ?? []) {
    if (!ac.sync || ac.situacao !== 'Atendida' || compDe(ac.dtConclusao) !== comp) continue;
    const prof = profByTotvs.get(ac.codRepres);
    const conta = contaByTotvs.get(ac.codCliente);
    const chave = `ACO|${ac.nr}`;
    const parcelas = ac.parcelas ?? 1, desconto = ac.desconto ?? 0;
    const calc = calcPecas(ac.valor, desconto, parcelas, p, { planilha });
    const motivos: string[] = [];
    let classificacao = 'liberado' as Lancamento['classificacao'];
    let valor = calc.valor;
    if (ac.parcelas == null || ac.desconto == null) motivos.push('Acordo sem parcelas/desconto no TOTVS: considerado 1 parcela e 0% de desconto (premissa da especificação)');
    if (ac.osRef && osJaLancadas.has(ac.osRef)) { classificacao = 'bloqueado'; motivos.push(`OS ${ac.osRef} já lançada pela oportunidade do Salesforce`); valor = 0; }
    const pago = jaPago(chave, ['1/1']);
    if (pago) { classificacao = 'bloqueado'; motivos.push(`Acordo já pago em ${pago}`); valor = 0; }
    const semEquipe = !prof || !prof.equipeId || prof.desligado || prof.cargo !== 'consultor';
    if (semEquipe) { classificacao = 'atencao'; motivos.push(`Representante ${ac.codRepres} sem consultor ativo em equipe: não considerado`); valor = 0; }
    add({
      profId: prof?.id ?? `sem-id:${ac.codRepres}`, equipeId: prof?.equipeId ?? 'sem-equipe', modulo: prof?.modulo ?? 'COM', tipo: 'pecas',
      categoria: 'Peças e serviços', chave, parcela: '1/1', valor, classificacao, motivos, clienteNome: conta?.nome, data: ac.dtConclusao!, origemIds: [ac.nr, ...(ac.osRef ? [ac.osRef] : [])],
      situacao: 'Acordo ESOS0306',
      memoria: { formula: 'Valor do serviço × 20% (1 parcela, sem desconto) ou 10%', passos: calc.passos, origem: [{ sistema: 'TOTVS', tipo: 'Acordo ESOS0306', id: ac.nr, desc: `${fmt.brl(ac.valor)} · concluído em ${ac.dtConclusao!.split('-').reverse().join('/')}` }] },
    });
    if (classificacao === 'liberado' || (classificacao === 'atencao' && !semEquipe)) pagosNovos[`${chave}#1/1`] = comp;
  }

  // ---------------- Novos negócios (Pós-Vendas) ----------------
  for (const oc of ds.ocorrencias) {
    if (!oc.sync || !NN_TIPOS.includes(oc.tipo) || compDe(oc.conclusao) !== comp) continue;
    const prof = profBySF.get(oc.ownerSF);
    const conta = contaById.get(oc.contaId);
    const chave = `NN|${oc.tipo}|${oc.contaId}`;
    const baseKg = oc.tipo === 'consumo_extra' && oc.tancagemAnterior != null ? Math.max(0, (oc.baseKg ?? 0) - oc.tancagemAnterior) : (oc.baseKg ?? 0);
    const nn = calcNovoNegocio(oc.tipo, baseKg, oc.precoKg ?? 0, oc.valor ?? 0, p, { condominio: conta?.segmento === 'Condomínio', consumoKgMes: oc.consumoKgMes });
    if (oc.tipo === 'consumo_extra' && oc.tancagemAnterior != null) nn.passos.unshift(`Tancagem nova ${oc.baseKg} kg − anterior ${oc.tancagemAnterior} kg = ${baseKg} kg`);
    const motivos: string[] = [];
    let classificacao = 'liberado' as Lancamento['classificacao'];
    let valor = nn.valor;
    const pago = jaPago(chave, ['1/1']);
    if (pago) { classificacao = 'bloqueado'; motivos.push(`${nn.nome}: este cliente já gerou comissão em ${pago}`); valor = 0; }
    if (!prof) { classificacao = 'bloqueado'; motivos.push(`Responsável ${oc.ownerSF} sem matrícula`); valor = 0; }
    if (oc.tipo === 'comodato' && /fornecedor/i.test(oc.motivoRetirada ?? '')) { classificacao = 'bloqueado'; motivos.push('Retirada por troca de fornecedor não gera comissão (aditivo 2.4.3)'); valor = 0; }
    if (oc.tipo.startsWith('fid_') && (oc.contratoAssinado === false || oc.instalacaoConcluida === false)) { classificacao = 'bloqueado'; motivos.push('Fidelização exige contrato assinado e instalação concluída (aditivo 2.5.2)'); valor = 0; }
    if (oc.tipo === 'reativacao' && oc.diasSemConsumo != null && oc.diasSemConsumo < 120 && classificacao === 'liberado') { classificacao = 'atencao'; motivos.push(`Cliente sem consumo há ${oc.diasSemConsumo} dias (inativo = 4 meses): validar com a gestão corporativa`); }
    const tipoL = oc.tipo.startsWith('fid_') ? 'fidelizacao' : (oc.tipo as Lancamento['tipo']);
    add({
      profId: prof?.id ?? `sem-id:${oc.ownerSF}`, equipeId: prof?.equipeId ?? 'sem-equipe', modulo: 'PV', tipo: tipoL,
      categoria: nn.nome, chave, parcela: '1/1', valor, classificacao, motivos, clienteNome: conta?.nome, data: oc.conclusao!, origemIds: [oc.id, oc.numero],
      memoria: { formula: nn.nome, passos: nn.passos, origem: [{ sistema: 'Salesforce', tipo: 'Ocorrência de aprovação', id: oc.numero, desc: `${conta?.nome ?? ''} · aprovada em ${oc.conclusao?.split('-').reverse().join('/')}` }] },
    });
    if (classificacao !== 'bloqueado') pagosNovos[`${chave}#1/1`] = comp;
  }

  // ---------------- Consolidação por profissional ----------------
  const resultados: ResultadoProf[] = [];
  const soma = (ls: Lancamento[], f?: (l: Lancamento) => boolean) => r2(ls.filter(l => l.classificacao !== 'bloqueado' && (!f || f(l))).reduce((s, l) => s + l.valor, 0));
  const dsrDe = (prof: Profissional) => {
    const loc = prof.localidade ?? ds.bases.find(b => b.id === prof.baseId)?.nome;
    const pl = !planilha && loc ? ds.dsrLocalidade?.[loc]?.[comp] : undefined;
    return pl != null ? { pct: pl, memoria: `DSR da localidade ${loc} (Quadro RH)`, referencia: `${loc}|${comp}` } : dsrInfo;
  };
  const dsrLanc = (prof: Profissional, totalSem: number, equipeId: string, modulo: 'COM' | 'PV') => {
    const dsrInfo = dsrDe(prof);
    const v = r2(totalSem * dsrInfo.pct);
    add({
      profId: prof.id, equipeId, modulo, tipo: 'dsr', categoria: 'DSR', chave: `DSR|${prof.id}|${comp}`, parcela: '1/1', valor: v,
      classificacao: 'liberado', motivos: [],
      memoria: { formula: 'total sem DSR × % DSR', passos: [dsrInfo.memoria + ` = ${fmt.pct(dsrInfo.pct, 2)}`, `${fmt.brl(totalSem)} × ${fmt.pct(dsrInfo.pct, 2)} = ${fmt.brl(v)}`], origem: [{ sistema: 'Plataforma', tipo: 'Calendário de DSR', id: dsrInfo.referencia, desc: dsrInfo.memoria }] },
    });
    return v;
  };

  // Consultores comerciais (desligados entram em "Outros" na tela de fechamento)
  const consultoresCom = ds.profissionais.filter(x => x.cargo === 'consultor' && x.modulo === 'COM');
  const resumoEquipeCom = new Map<string, { abcd: number; e: number; kg: number }>();
  for (const prof of consultoresCom) {
    const ls = lanc.filter(l => l.profId === prof.id && l.modulo === 'COM');
    const A = soma(ls, l => l.tipo === 'captacao');
    const B = soma(ls, l => l.tipo === 'transferido');
    const E = soma(ls, l => l.tipo === 'pecas');
    const kg = ls.filter(l => l.tipo === 'captacao' && l.classificacao !== 'bloqueado').reduce((s, l) => s + (l.kgRanking ?? 0), 0);
    const nGranel = ls.filter(l => l.tipo === 'captacao' && l.granel).length;
    const nCapt = ls.filter(l => l.tipo === 'captacao' && l.classificacao !== 'bloqueado' && (l.situacao === 'Captação Completa' || l.situacao === 'Captação c/ Pendência')).length;
    const metaKg = p.com.metaKg;
    const pm = calcPremioMeta(kg, metaKg, p);
    const pg = calcPremioGranel(nGranel, p);
    if (pm.valor > 0) add({ profId: prof.id, equipeId: prof.equipeId!, modulo: 'COM', tipo: 'premio_meta', categoria: 'Prêmio meta', chave: `PM|${prof.id}|${comp}`, parcela: '1/1', valor: pm.valor, classificacao: 'liberado', motivos: [], memoria: { formula: 'kg ÷ meta × R$ 500, se kg ≥ meta', passos: pm.passos, origem: [{ sistema: 'Plataforma', tipo: 'Soma das captações do mês', id: comp, desc: `${fmt.num(kg)} kg no ranking` }] } });
    if (pg.valor > 0) add({ profId: prof.id, equipeId: prof.equipeId!, modulo: 'COM', tipo: 'premio_granel', categoria: 'Prêmio granel', chave: `PG|${prof.id}|${comp}`, parcela: '1/1', valor: pg.valor, classificacao: 'liberado', motivos: [], memoria: { formula: 'nº captações granel × R$ 100, a partir de 5', passos: pg.passos, origem: [{ sistema: 'Plataforma', tipo: 'Captações granel do mês', id: comp, desc: `${nGranel} captações` }] } });
    const C = pm.valor, D = pg.valor;
    const totalSem = r2(A + B + C + D + E);
    const dsr = totalSem > 0 ? dsrLanc(prof, totalSem, prof.equipeId!, 'COM') : 0;
    const eq = resumoEquipeCom.get(prof.equipeId!) ?? { abcd: 0, e: 0, kg: 0 };
    eq.abcd += A + B + C + D; eq.e += E; eq.kg += kg;
    resumoEquipeCom.set(prof.equipeId!, eq);
    resultados.push({
      profId: prof.id, equipeId: prof.equipeId!, modulo: 'COM', comp,
      categorias: { 'Captações': A, 'Transferidos': B, 'Prêmio meta': C, 'Prêmio granel': D, 'Peças e serviços': E },
      totalSemDSR: totalSem, dsrPct: dsrDe(prof).pct, dsr, total: r2(totalSem + dsr), kgRanking: kg, metaKg, pctMeta: kg / metaKg,
      captacoes: nCapt, granel: nGranel, bloqueados: ls.filter(l => l.classificacao === 'bloqueado').length, atencao: ls.filter(l => l.classificacao === 'atencao').length,
    });
  }
  // Supervisores comerciais
  for (const eq of ds.equipes.filter(e => e.modulo === 'COM')) {
    const sup = ds.profissionais.find(x => x.id === eq.supervisorId);
    if (!sup) continue;
    const r = resumoEquipeCom.get(eq.id) ?? { abcd: 0, e: 0, kg: 0 };
    const pctOc = ds.ocorrenciasSup[eq.id]?.[comp] ?? 0;
    const s = calcSupervisorCom(r.abcd, r.e, pctOc, p);
    add({ profId: sup.id, equipeId: eq.id, modulo: 'COM', tipo: 'comissao_equipe', categoria: 'Comissão da equipe', chave: `SUP|${sup.id}|${comp}`, parcela: '1/1', valor: s.equipe, classificacao: 'liberado', motivos: [], memoria: { formula: '40% × (A+B+C+D) + 20% × E da equipe', passos: s.passosEquipe, origem: [{ sistema: 'Plataforma', tipo: 'Equipe', id: eq.id, desc: eq.nome }] } });
    if (s.bonus > 0) add({ profId: sup.id, equipeId: eq.id, modulo: 'COM', tipo: 'bonus_ocorrencias', categoria: 'Bônus ocorrências', chave: `BOC|${sup.id}|${comp}`, parcela: '1/1', valor: s.bonus, classificacao: 'liberado', motivos: [], memoria: { formula: 'R$ 1.000 × % no prazo, se ≥ 93%', passos: s.passosBonus, origem: [{ sistema: 'Salesforce', tipo: 'Histórico de ocorrências', id: `${eq.id}-${comp}`, desc: `${fmt.pct(pctOc, 1)} no prazo` }] } });
    const totalSem = r2(s.equipe + s.bonus);
    const dsr = totalSem > 0 ? dsrLanc(sup, totalSem, eq.id, 'COM') : 0;
    const metaKg = (ds.posicoesMes?.[eq.id]?.[comp] ?? eq.posicoes) * p.com.metaKg;
    resultados.push({
      profId: sup.id, equipeId: eq.id, modulo: 'COM', comp,
      categorias: { 'Comissão da equipe': s.equipe, 'Bônus ocorrências': s.bonus }, totalSemDSR: totalSem, dsrPct: dsrDe(sup).pct, dsr,
      total: r2(totalSem + dsr), kgRanking: r.kg, metaKg, pctMeta: metaKg ? r.kg / metaKg : 0, atendimento: pctOc, bloqueados: 0, atencao: 0, supervisor: true,
    });
  }

  // Pós-Vendas
  const consultoresPV = ds.profissionais.filter(x => x.cargo === 'consultor' && x.modulo === 'PV');
  const somaEquipePV = new Map<string, number>();
  for (const prof of consultoresPV) {
    const fat = ds.faturamento.filter(f => f.codRepres === prof.codTotvs && f.mes === comp);
    const lucro = r2(fat.reduce((s, f) => s + (f.valor - f.custo), 0));
    const meta = ds.metasPV[prof.id]?.[comp] ?? 0;
    const atend = ds.ocorrencias.filter(o => o.sync && o.tipo === 'atendimento' && o.ownerSF === prof.codSF && compDe(o.conclusao) === comp);
    const pctAt = atend.length ? atend.filter(o => o.noPrazo).length / atend.length : 1;
    const lb = calcLucroBrutoPV(lucro, meta, pctAt, p);
    if (meta > 0) add({
      profId: prof.id, equipeId: prof.equipeId!, modulo: 'PV', tipo: 'lucro_bruto', categoria: 'Comissão × ocorrências', chave: `LB|${prof.id}|${comp}`, parcela: '1/1',
      valor: lb.ajustada, classificacao: 'liberado', motivos: p.pv.faixas.length ? ['Faixas de lucro bruto fictícias, aguardando confirmação'] : [],
      memoria: { formula: 'faixa do atingimento de lucro bruto, ajustada pelo atendimento de ocorrências', passos: lb.passos, origem: [
        { sistema: 'TOTVS', tipo: 'Faturamento de GLP', id: `${prof.codTotvs}-${comp}`, desc: `${fmt.num(fat.reduce((s, f) => s + f.kg, 0))} kg · lucro bruto ${fmt.brl(lucro)}` },
        { sistema: 'Salesforce', tipo: 'Ocorrências atendidas', id: `${prof.codSF}-${comp}`, desc: `${atend.filter(o => o.noPrazo).length} de ${atend.length} no prazo` },
      ] },
    });
    const ls = lanc.filter(l => l.profId === prof.id && l.modulo === 'PV' && l.tipo !== 'dsr');
    const cat = (t: string) => soma(ls, l => l.tipo === t);
    const categorias = {
      'Comissão × ocorrências': cat('lucro_bruto'), 'Reativação': cat('reativacao'), 'Consumo extra': cat('consumo_extra'),
      'Venda de peças': cat('pecas'), 'Retirada de comodato': cat('comodato'), 'Indicação': cat('indicacao'), 'Fidelizações': cat('fidelizacao'),
    };
    const totalSem = r2(Object.values(categorias).reduce((s, v) => s + v, 0));
    const dsr = totalSem > 0 ? dsrLanc(prof, totalSem, prof.equipeId!, 'PV') : 0;
    somaEquipePV.set(prof.equipeId!, (somaEquipePV.get(prof.equipeId!) ?? 0) + totalSem - categorias['Indicação']);
    resultados.push({
      profId: prof.id, equipeId: prof.equipeId!, modulo: 'PV', comp, categorias, totalSemDSR: totalSem, dsrPct: dsrDe(prof).pct, dsr,
      total: r2(totalSem + dsr), lucroBruto: lucro, metaLB: meta, pctLB: lb.pctAtingido, atendimento: pctAt,
      bloqueados: ls.filter(l => l.classificacao === 'bloqueado').length, atencao: ls.filter(l => l.classificacao === 'atencao').length,
    });
  }
  for (const eq of ds.equipes.filter(e => e.modulo === 'PV')) {
    const sup = ds.profissionais.find(x => x.id === eq.supervisorId);
    if (!sup) continue;
    const base = r2(somaEquipePV.get(eq.id) ?? 0);
    const v = r2(base * p.pv.supPct);
    add({ profId: sup.id, equipeId: eq.id, modulo: 'PV', tipo: 'comissao_equipe', categoria: 'Comissão da equipe', chave: `SUPPV|${sup.id}|${comp}`, parcela: '1/1', valor: v, classificacao: 'liberado', motivos: ['Percentual fictício, aguardando confirmação'], memoria: { formula: '% do supervisor × comissões da equipe (exceto indicação)', passos: [`${fmt.pct(p.pv.supPct)} × ${fmt.brl(base)} = ${fmt.brl(v)}`], origem: [{ sistema: 'Plataforma', tipo: 'Equipe', id: eq.id, desc: eq.nome }] } });
    const dsr = v > 0 ? dsrLanc(sup, v, eq.id, 'PV') : 0;
    resultados.push({ supervisor: true, profId: sup.id, equipeId: eq.id, modulo: 'PV', comp, categorias: { 'Comissão da equipe': v }, totalSemDSR: v, dsrPct: dsrDe(sup).pct, dsr, total: r2(v + dsr), bloqueados: 0, atencao: 0 });
  }

  void equipeById;
  const alertas: NonNullable<ResultadoCompetencia['alertas']> = [];
  if (!planilha) {
    const codsCadastrados = new Set(ds.profissionais.map(x => x.codTotvs).filter(Boolean));
    for (const r of ds.representantes) if (r.ativo && r.departamento === 'Comercial' && !codsCadastrados.has(r.cod)) alertas.push({ tipo: 'Consultor ativo fora do quadro', texto: `Representante ${r.cod} (${r.nome}) ativo no ESCD0114 sem posição no quadro` });
    const conflitos = new Set(lanc.filter(l => l.motivos.some(m => m.startsWith('Conflito ESCD0114'))).map(l => l.profId));
    for (const id of conflitos) alertas.push({ tipo: 'Conflito ESCD × quadro', texto: `${ds.profissionais.find(x => x.id === id)?.nome ?? id}: supervisor do TOTVS é de outra base (vale o quadro)`, profId: id });
  }
  return { comp, lancamentos: lanc, resultados, pagosNovos, alertas };
}

/** Calcula várias competências em ordem, alimentando o livro de pagamentos mês a mês. */
export function calcularPeriodo(
  ds: Dataset, versaoDe: (comp: string) => RegraVersao, comps: string[], opts: OpcoesMotor = {},
  congelados: Record<string, ResultadoCompetencia> = {},
) {
  const pagos: Record<string, string> = opts.planilha ? {} : chavesHistoricas(ds);
  const out: Record<string, ResultadoCompetencia> = {};
  for (const comp of comps) {
    const r = congelados[comp] && !opts.planilha ? congelados[comp] : calcularCompetencia(ds, versaoDe(comp), comp, pagos, opts);
    Object.assign(pagos, r.pagosNovos);
    out[comp] = r;
  }
  return out;
}

/** Transferência entre equipes (§4.6): antes da vigência o consultor pertence à equipe de origem. */
export function resolverEquipes(ds: Dataset, comp: string): Dataset {
  if (!ds.transferenciasEquipe?.length) return ds;
  const prof = ds.profissionais.map(p => {
    const ts = ds.transferenciasEquipe!.filter(t => t.profId === p.id).sort((a, b) => a.vigencia.localeCompare(b.vigencia));
    if (!ts.length) return p;
    const vig = ts.filter(t => t.vigencia <= comp).pop();
    const equipeId = vig ? vig.equipeDestino : ts[0].equipeOrigem;
    if (equipeId === p.equipeId) return p;
    const eq = ds.equipes.find(e => e.id === equipeId);
    return { ...p, equipeId, baseId: eq?.baseId ?? p.baseId, regionalId: eq?.regionalId ?? p.regionalId };
  });
  return { ...ds, profissionais: prof };
}

/** Converte a carga do livro atual (pagamentos anteriores à plataforma) nas chaves anti-duplicidade. */
export function chavesHistoricas(ds: Dataset): Record<string, string> {
  const out: Record<string, string> = {};
  for (const h of ds.pagosHistoricos ?? []) {
    const parc = h.parcela ?? '1/1';
    if (h.tipo === 'captacao' && h.codCliente && h.recipiente) out[`${chaveCaptacao(h.codCliente, normalizarEndereco(h.endereco ?? '', h.cep ?? ''), h.recipiente)}#${parc}`] = h.comp;
    if (h.tipo === 'transferido' && h.ocorrencia) out[`TRF|${h.ocorrencia}#1/1`] = h.comp;
    if (h.tipo === 'pecas' && h.proposta) out[`PEC|${h.proposta}|${h.os ?? '-'}#1/1`] = h.comp;
    if (h.tipo === 'acordo' && h.acordo) out[`ACO|${h.acordo}#1/1`] = h.comp;
  }
  return out;
}

export type { SFCaptacao };
