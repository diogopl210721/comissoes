import { describe, it, expect } from 'vitest';
import { calcLicitacao, aplicarDSR, kgCilindros, montarEntradaLic, type EntradaLic, type PapelLic } from './licitacao';

// Fechamento de novembro/2026 (clientes e valores da planilha; dados de contrato, sem nomes de pessoas).
const base = (papel: PapelLic): EntradaLic => ({
  papel, tabela: 25, objetivoKg: 10000,
  novosGranel: [{ cliente: 'Novo A', preco: 5.36, tanques: { b190: 0, b500: 0, b1000: 2 } }].map(x => ({ ...x, tanques: { b190: 2 } })),
  renovGranel: [{ cliente: 'Renov A', preco: 4.7, tanques: { b190: 16 } }],
  renovCilindros: [{ cliente: 'Renov B', preco: 9.17, vigenciaMeses: 12, p45: 640 }],
  dispensasGranel: [{ cliente: 'Disp A', preco: 5.04, tanques: { b4000: 1 } }],
  dispensasCilindros: [{ cliente: 'Disp B', preco: 10, p20: 4 }],
  pecas: [{ cliente: 'Peças A', valor: 5100 }],
});

describe('Licitações · novembro/2026', () => {
  it('Analista', () => {
    const r = calcLicitacao(base('analista'));
    expect(r.categorias['Clientes novos']).toBeCloseTo(40.736, 3);
    expect(r.categorias['Clientes renovação']).toBeCloseTo(296.85, 3);
    expect(r.categorias['Clientes dispensas']).toBeCloseTo(101.8, 3);
    expect(r.categorias['Peças e serviços']).toBeCloseTo(102, 3);
    expect(r.totalSemDSR).toBeCloseTo(541.386, 3);
    expect(aplicarDSR(r.totalSemDSR, 0.1923).total).toBeCloseTo(645.4945, 1);
    expect(r.atingido).toBeCloseTo(0.038, 3);
  });
  it('Assistente (fator 15% sobre novos e renovação)', () => {
    const r = calcLicitacao(base('assistente'));
    expect(r.categorias['Clientes novos']).toBeCloseTo(12.2208, 3);
    expect(r.categorias['Clientes renovação']).toBeCloseTo(89.055, 3);
    expect(r.categorias['Clientes dispensas']).toBeCloseTo(32.576, 3);
    expect(r.categorias['Peças e serviços']).toBeCloseTo(76.5, 3);
    expect(r.totalSemDSR).toBeCloseTo(210.3518, 3);
    expect(aplicarDSR(r.totalSemDSR, 0.1923).total).toBeCloseTo(250.80245, 1);
  });
  it('Supervisora', () => {
    const e = base('supervisora');
    e.renovGranel = [{ cliente: 'Renov A', preco: 4.7, tanques: { b190: 16 } }, { cliente: 'Renov C', preco: 5.09, tanques: { b190: 6 } }];
    const r = calcLicitacao(e);
    expect(r.categorias['Clientes novos']).toBeCloseTo(48.8832, 3);
    expect(r.categorias['Clientes renovação']).toBeCloseTo(460.6668, 3);
    expect(r.categorias['Clientes dispensas']).toBeCloseTo(122.16, 3);
    expect(r.totalSemDSR).toBeCloseTo(733.71, 3);
    expect(aplicarDSR(r.totalSemDSR, 0.19233).total).toBeCloseTo(874.8244, 1);
  });
});

describe('Licitações · linhas do banco', () => {
  it('monta a entrada e reproduz o resultado da Analista', () => {
    const { entrada, ignoradas } = montarEntradaLic('analista', { tabela: 25, objetivoKg: 10000 }, [
      { bloco: 'novo', cliente: 'N', tipo: 'granel', preco: 5.36, tanques: { b190: 2 } },
      { bloco: 'renovacao', cliente: 'R', tipo: 'granel', preco: 4.7, tanques: { b190: 16 } },
      { bloco: 'renovacao', cliente: 'R2', tipo: 'cilindros', preco: 9.17, vigenciaMeses: 12, p45: 640 },
      { bloco: 'dispensa', cliente: 'D', tipo: 'granel', preco: 5.04, tanques: { b4000: 1 } },
      { bloco: 'dispensa', cliente: 'D2', tipo: 'cilindros', preco: 10, p20: 4 },
      { bloco: 'pecas', cliente: 'P', valor: 5100 },
      { bloco: 'xyz', cliente: 'Z' },
    ]);
    expect(ignoradas).toEqual(['xyz/Z']);
    expect(calcLicitacao(entrada).totalSemDSR).toBeCloseTo(541.386, 3);
  });
});

describe('Licitações · regras', () => {
  it('preço abaixo de 55% da Tabela cai na faixa baixa', () => {
    const r = calcLicitacao({ papel: 'analista', tabela: 25, objetivoKg: 1, novosGranel: [{ cliente: 'X', preco: 13.74, tanques: { b1000: 1 } }, { cliente: 'Y', preco: 13.75, tanques: { b1000: 1 } }] });
    expect(r.categorias['Clientes novos']).toBeCloseTo(1000 * 13.74 * 0.02 + 1000 * 13.75 * 0.04, 2);
  });
  it('reajuste = (majorado − anterior) × consumo restante × %', () => {
    const r = calcLicitacao({ papel: 'analista', tabela: 25, objetivoKg: 1, reajustes: [{ cliente: 'R', precoAnterior: 5, precoMajorado: 5.5, consumoRestanteKg: 2000 }] });
    expect(r.categorias['Ação de reajustes']).toBeCloseTo(0.5 * 2000 * 0.05, 6);
  });
  it('cilindro sem vigência não é calculado e fica nos passos', () => {
    expect(kgCilindros({ cliente: 'C', preco: 1, p45: 10 }, true)).toBeNull();
    const r = calcLicitacao({ papel: 'analista', tabela: 25, objetivoKg: 1, renovCilindros: [{ cliente: 'C', preco: 9, p45: 10 }] });
    expect(r.totalSemDSR).toBe(0);
    expect(r.passos.join(' ')).toContain('sem vigência');
  });
});

