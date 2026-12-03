import { useEffect, useMemo, useState } from 'react';
import { relatorioEquipe, relatorioModeloEquipe } from '../relatorios/montar';
import { ChevronRight, Download, Users } from 'lucide-react';
import { useApp } from '../store';
import { Card, PageHeader, brl, num, pct, Tabela, th, td, tdNum, StatusPill, Segmentado, ClassBadge, Drawer, Tag, cx, baixarCSV, Avatar, Btn } from '../ui/ui';
import { nomeComp, trimestreDe } from '../engine/calendario';
import { nomeProf, nomeBase } from '../derivados';
import type { Equipe, Lancamento, Modulo, ResultadoProf } from '../engine/types';

function LancamentosDrawer({ titulo, sub, lancs, onClose }: { titulo: string; sub: string; lancs: Lancamento[] | null; onClose: () => void }) {
  const { abrirMemoria } = useApp();
  return (
    <Drawer aberto={!!lancs} onClose={onClose} titulo={titulo} sub={sub}>
      <div className="divide-y divide-slate-100 -mx-5">
        {(lancs ?? []).map(l => (
          <button key={l.id} onClick={() => abrirMemoria(l)} className="w-full text-left px-5 py-3 hover:bg-slate-50 flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-slate-800 truncate">{l.clienteNome ?? l.categoria}</div>
              <div className="text-xs text-slate-500 truncate">{l.categoria}{l.situacao ? ` · ${l.situacao}` : ''}{l.kgRanking ? ` · ${num(l.kgRanking)} kg` : ''}</div>
              {l.motivos.length > 0 && l.classificacao !== 'liberado' && <div className="text-xs text-amber-700 truncate">{l.motivos[0]}</div>}
            </div>
            <div className="flex flex-col items-end gap-1"><span className={cx('text-sm font-semibold tabular-nums', l.classificacao === 'bloqueado' && 'text-slate-400 line-through')}>{brl(l.valor)}</span><ClassBadge c={l.classificacao} /></div>
            <ChevronRight size={16} className="text-slate-300" />
          </button>
        ))}
        {lancs?.length === 0 && <div className="px-5 py-8 text-sm text-slate-500 text-center">Sem lançamentos.</div>}
      </div>
    </Drawer>
  );
}

function useEquipes(modulo: Modulo) {
  const { st, escopo } = useApp();
  return st.ds.equipes.filter(e => e.modulo === modulo && (escopo.tudo || escopo.equipeIds.has(e.id)));
}

function NotaMensal() {
  const { per, comp } = useApp();
  if (per.tipo === 'mes') return null;
  return <div className="rounded-xl bg-sky-50 border border-sky-100 text-sky-800 text-xs px-3 py-2 mb-3">O fechamento oficial é mensal: mostrando {nomeComp(comp, true)}, o último mês do período escolhido.</div>;
}

export function Comercial() {
  const { q } = useApp();
  const [aba, setAba] = useState<'fechamento' | 'ranking'>(q('aba') === 'ranking' ? 'ranking' : 'fechamento');
  useEffect(() => { if (q('aba') === 'ranking') setAba('ranking'); else if (q('eq') || q('base')) setAba('fechamento'); }, [q('aba'), q('eq'), q('base')]); // eslint-disable-line
  return (
    <div>
      <PageHeader titulo="Comercial" sub="Captações, transferidos, prêmios e peças apurados automaticamente a partir do Salesforce e do TOTVS"
        acoes={<Segmentado opcoes={[{ v: 'fechamento', t: 'Fechamento' }, { v: 'ranking', t: 'Ranking' }]} valor={aba} onChange={setAba} />} />
      {aba === 'fechamento' ? <><NotaMensal /><FechamentoComercial /></> : <Ranking />}
    </div>
  );
}

