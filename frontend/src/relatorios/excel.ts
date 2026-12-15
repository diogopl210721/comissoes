import { urlImagem } from '../imagem';
import { semFormula } from '../ui/ui';
import { CONFIG } from '../config';
// Relatórios em Excel com identidade Consigaz: logo, cabeçalho, formatos de moeda,
// totais por fórmula, filtros e painéis congelados.
import logoUrl_ from '../assets/logo-consigaz.png';
const logoUrl = urlImagem(logoUrl_);

export type TipoCol = 'txt' | 'brl' | 'num' | 'kg' | 'pct' | 'data' | 'int';
export interface Coluna { h: string; tipo?: TipoCol; w?: number; total?: boolean }
export interface Aba { nome: string; titulo: string; subtitulo?: string; colunas: Coluna[]; linhas: (string | number | null)[][]; nota?: string; destaques?: { rotulo: string; valor: string }[] }

const AZUL = 'FF003E88', AZUL_CLARO = 'FFEEF4FB', CINZA = 'FFF8FAFC', BORDA = 'FFE2E8F0', TEXTO = 'FF0F172A', SUAVE = 'FF64748B', VERMELHO = 'FFEE1B24';
const FMT: Record<TipoCol, string> = {
  txt: '@', brl: '"R$" #,##0.00;[Red]-"R$" #,##0.00;"–"', num: '#,##0.00', kg: '#,##0" kg";-#,##0" kg";"–"', pct: '0.0%', data: 'dd/mm/yyyy', int: '#,##0',
};
const col = (n: number) => { let s = ''; n++; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };

