import { SIMULACAO } from '../config';
import React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from 'recharts';
import { AlertOctagon, TrendingUp, TrendingDown, Target, ChevronRight, Award, Flame, Tv, Zap, Bot, Scale, Package, Clock, Maximize2, X } from 'lucide-react';
import { useApp, HOJE, COMP_ATUAL } from '../store';
import { Card, brl, brlK, num, pct, StatusPill, Avatar, ClassBadge, cx } from '../ui/ui';
import { Contador, Sparkline, Anel, CalendarioCalor, MapaBases, Confete, AoVivo } from '../ui/efeitos';
import { nomeComp } from '../engine/calendario';
import { nomeProf, nomeBase, resumoPeriodo, lancsDoPeriodo, porDia, ehMensal } from '../derivados';
import type { Lancamento } from '../engine/types';
import { potencialConsultor } from '../potencial';
import { Conexao, useMenu } from '../ui/Layout';

const tt = { contentStyle: { borderRadius: 14, border: '1px solid #e2e8f0', fontSize: 12, boxShadow: '0 10px 30px rgba(0,0,0,.08)' } };
const fmtBRL = (v: number) => brl(v);
const fmtBRL0 = (v: number) => brl(v, 0);
const CATS_LANC = ['Captações', 'Transferidos', 'Prêmio meta', 'Prêmio granel', 'Peças e serviços', 'Comissão × ocorrências', 'Reativação', 'Consumo extra', 'Retirada de comodato', 'Indicação'];

export default function Painel() {
  const { user } = useApp();
  if (user?.cargo === 'consultor') return <PainelConsultor />;
  return <PainelGestor />;
}

/** Itens do "acontecendo agora": lançamentos trazidos pelas últimas sincronizações; sem elas, os mais recentes do mês. */
function useFeed(noEscopo: (eq: string, p: string) => boolean, limite = 8) {
  const { st, periodo } = useApp();
  return useMemo(() => {
    const ls = periodo[COMP_ATUAL].lancamentos.filter(l => noEscopo(l.equipeId, l.profId) && !ehMensal(l) && l.tipo !== 'dsr' && l.valor > 0 || (noEscopo(l.equipeId, l.profId) && l.classificacao === 'bloqueado' && !ehMensal(l)));
    const novos: { l: Lancamento; hora: string; novo: boolean }[] = [];
    const usados = new Set<string>();
    for (const s of st.syncs) {
      for (const l of ls) if (!usados.has(l.id) && l.origemIds?.some(id => s.ids.includes(id))) { usados.add(l.id); novos.push({ l, hora: s.data.slice(11, 16), novo: true }); }
    }
    const resto = ls.filter(l => !usados.has(l.id)).sort((a, b) => b.data.localeCompare(a.data) || b.valor - a.valor).map(l => ({ l, hora: l.data.split('-').reverse().slice(0, 2).join('/'), novo: false }));
    return [...novos, ...resto].slice(0, limite);
  }, [st.syncs, periodo, noEscopo, limite]);
}

function Feed({ itens, escuro }: { itens: ReturnType<typeof useFeed>; escuro?: boolean }) {
  const { st, abrirMemoria } = useApp();
  return (
    <div className="space-y-1">
      {itens.map(({ l, hora, novo }) => (
        <button key={l.id} onClick={() => abrirMemoria(l)} className={cx('w-full flex items-center gap-3 rounded-xl px-2.5 py-2 text-left transition', novo && 'feed-novo', escuro ? 'hover:bg-white/5' : 'hover:bg-slate-50')}>
          <span className={cx('text-[11px] tabular-nums w-11 shrink-0', escuro ? 'text-slate-400' : 'text-slate-500')}>{hora}</span>
          <span className={cx('w-2 h-2 rounded-full shrink-0', l.classificacao === 'bloqueado' ? 'bg-red-500' : novo ? 'bg-emerald-500 animate-pulse' : 'bg-cg-200')} />
          <div className="min-w-0 flex-1">
            <div className={cx('text-sm font-medium truncate', escuro ? 'text-white' : 'text-slate-800')}>{nomeProf(st.ds, l.profId)} <span className={escuro ? 'text-slate-400 font-normal' : 'text-slate-400 font-normal'}>· {l.categoria}</span></div>
            <div className={cx('text-xs truncate', escuro ? 'text-slate-400' : 'text-slate-500')}>{l.clienteNome ?? ''}{l.classificacao === 'bloqueado' ? ` · bloqueado: ${l.motivos[0]}` : ''}</div>
          </div>
          <span className={cx('text-sm font-semibold tabular-nums shrink-0', l.classificacao === 'bloqueado' ? 'text-red-400 line-through' : escuro ? 'text-emerald-300' : 'text-emerald-600')}>+{brl(l.valor, 0)}</span>
        </button>
      ))}
    </div>
  );
}

