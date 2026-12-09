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

const nomeNorm = s => semAcento(String(s ?? '')).toUpperCase().replace(/[^A-Z ]/g, ' ').replace(/\s+/g, ' ').trim();

/** Procura a pessoa do Datasul na lista do RH: pelo código (lista do RH), pela matrícula = código, ou pelo nome completo. */
export function buscarRh(rh, cod, nome) {
  if (!rh) return null;
  const direto = rh.porCodigo.get(String(cod)); if (direto) return direto;
  const n = nomeNorm(nome);
  const porNome = rh.porNome?.get(n); if (porNome) return porNome;
  // Matrícula igual ao código só vale se o nome bater (primeiro e último nome): números iguais de pessoas diferentes não se misturam.
  const m = rh.porMatricula?.get(String(cod));
  if (m && m.nome) { const a = n.split(' '), b = nomeNorm(m.nome).split(' '); if (a[0] === b[0] && a.at(-1) === b.at(-1)) return m; }
  else if (m) return m;
  return null;
}

/** Quadro RH da folha (planilha "Quadro": Estab., Localidade, Matrícula, Nome, Admissão, Cargo, Centro de custo).
 *  Quem está no Quadro está ativo. Não traz o código do Datasul: a ligação é pela matrícula ou pelo nome completo. */
export function lerQuadroRh(linhas) {
  const avisos = [];
  const iCab = linhas.findIndex(l => { const n = l.map(norm); return n.includes('matricula') && n.includes('nome'); });
  if (iCab < 0) throw new Error('Quadro RH sem as colunas "Matrícula" e "Nome"');
  const cab = linhas[iCab].map(norm);
  const col = (...nomes) => cab.findIndex(c => nomes.some(n => c === n || c.startsWith(n)));
  const ix = { matricula: col('matricula'), nome: col('nome'), admissao: col('admissao'), cargo: col('cargo'), estab: col('estab'), localidade: col('localidade'), centro: col('centro_custo') };
  const porMatricula = new Map(), porNome = new Map(); let duplicadosNome = 0, total = 0; const matRepetida = new Set();
  for (const l of linhas.slice(iCab + 1)) {
    const g = k => (ix[k] < 0 ? '' : String(l[ix[k]] ?? '').trim());
    const mat = g('matricula').replace(/\.0$/, ''); const nome = g('nome');
    if (!mat || !nome || !/^\d+$/.test(mat)) continue;
    const reg = { ativo: true, matricula: mat, email: null, desligamento: null, supervisor: null, nome, cargo: g('cargo'), estab: g('estab'), localidade: g('localidade'), admissao: dataIso(g('admissao')), centroCusto: g('centro') };
    total++;
    if (porMatricula.has(mat)) matRepetida.add(mat);
    porMatricula.set(mat, reg);
    const k = nomeNorm(nome);
    if (porNome.has(k)) { duplicadosNome++; porNome.set(k, null); } else porNome.set(k, reg);
  }
  for (const [k, v] of porNome) if (v === null) porNome.delete(k);
  for (const m of matRepetida) porMatricula.delete(m); // matrícula repetida (empresas diferentes): só pelo nome
  if (matRepetida.size) avisos.push(`RH: ${matRepetida.size} matrícula(s) aparecem em mais de uma empresa do grupo: essas pessoas são ligadas só pelo nome`);
  if (duplicadosNome) avisos.push(`RH: ${duplicadosNome} nome(s) repetido(s) no Quadro: essas pessoas só são ligadas pela matrícula`);
  avisos.push(`RH: Quadro com ${total} pessoa(s) ativas; sem e-mail (o login Microsoft precisa do e-mail no cadastro)`);
  return { porCodigo: new Map(), porMatricula, porNome, avisos, quadro: true };
}

/** Lê a lista do RH de um arquivo: CSV (lista do RH) ou .xlsx (lista do RH ou Quadro RH da folha). */
export async function lerListaRhArquivo(arquivo) {
  const fs = await import('node:fs');
  if (/\.xlsx$/i.test(arquivo)) {
    const { default: ExcelJS } = await import('exceljs');
    const wb = new ExcelJS.Workbook(); await wb.xlsx.readFile(arquivo);
    const ws = wb.worksheets.find(w => /quadro/i.test(w.name)) ?? wb.worksheets[0];
    const linhas = [];
    ws.eachRow({ includeEmpty: false }, row => linhas.push((row.values ?? []).slice(1).map(v => v == null ? '' : v instanceof Date ? v.toISOString().slice(0, 10) : typeof v === 'object' ? String(v.result ?? v.text ?? '') : String(v))));
    const cab = (linhas.find(l => l.some(c => /matr/i.test(c))) ?? []).map(norm);
    if (cab.includes('codigo') || cab.includes('cod_rep')) return lerListaRh(linhas.map(l => l.map(c => (/[;"\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(';')).join('\n'));
    return lerQuadroRh(linhas);
  }
  return lerListaRh(fs.readFileSync(arquivo, 'utf8'));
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
  const porMatricula = new Map([...porCodigo.values()].filter(v => v.matricula).map(v => [v.matricula, v]));
  return { porCodigo, porMatricula, porNome: new Map(), avisos };
}
