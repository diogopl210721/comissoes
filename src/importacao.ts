// Importação manual (contingência e meses antigos · especificação §3.2):
// o ADM envia um CSV ou Excel no formato do contrato de dados; a plataforma confere as colunas e carrega.
import type { Dataset } from './engine/types';

type Linha = Record<string, string>;
const b = (v?: string) => ['1', 'sim', 's', 'true', 'verdadeiro', 'x'].includes((v ?? '').trim().toLowerCase());
const n = (v?: string) => { const t = (v ?? '').trim(); if (!t) return 0; return Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t); };
const d = (v?: string) => { const t = (v ?? '').trim(); if (!t) return null; const m = t.match(/^(\d{2})\/(\d{2})\/(\d{4})/); return m ? `${m[3]}-${m[2]}-${m[1]}` : t.slice(0, 10); };
const s = (v?: string) => { const t = (v ?? '').trim(); return t || null; };

export interface DefImport {
  id: 'captacoes' | 'ordens_servico' | 'ocorrencias' | 'oportunidades_pecas' | 'acordos' | 'contas';
  nome: string; origem: string; obrigatorias: string[]; opcionais: string[]; exemplo: string[];
  campo: keyof Dataset; chave: string; mapear: (r: Linha) => any;
}

export const IMPORTACOES: DefImport[] = [
  { id: 'captacoes', nome: 'Captações (Matriz de clientes captados)', origem: 'Salesforce', campo: 'captacoes', chave: 'id',
    obrigatorias: ['id', 'conta_id', 'vendedor_salesforce', 'recipiente', 'quantidade', 'consumo_kg_mes', 'contrato_meses', 'nova_captacao', 'assinado', 'criado_em'],
    opcionais: ['nf_numero', 'nf_data', 'data_assinatura'],
    exemplo: ['006CAP0001', '001CLI0001', 'SF-2311', 'B190', '2', '450', '36', '1', '1', '2026-11-12', '185522', '2026-11-18', '2026-11-19'],
    mapear: r => ({ id: s(r.id), contaId: s(r.conta_id), vendedorSF: s(r.vendedor_salesforce), recipiente: s(r.recipiente), qtd: n(r.quantidade), consumo: n(r.consumo_kg_mes), contratoMeses: n(r.contrato_meses), nf: s(r.nf_numero), dataNf: d(r.nf_data), assinado: b(r.assinado), dataAssinatura: d(r.data_assinatura), novaCaptacao: b(r.nova_captacao), criadoEm: d(r.criado_em), sync: true }) },
  { id: 'ordens_servico', nome: 'Ordens de serviço (ESOS0301)', origem: 'TOTVS', campo: 'os', chave: 'nr',
    obrigatorias: ['numero', 'codigo_cliente', 'motivo', 'situacao', 'item', 'quantidade', 'codigo_representante'],
    opcionais: ['data_conclusao', 'recipiente'],
    exemplo: ['771204', '30215', '46', 'Atendida', 'Tanque B190 – Entrega de Ativos', '2', '4102', '2026-11-21', 'B190'],
    mapear: r => ({ nr: s(r.numero), codCliente: s(r.codigo_cliente), motivo: n(r.motivo), situacao: s(r.situacao), dtConclusao: d(r.data_conclusao), item: s(r.item), recipiente: s(r.recipiente), qt: n(r.quantidade), codRepres: s(r.codigo_representante), sync: true }) },
  { id: 'acordos', nome: 'Acordos comerciais (ESOS0306)', origem: 'TOTVS', campo: 'acordos', chave: 'nr',
    obrigatorias: ['numero', 'codigo_cliente', 'situacao', 'valor_servico', 'codigo_representante'],
    opcionais: ['data_conclusao', 'parcelas', 'desconto_pct', 'os_numero'],
    exemplo: ['AC70012', '30215', 'Atendida', '1250,00', '4102', '2026-11-14', '', '', ''],
    mapear: r => ({ nr: s(r.numero), codCliente: s(r.codigo_cliente), situacao: s(r.situacao), dtConclusao: d(r.data_conclusao), valor: n(r.valor_servico), codRepres: s(r.codigo_representante), parcelas: r.parcelas?.trim() ? n(r.parcelas) : undefined, desconto: r.desconto_pct?.trim() ? n(r.desconto_pct) : undefined, osRef: s(r.os_numero), sync: true }) },
  { id: 'oportunidades_pecas', nome: 'Peças e serviços vendidos', origem: 'Salesforce', campo: 'oportunidades', chave: 'id',
    obrigatorias: ['id', 'conta_id', 'vendedor_salesforce', 'descricao', 'valor', 'desconto_pct', 'parcelas', 'proposta', 'data_fechamento'],
    opcionais: ['os_numero'],
    exemplo: ['006PEC0001', '001CLI0001', 'SF-2311', 'Troca de regulador', '1664,40', '0', '3', 'PR-2026-0912', '2026-11-16', '771300'],
    mapear: r => ({ id: s(r.id), contaId: s(r.conta_id), ownerSF: s(r.vendedor_salesforce), tipo: 'pecas', descricao: s(r.descricao), valor: n(r.valor), desconto: n(r.desconto_pct), parcelas: n(r.parcelas), proposta: s(r.proposta), fechamento: d(r.data_fechamento), osRef: s(r.os_numero), sync: true }) },
  { id: 'ocorrencias', nome: 'Ocorrências (transferidos e Pós-Vendas)', origem: 'Salesforce', campo: 'ocorrencias', chave: 'id',
    obrigatorias: ['id', 'numero', 'conta_id', 'proprietario_salesforce', 'tipo', 'abertura', 'no_prazo'],
    opcionais: ['conclusao', 'recipiente', 'quantidade', 'base_kg', 'preco_kg', 'valor', 'consumo_kg_mes', 'cliente_original'],
    exemplo: ['500OC0001', '00184521', '001CLI0001', 'SF-2311', 'transferencia', '2026-11-03', '1', '2026-11-17', 'P45', '4', '', '', '', '', ''],
    mapear: r => ({ id: s(r.id), numero: s(r.numero), contaId: s(r.conta_id), ownerSF: s(r.proprietario_salesforce), tipo: s(r.tipo), abertura: d(r.abertura), conclusao: d(r.conclusao), noPrazo: b(r.no_prazo), recipiente: s(r.recipiente), qtd: r.quantidade?.trim() ? n(r.quantidade) : undefined, baseKg: r.base_kg?.trim() ? n(r.base_kg) : undefined, precoKg: r.preco_kg?.trim() ? n(r.preco_kg) : undefined, valor: r.valor?.trim() ? n(r.valor) : undefined, consumoKgMes: r.consumo_kg_mes?.trim() ? n(r.consumo_kg_mes) : undefined, clienteOriginal: s(r.cliente_original), sync: true }) },
  { id: 'contas', nome: 'Clientes (contas)', origem: 'Salesforce', campo: 'contas', chave: 'id',
    obrigatorias: ['id', 'nome', 'documento', 'segmento', 'endereco', 'cep', 'cidade', 'base_id'],
    opcionais: ['codigo_cliente_totvs', 'tipo_registro'],
    exemplo: ['001CLI0001', 'Condomínio Residencial Mirante Sul', '12345678000190', 'Condomínio', 'Rua das Araucárias, 120', '83705-000', 'Araucária', 'ara', '30215', 'Coletivo'],
    mapear: r => ({ id: s(r.id), nome: s(r.nome), documento: s(r.documento), segmento: s(r.segmento), endereco: s(r.endereco), cep: s(r.cep), cidade: s(r.cidade), baseId: s(r.base_id), codTotvs: s(r.codigo_cliente_totvs), tipoRegistro: s(r.tipo_registro) ?? undefined }) },
];

