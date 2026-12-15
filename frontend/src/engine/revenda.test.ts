import { describe, it, expect } from 'vitest';
import { calcInterno, calcConsultor, calcSupervisor, aplicarDSR, distribuirMeta, faixaDaBase, lucroBrutoP13, lucroBrutoInd, comissaoVasilhameP13Vendedor, apurarVolumes } from './revenda';
import { montarDadosRevenda as mdr2, clientesSemRep2, equipeRevendaBase, origemDaPessoa } from './revenda';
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

// ---------- material de 09/12/2026: planilha do supervisor (Tiago, out/2026) e processo de Canoas ----------
import { apurarRevendaMes, faixasDaBase, vasilhameSupervisor, montarDadosRevenda, dsrDaBase, mesSeguinte, type DadosRevendaMes } from './revenda';
import { dadosRevendaDemo } from '../sim/seedRevenda';

describe('Revenda · vasilhame', () => {
  const linha = (o: Partial<Parameters<typeof apurarVolumes>[0][0]>) => ({ competencia: '2026-10', codEstabel: 'CAN', codCliente: '1', codRep: '7', codRep2: '9', codCanal: '902', item: 'GC0013', quantidade: 10, valor: 0, ...o });
  it('P0013.000 é cilindro vazio de P13 (planilha de vasilhame) e item de cilindro é vasilhame em qualquer canal', () => {
    const r = apurarVolumes([linha({ item: 'P0013.000 ', codCanal: '903', quantidade: 150, valor: 14788.8 })]);
    expect(r.vasilhame.P13).toBe(150); expect(r.base.P13).toBeUndefined();
    expect(r.vasilhameLinhas[0].precoUnit).toBeCloseTo(98.592, 3);
  });
  it('supervisor: tabela por faixa de preço da nota (P13 abaixo de R$ 120 = R$ 0,20; P45 até R$ 420 = R$ 1,20)', () => {
    const v = vasilhameSupervisor([
      { codRep: '1', codCliente: 'a', produto: 'P13', quantidade: 150, precoUnit: 98.59 },
      { codRep: '1', codCliente: 'b', produto: 'P45', quantidade: 100, precoUnit: 338.03 },
      { codRep: '1', codCliente: 'c', produto: 'P13', quantidade: 10, precoUnit: null },
    ]);
    expect(v.total).toBe(150); // 150 × 0,20 + 100 × 1,20
    expect(v.semPreco).toBe(10);
  });
});

describe('Revenda · faixa por indicador (planilha do supervisor)', () => {
  it('P13 e Industrial escolhem a faixa cada um pelo seu volume', () => {
    expect(faixasDaBase(79212, 116435)).toEqual({ p13: 1, ind: 1 });      // Canoas
    expect(faixasDaBase(190000, 150000)).toEqual({ p13: 2, ind: 1 });
    expect(faixasDaBase(180000, 200000)).toEqual({ p13: 1, ind: 1 });     // "até" = inclusive
  });
  it('Tiago (base com 40.587 un de P13 e 144.385 kg): R$ 896 + R$ 1.230 no volume e no lucro bruto', () => {
    const d: DadosRevendaMes = {
      competencia: '2026-09', codEstabel: 'X', nomeBase: 'X', dsrPct: 0.24,
      linhas: [
        { competencia: '2026-09', codEstabel: 'X', codCliente: '1', codRep: '1', codCanal: '903', item: 'GC0013', quantidade: 40587, valor: 0 },
        { competencia: '2026-09', codEstabel: 'X', codCliente: '1', codRep: '1', codCanal: '903', item: 'GC0045', quantidade: 3208, valor: 0 },
        { competencia: '2026-09', codEstabel: 'X', codCliente: '1', codRep: '1', codCanal: '903', item: 'GC0020', quantidade: 0, valor: 0 },
      ].filter(l => l.quantidade > 0),
      equipe: [{ codRep: 'S', funcao: 'supervisor', nome: 'Supervisor' }],
      metas: { metaP13: 75000, metaP20: 0, metaP45: 0, metaIndKg: 62075, lbOrcadoP13: 75000 * 13 * 1.3042, lbOrcadoInd: 62075 * 1.6142, margemRealP13: 1.5303, margemRealInd: 2.0971 },
      metasConsultor: {}, lancamentos: [],
    };
    const r = apurarRevendaMes(d);
    const s = r.pessoas[0];
    expect(s.categorias['Volume P13']).toBe(896);
    expect(s.categorias['Volume Industrial']).toBe(1230);
    expect(s.categorias['Lucro bruto P13']).toBe(896);
    expect(s.categorias['Lucro bruto Industrial']).toBe(1230);
  });
});

