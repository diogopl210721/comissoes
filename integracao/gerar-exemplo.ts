// Gera uma carga de exemplo (dados fictícios do simulador) no formato do contrato de dados:
//   ../sql/exemplo/03_carga_exemplo.sql (PostgreSQL)  e  integracao/exemplo-csv/*.csv
// Serve para a TI ver o formato esperado e testar o servidor antes de ligar os dados reais.
import fs from 'node:fs';
import { gerarDataset } from '../frontend/src/sim/seed';
import { PARAMS_PADRAO } from '../frontend/src/engine/regras';

const ds = gerarDataset();
const mat = new Map(ds.profissionais.map(p => [p.id, p.matricula]));
const T: Record<string, Record<string, unknown>[]> = {
  regionais: ds.regionais.map(r => ({ id: r.id, nome: r.nome })),
  bases: ds.bases.map(b => ({ id: b.id, nome: b.nome, uf: b.uf, regional_id: b.regionalId })),
  equipes: ds.equipes.map(e => ({ id: e.id, nome: e.nome, modulo: e.modulo, base_id: e.baseId ?? null, regional_id: e.regionalId, supervisor_matricula: mat.get(e.supervisorId), posicoes: e.posicoes })),
  profissionais: ds.profissionais.filter(p => p.matricula).map(p => ({ matricula: p.matricula, nome: p.nome, cargo: p.cargo, modulo: p.modulo ?? null, titulo: p.titulo, base_id: p.baseId ?? null, regional_id: p.regionalId ?? null, equipe_id: p.equipeId ?? null, usuario_salesforce: p.codSF ?? null, codigo_representante: p.codTotvs ?? null, email: p.email, ativo: p.ativo && !p.desligado, data_desligamento: p.desligado ? '2026-10-31' : null })),
  contas: ds.contas.map(c => ({ id: c.id, codigo_cliente_totvs: c.codTotvs, nome: c.nome, documento: c.documento, segmento: c.segmento, tipo_registro: c.tipoRegistro ?? null, endereco: c.endereco, cep: c.cep, cidade: c.cidade, base_id: c.baseId })),
  captacoes: ds.captacoes.filter(c => c.sync).map(c => ({ id: c.id, conta_id: c.contaId, vendedor_salesforce: c.vendedorSF, recipiente: c.recipiente, quantidade: c.qtd, consumo_kg_mes: c.consumo, contrato_meses: c.contratoMeses, nova_captacao: c.novaCaptacao, nf_numero: c.nf, nf_data: c.dataNf, assinado: c.assinado, data_assinatura: c.dataAssinatura, criado_em: c.criadoEm })),
  ordens_servico: ds.os.filter(o => o.sync).map(o => ({ numero: o.nr, codigo_cliente: o.codCliente, motivo: o.motivo, situacao: o.situacao, data_conclusao: o.dtConclusao, item: o.item, recipiente: o.recipiente, quantidade: o.qt, codigo_representante: o.codRepres })),
  representantes: ds.representantes.map(r => ({ codigo: r.cod, nome: r.nome, ativo: r.ativo, departamento: r.departamento, codigo_supervisor: r.supervisorCod })),
  oportunidades_pecas: ds.oportunidades.filter(o => o.sync).map(o => ({ id: o.id, conta_id: o.contaId, vendedor_salesforce: o.ownerSF, descricao: o.descricao, valor: o.valor, desconto_pct: o.desconto, parcelas: o.parcelas, proposta: o.proposta, data_fechamento: o.fechamento, os_numero: o.osRef })),
  ocorrencias: ds.ocorrencias.filter(o => o.sync).map(o => ({ id: o.id, numero: o.numero, conta_id: o.contaId, proprietario_salesforce: o.ownerSF, tipo: o.tipo, abertura: o.abertura, conclusao: o.conclusao, no_prazo: o.noPrazo, recipiente: o.recipiente ?? null, quantidade: o.qtd ?? null, base_kg: o.baseKg ?? null, preco_kg: o.precoKg ?? null, valor: o.valor ?? null, consumo_kg_mes: o.consumoKgMes ?? null, cliente_original: o.clienteOriginal ?? null })),
  acordos: (ds.acordos ?? []).map(a => ({ numero: a.nr, codigo_cliente: a.codCliente, situacao: a.situacao, data_conclusao: a.dtConclusao, valor_servico: a.valor, codigo_representante: a.codRepres, parcelas: a.parcelas ?? null, desconto_pct: a.desconto ?? null, os_numero: a.osRef ?? null })),
  transferencias_equipe: [] as Record<string, unknown>[],
  pagamentos_historicos: [] as Record<string, unknown>[],
  dsr_localidade: [] as Record<string, unknown>[],
  posicoes_equipe: ds.equipes.flatMap(e => ['2026-09', '2026-10', '2026-11'].map(c => ({ equipe_id: e.id, competencia: c, posicoes: e.posicoes }))),
  ocorrencias_equipe: Object.entries(ds.ocorrenciasSup).flatMap(([eq, m]) => Object.entries(m).map(([c, v]) => ({ equipe_id: eq, competencia: c, pct_no_prazo: v }))),
  recipientes: Object.entries(PARAMS_PADRAO.recipientes).map(([k, v]) => ({ codigo: k, capacidade_kg: v })),
  faturamento: ds.faturamento.map(f => ({ codigo_representante: f.codRepres, competencia: f.mes, kg: f.kg, valor: f.valor, custo: f.custo })),
  metas_pv: Object.entries(ds.metasPV).flatMap(([p, m]) => Object.entries(m).map(([c, v]) => ({ matricula: mat.get(p) ?? p, competencia: c, meta_lucro_bruto: v }))).filter(x => x.matricula),
};
const lit = (v: unknown) => v === null || v === undefined ? 'null' : typeof v === 'boolean' ? (v ? 'true' : 'false') : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`;
let sql = '-- Carga de exemplo (dados FICTÍCIOS do simulador) no formato do contrato de dados. PostgreSQL.\n-- Rode depois de 01_entrada.sql. Apaga e recarrega as tabelas de entrada.\nbegin;\n';
for (const t of Object.keys(T).reverse()) sql += `delete from entrada.${t};\n`;
const RAIZ = process.cwd(); // rode a partir da raiz do projeto
const csvDir = `${RAIZ}/integracao/exemplo-csv/`; fs.mkdirSync(csvDir, { recursive: true });
const csvv = (v: unknown) => v === null || v === undefined ? '' : typeof v === 'boolean' ? (v ? '1' : '0') : /[;"\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v);
for (const [t, linhas] of Object.entries(T)) {
  if (!linhas.length) continue;
  const cols = Object.keys(linhas[0]);
  for (let i = 0; i < linhas.length; i += 200) {
    sql += `insert into entrada.${t} (${cols.join(', ')}) values\n` + linhas.slice(i, i + 200).map(l => `(${cols.map(c => lit(l[c])).join(', ')})`).join(',\n') + ';\n';
  }
  fs.writeFileSync(`${csvDir}${t}.csv`, '﻿' + [cols.join(';'), ...linhas.map(l => cols.map(c => csvv(l[c])).join(';'))].join('\n') + '\n');
}
sql += 'commit;\n';
fs.mkdirSync(`${RAIZ}/sql/exemplo/`, { recursive: true });
fs.writeFileSync(`${RAIZ}/sql/exemplo/03_carga_exemplo.sql`, sql);
console.log(Object.entries(T).map(([t, l]) => `${t}: ${l.length}`).join(' · '));
