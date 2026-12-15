import { useMemo, useState } from 'react';
import { Scale, FlaskConical, Save, History, Users, CalendarDays, Container, ShieldAlert, ArrowRight } from 'lucide-react';
import { useApp } from '../store';
import { Card, PageHeader, brl, num, pct, Tabela, th, td, tdNum, Btn, Modal, Campo, inputCls, inputBase, Tag, Segmentado, cx, Kpi, dataHoraBR, Avatar } from '../ui/ui';
import { calcularPeriodo, calcularCompetencia } from '../engine/motor';
import { CATALOGO, getParam, setParam } from '../engine/regras';
import { nomeComp, proximaComp, diasDoMes, dsrDaCompetencia, r2 } from '../engine/calendario';
import { nomeProf, nomeEquipe } from '../derivados';
import { COMP_ATUAL, SENHA_DEMO, MODULOS_ATIVOS } from '../sim/seed';
import type { Params } from '../engine/types';

export function Comparativo() {
  const { st, comp, comps, periodo, versaoDe, abrirMemoria, ir } = useApp();
  const ds = st.ds;
  const planilha = useMemo(() => calcularPeriodo(ds, versaoDe, comps, { planilha: true }), [ds, versaoDe, comps]);
  const a = periodo[comp], b = planilha[comp];
  const tot = (r: typeof a, f?: (x: any) => boolean) => r2(r.resultados.filter(x => !f || f(x)).reduce((s, x) => s + x.total, 0));
  const dif = tot(a) - tot(b);
  const cats = ['Captações', 'Transferidos', 'Prêmio meta', 'Prêmio granel', 'Peças e serviços', 'Comissão da equipe', 'Bônus ocorrências'];
  const somaCat = (r: typeof a, c: string) => r2(r.resultados.filter(x => x.modulo === 'COM').reduce((s, x) => s + (x.categorias[c] ?? 0), 0));
  const dsrCom = (r: typeof a) => r2(r.resultados.filter(x => x.modulo === 'COM').reduce((s, x) => s + x.dsr, 0));
  const chave = (l: any) => `${l.tipo}|${l.chave}|${l.profId}|${l.parcela}`;
  const mapB = new Map(b.lancamentos.filter(l => l.modulo === 'COM' && l.tipo !== 'dsr').map(l => [chave(l), l]));
  const diffs = a.lancamentos.filter(l => l.modulo === 'COM' && l.tipo !== 'dsr' && l.tipo !== 'comissao_equipe').map(l => ({ l, pl: mapB.get(chave(l)) }))
    .filter(x => Math.abs((x.pl?.valor ?? 0) - (x.l.classificacao === 'bloqueado' ? 0 : x.l.valor)) > 0.009);
  const motivo = (x: typeof diffs[number]) => {
    const pm = x.pl?.motivos.join(' ') ?? '';
    if (x.l.tipo === 'pecas') return 'Planilha: #REF! zera o % de peças';
    if (x.l.classificacao === 'bloqueado') return 'Planilha pagaria: sem livro de comissões não detecta duplicidade';
    if (pm.includes('coluna P')) return 'Planilha: abas CONSULTOR 2–4 zeram a 2ª parcela';
    if (x.l.tipo === 'transferido') return 'Planilha: tabela A2:B14 exclui o B60000';
    if (x.l.situacao === 'Captação em outra linha') return 'Planilha paga adicional em outra linha com giro baixo';
    return 'Efeito em cascata (prêmio meta/granel)';
  };
  const serie = comps.map(c => ({ c, plat: tot(periodo[c], x => x.modulo === 'COM'), plan: tot(planilha[c], x => x.modulo === 'COM') }));
  return (
    <div>
      <PageHeader titulo="Planilha × Plataforma" sub={`O mesmo mês do Comercial calculado com as fórmulas da planilha atual e com o motor da plataforma · ${nomeComp(comp, true)}`} />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Kpi rotulo="Plataforma (Comercial, com DSR)" valor={brl(tot(a, x => x.modulo === 'COM'))} icone={<Scale size={16} />} sub="ver fechamento comercial" onClick={() => ir('comercial')} />
        <Kpi rotulo="Planilha atual (mesmos dados)" valor={brl(tot(b, x => x.modulo === 'COM'))} />
        <Kpi rotulo="Diferença no mês" valor={<span className={dif >= 0 ? 'text-emerald-600' : 'text-red-600'}>{dif >= 0 ? '+' : ''}{brl(tot(a, x => x.modulo === 'COM') - tot(b, x => x.modulo === 'COM'))}</span>} destaque={dif < 0 ? 'erro' : 'ok'} sub={`${diffs.length} lançamentos com valor diferente`} />
      </div>
      <div className="grid xl:grid-cols-2 gap-4 mt-4">
        <Card pad={false}>
          <div className="px-4 py-3 border-b border-slate-100 font-semibold">Diferença por categoria</div>
          <Tabela><thead><tr><th className={th}>Categoria</th><th className={th + ' text-right'}>Plataforma</th><th className={th + ' text-right'}>Planilha</th><th className={th + ' text-right'}>Diferença</th></tr></thead>
            <tbody>
              {cats.map(c => { const x = somaCat(a, c), y = somaCat(b, c); return <tr key={c}><td className={td}>{c}</td><td className={tdNum}>{brl(x)}</td><td className={tdNum}>{brl(y)}</td><td className={tdNum + (Math.abs(x - y) > 0.009 ? ' font-semibold ' + (x > y ? 'text-emerald-700' : 'text-red-600') : ' text-slate-400')}>{brl(x - y)}</td></tr>; })}
              <tr><td className={td}>DSR <span className="text-xs text-slate-500">(planilha usa 30,43% fixo)</span></td><td className={tdNum}>{brl(dsrCom(a))}</td><td className={tdNum}>{brl(dsrCom(b))}</td><td className={tdNum + ' font-semibold ' + (dsrCom(a) >= dsrCom(b) ? 'text-emerald-700' : 'text-red-600')}>{brl(dsrCom(a) - dsrCom(b))}</td></tr>
            </tbody></Tabela>
          <div className="px-4 py-3 text-xs text-slate-500">DSR da plataforma em {nomeComp(comp)}: {pct(a.resultados[0]?.dsrPct ?? 0, 2)} ({dsrDaCompetencia(comp).memoria}).</div>
        </Card>
        <Card>
          <div className="font-semibold mb-3">Nos últimos 12 meses</div>
          <div className="space-y-1.5">
            {serie.map(s => { const d = s.plat - s.plan; return (
              <div key={s.c} className="grid grid-cols-[56px_1fr_110px] items-center gap-3 text-sm">
                <span className="text-slate-500">{nomeComp(s.c)}</span>
                <div className="h-2.5 rounded-full bg-slate-100 relative overflow-hidden"><div className={cx('absolute top-0 h-full rounded-full', d >= 0 ? 'bg-emerald-500 left-1/2' : 'bg-red-500 right-1/2')} style={{ width: `${Math.min(50, Math.abs(d) / 400)}%` }} /><div className="absolute left-1/2 top-0 h-full w-px bg-slate-300" /></div>
                <span className={cx('text-right tabular-nums font-medium', d >= 0 ? 'text-emerald-700' : 'text-red-600')}>{d >= 0 ? '+' : ''}{brl(d, 0)}</span>
              </div>); })}
          </div>
          <div className="text-xs text-slate-500 mt-3">Verde: a planilha pagaria menos do que o devido (peças zeradas, segunda parcela zerada, B60000). Vermelho: a planilha pagaria a mais (DSR fixo maior que o do calendário, duplicidades não detectadas).</div>
        </Card>
      </div>
      <Card pad={false} className="mt-4">
        <div className="px-4 py-3 border-b border-slate-100 font-semibold">Lançamentos com valor diferente · {nomeComp(comp, true)}</div>
        <Tabela><thead><tr><th className={th}>Profissional</th><th className={th}>Categoria</th><th className={th}>Cliente</th><th className={th}>Por quê</th><th className={th + ' text-right'}>Plataforma</th><th className={th + ' text-right'}>Planilha</th></tr></thead>
          <tbody>{diffs.slice(0, 80).map(x => (
            <tr key={x.l.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => abrirMemoria(x.l)}>
              <td className={td}>{nomeProf(ds, x.l.profId)}</td><td className={td}>{x.l.categoria}</td><td className={td + ' max-w-[200px] truncate'}>{x.l.clienteNome}</td><td className={td + ' text-xs text-slate-600'}>{motivo(x)}</td>
              <td className={tdNum + ' font-semibold'}>{brl(x.l.classificacao === 'bloqueado' ? 0 : x.l.valor)}</td><td className={tdNum}>{brl(x.pl?.valor ?? 0)}</td>
            </tr>))}</tbody></Tabela>
      </Card>
    </div>
  );
}