describe('Revenda · apuração completa do mês', () => {
  it('demonstração: supervisor, interno e 3 consultores, com plano de expansão e 60% ao supervisor', () => {
    const r = apurarRevendaMes(dadosRevendaDemo());
    expect(r.pessoas.map(p => p.funcao)).toEqual(['supervisor', 'interno', 'consultor', 'consultor', 'consultor']);
    const b = r.pessoas.find(p => p.codRep === '91002')!;
    expect(b.categorias['Expansão da rede']).toBe(1700);
    const sup = r.pessoas[0];
    expect(sup.categorias['Plano de expansão']).toBe(1020);
    for (const p of r.pessoas) expect(p.total).toBeCloseTo(Math.round(p.totalSemDSR * 1.3043 * 100) / 100, 2);
  });
  it('avisa o que falta em vez de inventar: sem metas, sem margem, sem DSR, sem Representante 2', () => {
    const d = { ...dadosRevendaDemo(), metas: undefined, dsrPct: null, metasConsultor: {} };
    const r = apurarRevendaMes(d);
    const t = r.avisos.join(' | ');
    expect(t).toMatch(/Matriz de metas/); expect(t).toMatch(/DSR/); expect(t).toMatch(/sem meta individual/); expect(t).toMatch(/sem Representante 2/);
    expect(r.pessoas.every(p => p.dsr === 0)).toBe(true);
  });
  it('monta o mês do banco: filtra base e mês, DSR da localidade no mês do pagamento', () => {
    const demo = dadosRevendaDemo();
    const ds = {
      bases: [{ id: 'CAN', nome: 'Canoas', uf: 'RS', regionalId: 'R2' }],
      dsrLocalidade: { 'Canoas-RS': { '2026-11': 0.3043 } },
      vendasRevenda: [...demo.linhas, { ...demo.linhas[0], competencia: '2026-09' }],
      revendaEquipe: demo.equipe.map(e => ({ ...e, codEstabel: 'CAN', chave: '' })),
      revendaMetas: [{ chave: '', competencia: '2026-10', codEstabel: 'CAN', ...demo.metas!, metaIndKg: demo.metas!.metaIndKg ?? null, margemRealP13: 1.53, margemRealInd: 1.71 }],
      revendaMetasConsultor: [], revendaLancamentos: [],
    };
    expect(mesSeguinte('2026-12')).toBe('2027-01');
    expect(dsrDaBase(ds as any, 'CAN', '2026-10')).toBe(0.3043);
    const d = montarDadosRevenda(ds as any, '2026-10', 'CAN');
    expect(d.linhas.length).toBe(demo.linhas.length);
    expect(d.dsrPct).toBe(0.3043);
    expect(d.nomeBase).toBe('Canoas');
  });
});

describe('dados completados pelo administrador', () => {
  const base = { id: '006', nome: 'Canoas', uf: 'RS' } as any;
  const linha = (cli: string, rep2?: string) => ({ competencia: '2026-10', codEstabel: '006', codCliente: cli, codRep: '7001', codRep2: rep2, codCanal: '902', item: 'GC0013', quantidade: 100, valor: 0 });
  const dsBase: any = {
    bases: [base],
    vendasRevenda: [linha('A'), linha('B', '91002')],
    revendaEquipe: [{ chave: '006|91002', codEstabel: '006', codRep: '91002', funcao: 'consultor', nome: 'Real' }],
    revendaMetas: [], revendaMetasConsultor: [], revendaLancamentos: [], dsrLocalidade: { 'Canoas-RS': { '2026-11': 0.3043 } },
    manual: {
      carteira: { '006|A': { codRep2: '91001' }, '006|B': { codRep2: '99999' } },
      equipeRev: { '006|91001': { codEstabel: '006', codRep: '91001', funcao: 'consultor', nome: 'Manual' }, '006|91002': { codEstabel: '006', codRep: '91002', funcao: 'interno', nome: 'Não vale' } },
      metasRev: { '2026-10|006': { competencia: '2026-10', codEstabel: '006', metaP13: 1000, metaP20: 0, metaP45: 0, metaIndKg: null, lbOrcadoP13: 1, lbOrcadoInd: 1, margemRealP13: null, margemRealInd: null } },
      dsr: { 'Canoas-RS': { '2026-11': 0.5, '2026-12': 0.2 } },
    },
  };
  it('completa o Representante 2 só onde o TOTVS não trouxe', () => {
    const d = montarDadosRevenda(dsBase, '2026-10', '006');
    expect(d.linhas.find(l => l.codCliente === 'A')!.codRep2).toBe('91001');
    expect(d.linhas.find(l => l.codCliente === 'B')!.codRep2).toBe('91002');
    expect(clientesSemRep2(dsBase, '2026-10', '006')).toEqual([]);
  });
  it('equipe: a tabela vale, o manual completa quem falta', () => {
    const eq = equipeRevendaBase(dsBase, '006');
    expect(eq.map(e => [e.codRep, e.funcao, e.manual])).toEqual([['91002', 'consultor', false], ['91001', 'consultor', true]]);
  });
  it('metas e DSR: o manual só entra sem a fonte', () => {
    const d = montarDadosRevenda(dsBase, '2026-10', '006');
    expect(d.metas?.metaP13).toBe(1000);
    expect(d.dsrPct).toBe(0.3043);
    expect(dsrDaBase(dsBase, '006', '2026-11')).toBe(0.2);
  });
  it('extrato do consultor mostra os clientes da carteira dele', () => {
    const d = montarDadosRevenda(dsBase, '2026-10', '006');
    const o = origemDaPessoa(dsBase, d, '91001', 'consultor');
    expect(o).toHaveLength(1);
    expect(o[0]).toMatchObject({ codCliente: 'A', produto: 'P13', tipoLoja: 'Loja padronizada', quantidade: 100, rep2Manual: true });
  });
});

describe('supervisor sem meta (teste real nov/2026)', () => {
  it('não paga piso quando a matriz de metas não veio', () => {
    const r = calcSupervisor({ faixa: 1, metaVolP13: 0, realVolP13: 6223, metaVolIndKg: 0, realVolIndKg: 5435, metaLbP13: 0, realLbP13: 0, metaLbInd: 0, realLbInd: 0, vasilhame: 0, planoExpansao: 0, gasbom: 0 });
    expect(r.totalSemDSR).toBe(0);
    expect(r.passos.join(' ')).toContain('meta não informada');
  });
});
