import { useMemo, useState } from 'react';
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from 'recharts';
import { ChevronRight, Cloud, Database, ArrowLeft } from 'lucide-react';
import { useApp } from '../store';
import { Card, PageHeader, brl, num, pct, Tabela, th, td, tdNum, Avatar, ClassBadge, Segmentado, Tag, Kpi, cx, inputCls } from '../ui/ui';
import { nomeComp, trimestreDe, compDe } from '../engine/calendario';
import { nomeBase, nomeEquipe, nomeProf } from '../derivados';
import { ListaVendas } from './Vendas';
import { MODULOS_ATIVOS } from '../sim/seed';

const tt = { contentStyle: { borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 } };

export function Profissionais() {
  const { st, escopo, comp, periodo, ir, user } = useApp();
  const [q, setQ] = useState('');
  const [mod, setMod] = useState<'todos' | 'COM' | 'PV'>('todos');
  if (user?.cargo === 'consultor') return <Ficha id={user.id} />;
  const ds = st.ds;
  const lista = ds.profissionais.filter(p => (p.cargo === 'consultor' || p.cargo === 'supervisor') && (escopo.tudo || escopo.profIds.has(p.id)))
    .filter(p => mod === 'todos' || p.modulo === mod)
    .filter(p => !q || p.nome.toLowerCase().includes(q.toLowerCase()) || (p.matricula ?? '').includes(q));
  return (
    <div>
      <PageHeader titulo="Profissionais" sub="Pesquise por nome ou matrícula; a ficha reúne tudo o que está ligado à pessoa no Salesforce e no TOTVS" />
      <div className="flex flex-wrap gap-2 mb-4">
        <input className={inputCls + ' max-w-xs'} placeholder="Nome ou matrícula" value={q} onChange={e => setQ(e.target.value)} />
        {MODULOS_ATIVOS.includes('PV') && <Segmentado opcoes={[{ v: 'todos', t: 'Todos' }, { v: 'COM', t: 'Comercial' }, { v: 'PV', t: 'Pós-Vendas' }]} valor={mod} onChange={setMod} />}
      </div>
      <Card pad={false}>
        <Tabela><thead><tr><th className={th}>Profissional</th><th className={th}>Matrícula</th><th className={th}>Módulo</th><th className={th}>Base / equipe</th><th className={th + ' text-right'}>Indicador do mês</th><th className={th + ' text-right'}>Comissão {nomeComp(comp)}</th><th className={th}></th></tr></thead>
          <tbody>{lista.map(p => { const x = periodo[comp].resultados.find(y => y.profId === p.id); return (
            <tr key={p.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => ir(`ficha/${p.id}`)}>
              <td className={td}><div className="flex items-center gap-2"><Avatar nome={p.nome} tam={28} /><div><div className="font-medium">{p.nome}{p.desligado && <span className="ml-2"><Tag cor="red">desligado</Tag></span>}</div><div className="text-[11px] text-slate-500">{p.titulo}</div></div></div></td>
              <td className={td + ' tabular-nums'}>{p.matricula ?? '—'}</td><td className={td}><Tag cor={p.modulo === 'COM' ? 'blue' : 'violet'}>{p.modulo === 'COM' ? 'Comercial' : 'Pós-Vendas'}</Tag></td>
              <td className={td + ' text-slate-600'}>{p.baseId ? nomeBase(ds, p.baseId) : nomeEquipe(ds, p.equipeId)}</td>
              <td className={tdNum}>{p.modulo === 'COM' ? `${num(x?.kgRanking ?? 0)} kg` : pct(x?.pctLB ?? 0)}</td><td className={tdNum + ' font-semibold'}>{brl(x?.total ?? 0)}</td>
              <td className={td}><ChevronRight size={16} className="text-slate-300" /></td>
            </tr>); })}</tbody></Tabela>
      </Card>
    </div>
  );
}