export function Administracao() {
  const { user } = useApp();
  const [aba, setAba] = useState<'regras' | 'dsr' | 'recipientes' | 'usuarios' | 'auditoria'>('regras');
  return (
    <div>
      <PageHeader titulo="Administração" sub={user?.cargo === 'admin' ? 'Regras versionadas, calendário de DSR, cadastros e auditoria' : 'Consulta das regras vigentes (edição restrita à TI/administração)'}
        acoes={<Segmentado opcoes={[{ v: 'regras', t: 'Regras' }, { v: 'dsr', t: 'DSR' }, { v: 'recipientes', t: 'Recipientes' }, { v: 'usuarios', t: 'Usuários' }, { v: 'auditoria', t: 'Auditoria' }]} valor={aba} onChange={setAba} />} />
      {aba === 'regras' && <Regras />}
      {aba === 'dsr' && <DSR />}
      {aba === 'recipientes' && <Recipientes />}
      {aba === 'usuarios' && <Usuarios />}
      {aba === 'auditoria' && <AuditoriaTab />}
    </div>
  );
}

function useImpacto(novo: Params | null) {
  const { st, periodo, versaoDe } = useApp();
  return useMemo(() => {
    if (!novo) return null;
    const pagos: Record<string, string> = {};
    for (const c of Object.keys(periodo).sort()) if (c < COMP_ATUAL) Object.assign(pagos, periodo[c].pagosNovos);
    const atual = periodo[COMP_ATUAL];
    const sim = calcularCompetencia(st.ds, { ...versaoDe(COMP_ATUAL), id: 'simulação', params: novo }, COMP_ATUAL, pagos);
    const porEq = st.ds.equipes.map(e => ({ e, antes: r2(atual.resultados.filter(x => x.equipeId === e.id).reduce((s, x) => s + x.total, 0)), depois: r2(sim.resultados.filter(x => x.equipeId === e.id).reduce((s, x) => s + x.total, 0)) }));
    return { antes: porEq.reduce((s, x) => s + x.antes, 0), depois: porEq.reduce((s, x) => s + x.depois, 0), porEq };
  }, [novo, st.ds, periodo, versaoDe]);
}

