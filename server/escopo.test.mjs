import { describe, it, expect } from 'vitest';
import { escopoDataset, escopoEventos } from './escopo.js';
const ds = {
  regionais: [{ id: 'r1' }, { id: 'r2' }],
  bases: [{ id: 'CAN', regionalId: 'r2' }, { id: 'ARA', regionalId: 'r1' }],
  equipes: [{ id: 'e1', baseId: 'CAN', regionalId: 'r2', supervisorId: 's1' }, { id: 'e2', baseId: 'ARA', regionalId: 'r1', supervisorId: 's2' }],
  profissionais: [
    { id: 'c1', cargo: 'consultor', baseId: 'CAN', equipeId: 'e1', codSF: 'sf1', codTotvs: 't1', email: 'c1@x', matricula: 'c1' },
    { id: 'c2', cargo: 'consultor', baseId: 'CAN', equipeId: 'e1', codSF: 'sf2', email: 'c2@x', matricula: 'c2' },
    { id: 'c3', cargo: 'consultor', baseId: 'ARA', equipeId: 'e2', codSF: 'sf3', email: 'c3@x', matricula: 'c3' },
    { id: 's1', cargo: 'supervisor', baseId: 'CAN', email: 's1@x' },
    { id: 'p', cargo: 'presidente' }, { id: 'rg', cargo: 'regional', regionalId: 'r1' },
  ],
  contas: [{ id: 'a', baseId: 'CAN', codTotvs: '10' }, { id: 'b', baseId: 'ARA', codTotvs: '20' }],
  captacoes: [{ id: 1, vendedorSF: 'sf1', contaId: 'a' }, { id: 2, vendedorSF: 'sf3', contaId: 'b' }],
  oportunidades: [], ocorrencias: [], os: [{ nr: 1, codCliente: '10' }, { nr: 2, codCliente: '20' }], acordos: [], representantes: [], faturamento: [],
  vendasRevenda: [{ codEstabel: 'CAN' }, { codEstabel: 'ARA' }], revendaEquipe: [], revendaMetas: [], revendaMetasConsultor: [], revendaLancamentos: [],
  licitacaoEquipe: [{ matricula: 'L1' }], licitacaoMes: [{ competencia: '2026-10' }], licitacaoContratos: [{ cliente: 'x' }],
};
const quem = id => ds.profissionais.find(p => p.id === id);
describe('escopo de dados por perfil', () => {
  it('presidente vê tudo', () => expect(escopoDataset(ds, quem('p'))).toBe(ds));
  it('consultor só recebe a própria base, sem e-mail de colegas e sem Licitações', () => {
    const d = escopoDataset(ds, quem('c1'));
    expect(d.captacoes.map(c => c.id)).toEqual([1]);
    expect(d.os.map(o => o.nr)).toEqual([1]);
    expect(d.vendasRevenda).toHaveLength(1);
    expect(d.profissionais.map(p => p.id).sort()).toEqual(['c1', 'c2', 's1']);
    expect(d.profissionais.find(p => p.id === 'c2').email).toBe('');
    expect(d.profissionais.find(p => p.id === 'c1').email).toBe('c1@x');
    expect(d.licitacaoContratos).toEqual([]);
  });
  it('regional só a própria regional', () => {
    const d = escopoDataset(ds, quem('rg'));
    expect(d.bases.map(b => b.id)).toEqual(['ARA']);
    expect(d.captacoes.map(c => c.id)).toEqual([2]);
  });
  it('quem está em Licitações recebe Licitações', () => {
    expect(escopoDataset(ds, { id: 'L1', matricula: 'L1', cargo: 'consultor' }).licitacaoContratos).toHaveLength(1);
  });
  it('consultor não recebe ajustes nem contestações de colegas', () => {
    const evs = [{ uid: 'u1', tipo: 'ajuste', dados: { profId: 'c2' } }, { uid: 'u2', tipo: 'ajuste', dados: { profId: 'c1' } }, { uid: 'u3', tipo: 'contestar', dados: { profId: 'c2' } },
      { uid: 'u4', tipo: 'responderContestacao', dados: { id: 'u3' } }, { uid: 'u5', tipo: 'aprovacao', dados: {} }];
    expect(escopoEventos(evs, quem('c1')).map(e => e.uid)).toEqual(['u2', 'u5']);
  });
});