function FechamentoComercial() {
  const { st, comp, periodo, statusEquipe, user, q, ir, versaoDe } = useApp();
  const equipes = useEquipes('COM');
  const eqUrl = q('eq') ?? (q('base') ? `com-${q('base')}` : null);
  const [eqSel, setEqSel] = useState<string>(eqUrl && equipes.some(e => e.id === eqUrl) ? eqUrl : user?.equipeId && equipes.some(e => e.id === user.equipeId) ? user.equipeId : equipes[0]?.id);
  useEffect(() => { if (eqUrl && equipes.some(e => e.id === eqUrl)) setEqSel(eqUrl); }, [eqUrl]); // eslint-disable-line
  const [det, setDet] = useState<{ t: string; s: string; l: Lancamento[] } | null>(null);
  const eq = equipes.find(e => e.id === eqSel) ?? equipes[0];
  if (!eq) return <Card>Sem equipes comerciais no seu escopo.</Card>;
  const r = periodo[comp];
  const ds = st.ds;
  const res = r.resultados.filter(x => x.equipeId === eq.id);
  const consultores = ds.profissionais.filter(p => p.equipeId === eq.id && p.cargo === 'consultor');
  const ativos = consultores.filter(p => !p.desligado);
  const outros = consultores.filter(p => p.desligado);
  const semId = r.lancamentos.filter(l => l.equipeId === eq.id && l.profId.startsWith('sem-id'));
  const posMes = ds.posicoesMes?.[eq.id]?.[comp] ?? eq.posicoes;
  const vagos = Math.max(0, posMes - ativos.length);
  const sup = res.find(x => x.profId === eq.supervisorId);
  const stt = statusEquipe(comp, eq.id);
  const linha = (x: ResultadoProf | undefined) => x ?? { categorias: {}, totalSemDSR: 0, dsr: 0, total: 0, kgRanking: 0, captacoes: 0, pctMeta: 0 } as any;
  const abrir = (profId: string, nome: string) => setDet({ t: nome, s: `${eq.nome} · ${nomeComp(comp, true)}`, l: r.lancamentos.filter(l => l.profId === profId && l.equipeId === eq.id) });
  const tot = (k: string) => res.filter(x => x.profId !== eq.supervisorId).reduce((s, x) => s + (x.categorias[k] ?? 0), 0);
  const exportar = () => relatorioEquipe({ ds, periodo, noEscopo: () => true, usuario: user?.nome ?? '' }, comp, eq.id);

  return (
    <>
      <div className="flex flex-wrap gap-2 mb-4">
        {equipes.map(e => { const s = statusEquipe(comp, e.id); return (
          <button key={e.id} onClick={() => setEqSel(e.id)} className={cx('rounded-xl border px-3 py-2 text-left transition', e.id === eq.id ? 'border-cg bg-cg-50 ring-2 ring-cg-100' : 'border-slate-200 bg-white hover:border-cg-200')}>
            <div className="text-sm font-semibold text-slate-800">{nomeBase(ds, e.baseId)}</div>
            <div className="mt-1 flex items-center gap-2"><span className="text-xs tabular-nums text-slate-600">{brl(s.total, 0)}</span><StatusPill s={s.status} /></div>
          </button>); })}
      </div>
      <Card pad={false}>
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-4 border-b border-slate-100">
          <div>
            <div className="font-semibold text-slate-900">{eq.nome} · {nomeComp(comp, true)}</div>
            <div className="text-xs text-slate-500 mt-0.5">Supervisor: {nomeProf(ds, eq.supervisorId)} · {posMes} posições · meta da equipe {num(posMes * 3000)} kg · DSR {pct(sup?.dsrPct ?? 0, 2)}</div>
          </div>
          <div className="flex flex-wrap items-center gap-2"><button onClick={() => ir(`aprovacoes?eq=${eq.id}`)} title="Ver aprovação"><StatusPill s={stt.status} /></button><Btn variante="secundario" tam="sm" onClick={exportar}><Download size={14} />Excel</Btn><Btn variante="secundario" tam="sm" onClick={() => relatorioModeloEquipe({ ds, periodo, noEscopo: () => true, usuario: user?.nome ?? '' }, comp, eq.id, versaoDe(comp).params.recipientes)} title="Mesmo layout da planilha-modelo"><Download size={14} />Layout modelo</Btn></div>
        </div>
        <Tabela>
          <thead><tr>
            <th className={th}>Consultor</th><th className={th + ' text-right'}>Capt.</th><th className={th + ' text-right'}>Kg ranking</th><th className={th + ' text-right'}>% meta</th>
            <th className={th + ' text-right'}>(A) Captações</th><th className={th + ' text-right'}>(B) Transferidos</th><th className={th + ' text-right'}>(C) Prêmio meta</th><th className={th + ' text-right'}>(D) Granel</th><th className={th + ' text-right'}>(E) Peças</th>
            <th className={th + ' text-right'}>Sem DSR</th><th className={th + ' text-right'}>DSR</th><th className={th + ' text-right'}>Total</th><th className={th}></th>
          </tr></thead>
          <tbody>
            {ativos.map(p => { const x = linha(res.find(y => y.profId === p.id)); return (
              <tr key={p.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => abrir(p.id, p.nome)}>
                <td className={td}><div className="flex items-center gap-2"><Avatar nome={p.nome} tam={26} /><div><div className="font-medium text-slate-800">{p.nome}</div><div className="text-[11px] text-slate-500">Mat. {p.matricula}</div></div></div></td>
                <td className={tdNum}>{x.captacoes}</td><td className={tdNum}>{num(x.kgRanking)}</td>
                <td className={tdNum}><span className={x.pctMeta >= 1 ? 'text-emerald-700 font-semibold' : ''}>{pct(x.pctMeta, 0)}</span></td>
                {['Captações', 'Transferidos', 'Prêmio meta', 'Prêmio granel', 'Peças e serviços'].map(k => <td key={k} className={tdNum}>{brl(x.categorias[k] ?? 0)}</td>)}
                <td className={tdNum}>{brl(x.totalSemDSR)}</td><td className={tdNum + ' text-slate-500'}>{brl(x.dsr)}</td><td className={tdNum + ' font-semibold text-slate-900'}>{brl(x.total)}</td>
                <td className={td}>{(x.bloqueados > 0 || x.atencao > 0) && <span className="flex gap-1">{x.bloqueados > 0 && <Tag cor="red">{x.bloqueados} bloq.</Tag>}{x.atencao > 0 && <Tag cor="amber">{x.atencao}</Tag>}</span>}</td>
              </tr>); })}
            {Array.from({ length: vagos }).map((_, i) => <tr key={'v' + i}><td className={td + ' text-slate-400 italic'} colSpan={13}>VAGO · posição sem consultor ativo (conta na meta da equipe)</td></tr>)}
            {(outros.length > 0 || semId.length > 0) && (() => {
              const xs = outros.map(p => linha(res.find(y => y.profId === p.id)));
              const s = (k: string) => xs.reduce((a, x) => a + (x.categorias[k] ?? 0), 0);
              return <tr className="bg-slate-50/60 hover:bg-slate-100 cursor-pointer" onClick={() => setDet({ t: 'Outros', s: 'Desligados, vendas do supervisor e vendedores sem cadastro', l: r.lancamentos.filter(l => l.equipeId === eq.id && (outros.some(p => p.id === l.profId) || l.profId.startsWith('sem-id'))) })}>
                <td className={td}><div className="font-medium text-slate-700">Outros</div><div className="text-[11px] text-slate-500">{outros.map(p => p.nome + ' (desligado, paga na rescisão)').join(', ')}{semId.length ? `${outros.length ? ' · ' : ''}${semId.length} sem matrícula` : ''}</div></td>
                <td className={tdNum}>{xs.reduce((a, x) => a + (x.captacoes ?? 0), 0)}</td><td className={tdNum}>{num(xs.reduce((a, x) => a + (x.kgRanking ?? 0), 0))}</td><td className={td}></td>
                {['Captações', 'Transferidos', 'Prêmio meta', 'Prêmio granel', 'Peças e serviços'].map(k => <td key={k} className={tdNum}>{brl(s(k))}</td>)}
                <td className={tdNum}>{brl(xs.reduce((a, x) => a + x.totalSemDSR, 0))}</td><td className={tdNum}>{brl(xs.reduce((a, x) => a + x.dsr, 0))}</td><td className={tdNum + ' font-semibold'}>{brl(xs.reduce((a, x) => a + x.total, 0))}</td>
                <td className={td}>{semId.length > 0 && <Tag cor="red">{semId.length} bloq.</Tag>}</td>
              </tr>;
            })()}
            <tr className="bg-cg-50/50 font-semibold cursor-pointer hover:bg-cg-50" onClick={() => setDet({ t: 'Total da equipe', s: `${eq.nome} · ${nomeComp(comp, true)}`, l: r.lancamentos.filter(l => l.equipeId === eq.id) })}>
              <td className={td}>Total da equipe</td><td className={tdNum}>{res.filter(x => x.profId !== eq.supervisorId).reduce((a, x) => a + (x.captacoes ?? 0), 0)}</td><td className={tdNum}>{num(sup?.kgRanking ?? 0)}</td><td className={tdNum}>{pct(sup?.pctMeta ?? 0, 0)}</td>
              {['Captações', 'Transferidos', 'Prêmio meta', 'Prêmio granel', 'Peças e serviços'].map(k => <td key={k} className={tdNum}>{brl(tot(k))}</td>)}
              <td className={tdNum}>{brl(res.filter(x => x.profId !== eq.supervisorId).reduce((a, x) => a + x.totalSemDSR, 0))}</td><td className={tdNum}>{brl(res.filter(x => x.profId !== eq.supervisorId).reduce((a, x) => a + x.dsr, 0))}</td><td className={tdNum}>{brl(res.filter(x => x.profId !== eq.supervisorId).reduce((a, x) => a + x.total, 0))}</td><td className={td}></td>
            </tr>
          </tbody>
        </Tabela>
        {sup && (
          <div className="px-4 sm:px-5 py-4 border-t border-slate-100 grid sm:grid-cols-4 gap-3 items-center cursor-pointer hover:bg-slate-50" onClick={() => abrir(eq.supervisorId, nomeProf(ds, eq.supervisorId) + ' (supervisor)')}>
            <div className="flex items-center gap-2"><Users size={18} className="text-cg" /><div><div className="font-medium text-slate-800">{nomeProf(ds, eq.supervisorId)}</div><div className="text-xs text-slate-500">Supervisor · 40% × (A+B+C+D) + 20% × E</div></div></div>
            <div className="text-sm"><span className="text-slate-500">Comissão da equipe</span><div className="font-semibold tabular-nums">{brl(sup.categorias['Comissão da equipe'] ?? 0)}</div></div>
            <div className="text-sm"><span className="text-slate-500">Bônus ocorrências ({pct(sup.atendimento ?? 0)} no prazo)</span><div className="font-semibold tabular-nums">{brl(sup.categorias['Bônus ocorrências'] ?? 0)}</div></div>
            <div className="text-sm sm:text-right"><span className="text-slate-500">Total com DSR</span><div className="text-lg font-semibold tabular-nums text-cg">{brl(sup.total)}</div></div>
          </div>
        )}
      </Card>
      <p className="text-xs text-slate-500 mt-3">Clique em uma linha para ver os lançamentos e, em cada lançamento, a memória de cálculo com a OS e a captação de origem.</p>
      <LancamentosDrawer titulo={det?.t ?? ''} sub={det?.s ?? ''} lancs={det?.l ?? null} onClose={() => setDet(null)} />
    </>
  );
}