function Regras() {
  const { st, user, salvarRegra, versaoDe } = useApp();
  const vig = versaoDe(COMP_ATUAL);
  const [rascunho, setRascunho] = useState<Params | null>(null);
  const [mostra, setMostra] = useState(false);
  const [vigencia, setVigencia] = useState(COMP_ATUAL);
  const [motivo, setMotivo] = useState('');
  const base = rascunho ?? vig.params;
  const impacto = useImpacto(mostra ? rascunho : null);
  const edita = user?.cargo === 'admin';
  const grupos = [...new Set(CATALOGO.filter(c => c.modulo !== 'Pós-Vendas' || MODULOS_ATIVOS.includes('PV')).map(c => `${c.modulo} · ${c.grupo}`))];
  const fmtV = (t: string, v: number) => t === 'pct' ? pct(v, 1) : t === 'brl' ? brl(v) : t === 'kg' ? `${num(v)} kg` : num(v, 2);
  const alterados = rascunho ? CATALOGO.filter(c => getParam(rascunho, c.caminho) !== getParam(vig.params, c.caminho)).length + (JSON.stringify(rascunho.pv.faixas) !== JSON.stringify(vig.params.pv.faixas) ? 1 : 0) : 0;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4 rounded-xl border border-slate-200 bg-white px-4 py-3">
        <div className="text-sm"><b>Versão vigente {vig.id}</b> desde {vig.vigenciaInicio.split('-').reverse().join('/')} · {vig.autor} · <span className="text-slate-500">{vig.motivo}</span></div>
        {edita && <div className="flex gap-2">{rascunho && <Btn variante="secundario" tam="sm" onClick={() => { setRascunho(null); setMostra(false); }}>Descartar</Btn>}<Btn tam="sm" disabled={!alterados} onClick={() => setMostra(true)}><FlaskConical size={14} />Simular impacto ({alterados})</Btn></div>}
      </div>
      {!edita && <div className="rounded-lg bg-slate-50 text-slate-600 text-sm px-4 py-2.5 mb-4 flex gap-2"><ShieldAlert size={16} />Somente o administrador edita regras. Toda alteração cria uma nova versão com vigência, autor e motivo; meses aprovados não mudam.</div>}
      <div className="grid xl:grid-cols-2 gap-4">
        {grupos.map(g => (
          <Card key={g} pad={false}>
            <div className="px-4 py-3 border-b border-slate-100 font-semibold text-slate-800">{g}</div>
            <div className="divide-y divide-slate-100">
              {CATALOGO.filter(c => `${c.modulo} · ${c.grupo}` === g).map(c => {
                const v = getParam(base, c.caminho);
                const mudou = rascunho && v !== getParam(vig.params, c.caminho);
                return (
                  <div key={c.caminho} className={cx('px-4 py-2.5 flex items-center gap-3', mudou && 'bg-amber-50')}>
                    <div className="flex-1 min-w-0"><div className="text-sm text-slate-800">{c.nome} {c.aguardando && <Tag cor="amber">aguardando confirmação</Tag>}</div><div className="text-[11px] text-slate-400 truncate">Origem: {c.origem}</div></div>
                    {edita ? <input type="number" step={c.tipo === 'pct' ? 0.5 : c.tipo === 'num' ? 0.01 : 1} className={inputBase + ' shrink-0 w-28 text-right tabular-nums'} value={c.tipo === 'pct' ? Math.round(v * 1000) / 10 : v}
                      onChange={e => { const n = Number(e.target.value); setRascunho(setParam(base, c.caminho, c.tipo === 'pct' ? n / 100 : n)); setMostra(false); }} />
                      : <span className="text-sm font-semibold tabular-nums">{fmtV(c.tipo, v)}</span>}
                    {edita && <span className="text-xs text-slate-400 w-8">{c.tipo === 'pct' ? '%' : c.tipo === 'brl' ? 'R$' : c.tipo === 'kg' ? 'kg' : ''}</span>}
                  </div>
                );
              })}
            </div>
          </Card>
        ))}
        {MODULOS_ATIVOS.includes('PV') && <Card pad={false}>
          <div className="px-4 py-3 border-b border-slate-100 font-semibold text-slate-800 flex items-center gap-2">Pós-Vendas · Faixas de comissão por lucro bruto <Tag cor="amber">fictícias</Tag></div>
          <div className="divide-y divide-slate-100">
            {base.pv.faixas.map((fx, i) => (
              <div key={i} className="px-4 py-2.5 flex items-center gap-3 text-sm">
                <span className="flex-1">A partir de {edita ? <input type="number" className={inputBase + ' shrink-0 w-20 inline-block mx-1 text-right'} value={Math.round(fx.min * 1000) / 10} onChange={e => { const f = base.pv.faixas.map((x, j) => j === i ? { ...x, min: Number(e.target.value) / 100 } : x); setRascunho({ ...base, pv: { ...base.pv, faixas: f } }); setMostra(false); }} /> : <b>{pct(fx.min, 0)}</b>}{edita && '%'} de atingimento</span>
                {edita ? <input type="number" className={inputBase + ' shrink-0 w-28 text-right'} value={fx.valor} onChange={e => { const f = base.pv.faixas.map((x, j) => j === i ? { ...x, valor: Number(e.target.value) } : x); setRascunho({ ...base, pv: { ...base.pv, faixas: f } }); setMostra(false); }} /> : <b className="tabular-nums">{brl(fx.valor)}</b>}
              </div>
            ))}
          </div>
          <div className="px-4 py-2 text-[11px] text-slate-400">Calibradas para reproduzir o exemplo de outubro (127,61% → R$ 4.500). Substituir pela tabela oficial.</div>
        </Card>}
      </div>
      <Card className="mt-4" pad={false}>
        <div className="px-4 py-3 border-b border-slate-100 font-semibold flex items-center gap-2"><History size={16} />Histórico de versões</div>
        <Tabela><thead><tr><th className={th}>Versão</th><th className={th}>Vigente desde</th><th className={th}>Autor</th><th className={th}>Motivo</th><th className={th}>Criada em</th></tr></thead>
          <tbody>{[...st.versoes].reverse().map(v => <tr key={v.id}><td className={td + ' font-semibold'}>{v.id}</td><td className={td}>{v.vigenciaInicio.split('-').reverse().join('/')}</td><td className={td}>{v.autor}</td><td className={td}>{v.motivo}</td><td className={td}>{dataHoraBR(v.criadoEm)}</td></tr>)}</tbody></Tabela>
      </Card>
      <Modal aberto={mostra && !!impacto} onClose={() => setMostra(false)} titulo="Impacto da alteração"
        rodape={<><Btn variante="secundario" onClick={() => setMostra(false)}>Voltar</Btn><Btn disabled={!motivo.trim()} onClick={() => { salvarRegra(rascunho!, vigencia, motivo); setRascunho(null); setMostra(false); setMotivo(''); }}><Save size={14} />Publicar nova versão</Btn></>}>
        {impacto && <div className="space-y-4 text-sm">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-slate-50 p-2"><div className="text-xs text-slate-500">Hoje</div><div className="font-semibold tabular-nums">{brl(impacto.antes, 0)}</div></div>
            <div className="rounded-lg bg-slate-50 p-2"><div className="text-xs text-slate-500">Com a mudança</div><div className="font-semibold tabular-nums">{brl(impacto.depois, 0)}</div></div>
            <div className={cx('rounded-lg p-2', impacto.depois >= impacto.antes ? 'bg-red-50' : 'bg-emerald-50')}><div className="text-xs text-slate-500">Custo mensal</div><div className={cx('font-semibold tabular-nums', impacto.depois >= impacto.antes ? 'text-red-700' : 'text-emerald-700')}>{impacto.depois >= impacto.antes ? '+' : ''}{brl(impacto.depois - impacto.antes, 0)}</div></div>
          </div>
          <div className="text-xs text-slate-500">Simulado sobre {nomeComp(COMP_ATUAL, true)} com os mesmos registros.</div>
          <div className="divide-y divide-slate-100 border border-slate-100 rounded-lg">{impacto.porEq.map(x => <div key={x.e.id} className="flex justify-between px-3 py-1.5"><span>{x.e.nome}</span><span className="tabular-nums">{brl(x.antes, 0)} <ArrowRight size={12} className="inline text-slate-400" /> <b>{brl(x.depois, 0)}</b></span></div>)}</div>
          <Campo rotulo="Vigência"><select className={inputCls} value={vigencia} onChange={e => setVigencia(e.target.value)}><option value={COMP_ATUAL}>A partir de {nomeComp(COMP_ATUAL, true)} (competência aberta)</option><option value={proximaComp(COMP_ATUAL)}>A partir de {nomeComp(proximaComp(COMP_ATUAL), true)}</option></select></Campo>
          <Campo rotulo="Motivo (obrigatório, fica na auditoria)"><input className={inputCls} value={motivo} onChange={e => setMotivo(e.target.value)} placeholder="Ex.: novo aditivo comercial aprovado pela diretoria" /></Campo>
          <div className="text-xs text-slate-500">Competências já aprovadas continuam calculadas pela versão da época; não há alteração retroativa sem reabertura formal.</div>
        </div>}
      </Modal>
    </>
  );
}