export function Ficha({ id }: { id: string }) {
  const { st, comp, comps, periodo, escopo, abrirMemoria, ir, user } = useApp();
  const ds = st.ds;
  const p = ds.profissionais.find(x => x.id === id);
  const [aba, setAba] = useState<'resumo' | 'vendas' | 'lancamentos' | 'origem'>('resumo');
  const [gran, setGran] = useState<'mes' | 'tri' | 'ano'>('mes');
  const serie = useMemo(() => {
    if (!p) return [];
    const pontos = comps.map(c => {
      const x = periodo[c].resultados.find(y => y.profId === p.id);
      const eq = periodo[c].resultados.filter(y => y.equipeId === p.equipeId && ds.profissionais.find(q => q.id === y.profId)?.cargo === p.cargo && !ds.profissionais.find(q => q.id === y.profId)?.desligado);
      const ind = (y: any) => p.cargo === 'supervisor' ? (y?.pctMeta ?? 0) * 100 : p.modulo === 'COM' ? y?.kgRanking ?? 0 : (y?.pctLB ?? 0) * 100;
      return { c, comissao: x?.total ?? 0, ind: ind(x), media: eq.length ? eq.reduce((s, y) => s + ind(y), 0) / eq.length : 0 };
    });
    const agrupa = (k: (c: string) => string, rot: (k: string) => string) => {
      const m = new Map<string, typeof pontos>();
      pontos.forEach(pt => { const kk = k(pt.c); m.set(kk, [...(m.get(kk) ?? []), pt]); });
      return [...m.entries()].map(([kk, ps]) => ({ rot: rot(kk), Comissão: ps.reduce((s, x) => s + x.comissao, 0), Indicador: Math.round(ps.reduce((s, x) => s + x.ind, 0) / (p.modulo === 'COM' && p.cargo !== 'supervisor' ? 1 : ps.length)), 'Média da equipe': Math.round(ps.reduce((s, x) => s + x.media, 0) / (p.modulo === 'COM' && p.cargo !== 'supervisor' ? 1 : ps.length)) }));
    };
    if (gran === 'tri') return agrupa(trimestreDe, k => k.replace('-T', ' · T'));
    if (gran === 'ano') return agrupa(c => c.slice(0, 4), k => k);
    return pontos.map(pt => ({ rot: nomeComp(pt.c), Comissão: pt.comissao, Indicador: Math.round(pt.ind * 10) / 10, 'Média da equipe': Math.round(pt.media * 10) / 10 }));
  }, [p, comps, periodo, ds.profissionais, gran]);

  if (!p || !(escopo.tudo || escopo.profIds.has(p.id))) return <Card>Profissional fora do seu escopo de acesso.</Card>;
  const r = periodo[comp];
  const x = r.resultados.find(y => y.profId === p.id);
  const idx = comps.indexOf(comp);
  const xAnt = idx > 0 ? periodo[comps[idx - 1]].resultados.find(y => y.profId === p.id) : undefined;
  const lancs = r.lancamentos.filter(l => l.profId === p.id);
  const anoTotal = comps.filter(c => c.slice(0, 4) === comp.slice(0, 4) && c <= comp).reduce((s, c) => s + (periodo[c].resultados.find(y => y.profId === p.id)?.total ?? 0), 0);
  const indLabel = p.cargo === 'supervisor' ? '% da meta da equipe' : p.modulo === 'COM' ? 'Kg captado' : '% do lucro bruto';
  const ultimos3 = serie.slice(-3), anteriores3 = serie.slice(-6, -3);
  const tend = gran === 'mes' && anteriores3.length === 3 ? (ultimos3.reduce((s, v) => s + v.Indicador, 0) - anteriores3.reduce((s, v) => s + v.Indicador, 0)) / Math.max(1, anteriores3.reduce((s, v) => s + v.Indicador, 0)) : 0;

  // Origem: registros das fontes ligados à pessoa
  const capts = ds.captacoes.filter(c => c.vendedorSF === p.codSF).sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
  const ocs = ds.ocorrencias.filter(o => o.ownerSF === p.codSF && o.tipo !== 'atendimento').sort((a, b) => (b.conclusao ?? '').localeCompare(a.conclusao ?? ''));
  const opps = ds.oportunidades.filter(o => o.ownerSF === p.codSF);
  const oss = ds.os.filter(o => o.codRepres === p.codTotvs).sort((a, b) => (b.dtConclusao ?? '9').localeCompare(a.dtConclusao ?? '9'));
  const conta = (cid: string) => ds.contas.find(c => c.id === cid)?.nome ?? cid;

  return (
    <div>
      {user?.cargo !== 'consultor' && <button onClick={() => ir('profissionais')} className="text-sm text-slate-500 flex items-center gap-1 mb-3 hover:text-cg"><ArrowLeft size={15} />Profissionais</button>}
      <Card className="mb-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <Avatar nome={p.nome} tam={56} />
          <div className="flex-1 min-w-0">
            <div className="text-xl font-semibold text-slate-900">{p.nome} {p.desligado && <Tag cor="red">desligado</Tag>}</div>
            <div className="text-sm text-slate-500">{p.titulo}</div>
            <div className="flex flex-wrap gap-x-5 gap-y-1 mt-2 text-xs text-slate-600">
              <span>Matrícula <b>{p.matricula ?? 'não localizada'}</b></span><span>Base <b>{nomeBase(ds, p.baseId)}</b></span><span>Equipe <b>{nomeEquipe(ds, p.equipeId)}</b></span>
              {p.equipeId && <span>Supervisor <b>{nomeProf(ds, ds.equipes.find(e => e.id === p.equipeId)!.supervisorId)}</b></span>}
              <span>Salesforce <b>{p.codSF ?? '—'}</b></span><span>TOTVS <b>{p.codTotvs ?? '—'}</b></span>
            </div>
          </div>
          <Segmentado opcoes={[{ v: 'resumo', t: 'Evolução' }, ...(p.cargo === 'consultor' ? [{ v: 'vendas' as const, t: 'Vendas' }] : []), { v: 'lancamentos', t: 'Lançamentos' }, { v: 'origem', t: 'Origem' }]} valor={aba} onChange={setAba} />
        </div>
      </Card>

      {aba === 'resumo' && <>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Kpi onClick={() => setAba('lancamentos')} rotulo={`Comissão ${nomeComp(comp)}`} valor={brl(x?.total ?? 0)} sub={xAnt ? `${(x?.total ?? 0) >= xAnt.total ? '+' : ''}${pct(((x?.total ?? 0) - xAnt.total) / (xAnt.total || 1))} vs mês anterior` : ''} />
          <Kpi onClick={() => setAba(p.cargo === 'consultor' ? 'vendas' : 'lancamentos')} rotulo={indLabel} valor={p.cargo === 'supervisor' ? pct(x?.pctMeta ?? 0) : p.modulo === 'COM' ? `${num(x?.kgRanking ?? 0)} kg` : pct(x?.pctLB ?? 0)} sub={p.modulo === 'COM' && p.cargo === 'consultor' ? `${x?.captacoes ?? 0} captações · ${x?.granel ?? 0} granel` : p.modulo === 'PV' && p.cargo === 'consultor' ? `Atendimento OC ${pct(x?.atendimento ?? 0)}` : ''} />
          <Kpi onClick={() => setAba('lancamentos')} rotulo={`Acumulado ${comp.slice(0, 4)}`} valor={brl(anoTotal, 0)} sub="ver lançamentos" />
          <Kpi rotulo="Tendência (3 meses × 3 anteriores)" valor={<span className={tend >= 0 ? 'text-emerald-600' : 'text-red-600'}>{tend >= 0 ? '+' : ''}{pct(tend, 0)}</span>} sub={tend <= -0.15 ? 'Queda de produtividade: oportunidade de desenvolvimento' : tend >= 0.15 ? 'Crescimento consistente' : 'Estável'} destaque={tend <= -0.15 ? 'erro' : undefined} />
        </div>
        <Card className="mt-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3"><div className="font-semibold text-slate-800">Comissão e {indLabel.toLowerCase()} · comparação com a média da equipe</div><Segmentado opcoes={[{ v: 'mes', t: 'Mensal' }, { v: 'tri', t: 'Trimestral' }, { v: 'ano', t: 'Anual' }]} valor={gran} onChange={setGran} /></div>
          <div className="h-72">
            <ResponsiveContainer>
              <ComposedChart data={serie} margin={{ left: 0, right: 0, top: 4 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef2f7" />
                <XAxis dataKey="rot" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis yAxisId="a" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} tickFormatter={v => `${Math.round(v / 1000)}k`} width={40} />
                <YAxis yAxisId="b" orientation="right" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} width={44} />
                <Tooltip {...tt} formatter={((v: number, n: string) => n === 'Comissão' ? brl(v) : num(v, 1)) as any} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar yAxisId="a" dataKey="Comissão" fill="#C9D9F0" radius={[4, 4, 0, 0]} />
                <Line yAxisId="b" type="monotone" dataKey="Indicador" name={indLabel} stroke="#003E88" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line yAxisId="b" type="monotone" dataKey="Média da equipe" stroke="#EE1B24" strokeWidth={1.5} strokeDasharray="5 4" dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <div className="text-[11px] text-slate-400 mt-2">Cada módulo é comparado só com o próprio indicador.</div>
        </Card>
        {x && <Card className="mt-4"><div className="font-semibold text-slate-800 mb-3">Comissão por categoria · {nomeComp(comp, true)}</div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">{Object.entries(x.categorias).map(([k, v]) => <div key={k} onClick={() => setAba('lancamentos')} className="rounded-lg bg-slate-50 hover:bg-cg-50 cursor-pointer px-3 py-2"><div className="text-xs text-slate-500">{k}</div><div className="font-semibold tabular-nums">{brl(v)}</div></div>)}
            <div className="rounded-lg bg-slate-50 px-3 py-2"><div className="text-xs text-slate-500">DSR ({pct(x.dsrPct, 2)})</div><div className="font-semibold tabular-nums">{brl(x.dsr)}</div></div>
            <div className="rounded-lg bg-cg text-white px-3 py-2"><div className="text-xs text-cg-100">Total</div><div className="font-semibold tabular-nums">{brl(x.total)}</div></div></div></Card>}
      </>}

      {aba === 'vendas' && <ListaVendas profId={p.id} limitar />}

      {aba === 'lancamentos' && (
        <Card pad={false}>
          <Tabela><thead><tr><th className={th}>Categoria</th><th className={th}>Cliente / referência</th><th className={th}>Situação</th><th className={th}>Parcela</th><th className={th}>Classificação</th><th className={th + ' text-right'}>Valor</th></tr></thead>
            <tbody>{lancs.map(l => (
              <tr key={l.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => abrirMemoria(l)}>
                <td className={td + ' font-medium'}>{l.categoria}</td><td className={td + ' max-w-[260px] truncate'}>{l.clienteNome ?? '—'}</td><td className={td + ' text-slate-600'}>{l.situacao ?? '—'}</td><td className={td}>{l.parcela}</td><td className={td}><ClassBadge c={l.classificacao} /></td>
                <td className={tdNum + (l.classificacao === 'bloqueado' ? ' line-through text-slate-400' : ' font-semibold')}>{brl(l.valor)}</td>
              </tr>))}</tbody></Tabela>
          {lancs.length === 0 && <div className="p-6 text-sm text-slate-500 text-center">Sem lançamentos em {nomeComp(comp, true)}.</div>}
        </Card>
      )}

      {aba === 'origem' && (
        <div className="grid lg:grid-cols-2 gap-4">
          <Card pad={false}><div className="px-4 py-3 border-b border-slate-100 font-semibold flex items-center gap-2"><Cloud size={16} className="text-sky-600" />Salesforce (simulado) · {capts.length} captações, {opps.length} oportunidades, {ocs.length} ocorrências</div>
            <div className="max-h-[480px] overflow-y-auto divide-y divide-slate-100">
              {capts.slice(0, 60).map(c => <div key={c.id} className="px-4 py-2 text-sm flex justify-between gap-2"><div className="min-w-0"><div className="truncate font-medium">{conta(c.contaId)}</div><div className="text-xs text-slate-500">Captação {c.id} · {c.qtd}× {c.recipiente} · {c.contratoMeses} meses · {c.assinado ? 'assinado' : 'sem assinatura'}{!c.novaCaptacao && ' · outra linha'}</div></div><span className="text-xs text-slate-500 whitespace-nowrap">{compDe(c.criadoEm) && nomeComp(compDe(c.criadoEm)!)}</span></div>)}
              {opps.slice(0, 20).map(o => <div key={o.id} className="px-4 py-2 text-sm flex justify-between gap-2"><div className="min-w-0"><div className="truncate font-medium">{conta(o.contaId)}</div><div className="text-xs text-slate-500">Oportunidade {o.proposta} · {o.descricao} · {brl(o.valor)}</div></div><span className="text-xs text-slate-500">{nomeComp(o.fechamento.slice(0, 7))}</span></div>)}
              {ocs.slice(0, 40).map(o => <div key={o.id} className="px-4 py-2 text-sm flex justify-between gap-2"><div className="min-w-0"><div className="truncate font-medium">{conta(o.contaId)}</div><div className="text-xs text-slate-500">Ocorrência {o.numero} · {o.tipo.replace('_', ' ')}</div></div><span className="text-xs text-slate-500">{o.conclusao ? nomeComp(o.conclusao.slice(0, 7)) : 'aberta'}</span></div>)}
            </div></Card>
          <Card pad={false}><div className="px-4 py-3 border-b border-slate-100 font-semibold flex items-center gap-2"><Database size={16} className="text-teal-600" />TOTVS Datasul (simulado) · {oss.length} OS do representante {p.codTotvs}</div>
            <div className="max-h-[480px] overflow-y-auto divide-y divide-slate-100">
              {oss.slice(0, 80).map(o => <div key={o.nr} className="px-4 py-2 text-sm flex justify-between gap-2"><div className="min-w-0"><div className="truncate font-medium">OS {o.nr} · {o.item}</div><div className="text-xs text-slate-500">Cliente {o.codCliente} · motivo {o.motivo} · {o.situacao}</div></div><span className={cx('text-xs whitespace-nowrap', o.dtConclusao ? 'text-slate-500' : 'text-amber-600')}>{o.dtConclusao ? o.dtConclusao.split('-').reverse().join('/') : 'aberta'}</span></div>)}
            </div></Card>
        </div>
      )}
    </div>
  );
}