function Ranking() {
  const { st, per: perG, periodo, escopo, ir } = useApp();
  const ds = st.ds;
  const [nivel, setNivel] = useState<'geral' | 'regional' | 'base' | 'equipe'>('geral');
  const periodoComps = perG.comps;
  const linhas = ds.profissionais.filter(p => p.cargo === 'consultor' && p.modulo === 'COM' && !p.desligado && (escopo.tudo || escopo.equipeIds.has(p.equipeId!) || escopo.profIds.has(p.id))).map(p => {
    const rs = periodoComps.map(c => periodo[c].resultados.find(x => x.profId === p.id));
    const kg = rs.reduce((s, x) => s + (x?.kgRanking ?? 0), 0);
    const meta = periodoComps.length * 3000;
    return { p, kg, meta, capt: rs.reduce((s, x) => s + (x?.captacoes ?? 0), 0), com: rs.reduce((s, x) => s + (x?.total ?? 0), 0) };
  }).sort((a, b) => b.kg - a.kg);
  const grupos = nivel === 'geral' ? [{ id: 'g', t: 'Ranking geral', ls: linhas }]
    : nivel === 'regional' ? ds.regionais.map(r => ({ id: r.id, t: r.nome, ls: linhas.filter(l => l.p.regionalId === r.id) }))
      : ds.bases.map(b => ({ id: b.id, t: b.nome, ls: linhas.filter(l => l.p.baseId === b.id) }));
  return (
    <>
      <div className="flex flex-wrap gap-2 mb-4">
        <Segmentado opcoes={[{ v: 'geral', t: 'Geral' }, { v: 'regional', t: 'Por regional' }, { v: 'base', t: 'Por base' }, { v: 'equipe', t: 'Por equipe' }]} valor={nivel} onChange={setNivel} />
        <span className="text-xs text-slate-500 self-center">{perG.rotulo} · meta {num(periodoComps.length * 3000)} kg por posição (use o período no topo: mês, trimestre, ano)</span>
      </div>
      {nivel === 'equipe' ? <RankingEquipes comps={periodoComps} /> : <div className="grid lg:grid-cols-2 gap-4">
        {grupos.filter(g => g.ls.length).map(g => (
          <Card key={g.id} pad={false} className={nivel === 'geral' ? 'lg:col-span-2' : ''}>
            <div className="px-4 py-3 font-semibold text-slate-800 border-b border-slate-100">{g.t}</div>
            <Tabela><thead><tr><th className={th}>#</th><th className={th}>Consultor</th><th className={th}>Base</th><th className={th + ' text-right'}>Captações</th><th className={th + ' text-right'}>Kg</th><th className={th + ' text-right'}>% meta</th><th className={th + ' text-right'}>Comissão</th></tr></thead>
              <tbody>{g.ls.map((l, i) => (
                <tr key={l.p.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => ir(`ficha/${l.p.id}`)}>
                  <td className={td}><span className={cx('inline-flex w-6 h-6 rounded-full items-center justify-center text-xs font-bold', i === 0 ? 'bg-amber-100 text-amber-700' : i === 1 ? 'bg-slate-200 text-slate-700' : i === 2 ? 'bg-orange-100 text-orange-700' : 'text-slate-500')}>{i + 1}</span></td>
                  <td className={td + ' font-medium'}>{l.p.nome}</td><td className={td + ' text-slate-500'}>{nomeBase(ds, l.p.baseId)}</td>
                  <td className={tdNum}>{l.capt}</td><td className={tdNum}>{num(l.kg)}</td><td className={tdNum}><span className={l.kg >= l.meta ? 'text-emerald-700 font-semibold' : ''}>{pct(l.kg / l.meta, 0)}</span></td><td className={tdNum}>{brl(l.com)}</td>
                </tr>))}</tbody></Tabela>
          </Card>
        ))}
      </div>}
    </>
  );
}