function DSR() {
  const { comps, user, versaoDe, salvarRegra, toast } = useApp();
  const vig = versaoDe(COMP_ATUAL);
  const [manual, setManual] = useState<string>('');
  return (
    <div className="grid xl:grid-cols-3 gap-4">
      <Card className="xl:col-span-2" pad={false}>
        <div className="px-4 py-3 border-b border-slate-100 font-semibold flex items-center gap-2"><CalendarDays size={16} />DSR por competência (calendário do mês seguinte)</div>
        <Tabela><thead><tr><th className={th}>Competência</th><th className={th}>Calendário usado</th><th className={th + ' text-right'}>Domingos + feriados</th><th className={th + ' text-right'}>Dias úteis</th><th className={th + ' text-right'}>DSR</th><th className={th}>Modo</th></tr></thead>
          <tbody>{[...comps, proximaComp(COMP_ATUAL)].reverse().map(c => { const ref = proximaComp(c); const d = diasDoMes(ref); const p = versaoDe(c).params; const man = p.dsr.modo === 'manual' && p.dsr.manual[c] != null; return (
            <tr key={c}><td className={td + ' font-medium'}>{nomeComp(c, true)}</td><td className={td}>{nomeComp(ref, true)}</td><td className={tdNum}>{d.descanso}</td><td className={tdNum}>{d.uteis}</td><td className={tdNum + ' font-semibold'}>{pct(man ? p.dsr.manual[c] : d.descanso / d.uteis, 2)}</td><td className={td}>{man ? <Tag cor="amber">manual</Tag> : <Tag>automático</Tag>}</td></tr>); })}</tbody></Tabela>
        <div className="px-4 py-3 text-xs text-slate-500">Confere com o fechamento de outubro/2026: 30,43% = 7 dias de descanso ÷ 23 dias úteis de novembro/2026. Feriados municipais por base entram no cadastro de feriados (a confirmar com o RH).</div>
      </Card>
      <Card>
        <div className="font-semibold">Informar DSR manualmente</div>
        <div className="text-sm text-slate-500 mt-1 mb-3">Para {nomeComp(COMP_ATUAL, true)}. Substitui o cálculo automático e cria nova versão de regras.</div>
        <Campo rotulo="DSR (%)"><input type="number" step="0.01" className={inputCls} value={manual} onChange={e => setManual(e.target.value)} placeholder={(dsrDaCompetencia(COMP_ATUAL).pct * 100).toFixed(2)} disabled={user?.cargo !== 'admin'} /></Campo>
        <div className="flex gap-2 mt-3">
          <Btn disabled={user?.cargo !== 'admin' || !manual} onClick={() => { salvarRegra({ ...vig.params, dsr: { modo: 'manual', manual: { ...vig.params.dsr.manual, [COMP_ATUAL]: Number(manual) / 100 } } }, COMP_ATUAL, `DSR manual de ${manual}% em ${nomeComp(COMP_ATUAL)}`); setManual(''); }}>Aplicar</Btn>
          {vig.params.dsr.modo === 'manual' && <Btn variante="secundario" disabled={user?.cargo !== 'admin'} onClick={() => { salvarRegra({ ...vig.params, dsr: { modo: 'auto', manual: {} } }, COMP_ATUAL, 'DSR volta ao cálculo automático'); toast('DSR automático restabelecido'); }}>Voltar ao automático</Btn>}
        </div>
      </Card>
    </div>
  );
}

