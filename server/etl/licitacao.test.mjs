import { describe, it, expect } from 'vitest';
import ExcelJS from 'exceljs';
import { lerPlanilhaLicitacao, limpezaLicitacao } from './licitacao.mjs';

// Planilha mínima no mesmo desenho do modelo (cabeçalho de bloco em duas linhas, mescladas).
function planilha() {
  const ws = new ExcelJS.Workbook().addWorksheet('Analista');
  ws.getCell('C4').value = new Date(Date.UTC(2026, 10, 1)); ws.getCell('C6').value = 25; ws.getCell('C9').value = 10000;
  const cab = (r, titulo, tipo, cols) => {
    ws.getCell(r, 2).value = 'CÓDIGO'; ws.getCell(r, 3).value = titulo; ws.getCell(r, 6).value = tipo;
    ws.getCell(r + 1, 2).value = 'CÓDIGO'; ws.getCell(r + 1, 3).value = titulo; cols.forEach((c, i) => { ws.getCell(r + 1, 6 + i).value = c; });
    ws.mergeCells(r, 6, r, 10);
  };
  cab(14, 'Clientes Novos GRANEL', 'Tanques Instalados', ['B190', 'B500', 'B 1000', 'B 2000', 'B 4000']);
  Object.entries({ 2: 123, 3: 'Cliente N', 5: 5.36, 6: 2 }).forEach(([c, v]) => { ws.getCell(16, +c).value = v; });
  cab(29, 'Clientes Renovação Aditamentos', 'Cilindros', ['P20', 'P45', 'P90', 'P13', 'Vigência']);
  Object.entries({ 2: 456, 3: 'Cliente R', 5: 9.17, 7: 640, 10: 12 }).forEach(([c, v]) => { ws.getCell(31, +c).value = v; });
  cab(40, 'Clientes Renovação Aditamentos', 'Cilindros', ['P20', 'P45', 'P90', 'P13', 'Vigência']);
  Object.entries({ 2: 789, 3: 'Cliente sem vigência', 5: 9, 7: 10 }).forEach(([c, v]) => { ws.getCell(42, +c).value = v; });
  ws.getCell(50, 3).value = 'Assinatura Supervisor';
  return ws;
}

describe('ETL Licitações · planilha de comissões', () => {
  it('lê mês, Tabela, objetivo e contratos, sem nomes de pessoas', () => {
    const r = lerPlanilhaLicitacao(planilha());
    expect(r.mes).toEqual({ competencia: '2026-11', tabela: 25, objetivo_kg: 10000 });
    expect(r.contratos).toHaveLength(3);
    expect(r.contratos[0]).toMatchObject({ bloco: 'novo', tipo: 'granel', seq: 1, cod_cliente: '123', preco: 5.36, b190: 2 });
    expect(r.contratos[1]).toMatchObject({ bloco: 'renovacao', tipo: 'cilindros', p45: 640, vigencia_meses: 12 });
  });
  it('avisa cilindros sem vigência e ignora a linha de assinatura', () => {
    const r = lerPlanilhaLicitacao(planilha());
    expect(r.avisos.join(' ')).toContain('sem vigência');
    expect(r.contratos.some(c => /assinatura/i.test(c.cliente))).toBe(false);
  });
  it('limpeza do mês só aceita o formato AAAA-MM', () => {
    expect(limpezaLicitacao("2026-11'; drop table x;--").ms).toBe("DELETE FROM entrada.licitacao_contratos WHERE competencia = '2026-11--'");
  });
});