/** Ranking por equipe: meta = posições de cada mês × 3.000 kg (trimestre e ano somam os meses). Inclui "Outros". */
function RankingEquipes({ comps }: { comps: string[] }) {
  const { st, periodo, escopo, ir } = useApp();
  const ds = st.ds;
  const linhas = ds.equipes.filter(e => e.modulo === 'COM' && (escopo.tudo || escopo.equipeIds.has(e.id))).map(e => {
    const meta = comps.reduce((s, c) => s + (ds.posicoesMes?.[e.id]?.[c] ?? e.posicoes) * 3000, 0);
    const rs = comps.flatMap(c => periodo[c].resultados.filter(x => x.equipeId === e.id && !x.supervisor && x.modulo === 'COM'));
    const kg = rs.reduce((s, x) => s + (x.kgRanking ?? 0), 0);
    const capt = rs.reduce((s, x) => s + (x.captacoes ?? 0), 0);
    const outros = rs.filter(x => ds.profissionais.find(p => p.id === x.profId)?.desligado).reduce((s, x) => s + (x.kgRanking ?? 0), 0);
    return { e, meta, kg, capt, outros };
  }).sort((a, b) => b.kg / (b.meta || 1) - a.kg / (a.meta || 1));
  return (
    <Card pad={false}>
      <div className="px-4 py-3 font-semibold text-slate-800 border-b border-slate-100">Ranking por equipe · meta = posições × 3.000 kg por mês</div>
      <Tabela><thead><tr><th className={th}>#</th><th className={th}>Equipe</th><th className={th + ' text-right'}>Captações</th><th className={th + ' text-right'}>Kg</th><th className={th + ' text-right'}>Meta</th><th className={th + ' text-right'}>% meta</th><th className={th + ' text-right'}>Kg em "Outros"</th></tr></thead>
        <tbody>{linhas.map((l, i) => (
          <tr key={l.e.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => ir(`comercial?eq=${l.e.id}`)}>
            <td className={td}>{i + 1}</td><td className={td + ' font-medium'}>{l.e.nome}</td><td className={tdNum}>{l.capt}</td><td className={tdNum}>{num(l.kg)}</td><td className={tdNum}>{num(l.meta)}</td>
            <td className={tdNum}><span className={l.kg >= l.meta ? 'text-emerald-700 font-semibold' : ''}>{pct(l.kg / (l.meta || 1), 0)}</span></td><td className={tdNum + ' text-slate-500'}>{l.outros ? num(l.outros) : '–'}</td>
          </tr>))}</tbody></Tabela>
      <div className="px-4 py-2 text-xs text-slate-500">Trimestre: 9.000 kg por posição; ano: 36.000 kg por posição (12 × 3.000). O volume de desligados fica em "Outros" e soma na equipe.</div>
    </Card>
  );
}