function Recipientes() {
  const { user, versaoDe, salvarRegra } = useApp();
  const vig = versaoDe(COMP_ATUAL);
  const [tab, setTab] = useState(vig.params.recipientes);
  const [novo, setNovo] = useState({ cod: '', cap: '' });
  const mudou = JSON.stringify(tab) !== JSON.stringify(vig.params.recipientes);
  return (
    <Card pad={false} className="max-w-2xl">
      <div className="px-4 py-3 border-b border-slate-100 font-semibold flex items-center gap-2"><Container size={16} />Tabela de recipientes (capacidade em kg)</div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-4">
        {Object.entries(tab).map(([k, v]) => (
          <div key={k} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2"><span className="font-semibold w-16">{k}</span>
            {user?.cargo === 'admin' ? <input type="number" className={inputCls + ' text-right'} value={v} onChange={e => setTab({ ...tab, [k]: Number(e.target.value) })} /> : <span className="tabular-nums">{num(v)} kg</span>}</div>
        ))}
      </div>
      {user?.cargo === 'admin' && <div className="px-4 pb-4 flex flex-wrap gap-2 items-end">
        <Campo rotulo="Novo recipiente"><input className={inputBase + ' shrink-0 w-28'} value={novo.cod} onChange={e => setNovo({ ...novo, cod: e.target.value.toUpperCase() })} placeholder="P20R" /></Campo>
        <Campo rotulo="Capacidade (kg)"><input type="number" className={inputBase + ' shrink-0 w-28'} value={novo.cap} onChange={e => setNovo({ ...novo, cap: e.target.value })} /></Campo>
        <Btn variante="secundario" onClick={() => { if (novo.cod) { setTab({ ...tab, [novo.cod]: Number(novo.cap) }); setNovo({ cod: '', cap: '' }); } }}>Adicionar</Btn>
        <Btn disabled={!mudou} onClick={() => salvarRegra({ ...vig.params, recipientes: tab }, COMP_ATUAL, 'Tabela de recipientes atualizada')}><Save size={14} />Publicar</Btn>
      </div>}
      <div className="px-4 pb-4 text-xs text-slate-500">P13 incluído (faltava no modelo). P20 recarregável conta 0 kg: cadastre como "P20R" com capacidade 0. Recipiente fora da tabela gera alerta em vez de erro silencioso.</div>
    </Card>
  );
}

