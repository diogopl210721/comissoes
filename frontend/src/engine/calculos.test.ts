import { describe, expect, it } from 'vitest';
import { PARAMS_PADRAO, VERSAO_INICIAL } from './regras';
import {
  calcCaptacao, calcLucroBrutoPV, calcNovoNegocio, calcPecas, calcPremioGranel, calcPremioMeta, calcSupervisorCom, calcTransferido,
} from './calculos';
import { dsrDaCompetencia } from './calendario';
import { calcularPeriodo } from './motor';
import type { Dataset } from './types';

const p = PARAMS_PADRAO;

describe('Comercial – captação', () => {
  it('C1 captação completa, empresa, 1× B2000, 60 meses = R$ 3.750,00', () => {
    const r = calcCaptacao({ recipiente: 'B2000', qtd: 1, consumo: 1600, contratoMeses: 60, segmento: 'Empresa', situacao: 'Captação Completa' }, p);
    expect(r.valor).toBe(3750);
    expect(r.kgRanking).toBe(2000);
  });
  it('C2 condomínio com pendência e giro baixo = R$ 1.075,00', () => {
    const r = calcCaptacao({ recipiente: 'B1000', qtd: 2, consumo: 1000, contratoMeses: 60, segmento: 'Condomínio', situacao: 'Captação c/ Pendência' }, p);
    expect(r.valor).toBe(1075);
    expect(r.kgRanking).toBe(1000);
  });
  it('C3 captação em outra linha não recebe adicional = R$ 532,00', () => {
    const r = calcCaptacao({ recipiente: 'B190', qtd: 2, consumo: 300, contratoMeses: 48, segmento: 'Empresa', situacao: 'Captação em outra linha' }, p);
    expect(r.valor).toBe(532);
  });
  it('C4 segunda parcela (Receber Diferença) = R$ 1.075,00 e 0 kg no ranking', () => {
    const r = calcCaptacao({ recipiente: 'B1000', qtd: 2, consumo: 1000, contratoMeses: 60, segmento: 'Condomínio', situacao: 'Receber Diferença Ass.' }, p);
    expect(r.valor).toBe(1075);
    expect(r.kgRanking).toBe(0);
  });
  it('C6 outra linha com giro baixo: R$ 1.750,00 (padrão) e R$ 1.875,00 no modo planilha', () => {
    const e = { recipiente: 'B2000', qtd: 2, consumo: 1000, contratoMeses: 30, segmento: 'Empresa' as const, situacao: 'Captação em outra linha' as const };
    expect(calcCaptacao(e, p).valor).toBe(1750);
    expect(calcCaptacao(e, p, { planilha: true }).valor).toBe(1875);
  });
  it('C15 recipiente fora da tabela fica sem kg', () => {
    const semP13 = { ...p, recipientes: { ...p.recipientes } }; delete semP13.recipientes.P13;
    const r = calcCaptacao({ recipiente: 'P13', qtd: 4, consumo: 40, contratoMeses: 12, segmento: 'Pessoa Física', situacao: 'Captação Completa' }, semP13);
    expect(r.foraTabela).toBe(true);
    expect(r.valor).toBe(0);
  });
});

