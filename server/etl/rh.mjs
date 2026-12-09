// Lista do RH (CSV exportado da folha ou do Excel: Arquivo > Salvar como > CSV). É a fonte de verdade de
// quem está ativo, da matrícula e do e-mail, que o Datasul não tem.
// Colunas aceitas (ordem livre, acentos e maiúsculas ignorados):
//   codigo      (obrigatória) código do representante no Datasul (cod-rep)     [também: cod-rep, codigo_representante]
//   situacao    (obrigatória) ativo, afastado, ferias = ativo; qualquer outra coisa = inativo   [também: status]
//   email       e-mail corporativo (login Microsoft)                              [também: e-mail]
//   matricula   matrícula na folha (vira o identificador da pessoa na plataforma)
//   data_desligamento  AAAA-MM-DD ou DD/MM/AAAA                                   [também: desligamento]
//   supervisor  código (cod-rep) do supervisor, quando o Datasul não traz certo   [também: cod_supervisor]

const semAcento = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
const norm = s => semAcento(String(s ?? '')).toLowerCase().trim().replace(/[\s-]+/g, '_');
const SINONIMOS = {
  codigo: ['codigo', 'cod_rep', 'codigo_representante', 'cod_representante'], situacao: ['situacao', 'status'], email: ['email', 'e_mail'],
  matricula: ['matricula'], data_desligamento: ['data_desligamento', 'desligamento', 'dt_desligamento'], supervisor: ['supervisor', 'cod_supervisor', 'codigo_supervisor'],
};
const ATIVOS = new Set(['ativo', 'ativa', 'a', '1', 'sim', 's', 'afastado', 'afastada', 'ferias', 'licenca']);

function linhasCsv(texto) {
  const t = texto.replace(/^﻿/, '');
  const primeira = t.split(/\r?\n/, 1)[0] ?? '';
  const sep = (primeira.match(/;/g) ?? []).length >= (primeira.match(/,/g) ?? []).length ? ';' : ',';
  const out = []; let campo = '', linha = [], aspas = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (aspas) { if (c === '"' && t[i + 1] === '"') { campo += '"'; i++; } else if (c === '"') aspas = false; else campo += c; }
    else if (c === '"') aspas = true;
    else if (c === sep) { linha.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; linha.push(campo); campo = ''; if (linha.some(x => x.trim())) out.push(linha); linha = []; }
    else campo += c;
  }
  linha.push(campo); if (linha.some(x => x.trim())) out.push(linha);
  return out;
}

function dataIso(v) {
  const s = String(v ?? '').trim(); if (!s) return null;
  const br = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (br) return `${br[3]}-${br[2].padStart(2, '0')}-${br[1].padStart(2, '0')}`;
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/); return iso ? iso[0] : null;
}

/** Devolve { porCodigo: Map, avisos } a partir do texto do CSV. */
export function lerListaRh(texto) {
  const avisos = []; const [cab, ...corpo] = linhasCsv(texto);
  if (!cab) throw new Error('Lista do RH vazia');
  const idx = {};
  const nomes = cab.map(norm);
  for (const [campo, syn] of Object.entries(SINONIMOS)) { const i = nomes.findIndex(n => syn.includes(n)); if (i >= 0) idx[campo] = i; }
  for (const obrig of ['codigo', 'situacao']) if (idx[obrig] === undefined) throw new Error(`Lista do RH sem a coluna "${obrig}" (colunas encontradas: ${cab.join(', ')})`);
  const porCodigo = new Map(); let repetidos = 0, semCodigo = 0, emailsRuins = 0;
  for (const l of corpo) {
    const g = c => (idx[c] === undefined ? '' : String(l[idx[c]] ?? '').trim());
    const codigo = g('codigo'); if (!codigo) { semCodigo++; continue; }
    if (porCodigo.has(codigo)) { repetidos++; continue; }
    const email = g('email').toLowerCase();
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email); if (email && !emailOk) emailsRuins++;
    porCodigo.set(codigo, {
      ativo: ATIVOS.has(norm(g('situacao'))), matricula: g('matricula') || null, email: emailOk ? email : null,
      desligamento: dataIso(g('data_desligamento')), supervisor: g('supervisor') || null,
    });
  }
  if (semCodigo) avisos.push(`RH: ${semCodigo} linha(s) sem código foram ignoradas`);
  if (repetidos) avisos.push(`RH: ${repetidos} código(s) repetido(s) (usada a primeira linha)`);
  if (emailsRuins) avisos.push(`RH: ${emailsRuins} e-mail(s) inválido(s) ignorados`);
  return { porCodigo, avisos };
}