function Usuarios() {
  const { st } = useApp();
  const ds = st.ds;
  const escopoTxt = (p: typeof ds.profissionais[number]) => p.cargo === 'presidente' ? 'Leitura de toda a empresa (presidência e diretoria)' : p.cargo === 'admin' ? 'Administração total' : p.cargo === 'gg' ? `Todo o ${p.modulo === 'COM' ? 'Comercial' : 'Pós-Vendas'}` : p.cargo === 'regional' ? 'Bases da regional' : p.cargo === 'supervisor' ? `Equipe ${nomeEquipe(ds, p.equipeId)}` : 'Somente os próprios dados';
  return (
    <Card pad={false}>
      <div className="px-4 py-3 border-b border-slate-100 font-semibold flex items-center gap-2"><Users size={16} />Usuários e acessos · cada pessoa com o próprio login (senha de simulação: {SENHA_DEMO})</div>
      <Tabela><thead><tr><th className={th}>Nome</th><th className={th}>E-mail (login)</th><th className={th}>Matrícula</th><th className={th}>Perfil</th><th className={th}>Escopo de acesso</th><th className={th}>Situação</th></tr></thead>
        <tbody>{ds.profissionais.map(p => <tr key={p.id}><td className={td}><div className="flex items-center gap-2"><Avatar nome={p.nome} tam={24} />{p.nome}</div></td><td className={td + ' font-mono text-xs'}>{p.email}</td><td className={td}>{p.matricula ?? '—'}</td><td className={td}>{p.titulo}</td><td className={td + ' text-xs text-slate-600'}>{escopoTxt(p)}</td><td className={td}>{p.desligado ? <Tag cor="red">bloqueado</Tag> : <Tag cor="green">ativo</Tag>}</td></tr>)}</tbody></Tabela>
      <div className="px-4 py-3 text-xs text-slate-500">Na produção: login corporativo (SSO) e permissões aplicadas no banco por perfil (Row Level Security). Neste simulador as permissões são aplicadas na aplicação.</div>
    </Card>
  );
}

function AuditoriaTab() {
  const { st } = useApp();
  return (
    <Card pad={false}>
      <div className="px-4 py-3 border-b border-slate-100 font-semibold flex items-center gap-2"><History size={16} />Trilha de auditoria</div>
      <Tabela><thead><tr><th className={th}>Data e hora</th><th className={th}>Usuário</th><th className={th}>Ação</th><th className={th}>Detalhe</th></tr></thead>
        <tbody>{st.auditoria.slice(0, 200).map((a, i) => <tr key={i}><td className={td + ' tabular-nums'}>{dataHoraBR(a.data)}</td><td className={td}>{nomeProf(st.ds, a.userId)}</td><td className={td}><Tag cor="blue">{a.acao}</Tag></td><td className={td + ' text-slate-600 whitespace-normal'}>{a.detalhe}</td></tr>)}</tbody></Tabela>
    </Card>
  );
}