export interface FiltroGeo { regional: string; uf: string; base: string }
function useDadosGestor(geo: FiltroGeo = { regional: '', uf: '', base: '' }) {
  const { st, per, comps, periodo, escopo: escopoBase, statusEquipe } = useApp();
  const ds = st.ds;
  const escopo = useMemo(() => {
    if (!geo.regional && !geo.uf && !geo.base) return escopoBase;
    const ok = (eqId: string) => { const e = ds.equipes.find(x => x.id === eqId); if (!e) return false; const b = ds.bases.find(x => x.id === e.baseId);
      return (!geo.regional || e.regionalId === geo.regional) && (!geo.uf || b?.uf === geo.uf) && (!geo.base || e.baseId === geo.base); };
    const equipeIds = new Set([...escopoBase.equipeIds].filter(ok));
    const profIds = new Set([...escopoBase.profIds].filter(id => { const p = ds.profissionais.find(x => x.id === id); return p?.equipeId ? equipeIds.has(p.equipeId) : false; }));
    return { equipeIds, profIds, tudo: false };
  }, [escopoBase, geo.regional, geo.uf, geo.base, ds]);
  const noEscopo = useMemo(() => (eq: string, _p: string) => escopo.tudo || escopo.equipeIds.has(eq), [escopo]);
  const res = resumoPeriodo(periodo, per, noEscopo);
  const equipesEsc = ds.equipes.filter(e => escopo.tudo || escopo.equipeIds.has(e.id));
  const temCom = equipesEsc.some(e => e.modulo === 'COM'), temPV = equipesEsc.some(e => e.modulo === 'PV');
  const metaKg = per.oficial ? equipesEsc.filter(e => e.modulo === 'COM').reduce((s, e) => s + e.posicoes * 3000, 0) * per.comps.length : 0;
  const lsPer = lancsDoPeriodo(periodo, per).filter(l => noEscopo(l.equipeId, l.profId));
  const dias = porDia(lsPer);
  // série: diária para períodos curtos, mensal para os longos
  const diaria = per.tipo === 'dia' || per.tipo === '7d' || per.tipo === 'mes' || per.tipo === 'custom';
  const serie = diaria
    ? (() => { const out: any[] = []; const d0 = new Date(per.ini + 'T12:00:00Z'), d1 = new Date(per.fim + 'T12:00:00Z'); for (let d = new Date(d0); d <= d1; d.setUTCDate(d.getUTCDate() + 1)) { const k = d.toISOString().slice(0, 10); const doDia = lsPer.filter(l => l.data === k && l.classificacao !== 'bloqueado' && !ehMensal(l)); out.push({ k, x: k.slice(8) + '/' + k.slice(5, 7), Comercial: doDia.filter(l => l.modulo === 'COM').reduce((s, l) => s + l.valor, 0), 'Pós-Vendas': doDia.filter(l => l.modulo === 'PV').reduce((s, l) => s + l.valor, 0) }); } return out; })()
    : per.comps.map(c => ({ k: c, x: nomeComp(c), Comercial: periodo[c].resultados.filter(x => noEscopo(x.equipeId, x.profId) && x.modulo === 'COM').reduce((s, x) => s + x.total, 0), 'Pós-Vendas': periodo[c].resultados.filter(x => noEscopo(x.equipeId, x.profId) && x.modulo === 'PV').reduce((s, x) => s + x.total, 0) }));
  const spark = comps.map(c => periodo[c].resultados.filter(x => noEscopo(x.equipeId, x.profId)).reduce((s, x) => s + x.total, 0));
  const sparkKg = comps.map(c => periodo[c].resultados.filter(x => noEscopo(x.equipeId, x.profId) && x.modulo === 'COM' && !x.supervisor).reduce((s, x) => s + (x.kgRanking ?? 0), 0));
  const bases = ds.bases.filter(b => escopo.tudo || equipesEsc.some(e => e.baseId === b.id || (e.modulo === 'PV' && e.regionalId === b.regionalId))).map(b => {
    const f = (l: Lancamento) => l.classificacao !== 'bloqueado' && (ds.profissionais.find(p => p.id === l.profId)?.baseId ?? ds.equipes.find(e => e.id === l.equipeId)?.baseId) === b.id;
    const r = resumoPeriodo(periodo, per, (eq, p) => noEscopo(eq, p) && (ds.profissionais.find(x => x.id === p)?.baseId ?? ds.equipes.find(e => e.id === eq)?.baseId) === b.id);
    // Na base real pode haver várias equipes do Comercial (uma por supervisor) ou nenhuma (ex.: base só de Revenda).
    const posicoes = ds.equipes.filter(e => e.modulo === 'COM' && e.baseId === b.id).reduce((s, e) => s + (e.posicoes || 0), 0);
    const meta = posicoes * 3000 * (per.oficial ? per.comps.length : 1);
    return { id: b.id, nome: b.nome, total: r.total, kg: r.kg, meta, pctMeta: meta > 0 ? r.kg / meta : 0, lancs: lsPer.filter(f).length };
  }).sort((a, b) => b.total - a.total);
  const statusLista = equipesEsc.map(e => ({ e, ...statusEquipe(per.comps[per.comps.length - 1], e.id) }));
  return { ds, res, temCom, temPV, metaKg, serie, spark, sparkKg, bases, statusLista, noEscopo, dias, lsPer, equipesEsc, escopo };
}

