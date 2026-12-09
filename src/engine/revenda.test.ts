import { describe, it, expect } from 'vitest';
import { calcInterno, calcConsultor, calcSupervisor, aplicarDSR, distribuirMeta, faixaDaBase, lucroBrutoP13, lucroBrutoInd, comissaoVasilhameP13Vendedor, apurarVolumes } from './revenda';
import { gerarVendasRevenda } from '../sim/seedRevenda';

describe('Revenda · apuração do ESFT0015', () => {
  const linha = (o: Partial<Parameters<typeof apurarVolumes>[0][0]>) => ({ competencia: '2026-10', codEstabel: 'CAN', codCliente: '1', codRep: '7', codRep2: '9', codCanal: '902', item: 'GC0013', quantidade: 10, valor: 0, ...o });
  it('item em caixa mista, canal 902 = padronizada e 903 = não padronizada', () => {
    const r = apurarVolumes([linha({ item: 'gc0013' }), linha({ codCanal: '903', quantidade: 4 })]);
    expect(r.base.P13).toBe(14);
    expect(r.porRep2['9'].P13).toEqual({ pad: 10, nao: 4 });
  });
  it('vasilhame (908) fica fora do volume da base e dos consultores', () => {
    const r = apurarVolumes([linha({ codCanal: '908', item: 'PI0008', quantidade: 50 })]);
    expect(r.vasilhame.P13).toBe(50); expect(r.base.P13).toBeUndefined(); expect(r.porRep2).toEqual({});
  });
  it('não classifica por palpite: item, canal ou Representante 2 desconhecidos', () => {
    const r = apurarVolumes([linha({ item: 'XX999', quantidade: 3 }), linha({ codCanal: '999', quantidade: 5 }), linha({ codRep2: undefined, quantidade: 7 })]);
    expect(r.semClassificacao).toEqual({ itens: { XX999: 3 }, canais: { '999': 5 }, semRep2: 7 });
    expect(r.porRep2).toEqual({});
  });
  it('seed fictício é determinístico e fecha os totais da base', () => {
    const a = gerarVendasRevenda(), b = gerarVendasRevenda();
    expect(a).toEqual(b);
    const r = apurarVolumes(a);
    expect(r.base).toEqual({ P13: 80000, P20: 1400, P45: 2000 });
    expect(r.porRep2['91001'].P13).toEqual({ pad: 12000, nao: 10000 });
    expect(r.porRep2['91002'].P45).toEqual({ pad: 900, nao: 440 });
  });
});

// Caso real: base Canoas, outubro/2026 (documento "Processo de Comissão – Revenda Canoas", 09/12/2026)
describe('Revenda · Canoas out/2026', () => {
  it('vendedor interno: R$ 1.115,33 sem DSR e R$ 1.454,72 com DSR de 30,43%', () => {
    const r = calcInterno({
      volumeBase: { P13: 79212, P20: 1369, P45: 1979 }, metaBaseP13: 89642, metaBaseIndKg: 91790,
      vasilhame: { p13: 444.4, p20p45: 71.6 }, padronizacoes: { direto: 0, terceiro: 0 },
    });
    expect(r.categorias['Comissão por unidade']).toBe(449.33);
    expect(r.categorias['Bônus de meta P13']).toBe(0);
    expect(r.categorias['Bônus de meta Industrial']).toBe(150);
    expect(r.kgInd).toBe(116435);
    expect(r.totalSemDSR).toBe(1115.33);
    expect(aplicarDSR(r.totalSemDSR, 0.3043).total).toBe(1454.72);
  });
  it('supervisor: R$ 4.531,00 sem DSR, DSR R$ 1.378,78, total R$ 5.909,78', () => {
    const r = calcSupervisor({
      faixa: 1, metaVolP13: 89642, realVolP13: 79212, metaVolIndKg: 91790, realVolIndKg: 116435,
      metaLbP13: 1794632.84, realLbP13: 1575526.68, metaLbInd: 184497.9, realLbInd: 199103.85,
      vasilhame: 509, planoExpansao: 0, gasbom: 0,
    });
    expect(r.categorias['Volume P13']).toBe(896);
    expect(r.categorias['Volume Industrial']).toBe(1230);
    expect(r.categorias['Lucro bruto P13']).toBe(896);
    expect(r.categorias['Lucro bruto Industrial']).toBe(1000);
    expect(r.totalSemDSR).toBe(4531);
    const d = aplicarDSR(r.totalSemDSR, 0.3043);
    expect(d.dsr).toBe(1378.78);
    expect(d.total).toBe(5909.78);
  });
  it('base fica na Faixa 1 e lucro bruto usa 13 kg por botijão', () => {
    expect(faixaDaBase(90000, 92000)).toBe(1);
    expect(faixaDaBase(190000, 210000)).toBe(2);
    expect(lucroBrutoP13(1000, 1.5)).toBe(19500);
    expect(lucroBrutoInd(1000, 2)).toBe(2000);
  });
});

describe('Revenda · regras', () => {
  it('meta superada é por produto, somando lojas padronizadas e não padronizadas', () => {
    const r = calcConsultor({
      volume: { P13: { pad: 1000, nao: 1000 } }, meta: { P13: 2000 }, expansoes: [], nnLojas: 0,
    });
    expect(r.superada.P13).toBe(true);
    expect(r.totalSemDSR).toBe(99); // 1000×0,062 + 1000×0,037
  });
  it('P2 e P5 pagam como P13 para o consultor', () => {
    const r = calcConsultor({ volume: { P2: { pad: 0, nao: 100 }, P13: { pad: 0, nao: 100 } }, meta: { P13: 1000 }, expansoes: [], nnLojas: 0 });
    expect(r.totalSemDSR).toBe(6.6);
  });
  it('expansão: classe III+ R$ 1.700, classes I e II R$ 800, N.N R$ 1.000 por loja', () => {
    const r = calcConsultor({ volume: {}, meta: {}, expansoes: [{ classe: 'III+' }, { classe: 'II' }], nnLojas: 2 });
    expect(r.totalSemDSR).toBe(4500);
  });
  it('distribui a meta da base em inteiros fechando a soma', () => {
    const m = distribuirMeta(89642, [0.3, 0.4, 0.3]);
    expect(m.reduce((a, b) => a + b, 0)).toBe(89642);
  });
  it('vasilhame P13 do vendedor por faixa de preço', () => {
    expect(comissaoVasilhameP13Vendedor(119)).toBe(0.2);
    expect(comissaoVasilhameP13Vendedor(124.99)).toBe(0.4);
    expect(comissaoVasilhameP13Vendedor(129.99)).toBe(0.7);
    expect(comissaoVasilhameP13Vendedor(130)).toBe(1);
  });
});