export async function gerarExcel(arquivo: string, abas: Aba[], meta: { geradoPor: string; periodo: string; rotulo?: string }) {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Consigaz Comissões'; wb.created = new Date();
  // No build o logo vem embutido (data URI); no modo dev é uma URL e precisa ser lido antes.
  let logoB64 = logoUrl.startsWith('data:') ? logoUrl.split(',')[1] ?? '' : '';
  if (!logoB64) {
    const bytes = new Uint8Array(await (await fetch(logoUrl)).arrayBuffer());
    let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    logoB64 = btoa(bin);
  }
  const logoId = wb.addImage({ base64: logoB64, extension: 'png' });

  for (const a of abas) {
    const ws = wb.addWorksheet(a.nome.slice(0, 31), { pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 } });
    const n = a.colunas.length;
    ws.columns = a.colunas.map(c => ({ width: c.w ?? (c.tipo === 'txt' || !c.tipo ? 26 : 16) }));
    const largura = Math.max(n, 6);
    const preenche = (r: number, argb: string) => { for (let c = 1; c <= largura; c++) ws.getCell(r, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb } }; };
    // Faixa azul da marca, logo e identificação do relatório
    preenche(1, AZUL); ws.getRow(1).height = 6;
    ws.getRow(2).height = 44;
    ws.addImage(logoId, { tl: { col: 0.12, row: 1.28 }, ext: { width: 176, height: 28 } });
    const meio = Math.max(3, Math.ceil(n / 2) + 1);
    ws.mergeCells(2, meio, 2, largura);
    const id = ws.getCell(2, meio);
    id.value = { richText: [
      { text: (meta.rotulo ?? 'RELATÓRIO GERENCIAL') + '\n', font: { name: 'Arial', size: 8, bold: true, color: { argb: VERMELHO } } },
      { text: meta.periodo, font: { name: 'Arial', size: 10, bold: true, color: { argb: AZUL } } },
    ] } as any;
    id.alignment = { horizontal: 'right', vertical: 'middle', wrapText: true };
    ws.getRow(3).height = 26; ws.getRow(4).height = 16; ws.getRow(5).height = 14; ws.getRow(6).height = 6;
    ws.mergeCells(3, 1, 3, largura);
    const t = ws.getCell(3, 1); t.value = a.titulo; t.font = { name: 'Arial', size: 16, bold: true, color: { argb: AZUL } }; t.alignment = { vertical: 'bottom', indent: 1 };
    ws.mergeCells(4, 1, 4, largura);
    const s = ws.getCell(4, 1); s.value = a.subtitulo ?? meta.periodo; s.font = { name: 'Arial', size: 10, color: { argb: SUAVE } }; s.alignment = { indent: 1 };
    ws.mergeCells(5, 1, 5, largura);
    const g = ws.getCell(5, 1); g.value = `Gerado em ${new Date().toLocaleString('pt-BR')} por ${meta.geradoPor}${CONFIG.fonte === 'api' ? '' : ' · ambiente de simulação, dados fictícios'}`; g.font = { name: 'Arial', size: 8, italic: true, color: { argb: SUAVE } }; g.alignment = { indent: 1 };
    for (let c = 1; c <= largura; c++) ws.getCell(6, c).border = { bottom: { style: 'medium', color: { argb: VERMELHO } } };
    // Destaques (KPIs) em cartões que ocupam grupos de colunas
    let linhaCab = 8;
    if (a.destaques?.length) {
      const k = Math.min(a.destaques.length, n);
      ws.getRow(7).height = 8; ws.getRow(8).height = 16; ws.getRow(9).height = 26; ws.getRow(10).height = 10;
      let c0 = 1;
      a.destaques.slice(0, k).forEach((d, i) => {
        const span = Math.floor(n / k) + (i < n % k ? 1 : 0), c1 = c0 + span - 1;
        if (c1 > c0) { ws.mergeCells(8, c0, 8, c1); ws.mergeCells(9, c0, 9, c1); }
        const r1 = ws.getCell(8, c0), r2 = ws.getCell(9, c0);
        r1.value = d.rotulo.toUpperCase(); r1.font = { name: 'Arial', size: 7, bold: true, color: { argb: SUAVE } };
        r2.value = d.valor; r2.font = { name: 'Arial', size: 14, bold: true, color: { argb: AZUL } };
        for (let c = c0; c <= c1; c++) for (const r of [8, 9]) {
          const cell = ws.getCell(r, c);
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: AZUL_CLARO } };
          cell.border = { left: c === c0 ? { style: 'thick', color: { argb: AZUL } } : undefined, right: c === c1 ? { style: 'medium', color: { argb: 'FFFFFFFF' } } : undefined };
        }
        r1.alignment = { indent: 1, vertical: 'bottom' }; r2.alignment = { indent: 1, vertical: 'middle' };
        c0 = c1 + 1;
      });
      linhaCab = 11;
    }
    ws.views = [{ state: 'frozen', ySplit: linhaCab, showGridLines: false }];
    // Cabeçalho da tabela
    const cab = ws.getRow(linhaCab);
    cab.height = 22;
    a.colunas.forEach((c, i) => {
      const cell = cab.getCell(i + 1);
      cell.value = c.h;
      cell.font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: AZUL } };
      cell.alignment = { vertical: 'middle', horizontal: c.tipo && c.tipo !== 'txt' ? 'right' : 'left', indent: 1, wrapText: true };
    });
    // Linhas
    a.linhas.forEach((l, k) => {
      const row = ws.getRow(linhaCab + 1 + k);
      row.height = 18;
      l.forEach((v, i) => {
        const c = a.colunas[i]; const cell = row.getCell(i + 1);
        cell.value = c?.tipo === 'data' && typeof v === 'string' ? (v ? new Date(v + 'T12:00:00') : null) : (v === '' ? null : typeof v === 'string' ? semFormula(v) : (v as any));
        cell.numFmt = FMT[c?.tipo ?? 'txt'];
        cell.font = { name: 'Arial', size: 9, color: { argb: TEXTO } };
        cell.alignment = { vertical: 'middle', horizontal: c?.tipo && c.tipo !== 'txt' ? 'right' : 'left', indent: 1 };
        cell.border = { bottom: { style: 'hair', color: { argb: BORDA } } };
        if (k % 2 === 1) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CINZA } };
      });
    });
    const ult = linhaCab + a.linhas.length;
    // Totais com fórmula
    if (a.colunas.some(c => c.total) && a.linhas.length) {
      const tr = ws.getRow(ult + 1); tr.height = 22;
      a.colunas.forEach((c, i) => {
        const cell = tr.getCell(i + 1);
        if (i === 0) cell.value = 'Total';
        else if (c.total) cell.value = { formula: `SUBTOTAL(9,${col(i)}${linhaCab + 1}:${col(i)}${ult})` } as any;
        cell.numFmt = FMT[c.tipo ?? 'txt'];
        cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: AZUL } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: AZUL_CLARO } };
        cell.border = { top: { style: 'thin', color: { argb: AZUL } } };
        cell.alignment = { vertical: 'middle', horizontal: c.tipo && c.tipo !== 'txt' ? 'right' : 'left', indent: 1 };
      });
    }
    if (a.linhas.length) ws.autoFilter = { from: { row: linhaCab, column: 1 }, to: { row: ult, column: n } };
    if (a.nota) {
      const r = ult + (a.colunas.some(c => c.total) ? 3 : 2);
      ws.mergeCells(r, 1, r, n);
      const c = ws.getCell(r, 1); c.value = a.nota; c.font = { name: 'Arial', size: 8, italic: true, color: { argb: SUAVE } }; c.alignment = { wrapText: true };
      ws.getRow(r).height = 30;
      ws.getCell(r, 1).alignment = { wrapText: true, vertical: 'top', indent: 1 };
    }
    ws.pageSetup.printTitlesRow = `${linhaCab}:${linhaCab}`;
    ws.pageSetup.margins = { left: 0.4, right: 0.4, top: 0.5, bottom: 0.6, header: 0.2, footer: 0.3 };
    ws.headerFooter.oddFooter = `&L&8Consigaz Comissões${CONFIG.fonte === 'api' ? '' : ' · simulação'}&R&8Página &P de &N`;
  }
  const buf = await wb.xlsx.writeBuffer();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  a.download = arquivo; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