describe('Comercial – transferidos, prêmios, peças, supervisor, DSR', () => {
  it('C7 transferido B500 = R$ 125,00', () => expect(calcTransferido('B500', 1, p).valor).toBe(125));
  it('C8 transferido B60000 = R$ 15.000,00 (planilha paga 0)', () => {
    expect(calcTransferido('B60000', 1, p).valor).toBe(15000);
    expect(calcTransferido('B60000', 1, p, { planilha: true }).valor).toBe(0);
  });
  it('C9 prêmio meta: 3.600 kg = R$ 600; 2.900 kg = R$ 0', () => {
    expect(calcPremioMeta(3600, 3000, p).valor).toBe(600);
    expect(calcPremioMeta(2900, 3000, p).valor).toBe(0);
  });
  it('C10 prêmio granel: 6 = R$ 600; 4 = R$ 0', () => {
    expect(calcPremioGranel(6, p).valor).toBe(600);
    expect(calcPremioGranel(4, p).valor).toBe(0);
  });
  it('C11 peças R$ 5.000: 20% / 10% / 10%, e 0 no modo planilha (#REF!)', () => {
    expect(calcPecas(5000, 0, 3, p).valor).toBe(1000);
    expect(calcPecas(5000, 0.05, 3, p).valor).toBe(500);
    expect(calcPecas(5000, 0, 6, p).valor).toBe(500);
    expect(calcPecas(5000, 0, 3, p, { planilha: true }).valor).toBe(0);
  });
  it('C11b aditivo: desconto de 20% ainda paga 10%; acima de 20% não paga', () => {
    expect(calcPecas(5000, 0.2, 2, p).valor).toBe(500);
    expect(calcPecas(5000, 0.25, 2, p).valor).toBe(0);
  });
  it('C12 supervisor com 95% de ocorrências = R$ 9.350,00', () => {
    const s = calcSupervisorCom(20000, 2000, 0.95, p);
    expect(s.equipe + s.bonus).toBe(9350);
  });
  it('C13 supervisor com 92% de ocorrências = R$ 8.400,00', () => {
    const s = calcSupervisorCom(20000, 2000, 0.92, p);
    expect(s.equipe + s.bonus).toBe(8400);
  });
  it('C16 DSR da competência out/2026 = 30,43% (calendário de nov/2026)', () => {
    expect(dsrDaCompetencia('2026-10').pct).toBe(0.3043);
    expect(dsrDaCompetencia('2026-11').pct).toBe(0.1923);
  });
});

describe('Pós-Vendas', () => {
  it('P1/P2 127,61% de atingimento com 95,29% de atendimento = R$ 4.500', () => {
    const r = calcLucroBrutoPV(959262.64, 751689.78, 0.9529, p);
    expect(Math.round(r.pctAtingido * 10000) / 100).toBe(127.61);
    expect(r.ajustada).toBe(4500);
  });
  it('P3 atendimento de 90% = R$ 4.402,17', () => {
    expect(calcLucroBrutoPV(959262.64, 751689.78, 0.9, p).ajustada).toBe(4402.17);
  });
  it('P4 consumo extra 2.670 kg × R$ 8,5451 × 12% = R$ 2.737,85', () => {
    expect(calcNovoNegocio('consumo_extra', 2670, 8.5451, 0, p).valor).toBe(2737.85);
  });
  it('P5 peças R$ 1.813,98 com desconto = R$ 181,40', () => {
    expect(calcPecas(1813.98, 0.05, 1, p).valor).toBe(181.4);
  });
  it('P6 reproduz o fechamento de outubro: R$ 6.105,95', () => {
    const sem = 4500 + 181.398;
    const total = Math.round((sem + sem * dsrDaCompetencia('2026-10').pct) * 100) / 100;
    expect(total).toBe(6105.95);
  });
});

