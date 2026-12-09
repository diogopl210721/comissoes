// Carga de Licitações a partir da planilha de comissões (.xlsx; .xls precisa ser salvo como .xlsx antes).
// Lê só a primeira aba (Analista): os contratos são os mesmos das demais, que só mudam os percentuais.
// Uso (na pasta server):  node etl/licitacao.mjs --arquivo "Comissoes Licitacao Novembro 2026.xlsx" [--simular]
// Nunca grava nome de pessoa: a planilha só entrega mês, Tabela, objetivo e contratos de clientes.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ExcelJS from 'exceljs';
import { gravar } from './carregar.mjs';

const valor = c => {
  let v = (c?.master ?? c)?.value; // célula mesclada: vale o valor da célula-mestra
  if (v && typeof v === 'object') { if ('result' in v) v = v.result; else if (v.richText) v = v.richText.map(t => t.text).join(''); else if (v instanceof Date) return v; else return null; }
  return v === undefined || v === '' ? null : v;
};
const txt = c => { const v = valor(c); return v == null ? '' : String(v).trim(); };
const num = c => { const v = valor(c); if (v == null) return null; const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; };
const sem = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const BLOCOS = [
  [/novos.*granel/, 'novo', 'granel'], [/novos.*cilindros/, 'novo', 'cilindros'],
  [/renovacao.*granel|renovacao/, 'renovacao', null], // tipo decidido pelo cabeçalho da linha seguinte
  [/dispensas.*granel/, 'dispensa', 'granel'], [/dispensas.*cilindros/, 'dispensa', 'cilindros'],
  [/reajuste/, 'reajuste', null], [/pecas/, 'pecas', null],
];

/** Converte a aba (exceljs) em { mes, contratos, avisos }. */
export function lerPlanilhaLicitacao(ws) {
  const avisos = [];
  const dt = valor(ws.getCell('C4'));
  const competencia = dt instanceof Date ? `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}` : /^\d{4}-\d{2}/.test(String(dt)) ? String(dt).slice(0, 7) : null;
  const tabela = num(ws.getCell('C6')), objetivo = num(ws.getCell('C9'));
  if (!competencia) throw new Error('Mês de referência (C4) não encontrado na planilha.');
  if (!tabela) throw new Error('Tabela (C6) não encontrada na planilha.');
  const contratos = [];
  let bloco = null, tipo = null, seq = 0;
  const ultima = ws.rowCount;
  for (let r = 1; r <= ultima; r++) {
    const b = txt(ws.getCell(r, 2)), c = txt(ws.getCell(r, 3));
    if (sem(b) === 'codigo') { // linha de cabeçalho de bloco
      const t = sem(c); const f = sem(txt(ws.getCell(r, 6)));
      const achado = BLOCOS.find(([re]) => re.test(t));
      if (achado) {
        // cada bloco tem duas linhas de cabeçalho (mescladas); só a primeira traz "Tanques"/"Cilindros"/"Preço"
        const primeira = /^(tanques|cilindros|preco)/.test(f) || achado[2] != null && achado[1] !== bloco;
        if (primeira && c && !/^\[object/.test(c)) {
          bloco = achado[1]; tipo = achado[2] ?? (f.startsWith('tanques') ? 'granel' : f.startsWith('cilindros') ? 'cilindros' : null); seq = 0;
        }
      }
      continue;
    }
    if (/assinatura/i.test(b) || /assinatura/i.test(c)) { bloco = null; continue; }
    if (!bloco || !c || /^total|^\[object/i.test(c)) continue;
    const base = { competencia, bloco, seq: ++seq, cod_cliente: b || null, cliente: c.slice(0, 120), tipo: null, preco: null,
      b190: null, b500: null, b1000: null, b2000: null, b4000: null, p13: null, p20: null, p45: null, p90: null, vigencia_meses: null,
      preco_anterior: null, preco_majorado: null, consumo_restante_kg: null, valor: null, nf: null, descricao: null };
    if (bloco === 'reajuste') { Object.assign(base, { preco_anterior: num(ws.getCell(r, 6)), preco_majorado: num(ws.getCell(r, 8)), consumo_restante_kg: num(ws.getCell(r, 10)) }); }
    else if (bloco === 'pecas') { Object.assign(base, { nf: txt(ws.getCell(r, 4)) || null, valor: num(ws.getCell(r, 6)), descricao: txt(ws.getCell(r, 8)).slice(0, 300) || null }); }
    else {
      base.tipo = tipo; base.preco = num(ws.getCell(r, 5));
      if (tipo === 'granel') Object.assign(base, { b190: num(ws.getCell(r, 6)), b500: num(ws.getCell(r, 7)), b1000: num(ws.getCell(r, 8)), b2000: num(ws.getCell(r, 9)), b4000: num(ws.getCell(r, 10)) });
      else Object.assign(base, { p20: num(ws.getCell(r, 6)), p45: num(ws.getCell(r, 7)), p90: num(ws.getCell(r, 8)), p13: num(ws.getCell(r, 9)), vigencia_meses: num(ws.getCell(r, 10)) });
      if (base.preco == null) avisos.push(`${bloco}/${c}: sem preço (linha ${r}).`);
      if (tipo === 'cilindros' && bloco !== 'dispensa' && !base.vigencia_meses) avisos.push(`${bloco}/${c}: cilindros sem vigência; o cálculo vai ignorar a linha.`);
    }
    contratos.push(base);
  }
  return { mes: { competencia, tabela, objetivo_kg: objetivo ?? 0 }, contratos, avisos };
}

export function limpezaLicitacao(competencia) {
  const m = competencia.replace(/[^0-9-]/g, '');
  return { pg: 'delete from entrada.licitacao_contratos where competencia = $1', params: [m], ms: `DELETE FROM entrada.licitacao_contratos WHERE competencia = '${m}'` };
}

export async function executar({ arquivo, simular }) {
  const wb = new ExcelJS.Workbook(); await wb.xlsx.readFile(arquivo);
  const r = lerPlanilhaLicitacao(wb.worksheets[0]);
  const resumo = { licitacao_mes: 1, licitacao_contratos: r.contratos.length };
  if (simular) return { resumo, avisos: r.avisos, gravado: false, competencia: r.mes.competencia };
  const g = await gravar({ licitacao_mes: [r.mes], licitacao_contratos: r.contratos }, { tipo: (process.env.DB_TIPO || 'postgres').toLowerCase(), url: process.env.DB_URL, limpezas: [limpezaLicitacao(r.mes.competencia)] });
  return { resumo: g, avisos: r.avisos, gravado: true, competencia: r.mes.competencia };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--arquivo');
  if (i < 0) { console.error('Informe --arquivo <planilha.xlsx>'); process.exit(1); }
  executar({ arquivo: path.resolve(process.argv[i + 1]), simular: process.argv.includes('--simular') }).then(r => {
    console.log(r.gravado ? 'Gravado:' : 'Simulação (nada foi gravado):', r.competencia, r.resumo);
    for (const a of r.avisos) console.log('AVISO:', a);
  }).catch(e => { console.error('Falhou:', e.message); process.exit(1); });
}