function PainelGestor() {
  const { user, st, per, comps, periodo, ir, pulso, irDia, abrirMemoria, setComp: setCompG, escopo: escopoUser } = useApp();
  const [geo, setGeo] = useState<FiltroGeo>({ regional: '', uf: '', base: '' });
  const d = useDadosGestor(geo);
  const escopo = d.escopo;
  const menuIds = new Set(useMenu().map(m => m.id));
  const irSe = (rota: string, alt?: string) => { const r0 = rota.split('?')[0]; if (menuIds.has(r0)) ir(rota); else if (alt) ir(alt); };
  const basesUser = st.ds.bases.filter(b => escopoUser.tudo || st.ds.equipes.some(e => e.baseId === b.id && escopoUser.equipeIds.has(e.id)));
  const ufs = [...new Set(basesUser.map(b => b.uf))];
  const regs = st.ds.regionais.filter(r => basesUser.some(b => b.regionalId === r.id));
  const { ds, res } = d;
  const feed = useFeed(d.noEscopo);
  const [pulsando, setPulsando] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!pulso || !st.syncs[0]) return;
    const ids = st.syncs[0].ids;
    const bs = new Set(periodo[COMP_ATUAL].lancamentos.filter(l => l.origemIds?.some(i => ids.includes(i))).map(l => ds.profissionais.find(p => p.id === l.profId)?.baseId).filter(Boolean) as string[]);
    setPulsando(bs); const t = setTimeout(() => setPulsando(new Set()), 4500); return () => clearTimeout(t);
  }, [pulso, st.syncs]); // eslint-disable-line
  const idx = comps.indexOf(COMP_ATUAL);
  const destaques = useMemo(() => {
    const ult = comps.slice(idx - 2, idx + 1), ant = comps.slice(idx - 5, idx - 2);
    return ds.profissionais.filter(p => p.cargo === 'consultor' && !p.desligado && (escopo.tudo || escopo.profIds.has(p.id))).map(p => {
      const val = (c: string) => { const x = periodo[c].resultados.find(y => y.profId === p.id); return p.modulo === 'COM' ? x?.kgRanking ?? 0 : x?.pctLB ?? 0; };
      const a = ant.reduce((s, c) => s + val(c), 0) / 3, u = ult.reduce((s, c) => s + val(c), 0) / 3;
      return { p, var: a ? (u - a) / a : 0 };
    }).sort((a, b) => b.var - a.var);
  }, [idx, comps, ds.profissionais, escopo, periodo]);
  const etapas = ['aguardando_supervisor', 'bloqueado', 'devolvido', 'aguardando_regional', 'aguardando_geral', 'aprovado'] as const;
  const bloq = d.lsPer.filter(l => l.classificacao === 'bloqueado');
  const maxBase = Math.max(1, ...d.bases.map(b => b.total));
  const tituloBase = user!.cargo === 'presidente' ? 'Visão da empresa' : user!.cargo === 'supervisor' ? 'Minha equipe' : user!.cargo === 'regional' ? 'Minha regional' : user!.cargo === 'admin' ? 'Visão geral' : `Visão do ${user!.modulo === 'COM' ? 'Comercial' : 'Pós-Vendas'}`;
  const UFN: Record<string, string> = { SP: 'São Paulo', PR: 'Paraná', SC: 'Santa Catarina', RS: 'Rio Grande do Sul' };
  const titulo = geo.base ? `Base ${st.ds.bases.find(b => b.id === geo.base)?.nome}` : geo.uf ? (UFN[geo.uf] ?? geo.uf) : geo.regional ? (st.ds.regionais.find(r => r.id === geo.regional)?.nome ?? '') : tituloBase;
  const totalLancs = Object.values(periodo).reduce((s, r) => s + r.lancamentos.length, 0);

  return (
    <div className="space-y-4">
      {/* Faixa de destaque */}
      <div className="entrar relative overflow-hidden rounded-3xl bg-gradient-to-br from-cg-900 via-cg-700 to-cg-500 text-white p-5 sm:p-7 shadow-xl">
        <div className="absolute -right-20 -top-24 w-80 h-80 rounded-full bg-white/5" />
        <div className="absolute right-40 -bottom-24 w-64 h-64 rounded-full bg-flame/20 blur-3xl" />
        <div className="relative grid lg:grid-cols-[1.3fr_1fr] gap-6 items-end">
          <div>
            <div className="flex flex-wrap items-center gap-3 text-sm text-cg-100"><span className="font-semibold text-white">{titulo}</span><span>·</span><span>{per.rotulo}</span><span className="hidden sm:inline-flex"><AoVivo texto="Atualização automática" escuro /></span></div>
            <div className="mt-4 text-xs uppercase tracking-wider text-cg-100">{per.oficial ? 'Comissões do período (com DSR)' : 'Comissões geradas no período'}</div>
            <button onClick={() => ir('comissoes')} title="Ver os lançamentos" className="block text-left text-4xl sm:text-5xl font-bold mt-1 hover:opacity-90"><Contador valor={res.total} formato={fmtBRL0} /></button>
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              {d.temCom && <button onClick={() => ir('comercial')} className="rounded-full bg-white/10 hover:bg-white/20 px-2.5 py-1">Comercial <b className="tabular-nums">{brlK(res.com)}</b> →</button>}
              {d.temPV && <button onClick={() => ir('posvendas')} className="rounded-full bg-white/10 hover:bg-white/20 px-2.5 py-1">Pós-Vendas <b className="tabular-nums">{brlK(res.pv)}</b> →</button>}
              <button onClick={() => ir('comissoes')} className="rounded-full bg-emerald-400/20 hover:bg-emerald-400/30 text-emerald-100 px-2.5 py-1 inline-flex items-center gap-1"><Bot size={13} />100% automático · 0 digitações manuais</button>
            </div>
            {!per.oficial && <div className="mt-2 text-[11px] text-cg-100">Produção por data. Prêmios, DSR e comissão de supervisores entram no fechamento do mês.</div>}
          </div>
          <div className="hidden lg:block">
            <div className="text-xs text-cg-100 mb-1">Últimos 12 meses</div>
            <button onClick={() => ir('relatorios')} className="block w-full" title="Ver relatórios"><Sparkline dados={d.spark} cor="#ffffff" altura={84} /></button>
            {user!.cargo === 'admin' && (
              <button onClick={() => ir('tv')} className="mt-3 inline-flex items-center gap-2 rounded-xl bg-white text-cg px-3.5 py-2 text-sm font-semibold hover:bg-cg-50"><Tv size={16} />Modo TV ao vivo</button>
            )}
          </div>
        </div>
      </div>

      {/* Visão geográfica */}
      {(basesUser.length > 1) && (
        <div className="entrar flex flex-wrap items-center gap-2 rounded-2xl bg-white border border-slate-200 shadow-card px-3 py-2.5">
          <span className="text-xs font-semibold text-slate-500 mr-1">Ver por</span>
          <button onClick={() => setGeo({ regional: '', uf: '', base: '' })} className={cx('rounded-lg px-3 py-1.5 text-xs font-semibold', !geo.regional && !geo.uf && !geo.base ? 'bg-cg text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200')}>{escopoUser.tudo ? 'Brasil (todas as bases)' : 'Todas as minhas bases'}</button>
          {regs.length > 1 && <select value={geo.regional} onChange={e => setGeo({ regional: e.target.value, uf: '', base: '' })} className={cx('rounded-lg border px-2 py-1.5 text-xs font-semibold', geo.regional ? 'border-cg text-cg bg-cg-50' : 'border-slate-300 text-slate-700')}><option value="">Regional</option>{regs.map(r => <option key={r.id} value={r.id}>{r.nome}</option>)}</select>}
          {ufs.length > 1 && <select value={geo.uf} onChange={e => setGeo({ regional: '', uf: e.target.value, base: '' })} className={cx('rounded-lg border px-2 py-1.5 text-xs font-semibold', geo.uf ? 'border-cg text-cg bg-cg-50' : 'border-slate-300 text-slate-700')}><option value="">Estado</option>{ufs.map(u => <option key={u} value={u}>{u}</option>)}</select>}
          <select value={geo.base} onChange={e => setGeo({ regional: '', uf: '', base: e.target.value })} className={cx('rounded-lg border px-2 py-1.5 text-xs font-semibold', geo.base ? 'border-cg text-cg bg-cg-50' : 'border-slate-300 text-slate-700')}><option value="">Base</option>{basesUser.map(b => <option key={b.id} value={b.id}>{b.nome} ({b.uf})</option>)}</select>
          <span className="text-xs text-slate-400 ml-auto hidden md:inline">Para um consultor, use a busca por nome ou matrícula, ou toque nos destaques</span>
        </div>
      )}

      {/* Indicadores */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        {d.temCom ? <KpiCard i={1} icone={<Target size={16} />} rotulo={per.oficial ? 'Kg captado × meta' : 'Kg captado'} valor={<Contador valor={res.kg} formato={v => `${num(v)} kg`} />}
          sub={per.oficial ? `${pct(res.kg / (d.metaKg || 1), 0)} da meta de ${num(d.metaKg)} kg` : `${res.capt} captações`} spark={d.sparkKg} onClick={() => ir('comercial?aba=ranking')} />
          : <KpiCard i={1} icone={<Target size={16} />} rotulo="Lucro bruto do Pós-Vendas" valor={brlK(res.lb)} onClick={() => ir('posvendas')} />}
        {d.temCom ? <KpiCard i={2} icone={<Scale size={16} />} rotulo="Comissão comercial por kg" valor={res.kg ? brl(res.com / res.kg) : '—'} sub="Retorno da remuneração variável" onClick={() => irSe('comparativo', 'comercial')} />
          : <KpiCard i={2} icone={<Scale size={16} />} rotulo="Comissão sobre lucro bruto" valor={res.lb ? pct(res.pv / res.lb, 2) : '—'} onClick={() => ir('posvendas')} />}
        <KpiCard i={3} icone={<Zap size={16} />} rotulo="Lançamentos automáticos" valor={<Contador valor={per.oficial ? d.lsPer.length : d.lsPer.length} formato={v => num(v)} />} sub={`${num(totalLancs)} no histórico, nenhum digitado`} onClick={() => ir('comissoes')} />
        <KpiCard i={4} icone={<AlertOctagon size={16} />} rotulo="Pendências bloqueantes" valor={bloq.length} sub={`${d.lsPer.filter(l => l.classificacao === 'atencao').length} em atenção · tocar para ver`} alerta={bloq.length > 0} onClick={() => irSe('excecoes', 'comissoes?cls=bloqueado')} />
      </div>

      <div className="grid xl:grid-cols-3 gap-4">
        <Card className="xl:col-span-2 entrar entrar-2">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 mb-3"><div className="font-semibold text-slate-800">Evolução das comissões</div><span className="text-xs text-slate-500">{per.rotulo} · clique num ponto para ver os lançamentos</span></div>
          <div className="h-72 cursor-pointer">
            <ResponsiveContainer>
              <AreaChart data={d.serie} margin={{ left: 0, right: 8, top: 8 }} onClick={(e: any) => { const k = e?.activePayload?.[0]?.payload?.k; if (!k) return; if (k.length === 10) irDia(k); else { setCompG(k); ir('comissoes'); } }}>
                <defs>
                  <linearGradient id="gc" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#003E88" stopOpacity={0.45} /><stop offset="100%" stopColor="#003E88" stopOpacity={0.02} /></linearGradient>
                  <linearGradient id="gp" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#5B8DD6" stopOpacity={0.45} /><stop offset="100%" stopColor="#5B8DD6" stopOpacity={0.02} /></linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef2f7" />
                <XAxis dataKey="x" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={14} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} tickFormatter={v => v >= 1000 ? `${Math.round(v / 1000)}k` : String(Math.round(v))} width={40} />
                <Tooltip {...tt} formatter={((v: number) => brl(v)) as any} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                {d.temCom && <Area type="monotone" dataKey="Comercial" stackId="1" stroke="#003E88" strokeWidth={2.5} fill="url(#gc)" animationDuration={1200} />}
                {d.temPV && <Area type="monotone" dataKey="Pós-Vendas" stackId="1" stroke="#5B8DD6" strokeWidth={2.5} fill="url(#gp)" animationDuration={1200} />}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="entrar entrar-3" pad={false}>
          <div className="flex items-center justify-between px-4 pt-4 pb-2"><div className="font-semibold text-slate-800">Acontecendo agora</div><Conexao /></div>
          <div className="px-2 pb-3 max-h-[300px] overflow-y-auto"><Feed itens={feed} /></div>
        </Card>
      </div>

      <div className="grid xl:grid-cols-3 gap-4">
        <Card className="entrar entrar-3">
          <div className="font-semibold text-slate-800 mb-1">Bases no mapa</div>
          <div className="text-xs text-slate-500 mb-2">Tamanho do ponto = comissão no período; pisca quando entra uma venda</div>
          <MapaBases pulsando={pulsando} onBase={id => ir(`comercial?base=${id}`)} bases={d.bases.map(b => ({ id: b.id, nome: b.nome, valor: brlK(b.total), sub: d.temCom ? `${num(b.kg)} kg · ${pct(b.pctMeta, 0)} da meta` : '', intensidade: b.total / maxBase }))} />
        </Card>
        <Card className="entrar entrar-4">
          <div className="font-semibold text-slate-800 mb-4">Ranking de bases</div>
          <div className="space-y-4">
            {d.bases.map((b, i) => (
              <button key={b.id} onClick={() => ir(`comercial?base=${b.id}`)} className="block w-full text-left rounded-xl -mx-2 px-2 py-1 hover:bg-slate-50">
                <div className="flex items-center justify-between text-sm mb-1.5">
                  <span className="flex items-center gap-2"><span className={cx('w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center', i === 0 ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600')}>{i + 1}</span><span className="font-semibold text-slate-800">{b.nome}</span></span>
                  <span className="font-semibold tabular-nums"><Contador valor={b.total} formato={brlK} /></span>
                </div>
                <div className="h-3 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-cg-500 to-cg transition-all duration-1000" style={{ width: `${(b.total / maxBase) * 100}%` }} /></div>
                {d.temCom && <div className="text-[11px] text-slate-500 mt-1">{num(b.kg)} kg captados{per.oficial ? ` · ${pct(b.pctMeta, 0)} da meta` : ''}</div>}
              </button>
            ))}
          </div>
        </Card>
        <Card className="entrar entrar-5">
          <div className="flex items-center justify-between mb-3"><div className="font-semibold text-slate-800">Fluxo de aprovação · {nomeComp(per.comps[per.comps.length - 1])}</div>{menuIds.has('aprovacoes') && <button onClick={() => ir('aprovacoes')} className="text-xs text-cg font-medium flex items-center">Abrir<ChevronRight size={14} /></button>}</div>
          <div className="space-y-2">
            {etapas.map(s => { const it = d.statusLista.filter(x => x.status === s); if (!it.length) return null; return (
              <div key={s} className="rounded-xl border border-slate-100 p-2.5 hover:border-cg-200 transition cursor-pointer" onClick={() => irSe(`aprovacoes?eq=${it[0].e.id}`, `comercial?eq=${it[0].e.id}`)}>
                <div className="flex items-center justify-between"><StatusPill s={s} /><span className="text-sm font-semibold tabular-nums">{brlK(it.reduce((a, x) => a + x.total, 0))}</span></div>
                <div className="text-xs text-slate-500 mt-1.5 flex flex-wrap gap-x-2">{it.map(x => <span key={x.e.id} onClick={ev => { ev.stopPropagation(); irSe(`aprovacoes?eq=${x.e.id}`, `comercial?eq=${x.e.id}`); }} className="hover:text-cg hover:underline">{x.e.nome}</span>)}</div>
              </div>); })}
          </div>
        </Card>
      </div>

      <div className="grid xl:grid-cols-3 gap-4">
        <Card className="xl:col-span-2 entrar entrar-4">
          <div className="flex items-center justify-between mb-3"><div className="font-semibold text-slate-800">Calendário de vendas · comissão gerada por dia</div><span className="text-xs text-slate-500">{per.tipo === 'dia' || per.tipo === '7d' ? 'mês atual' : per.rotulo}</span></div>
          <CalendarioCalor onDia={dd => irDia(dd)} dias={d.dias} formato={fmtBRL} inicio={per.tipo === 'dia' || per.tipo === '7d' ? `${COMP_ATUAL}-01` : per.ini} fim={per.tipo === 'dia' || per.tipo === '7d' ? HOJE : per.fim}
            valorDe={per.tipo === 'dia' || per.tipo === '7d' ? (dd => porDia(lancsDoPeriodo(periodo, { ...per, ini: `${COMP_ATUAL}-01`, fim: HOJE, comps: [COMP_ATUAL] }).filter(l => d.noEscopo(l.equipeId, l.profId)))[dd] ?? 0) : undefined} />
        </Card>
        <Card className="entrar entrar-5">
          <div className="font-semibold text-slate-800 mb-3">Destaques do trimestre</div>
          <div className="space-y-1">
            {[...destaques.slice(0, 3), ...destaques.slice(-2).reverse()].map(({ p, var: v }, i) => (
              <button key={p.id + i} onClick={() => ir(`ficha/${p.id}`)} className="w-full flex items-center gap-3 rounded-xl hover:bg-slate-50 p-2 text-left">
                <Avatar nome={p.nome} tam={32} />
                <div className="min-w-0 flex-1"><div className="text-sm font-medium truncate">{p.nome}</div><div className="text-xs text-slate-500 truncate">{p.modulo === 'COM' ? 'Kg captado' : 'Lucro bruto'} · {nomeBase(ds, p.baseId)}</div></div>
                <span className={cx('flex items-center gap-1 text-sm font-semibold tabular-nums', v >= 0 ? 'text-emerald-600' : 'text-red-600')}>{v >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}{v >= 0 ? '+' : ''}{pct(v, 0)}</span>
              </button>
            ))}
          </div>
        </Card>
      </div>

      {bloq.length > 0 && (
        <Card className="entrar">
          <div className="flex items-center justify-between mb-2"><div className="font-semibold text-slate-800">Pendências que impedem a aprovação</div><button onClick={() => irSe('excecoes', 'comissoes?cls=bloqueado')} className="text-xs text-cg font-medium">Ver todas</button></div>
          <div className="divide-y divide-slate-100">
            {bloq.slice(0, 6).map(l => (
              <div key={l.id} onClick={() => abrirMemoria(l)} className="py-2.5 flex items-start gap-3 text-sm cursor-pointer hover:bg-slate-50 rounded-lg px-1"><ClassBadge c={l.classificacao} />
                <div className="min-w-0 flex-1"><div className="font-medium text-slate-800">{l.categoria} · {nomeProf(ds, l.profId)}</div><div className="text-slate-500">{l.motivos[0]}</div></div></div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

function KpiCard({ rotulo, valor, sub, icone, spark, alerta, onClick, i = 0 }: { rotulo: string; valor: React.ReactNode; sub?: string; icone: React.ReactNode; spark?: number[]; alerta?: boolean; onClick?: () => void; i?: number }) {
  return (
    <div onClick={onClick} className={cx(`entrar entrar-${i} bg-white rounded-2xl border border-slate-200 shadow-card p-4 flex flex-col gap-1 min-w-0 transition hover:shadow-lg hover:-translate-y-0.5`, onClick && 'cursor-pointer')}>
      <div className="flex items-center justify-between gap-2 text-[13px] text-slate-500"><span className="truncate">{rotulo}</span><span className={cx('rounded-lg p-1.5', alerta ? 'bg-red-50 text-flame' : 'bg-cg-50 text-cg')}>{icone}</span></div>
      <div className={cx('text-xl sm:text-2xl font-bold truncate', alerta ? 'text-flame' : 'text-slate-900')}>{valor}</div>
      {sub && <div className="text-xs text-slate-500 truncate">{sub}</div>}
      {spark && <div className="-mx-1 mt-1"><Sparkline dados={spark} /></div>}
    </div>
  );
}

function PainelConsultor() {
  const { user, st, per, comps, periodo, versaoDe, ir, abrirMemoria, irDia } = useApp();
  const ds = st.ds;
  const p = versaoDe(COMP_ATUAL).params;
  const ehCom = user!.modulo === 'COM';
  const meu = useMemo(() => (eq: string, prof: string) => prof === user!.id, [user]);
  const res = resumoPeriodo(periodo, per, meu);
  const compRef = per.comps[per.comps.length - 1];
  const eu = periodo[compRef].resultados.find(x => x.profId === user!.id);
  const ls = lancsDoPeriodo(periodo, per).filter(l => l.profId === user!.id && l.tipo !== 'dsr').sort((a, b) => b.data.localeCompare(a.data));
  const kg = eu?.kgRanking ?? 0, meta = eu?.metaKg ?? p.com.metaKg, granel = eu?.granel ?? 0;
  const pctMeta = ehCom ? kg / meta : eu?.pctLB ?? 0;
  const [confete, setConfete] = useState(false);
  const antes = useRef<number | null>(null);
  useEffect(() => { if (antes.current != null && antes.current < 1 && pctMeta >= 1) { setConfete(true); setTimeout(() => setConfete(false), 3200); } antes.current = pctMeta; }, [pctMeta]);
  const ranking = ds.profissionais.filter(q => q.cargo === 'consultor' && q.modulo === user!.modulo && q.baseId === user!.baseId && !q.desligado)
    .map(q => ({ q, v: (ehCom ? periodo[compRef].resultados.find(x => x.profId === q.id)?.kgRanking : periodo[compRef].resultados.find(x => x.profId === q.id)?.pctLB) ?? 0 })).sort((a, b) => b.v - a.v);
  const pos = ranking.findIndex(x => x.q.id === user!.id) + 1;
  const serie = comps.map(c => {
    const x = periodo[c].resultados.find(y => y.profId === user!.id);
    const eq = periodo[c].resultados.filter(y => y.equipeId === user!.equipeId && ds.profissionais.find(q => q.id === y.profId)?.cargo === 'consultor' && !ds.profissionais.find(q => q.id === y.profId)?.desligado);
    return { mes: nomeComp(c), 'Minha comissão': x?.total ?? 0, 'Média da equipe': eq.length ? eq.reduce((s, y) => s + y.total, 0) / eq.length : 0 };
  });
  const diasMes = porDia(lancsDoPeriodo(periodo, { ...per, ini: `${compRef}-01`, fim: `${compRef}-31`, comps: [compRef] }).filter(l => l.profId === user!.id));
  const [ano, mes] = compRef.split('-').map(Number);
  const fimMes = `${compRef}-${String(new Date(Date.UTC(ano, mes, 0)).getUTCDate()).padStart(2, '0')}`;
  return (
    <div className="space-y-4">
      <Confete ativo={confete} />
      <div className="entrar relative overflow-hidden rounded-3xl bg-gradient-to-br from-cg-900 via-cg-700 to-cg-500 text-white p-5 sm:p-7 shadow-xl">
        <div className="absolute -right-16 -top-20 w-72 h-72 rounded-full bg-white/5" />
        <div className="relative flex flex-col sm:flex-row sm:items-end justify-between gap-5">
          <div>
            <div className="text-sm text-cg-100">Olá, <b className="text-white">{user!.nome.split(' ')[0]}</b> · {per.rotulo}</div>
            <div className="mt-3 text-xs uppercase tracking-wider text-cg-100">{per.oficial ? 'Sua comissão (com DSR)' : 'Comissão gerada no período'}</div>
            <button onClick={() => ir('comissoes')} title="Ver meu extrato" className="block text-left text-4xl sm:text-5xl font-bold mt-1 hover:opacity-90"><Contador valor={res.total} formato={fmtBRL} /></button>
            <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
              {per.tipo === 'mes' && eu && Object.entries(eu.categorias).filter(([, v]) => v > 0).map(([k, v]) => <button key={k} onClick={() => ir(CATS_LANC.includes(k) ? `comissoes?cat=${encodeURIComponent(k)}` : 'comissoes')} className="rounded-full bg-white/10 hover:bg-white/20 px-2.5 py-1">{k} <b className="tabular-nums">{brl(v, 0)}</b></button>)}
              {per.tipo === 'mes' && eu && eu.dsr > 0 && <button onClick={() => ir('comissoes?cat=DSR')} className="rounded-full bg-white/10 hover:bg-white/20 px-2.5 py-1">DSR <b className="tabular-nums">{brl(eu.dsr, 0)}</b></button>}
            </div>
            <div className="mt-3 text-[11px] text-cg-100 flex items-center gap-1.5"><Bot size={13} />Calculado sozinho a partir do que você registrou no Salesforce e do que foi concluído no TOTVS.</div>
          </div>
          <button onClick={() => ir(`ficha/${user!.id}`)} title="Ver minha evolução" className="flex items-center gap-3 bg-white/10 hover:bg-white/15 transition rounded-2xl p-3 text-white text-left">
            <Anel pct={pctMeta} tam={112} espessura={10}>
              <div className="text-xl font-bold tabular-nums">{pct(pctMeta, 0)}</div>
              <div className="text-[10px] text-cg-100">{ehCom ? 'da meta' : 'do lucro bruto'}</div>
            </Anel>
            <div className="text-xs space-y-1 pr-1">
              <div className="text-cg-100">{nomeComp(compRef, true)}</div>
              {ehCom ? <div><b className="text-base tabular-nums">{num(kg)}</b> / {num(meta)} kg</div> : <div><b className="text-base tabular-nums">{brlK(eu?.lucroBruto ?? 0)}</b> / {brlK(eu?.metaLB ?? 0)}</div>}
              <div className="flex items-center gap-1"><Award size={13} className="text-amber-300" />{pos}º de {ranking.length} na base</div>
            </div>
          </button>
        </div>
      </div>

      {per.tipo !== 'tudo' && <DaPraGanharMais compRef={compRef} />}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {ehCom ? <>
          <div onClick={() => ir('vendas')} className="entrar entrar-1 rounded-2xl bg-white border border-slate-200 shadow-card p-4 cursor-pointer hover:shadow-lg hover:-translate-y-0.5 transition">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-800"><Target size={16} className="text-cg" />Prêmio meta</div>
            <div className={cx('mt-2 text-sm', kg >= meta ? 'text-emerald-700' : 'text-slate-600')}>{kg >= meta ? <>Meta batida: prêmio de <b>{brl((kg / meta) * p.com.premioMetaValor)}</b></> : <>Faltam <b className="text-slate-900">{num(meta - kg)} kg</b> para ganhar pelo menos {brl(p.com.premioMetaValor, 0)}</>}</div>
          </div>
          <div onClick={() => ir('vendas')} className="entrar entrar-2 rounded-2xl bg-white border border-slate-200 shadow-card p-4 cursor-pointer hover:shadow-lg hover:-translate-y-0.5 transition">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-800"><Package size={16} className="text-cg" />Prêmio granel</div>
            <div className="mt-2 flex gap-1">{Array.from({ length: Math.max(p.com.granelMinimo, granel) }).map((_, i) => <div key={i} className={cx('h-2.5 flex-1 rounded-full transition-all duration-700', i < granel ? 'bg-gradient-to-r from-cg-500 to-cg' : 'bg-slate-100')} />)}</div>
            <div className="mt-2 text-sm text-slate-600">{granel >= p.com.granelMinimo ? <>Liberado: <b>{brl(granel * p.com.granelValor, 0)}</b></> : <>Mais <b className="text-slate-900">{p.com.granelMinimo - granel}</b> captação(ões) granel liberam {brl(p.com.granelMinimo * p.com.granelValor, 0)}</>}</div>
          </div>
        </> : <>
          <div onClick={() => ir('vendas')} className="entrar entrar-1 rounded-2xl bg-white border border-slate-200 shadow-card p-4 cursor-pointer hover:shadow-lg transition">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-800"><Flame size={16} className="text-flame" />Ocorrências no prazo</div>
            <div className="text-2xl font-bold mt-1 tabular-nums">{pct(eu?.atendimento ?? 0)}</div>
            <div className={cx('text-xs mt-1', (eu?.atendimento ?? 0) >= p.pv.ocorrenciaMinimo ? 'text-emerald-700' : 'text-amber-700')}>{(eu?.atendimento ?? 0) >= p.pv.ocorrenciaMinimo ? 'Acima do mínimo: comissão cheia' : `Abaixo de ${pct(p.pv.ocorrenciaMinimo, 0)}: comissão proporcional`}</div>
          </div>
          <div onClick={() => ir(`ficha/${user!.id}`)} className="entrar entrar-2 rounded-2xl bg-white border border-slate-200 shadow-card p-4 cursor-pointer hover:shadow-lg transition">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-800"><Target size={16} className="text-cg" />Lucro bruto × meta</div>
            <div className="text-2xl font-bold mt-1 tabular-nums">{pct(eu?.pctLB ?? 0)}</div>
            <div className="text-xs text-slate-500 mt-1">{brl(eu?.lucroBruto ?? 0, 0)} de {brl(eu?.metaLB ?? 0, 0)}</div>
          </div>
        </>}
        <button onClick={() => ir('vendas')} className="entrar entrar-3 text-left rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-600 text-white shadow-card p-4 hover:shadow-lg transition">
          <div className="flex items-center gap-2 text-sm font-semibold"><Clock size={16} />Onde está cada venda?</div>
          <div className="text-sm text-emerald-50 mt-2">Acompanhe da venda à aprovação final, como rastreio de encomenda.</div>
          <div className="mt-2 text-sm font-semibold flex items-center">Minhas vendas<ChevronRight size={16} /></div>
        </button>
      </div>

      <div className="grid lg:grid-cols-5 gap-4">
        <Card className="lg:col-span-3 entrar entrar-3">
          <button onClick={() => ir(`ficha/${user!.id}`)} className="font-semibold text-slate-800 mb-3 hover:text-cg">Minha comissão × média da equipe →</button>
          <div className="h-64">
            <ResponsiveContainer>
              <AreaChart data={serie} margin={{ left: 0, right: 8, top: 8 }}>
                <defs><linearGradient id="gme" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#003E88" stopOpacity={0.4} /><stop offset="100%" stopColor="#003E88" stopOpacity={0.02} /></linearGradient></defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef2f7" />
                <XAxis dataKey="mes" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} width={40} tickFormatter={v => `${Math.round(v / 1000)}k`} />
                <Tooltip {...tt} formatter={((v: number) => brl(v)) as any} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="Minha comissão" stroke="#003E88" strokeWidth={2.5} fill="url(#gme)" animationDuration={1200} />
                <Area type="monotone" dataKey="Média da equipe" stroke="#EE1B24" strokeWidth={1.5} strokeDasharray="5 4" fill="none" animationDuration={1200} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="lg:col-span-2 entrar entrar-4" pad={false}>
          <div className="px-4 pt-4 pb-2 font-semibold text-slate-800 flex flex-wrap items-baseline justify-between gap-x-3">Lançamentos <span className="text-xs font-normal text-slate-500">{per.rotulo}</span></div>
          <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
            {ls.length === 0 && <div className="p-4 text-sm text-slate-500">Nenhum lançamento neste período.</div>}
            {ls.map(l => (
              <button key={l.id} onClick={() => abrirMemoria(l)} className="w-full text-left px-4 py-2.5 hover:bg-slate-50 flex items-center gap-3">
                <div className="min-w-0 flex-1"><div className="text-sm font-medium text-slate-800 truncate">{l.clienteNome ?? l.categoria}</div><div className="text-xs text-slate-500 truncate">{l.data.split('-').reverse().join('/')} · {l.categoria}{l.situacao ? ` · ${l.situacao}` : ''}</div></div>
                <div className="text-right"><div className={cx('text-sm font-semibold tabular-nums', l.classificacao === 'bloqueado' ? 'text-slate-400 line-through' : 'text-emerald-600')}>{brl(l.valor)}</div>{l.classificacao !== 'liberado' && <ClassBadge c={l.classificacao} />}</div>
              </button>
            ))}
          </div>
        </Card>
      </div>
      <Card className="entrar entrar-5">
        <div className="font-semibold text-slate-800 mb-3">Meu mês, dia a dia · {nomeComp(compRef, true)}</div>
        <CalendarioCalor onDia={dd => irDia(dd)} dias={diasMes} formato={fmtBRL} inicio={`${compRef}-01`} fim={fimMes} />
      </Card>
    </div>
  );
}

/** Modo TV: painel escuro para projetar na reunião, atualizando ao vivo. */
export function ModoTV() {
  const { user, st, per, periodo, ir, pulso } = useApp();
  const d = useDadosGestor();
  const feed = useFeed(d.noEscopo, 9);
  const sair = (r: string) => { try { if (document.fullscreenElement) document.exitFullscreen?.(); } catch { /* */ } ir(r); };
  const [pulsando, setPulsando] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!pulso || !st.syncs[0]) return;
    const ids = st.syncs[0].ids;
    const bs = new Set(periodo[COMP_ATUAL].lancamentos.filter(l => l.origemIds?.some(i => ids.includes(i))).map(l => st.ds.profissionais.find(p => p.id === l.profId)?.baseId).filter(Boolean) as string[]);
    setPulsando(bs); const t = setTimeout(() => setPulsando(new Set()), 4500); return () => clearTimeout(t);
  }, [pulso, st.syncs]); // eslint-disable-line
  const maxBase = Math.max(1, ...d.bases.map(b => b.total));
  const tela = () => { try { document.documentElement.requestFullscreen?.(); } catch { /* */ } };
  const top = st.ds.profissionais.filter(p => p.cargo === 'consultor' && p.modulo === 'COM' && !p.desligado).map(p => ({ p, kg: per.comps.reduce((s, c) => s + (periodo[c].resultados.find(x => x.profId === p.id)?.kgRanking ?? 0), 0) })).sort((a, b) => b.kg - a.kg).slice(0, 5);
  return (
    <div className="fixed inset-0 z-[55] bg-[radial-gradient(ellipse_at_top_left,#0b2a5c_0%,#050b1a_60%)] text-white overflow-y-auto">
      <div className="max-w-[1700px] mx-auto p-4 sm:p-6 lg:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 min-w-0"><span className="text-xl sm:text-2xl font-black tracking-tight"><span className="text-flame">◆</span> CONSIGAZ <span className="font-light text-cg-200">Comissões</span></span><AoVivo escuro texto="Ao vivo" /><span className="text-sm text-slate-400">{per.rotulo}{SIMULACAO ? ' · simulação' : ''}</span></div>
          <div className="flex gap-2"><button onClick={tela} className="rounded-xl bg-white/10 hover:bg-white/15 px-3 py-2 text-sm inline-flex items-center gap-2"><Maximize2 size={15} />Tela cheia</button><button onClick={() => { try { document.exitFullscreen?.(); } catch { /* */ } ir('painel'); }} className="rounded-xl bg-white/10 hover:bg-white/15 px-3 py-2 text-sm inline-flex items-center gap-2"><X size={15} />Sair</button></div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {([
            ['Comissões do período', <Contador key="a" valor={d.res.total} formato={fmtBRL0} />, 'comissoes'],
            ['Kg captado', <Contador key="b" valor={d.res.kg} formato={v => `${num(v)} kg`} />, 'comercial?aba=ranking'],
            ['Lançamentos automáticos', <Contador key="c" valor={d.lsPer.length} formato={v => num(v)} />, 'comissoes'],
            ['Digitações manuais', <span key="d" className="text-emerald-300">0</span>, 'integracoes'],
          ] as [string, React.ReactNode, string][]).map(([t, v, r], i) => (
            <button key={i} onClick={() => sair(r)} className={`entrar entrar-${i + 1} text-left min-w-0 rounded-3xl bg-white/[.06] hover:bg-white/[.1] transition border border-white/10 p-5 backdrop-blur`}><div className="text-sm text-slate-400">{t}</div><div className="text-2xl sm:text-3xl lg:text-5xl font-bold mt-2 break-words">{v}</div></button>
          ))}
        </div>
        <div className="grid lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 min-w-0 rounded-3xl bg-white/[.06] border border-white/10 p-4 sm:p-5">
            <div className="font-semibold mb-3 text-slate-200">Evolução</div>
            <div className="h-72">
              <ResponsiveContainer>
                <AreaChart data={d.serie} margin={{ left: 0, right: 8, top: 8 }}>
                  <defs><linearGradient id="tvg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#60a5fa" stopOpacity={0.6} /><stop offset="100%" stopColor="#60a5fa" stopOpacity={0} /></linearGradient><linearGradient id="tvg2" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#34d399" stopOpacity={0.5} /><stop offset="100%" stopColor="#34d399" stopOpacity={0} /></linearGradient></defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ffffff14" />
                  <XAxis dataKey="x" tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} minTickGap={14} />
                  <YAxis tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} width={44} tickFormatter={v => v >= 1000 ? `${Math.round(v / 1000)}k` : String(Math.round(v))} />
                  <Tooltip {...tt} formatter={((v: number) => brl(v)) as any} />
                  <Area type="monotone" dataKey="Comercial" stackId="1" stroke="#60a5fa" strokeWidth={3} fill="url(#tvg)" />
                  {d.temPV && <Area type="monotone" dataKey="Pós-Vendas" stackId="1" stroke="#34d399" strokeWidth={3} fill="url(#tvg2)" />}
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="rounded-3xl bg-white/[.06] border border-white/10 p-4">
            <div className="font-semibold text-slate-200 px-1 mb-2 flex items-center justify-between">Acontecendo agora <AoVivo escuro texto="" /></div>
            <Feed itens={feed} escuro />
          </div>
        </div>
        <div className="grid lg:grid-cols-3 gap-4">
          <div className="rounded-3xl bg-white/[.06] border border-white/10 p-5"><div className="font-semibold text-slate-200 mb-2">Bases</div>
            <MapaBases escuro pulsando={pulsando} onBase={id => sair(`comercial?base=${id}`)} bases={d.bases.map(b => ({ id: b.id, nome: b.nome, valor: brlK(b.total), sub: `${num(b.kg)} kg`, intensidade: b.total / maxBase }))} /></div>
          <div className="rounded-3xl bg-white/[.06] border border-white/10 p-5"><div className="font-semibold text-slate-200 mb-4">Ranking de bases</div>
            <div className="space-y-4">{d.bases.map((b, i) => (<div key={b.id} onClick={() => sair(`comercial?base=${b.id}`)} className="cursor-pointer hover:opacity-80"><div className="flex justify-between text-sm mb-1.5"><span><b className="text-amber-300 mr-2">{i + 1}º</b>{b.nome}</span><span className="font-semibold tabular-nums"><Contador valor={b.total} formato={brlK} /></span></div><div className="h-3 rounded-full bg-white/10 overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-1000" style={{ width: `${(b.total / maxBase) * 100}%` }} /></div></div>))}</div></div>
          <div className="rounded-3xl bg-white/[.06] border border-white/10 p-5"><div className="font-semibold text-slate-200 mb-3">Top 5 consultores · kg</div>
            <div className="space-y-2.5">{top.map((t, i) => (<div key={t.p.id} onClick={() => sair(`ficha/${t.p.id}`)} className="flex items-center gap-3 cursor-pointer hover:opacity-80"><span className={cx('w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center', i === 0 ? 'bg-amber-400 text-amber-950' : 'bg-white/10')}>{i + 1}</span><span className="flex-1 truncate">{t.p.nome}<span className="text-slate-400 text-xs"> · {nomeBase(st.ds, t.p.baseId)}</span></span><span className="font-semibold tabular-nums"><Contador valor={t.kg} formato={v => `${num(v)} kg`} /></span></div>))}</div></div>
        </div>
        <div className="text-center text-xs text-slate-500">{SIMULACAO ? 'Ambiente de simulação · dados fictícios · ' : ''}{user?.nome}</div>
      </div>
    </div>
  );
}

/** Indicador "dá pra ganhar mais": pendências que viram dinheiro e prêmios ao alcance. */
function DaPraGanharMais({ compRef }: { compRef: string }) {
  const { user, st, periodo, versaoDe, ir, comps } = useApp();
  const [aberto, setAberto] = useState(false);
  const hist = comps.filter(c => c < compRef).slice(-3).map(c => periodo[c]);
  const pot = useMemo(() => potencialConsultor(st.ds, periodo[compRef], hist, versaoDe(compRef).params, user!.id), [st.ds, periodo, compRef, user]); // eslint-disable-line
  if (!pot.itens.length) return null;
  const comDSR = pot.total * (1 + pot.dsrPct);
  const lista = aberto ? pot.itens : pot.itens.slice(0, 3);
  return (
    <div className="entrar rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-white shadow-card overflow-hidden">
      <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0"><TrendingUp size={22} /></div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Dá pra ganhar mais este mês</div>
            <div className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">+ {brl(comDSR)}</div>
            <div className="text-xs text-slate-500">{brl(pot.total)} + DSR, se você resolver o que está abaixo até o fim do mês</div>
          </div>
        </div>
      </div>
      <div className="border-t border-emerald-100 divide-y divide-slate-100">
        {lista.map(i => (
          <button key={i.id} onClick={() => ir(i.rota)} className="w-full text-left px-4 sm:px-5 py-3 flex items-center gap-3 hover:bg-emerald-50/60 transition">
            <span className={cx('w-2 h-2 rounded-full shrink-0', i.tipo === 'pendencia' ? 'bg-amber-500' : i.tipo === 'premio' ? 'bg-emerald-500' : 'bg-slate-300')} />
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium text-slate-800 leading-snug">{i.titulo}</div>
              <div className="text-xs text-slate-500 leading-snug">{i.detalhe}</div>
            </div>
            {i.valor > 0 && <div className="text-sm font-bold text-emerald-700 tabular-nums whitespace-nowrap">+ {brl(i.valor * (1 + pot.dsrPct))}</div>}
            <ChevronRight size={16} className="text-slate-300 shrink-0" />
          </button>
        ))}
      </div>
      {pot.itens.length > 3 && <button onClick={() => setAberto(!aberto)} className="w-full text-xs font-semibold text-emerald-700 py-2 hover:bg-emerald-50 border-t border-emerald-100">{aberto ? 'Mostrar menos' : `Ver tudo (${pot.itens.length})`}</button>}
    </div>
  );
}