describe('Motor – livro de comissões e bloqueios', () => {
  const base = (): Dataset => ({
    regionais: [{ id: 'r1', nome: 'Regional 1' }],
    bases: [{ id: 'b1', nome: 'Barueri', uf: 'SP', regionalId: 'r1' }],
    equipes: [{ id: 'e1', nome: 'Comercial Barueri', modulo: 'COM', baseId: 'b1', regionalId: 'r1', supervisorId: 's1', posicoes: 4 }],
    profissionais: [
      { id: 's1', nome: 'Sup', matricula: '1', cargo: 'supervisor', modulo: 'COM', baseId: 'b1', equipeId: 'e1', ativo: true, email: 's@x', titulo: '' },
      { id: 'c1', nome: 'Cons', matricula: '2', cargo: 'consultor', modulo: 'COM', baseId: 'b1', equipeId: 'e1', codSF: 'SF1', codTotvs: 'T1', ativo: true, email: 'c@x', titulo: '' },
    ],
    contas: [{ id: 'a1', codTotvs: '1001', nome: 'Cliente A', documento: '', segmento: 'Condomínio', cidade: '', baseId: 'b1', endereco: 'Rua A, 10 Bloco B', cep: '06400-000' }],
    captacoes: [{ id: 'k1', contaId: 'a1', vendedorSF: 'SF1', recipiente: 'B1000', qtd: 2, consumo: 1000, contratoMeses: 60, nf: '1', dataNf: '2026-09-10', assinado: false, dataAssinatura: null, novaCaptacao: true, criadoEm: '2026-09-05', sync: true }],
    oportunidades: [], ocorrencias: [],
    os: [{ nr: 'OS1', codCliente: '1001', motivo: 46, situacao: 'Atendida', dtConclusao: '2026-09-20', item: 'Tanque B1000', recipiente: 'B1000', qt: 2, codRepres: 'T1', sync: true }],
    representantes: [{ cod: 'T1', nome: 'Cons', ativo: true, departamento: 'Comercial', supervisorCod: null }],
    faturamento: [], metasPV: {}, ocorrenciasSup: {},
  });

  it('C2+C4 pendência em setembro e 2ª parcela quando o contrato é assinado em outubro', () => {
    const ds = base();
    ds.captacoes[0].assinado = true; ds.captacoes[0].dataAssinatura = '2026-10-08';
    const r = calcularPeriodo(ds, () => VERSAO_INICIAL, ['2026-09', '2026-10']);
    const set = r['2026-09'].lancamentos.find(l => l.tipo === 'captacao')!;
    const out = r['2026-10'].lancamentos.find(l => l.tipo === 'captacao')!;
    expect(set.situacao).toBe('Captação c/ Pendência');
    expect(set.valor).toBe(1075);
    expect(out.situacao).toBe('Receber Diferença Ass.');
    expect(out.parcela).toBe('2/2');
    expect(out.valor).toBe(1075);
  });
  it('C5 mesma captação registrada de novo em outubro é bloqueada', () => {
    const ds = base();
    ds.captacoes.push({ ...ds.captacoes[0], id: 'k2', criadoEm: '2026-10-02' });
    ds.os.push({ ...ds.os[0], nr: 'OS2', dtConclusao: '2026-10-15' });
    const r = calcularPeriodo(ds, () => VERSAO_INICIAL, ['2026-09', '2026-10']);
    const out = r['2026-10'].lancamentos.find(l => l.tipo === 'captacao')!;
    expect(out.classificacao).toBe('bloqueado');
    expect(out.valor).toBe(0);
  });
  it('C14 captação sem nota fiscal é bloqueada', () => {
    const ds = base();
    ds.captacoes[0].nf = null;
    const r = calcularPeriodo(ds, () => VERSAO_INICIAL, ['2026-09']);
    expect(r['2026-09'].lancamentos.find(l => l.tipo === 'captacao')!.classificacao).toBe('bloqueado');
  });
  it('C17 meta da equipe = posições × 3.000 kg (VAGO conta)', () => {
    const r = calcularPeriodo(base(), () => VERSAO_INICIAL, ['2026-09']);
    expect(r['2026-09'].resultados.find(x => x.profId === 's1')!.metaKg).toBe(12000);
  });
  it('Captação sem OS concluída não é paga', () => {
    const ds = base(); ds.os = [];
    const r = calcularPeriodo(ds, () => VERSAO_INICIAL, ['2026-09']);
    const l = r['2026-09'].lancamentos.find(x => x.tipo === 'captacao')!;
    expect(l.valor).toBe(0);
    expect(l.situacao).toBe('Aguardando OS');
  });
  it('§4.2 tanque entregue sem OS de central nem de nova instalação não é pago', () => {
    const ds = base(); ds.os[0].motivo = 99; ds.captacoes[0].assinado = true;
    const r = calcularPeriodo(ds, () => VERSAO_INICIAL, ['2026-09']);
    const l = r['2026-09'].lancamentos.find(x => x.tipo === 'captacao')!;
    expect(l.valor).toBe(0);
    expect(l.motivos[0]).toContain('central');
  });
  it('§4.2 central concluída em mês anterior + tanque no mês é pago', () => {
    const ds = base(); ds.os[0].motivo = 99; ds.captacoes[0].assinado = true;
    ds.os.push({ nr: 'OSC', codCliente: '1001', motivo: 29, situacao: 'Atendida', dtConclusao: '2026-08-20', item: 'Central', recipiente: null, qt: 1, codRepres: 'T1', sync: true });
    const r = calcularPeriodo(ds, () => VERSAO_INICIAL, ['2026-09']);
    expect(r['2026-09'].lancamentos.find(x => x.tipo === 'captacao')!.valor).toBeGreaterThan(0);
  });
  it('§4.7 acordo ESOS0306 atendido no mês paga 20% e representante sem equipe fica fora', () => {
    const ds = base();
    ds.acordos = [
      { nr: 'A1', codCliente: '1001', situacao: 'Atendida', dtConclusao: '2026-09-12', valor: 1000, codRepres: 'T1', sync: true },
      { nr: 'A2', codCliente: '1001', situacao: 'Atendida', dtConclusao: '2026-09-12', valor: 1000, codRepres: 'X9', sync: true },
      { nr: 'A3', codCliente: '1001', situacao: 'Aberta', dtConclusao: null, valor: 1000, codRepres: 'T1', sync: true },
    ];
    const ls = calcularPeriodo(ds, () => VERSAO_INICIAL, ['2026-09'])['2026-09'].lancamentos.filter(x => x.chave.startsWith('ACO|'));
    expect(ls.length).toBe(2);
    expect(ls.find(x => x.chave === 'ACO|A1')!.valor).toBe(200);
    expect(ls.find(x => x.chave === 'ACO|A2')!.valor).toBe(0);
  });
  it('§4.5 segmento Condomínio pelo nome do cliente', () => {
    const ds = base(); ds.contas[0].segmento = 'Empresa'; ds.contas[0].nome = 'Residencial Jardim das Flores'; ds.captacoes[0].assinado = true;
    const l = calcularPeriodo(ds, () => VERSAO_INICIAL, ['2026-09'])['2026-09'].lancamentos.find(x => x.tipo === 'captacao')!;
    expect(l.motivos.some(m => m.includes('Segmento ajustado'))).toBe(true);
    expect(l.valor).toBe(1750 + 200); // giro baixo: 60/12 × 0,35 × 1.000 kg + adicional de condomínio (R$ 200, e não R$ 125)
  });
  it('§4.9 transferido sem equipamento busca na Matriz pelo nome exato', () => {
    const ds = base();
    ds.ocorrencias = [{ id: 'o1', numero: 'OC1', contaId: 'a1', ownerSF: 'SF1', tipo: 'transferencia', abertura: '2026-09-01', conclusao: '2026-09-15', noPrazo: true, recipiente: null, sync: true }];
    const l = calcularPeriodo(ds, () => VERSAO_INICIAL, ['2026-09'])['2026-09'].lancamentos.find(x => x.tipo === 'transferido')!;
    expect(l.valor).toBe(500); // 0,25 × 1.000 × 2
    expect(l.motivos[0]).toContain('Matriz');
  });
  it('§6.2 carga do livro atual bloqueia o que já foi pago antes da plataforma', () => {
    const ds = base(); ds.captacoes[0].assinado = true;
    ds.pagosHistoricos = [{ tipo: 'captacao', comp: '2026-05', codCliente: '1001', endereco: 'Rua A, 10 Bloco B', cep: '06400-000', recipiente: 'B1000' }];
    const l = calcularPeriodo(ds, () => VERSAO_INICIAL, ['2026-09'])['2026-09'].lancamentos.find(x => x.tipo === 'captacao')!;
    expect(l.classificacao).toBe('bloqueado');
  });
  it('§5.2 posições por mês definem a meta da equipe; DSR por localidade', () => {
    const ds = base(); ds.posicoesMes = { e1: { '2026-09': 5 } }; ds.dsrLocalidade = { Barueri: { '2026-09': 0.25 } };
    const r = calcularPeriodo(ds, () => VERSAO_INICIAL, ['2026-09'])['2026-09'];
    expect(r.resultados.find(x => x.profId === 's1')!.metaKg).toBe(15000);
    expect(r.resultados.find(x => x.profId === 'c1')!.dsrPct).toBe(0.25);
  });
  it('Aditivo: consumo extra sobre (nova − anterior) e retirada por troca de fornecedor sem comissão', () => {
    const ds = base(); ds.equipes[0].modulo = 'COM';
    ds.ocorrencias = [
      { id: 'x1', numero: 'N1', contaId: 'a1', ownerSF: 'SF1', tipo: 'consumo_extra', abertura: '2026-09-01', conclusao: '2026-09-10', noPrazo: true, baseKg: 2000, tancagemAnterior: 1500, precoKg: 10, sync: true },
      { id: 'x2', numero: 'N2', contaId: 'a1', ownerSF: 'SF1', tipo: 'comodato', abertura: '2026-09-01', conclusao: '2026-09-10', noPrazo: true, valor: 5000, motivoRetirada: 'Troca de fornecedor', sync: true },
    ];
    const ls = calcularPeriodo(ds, () => VERSAO_INICIAL, ['2026-09'])['2026-09'].lancamentos;
    expect(ls.find(x => x.tipo === 'consumo_extra')!.valor).toBe(600); // 500 kg × 10 × 12%
    expect(ls.find(x => x.tipo === 'comodato')!.valor).toBe(0);
  });
  it('§4.4 dois registros do mesmo modelo no mesmo endereço viram uma linha quando a OS confirma', () => {
    const ds = base(); ds.captacoes[0].assinado = true; ds.captacoes[0].qtd = 1; ds.captacoes[0].consumo = 1500;
    ds.captacoes.push({ ...ds.captacoes[0], id: 'k2', contaId: 'a1' });
    const ls = calcularPeriodo(ds, () => VERSAO_INICIAL, ['2026-09'])['2026-09'].lancamentos.filter(x => x.tipo === 'captacao');
    expect(ls.length).toBe(1);
    expect(ls[0].kgRanking).toBe(2000);
    expect(ls[0].motivos.some(m => m.includes('somados'))).toBe(true);
  });
  it('§4.6 transferência entre equipes vale a partir da vigência', () => {
    const ds = base();
    ds.equipes.push({ id: 'e2', nome: 'Outra', modulo: 'COM', baseId: 'b1', regionalId: 'r1', supervisorId: 's1', posicoes: 2 });
    ds.transferenciasEquipe = [{ profId: 'c1', equipeOrigem: 'e2', equipeDestino: 'e1', vigencia: '2026-10' }];
    const r = calcularPeriodo(ds, () => VERSAO_INICIAL, ['2026-09', '2026-10']);
    expect(r['2026-09'].resultados.find(x => x.profId === 'c1')!.equipeId).toBe('e2');
    expect(r['2026-10'].resultados.find(x => x.profId === 'c1')!.equipeId).toBe('e1');
  });
  it('Aditivo 2.2: reativação de condomínio ou com 5.000 kg/mês paga 20%', () => {
    expect(calcNovoNegocio('reativacao', 1000, 10, 0, PARAMS_PADRAO).valor).toBe(1200);
    expect(calcNovoNegocio('reativacao', 1000, 10, 0, PARAMS_PADRAO, { consumoKgMes: 6000 }).valor).toBe(2000);
    expect(calcNovoNegocio('reativacao', 1000, 10, 0, PARAMS_PADRAO, { condominio: true }).valor).toBe(2000);
  });
});