export function PosVendas() {
  const { st, comp, periodo, statusEquipe, user, q, ir } = useApp();
  const ds = st.ds;
  const equipes = useEquipes('PV');
  const eqUrl = q('eq') ?? (q('base') ? `com-${q('base')}` : null);
  const [eqSel, setEqSel] = useState<string>(eqUrl && equipes.some(e => e.id === eqUrl) ? eqUrl : user?.equipeId && equipes.some(e => e.id === user.equipeId) ? user.equipeId : equipes[0]?.id);
  useEffect(() => { if (eqUrl && equipes.some(e => e.id === eqUrl)) setEqSel(eqUrl); }, [eqUrl]); // eslint-disable-line
  const [det, setDet] = useState<{ t: string; s: string; l: Lancamento[] } | null>(null);
  const eq: Equipe | undefined = equipes.find(e => e.id === eqSel) ?? equipes[0];
  const r = periodo[comp];
  if (!eq) return <div><PageHeader titulo="Pós-Vendas" /><Card>Sem equipes de Pós-Vendas no seu escopo.</Card></div>;
  const res = r.resultados.filter(x => x.equipeId === eq.id);
  const membros = ds.profissionais.filter(p => p.equipeId === eq.id && p.cargo === 'consultor');
  const sup = res.find(x => x.profId === eq.supervisorId);
  const cols = ['Comissão × ocorrências', 'Reativação', 'Consumo extra', 'Venda de peças', 'Retirada de comodato', 'Indicação', 'Fidelizações'];
  const exportar = () => baixarCSV(`posvendas-${eq.id}-${comp}.csv`, [['Base', 'Matrícula', 'Nome', 'Lucro bruto', 'Meta', '%', 'Atendimento OC', ...cols, 'Total sem DSR', 'DSR %', 'Total a pagar'],
    ...membros.map(p => { const x = res.find(y => y.profId === p.id)!; return [nomeBase(ds, p.baseId), p.matricula ?? '', p.nome, x.lucroBruto ?? 0, x.metaLB ?? 0, x.pctLB ?? 0, x.atendimento ?? 0, ...cols.map(c => x.categorias[c] ?? 0), x.totalSemDSR, x.dsrPct, x.total]; })]);
  return (
    <div>
      <PageHeader titulo="Pós-Vendas" sub="Fechamento mensal no layout do Consolidado, com lucro bruto do TOTVS e novos negócios do Salesforce"
        acoes={<Btn variante="secundario" tam="sm" onClick={exportar}><Download size={14} />Excel</Btn>} />
      <NotaMensal />
      <div className="rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm px-4 py-2.5 mb-4">Faixas de comissão por lucro bruto, bases de indicação e fidelizações e o percentual do supervisor são <b>fictícios</b> e estão marcados como "aguardando confirmação" em Administração › Regras.</div>
      <div className="flex flex-wrap gap-2 mb-4">
        {equipes.map(e => { const s = statusEquipe(comp, e.id); return (
          <button key={e.id} onClick={() => setEqSel(e.id)} className={cx('rounded-xl border px-3 py-2 text-left', e.id === eq.id ? 'border-cg bg-cg-50 ring-2 ring-cg-100' : 'border-slate-200 bg-white')}>
            <div className="text-sm font-semibold">{e.nome}</div><div className="mt-1 flex items-center gap-2"><span className="text-xs tabular-nums text-slate-600">{brl(s.total, 0)}</span><StatusPill s={s.status} /></div>
          </button>); })}
      </div>
      <Card pad={false}>
        <div className="px-4 sm:px-5 py-4 border-b border-slate-100 flex flex-wrap justify-between gap-2">
          <div><div className="font-semibold text-slate-900">{eq.nome} · {nomeComp(comp, true)}</div><div className="text-xs text-slate-500">Supervisor: {nomeProf(ds, eq.supervisorId)} · DSR {pct(sup?.dsrPct ?? 0, 2)} (calendário do mês seguinte)</div></div>
          <button onClick={() => ir(`aprovacoes?eq=${eq.id}`)}><StatusPill s={statusEquipe(comp, eq.id).status} /></button>
        </div>
        <Tabela>
          <thead><tr><th className={th}>Base</th><th className={th}>Nome</th><th className={th + ' text-right'}>Lucro bruto</th><th className={th + ' text-right'}>Meta</th><th className={th + ' text-right'}>%</th><th className={th + ' text-right'}>Atend. OC</th>
            {cols.map(c => <th key={c} className={th + ' text-right'}>{c}</th>)}<th className={th + ' text-right'}>Sem DSR</th><th className={th + ' text-right'}>DSR</th><th className={th + ' text-right'}>Total a pagar</th></tr></thead>
          <tbody>
            {membros.map(p => { const x = res.find(y => y.profId === p.id); if (!x) return null; return (
              <tr key={p.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => setDet({ t: p.nome, s: `${eq.nome} · ${nomeComp(comp, true)}`, l: r.lancamentos.filter(l => l.profId === p.id) })}>
                <td className={td + ' text-slate-500'}>{nomeBase(ds, p.baseId)}</td><td className={td}><div className="font-medium">{p.nome}</div><div className="text-[11px] text-slate-500">Mat. {p.matricula}</div></td>
                <td className={tdNum}>{brl(x.lucroBruto ?? 0)}</td><td className={tdNum + ' text-slate-500'}>{brl(x.metaLB ?? 0)}</td>
                <td className={tdNum}><span className={(x.pctLB ?? 0) >= 1 ? 'text-emerald-700 font-semibold' : (x.pctLB ?? 0) < 0.9 ? 'text-red-600' : ''}>{pct(x.pctLB ?? 0, 2)}</span></td>
                <td className={tdNum}><span className={(x.atendimento ?? 1) < 0.92 ? 'text-amber-700 font-semibold' : ''}>{pct(x.atendimento ?? 0, 2)}</span></td>
                {cols.map(c => <td key={c} className={tdNum}>{brl(x.categorias[c] ?? 0)}</td>)}
                <td className={tdNum}>{brl(x.totalSemDSR)}</td><td className={tdNum + ' text-slate-500'}>{brl(x.dsr)}</td><td className={tdNum + ' font-semibold'}>{brl(x.total)}</td>
              </tr>); })}
          </tbody>
        </Tabela>
        {sup && <div className="px-4 sm:px-5 py-3 border-t border-slate-100 flex flex-wrap justify-between gap-2 text-sm cursor-pointer hover:bg-slate-50" onClick={() => setDet({ t: nomeProf(ds, eq.supervisorId), s: 'Supervisor de Pós-Vendas', l: r.lancamentos.filter(l => l.profId === eq.supervisorId) })}>
          <span><b>{nomeProf(ds, eq.supervisorId)}</b> · supervisor · participação fictícia sobre a equipe (exceto indicação)</span><span className="font-semibold tabular-nums text-cg">{brl(sup.total)}</span></div>}
      </Card>
      <LancamentosDrawer titulo={det?.t ?? ''} sub={det?.s ?? ''} lancs={det?.l ?? null} onClose={() => setDet(null)} />
    </div>
  );
}

export { LancamentosDrawer };