const normCol = (h: string) => h.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

function lerCSV(texto: string): string[][] {
  const t = texto.replace(/^﻿/, '');
  const sep = (t.split('\n')[0].match(/;/g)?.length ?? 0) >= (t.split('\n')[0].match(/,/g)?.length ?? 0) ? ';' : ',';
  const out: string[][] = []; let lin: string[] = [], cel = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"' && t[i + 1] === '"') { cel += '"'; i++; } else if (c === '"') q = false; else cel += c; }
    else if (c === '"') q = true;
    else if (c === sep) { lin.push(cel); cel = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; lin.push(cel); if (lin.some(x => x.trim())) out.push(lin); lin = []; cel = ''; }
    else cel += c;
  }
  lin.push(cel); if (lin.some(x => x.trim())) out.push(lin);
  return out;
}

async function lerExcel(buf: ArrayBuffer): Promise<string[][]> {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf);
  const ws = wb.worksheets[0]; const out: string[][] = [];
  ws.eachRow({ includeEmpty: false }, row => {
    const vals = (row.values as any[]).slice(1).map(v => v == null ? '' : v instanceof Date ? v.toISOString().slice(0, 10) : typeof v === 'object' && 'text' in v ? String(v.text) : typeof v === 'object' && 'result' in v ? String(v.result) : String(v));
    out.push(vals);
  });
  return out;
}

export interface ResultadoLeitura { ok: boolean; faltando: string[]; registros: any[]; erros: string[]; colunas: string[] }

export async function lerArquivo(arq: File, def: DefImport): Promise<ResultadoLeitura> {
  const tab = /\.xlsx$/i.test(arq.name) ? await lerExcel(await arq.arrayBuffer()) : lerCSV(await arq.text());
  if (!tab.length) return { ok: false, faltando: [], registros: [], erros: ['Arquivo vazio'], colunas: [] };
  const cab = tab[0].map(normCol);
  const faltando = def.obrigatorias.filter(c => !cab.includes(c));
  if (faltando.length) return { ok: false, faltando, registros: [], erros: [], colunas: cab };
  const erros: string[] = []; const registros: any[] = [];
  tab.slice(1).forEach((l, i) => {
    const r: Linha = {}; cab.forEach((c, j) => { r[c] = l[j] ?? ''; });
    const vazio = def.obrigatorias.filter(c => !(r[c] ?? '').trim());
    if (vazio.length) { erros.push(`Linha ${i + 2}: falta ${vazio.join(', ')}`); return; }
    registros.push(def.mapear(r));
  });
  return { ok: true, faltando: [], registros, erros, colunas: cab };
}

export function modeloCSV(def: DefImport) {
  const cols = [...def.obrigatorias, ...def.opcionais];
  return '﻿' + cols.join(';') + '\n' + def.exemplo.slice(0, cols.length).join(';') + '\n';
}

/** Aplica os registros ao conjunto de dados: substitui pela chave (atualiza) ou acrescenta. */
export function aplicarImportacao(ds: Dataset, campo: keyof Dataset, chave: string, registros: any[]): Dataset {
  const atual = ((ds as any)[campo] ?? []) as any[];
  const porChave = new Map(atual.map(x => [x[chave], x]));
  for (const r of registros) porChave.set(r[chave], { ...(porChave.get(r[chave]) ?? {}), ...r });
  return { ...ds, [campo]: [...porChave.values()] };
}
