import { useMemo, useState } from 'react';
import { AlertTriangle, Download, Store, Users, UserCog, Info } from 'lucide-react';
import { Btn, Card, PageHeader, Kpi, Tabela, th, td, tdNum, Tag, Campo, inputCls, Segmentado, brl, num, pct } from '../ui/ui';
import { useApp } from '../store';
import { exportarRevenda } from '../relatorios/revenda';
import { PARAMS_REV, PENDENCIAS_REV, apurarRevendaMes, mesesRevenda, montarDadosRevenda, origemDaPessoa, type DadosRevendaMes, type PessoaRev } from '../engine/revenda';
import { participacaoRevenda } from '../participacao';
import { dadosRevendaDemo } from '../sim/seedRevenda';
import { HeroComissao } from '../ui/HeroComissao';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell, ReferenceLine } from 'recharts';
import { Package, Factory, Building2 } from 'lucide-react';

// Com dados reais carregados (entrada.vendas_revenda e revenda_*), a tela apura o mês e a base escolhidos.
// Sem eles, mostra a demonstração FICTÍCIA, que passa pelo mesmo cálculo.
const DEMO = dadosRevendaDemo();
const FUNCAO: Record<PessoaRev['funcao'], string> = { supervisor: 'Supervisor', interno: 'Vendedor interno', consultor: 'Consultor de expansão' };

function Pendencias() {
  return (
    <details className="mb-4 rounded-2xl border border-amber-200 bg-amber-50/50 p-4">
      <summary className="cursor-pointer text-sm font-semibold text-amber-900 flex items-center gap-2"><AlertTriangle size={16} className="text-amber-600 shrink-0" />Regras a confirmar com a Gerência ({PENDENCIAS_REV.length})</summary>
      <ul className="mt-2 space-y-1">
        {PENDENCIAS_REV.map(p => (
          <li key={p.id} className="text-xs text-amber-900/90"><span className="font-semibold">{p.id}</span> · {p.tema}. <span className="text-amber-800/70">Calculando como: {p.entendimento}.</span></li>
        ))}
      </ul>
    </details>
  );
}

function Memoria({ passos }: { passos: string[] }) {
  return (
    <details className="mt-3 text-xs text-slate-600">
      <summary className="cursor-pointer font-medium text-crm-700">Memória de cálculo</summary>
      <ul className="mt-2 space-y-1 list-disc pl-5">{passos.map((p, i) => <li key={i}>{p}</li>)}</ul>
    </details>
  );
}

function Pessoa({ p, dsrPct }: { p: PessoaRev; dsrPct: number | null }) {
  return (
    <Card>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 mb-3">
        <div className="min-w-0"><div className="font-semibold text-slate-900">{p.nome}</div><div className="text-xs text-slate-500">{FUNCAO[p.funcao]}{p.matricula ? ` · matrícula ${p.matricula}` : ''}</div></div>
        <div className="text-right"><div className="text-xs text-slate-500">Total a receber</div><div className="text-lg font-bold text-slate-900">{brl(p.total)}</div></div>
      </div>
      <Tabela>
        <thead><tr><th className={th}>Componente</th><th className={th + ' text-right'}>Valor sem DSR</th></tr></thead>
        <tbody>
          {Object.entries(p.categorias).map(([k, v]) => <tr key={k}><td className={td}>{k}</td><td className={tdNum}>{brl(v)}</td></tr>)}
          <tr><td className={td + ' font-semibold'}>Total sem DSR</td><td className={tdNum + ' font-semibold'}>{brl(p.totalSemDSR)}</td></tr>
          <tr><td className={td}>DSR {dsrPct == null ? '(não informado)' : pct(dsrPct, 2)}</td><td className={tdNum}>{brl(p.dsr)}</td></tr>
        </tbody>
      </Tabela>
      <Memoria passos={p.passos} />
    </Card>
  );
}

const PROD_ROT: Record<string, string> = { P2: 'P2', P5: 'P5', P13: 'P13 (botijão)', P20: 'P20 (industrial)', P45: 'P45 (industrial)', P90: 'P90 (industrial)', vasilhame: 'Vasilhame', '?': 'Item sem produto' };

/** Extrato da Revenda para quem está na equipe: total, componentes, memória e de onde veio cada unidade. */
function MinhaRevenda() {
  const { user, st } = useApp();
  const ds = st.ds;
  const minhas = useMemo(() => participacaoRevenda(ds, user), [ds, user]);
  const meses = useMemo(() => mesesRevenda(ds).filter(m => m.bases.some(b => minhas.some(x => x.codEstabel === b))), [ds, minhas]);
  const [mesSel, setMes] = useState(meses[0]?.competencia ?? '');
  const mes = meses.some(m => m.competencia === mesSel) ? mesSel : meses[0]?.competencia ?? '';
  const part = minhas.find(x => meses.find(m => m.competencia === mes)?.bases.includes(x.codEstabel));
  const dados = useMemo(() => (part && mes ? montarDadosRevenda(ds, mes, part.codEstabel) : null), [ds, mes, part]);
  const ap = useMemo(() => (dados ? apurarRevendaMes(dados) : null), [dados]);
  const eu = ap?.pessoas.find(p => p.codRep === part?.codRep);
  const origem = useMemo(() => (dados && eu ? origemDaPessoa(ds, dados, eu.codRep, eu.funcao) : []), [ds, dados, eu]);
  const porProduto = useMemo(() => {
    const m = new Map<string, number>();
    for (const o of origem) { const k = `${PROD_ROT[o.produto] ?? o.produto} · ${o.tipoLoja}`; m.set(k, (m.get(k) ?? 0) + o.quantidade); }
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [origem]);
  const vendido = useMemo(() => {
    const v = { P13: 0, P20: 0, P45: 0 };
    for (const o of origem) { if (o.produto === 'P13' || o.produto === 'P2' || o.produto === 'P5') v.P13 += o.quantidade; else if (o.produto === 'P20') v.P20 += o.quantidade; else if (o.produto === 'P45') v.P45 += o.quantidade; }
    return v;
  }, [origem]);
  const kgInd = vendido.P20 * 20 + vendido.P45 * 45;
  const metaInd = eu?.funcao === 'consultor' ? dados?.metasConsultor?.[eu.codRep] : null;
  const metaP13 = (eu?.funcao === 'consultor' ? metaInd?.P13 : dados?.metas?.metaP13) ?? 0;
  const metaP20 = (eu?.funcao === 'consultor' ? metaInd?.P20 : dados?.metas?.metaP20) ?? 0;
  const metaP45 = (eu?.funcao === 'consultor' ? metaInd?.P45 : dados?.metas?.metaP45) ?? 0;
  const grafico = [{ p: 'P13', vendido: vendido.P13, meta: metaP13 }, { p: 'P20', vendido: vendido.P20, meta: metaP20 }, { p: 'P45', vendido: vendido.P45, meta: metaP45 }].filter(g => g.vendido || g.meta);
  const nomeCliente = (cod: string) => ds.contas?.find(c => c.codTotvs === cod)?.nome ?? `Cliente ${cod}`;

  if (!part || !dados || !ap) return (
    <div><PageHeader titulo="Minha comissão · Revenda" sub="Seu extrato da Revenda" />
      <Card><div className="text-sm text-slate-500">Ainda não há vendas da Revenda carregadas para você. Se você é da equipe da Revenda e isso não está certo, fale com o administrador.</div></Card></div>
  );
  const exportar = () => eu && exportarRevenda({ pessoas: [eu], dsrPct: dados.dsrPct, competencia: dados.competencia, codEstabel: dados.codEstabel, base: dados.nomeBase, avisos: [], geradoPor: user?.nome ?? '', demonstracao: false });
  return (
    <div>
      <PageHeader titulo="Minha comissão · Revenda" sub={`${dados.nomeBase} · ${mes.slice(5)}/${mes.slice(0, 4)} · cada valor mostra de onde veio`}
        acoes={eu && <Btn variante="secundario" tam="sm" onClick={exportar}><Download size={14} /> Excel</Btn>} />
      {meses.length > 1 && <div className="mb-4 max-w-[10rem]"><Campo rotulo="Mês"><select className={inputCls} value={mes} onChange={e => setMes(e.target.value)}>{meses.map(m => <option key={m.competencia} value={m.competencia}>{m.competencia.slice(5)}/{m.competencia.slice(0, 4)}</option>)}</select></Campo></div>}
      {eu ? (
        <div className="space-y-4">
          <HeroComissao nome={user?.nome ?? eu.nome} periodo={`${dados.nomeBase} · ${mes.slice(5)}/${mes.slice(0, 4)}`} total={eu.total}
            chips={[...Object.entries(eu.categorias), ['DSR', eu.dsr] as [string, number]]}
            nota="Calculado sozinho a partir das notas da Revenda no TOTVS (relatório ESFT0015)."
            anel={metaP13 > 0 ? { pct: vendido.P13 / metaP13, rotulo: 'da meta de P13', linhas: [<span className="text-cg-100">{FUNCAO[eu.funcao]}</span>, <><b className="text-base tabular-nums">{num(vendido.P13)}</b> / {num(metaP13)} un</>, <>Industrial <b className="tabular-nums">{num(kgInd)}</b> kg</>] } : undefined} />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Kpi rotulo="P13 vendido" valor={`${num(vendido.P13)} un`} sub={metaP13 ? `meta ${num(metaP13)} un` : undefined} icone={<Package size={16} />} destaque={metaP13 && vendido.P13 >= metaP13 ? 'ok' : undefined} />
            <Kpi rotulo="Industrial (P20 + P45)" valor={`${num(kgInd)} kg`} sub={`${num(vendido.P20)} P20 · ${num(vendido.P45)} P45`} icone={<Factory size={16} />} />
            <Kpi rotulo="Clientes atendidos" valor={num(new Set(origem.map(o => o.codCliente)).size)} sub="no mês" icone={<Building2 size={16} />} />
          </div>
          {grafico.length > 0 && (
            <Card>
              <div className="font-semibold text-slate-800 mb-2">Quanto da meta você já atingiu, por produto</div>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={grafico.filter(g => g.meta > 0).map(g => ({ ...g, pc: Math.round((g.vendido / g.meta) * 100) }))} margin={{ left: 0, right: 40, top: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="p" tick={{ fontSize: 12 }} /><YAxis tick={{ fontSize: 11 }} width={44} tickFormatter={v => `${v}%`} />
                    <Tooltip formatter={(v, _n, it) => [`${v}% (${num(Number((it as { payload?: { vendido?: number } })?.payload?.vendido ?? 0))} de ${num(Number((it as { payload?: { meta?: number } })?.payload?.meta ?? 0))} un)`, 'Da meta']} />
                    <ReferenceLine y={100} stroke="#127A4B" strokeDasharray="4 4" label={{ value: 'meta', position: 'right', fontSize: 11, fill: '#127A4B' }} />
                    <Bar dataKey="pc" name="% da meta" radius={[6, 6, 0, 0]} animationDuration={900}>{grafico.filter(g => g.meta > 0).map(g => <Cell key={g.p} fill={g.vendido >= g.meta ? '#127A4B' : '#2D6FEB'} />)}</Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          )}
          <Pessoa p={eu} dsrPct={dados.dsrPct} />
          {porProduto.length > 0 && (
            <Card pad={false}>
              <div className="px-4 sm:px-5 pt-4 pb-2 font-semibold text-slate-800">Volume por produto e tipo de loja</div>
              <Tabela><thead><tr><th className={th}>Produto</th><th className={th + ' text-right'}>Quantidade</th></tr></thead>
                <tbody>{porProduto.map(([k, q]) => <tr key={k}><td className={td}>{k}</td><td className={tdNum}>{num(q)} un</td></tr>)}</tbody></Tabela>
            </Card>
          )}
          <Card pad={false}>
            <div className="px-4 sm:px-5 pt-4 pb-2 font-semibold text-slate-800">De onde veio · cliente a cliente ({origem.length})</div>
            {origem.length ? (
              <Tabela><thead><tr><th className={th}>Cliente</th><th className={th}>Produto</th><th className={th}>Tipo de loja</th><th className={th + ' text-right'}>Quantidade</th><th className={th + ' text-right'}>Valor da nota</th></tr></thead>
                <tbody>{origem.map(o => (
                  <tr key={o.codCliente + o.produto + o.tipoLoja}>
                    <td className={td}>{nomeCliente(o.codCliente)}{o.rep2Manual && <span className="ml-1"><Tag cor="amber">carteira informada pelo ADM</Tag></span>}</td>
                    <td className={td}>{PROD_ROT[o.produto] ?? o.produto}</td><td className={td}>{o.tipoLoja}</td>
                    <td className={tdNum}>{num(o.quantidade)}</td><td className={tdNum}>{o.valor ? brl(o.valor) : '—'}</td>
                  </tr>))}</tbody></Tabela>
            ) : <div className="px-4 sm:px-5 pb-4 text-sm text-slate-500">Nenhuma venda na sua carteira neste mês.</div>}
          </Card>
          {dados.dsrPct == null && <Card><div className="text-xs text-slate-500">O DSR deste mês ainda não foi informado: o total aparece sem DSR.</div></Card>}
        </div>
      ) : <Card><div className="text-sm text-slate-500">Você está na equipe da base {dados.nomeBase}, mas sem cálculo neste mês.</div></Card>}
    </div>
  );
}

export default function Revenda() {
  const { user } = useApp();
  const gestor = !!user && ['presidente', 'admin', 'regional', 'gg'].includes(user.cargo);
  return gestor ? <RevendaGestor /> : <MinhaRevenda />;
}

function RevendaGestor() {
  const { user, st } = useApp();
  const ds = st.ds;
  const meses = useMemo(() => mesesRevenda(ds), [ds]);
  const real = meses.length > 0;
  const [mes, setMes] = useState(meses[0]?.competencia ?? DEMO.competencia);
  const basesDoMes = meses.find(m => m.competencia === mes)?.bases ?? [];
  const [base, setBase] = useState(basesDoMes[0] ?? DEMO.codEstabel);
  const baseOk = basesDoMes.includes(base) ? base : basesDoMes[0];
  const [aba, setAba] = useState<'todos' | 'supervisor' | 'interno' | 'consultor'>('todos');
  const [dsrManual, setDsrManual] = useState<number | null>(null);

  const dados: DadosRevendaMes = useMemo(() => {
    const d = real && baseOk ? montarDadosRevenda(ds, mes, baseOk) : DEMO;
    return dsrManual != null && d.dsrPct == null ? { ...d, dsrPct: dsrManual } : d;
  }, [ds, real, mes, baseOk, dsrManual]);
  const ap = useMemo(() => apurarRevendaMes(dados), [dados]);
  const vis = ap.pessoas.filter(p => aba === 'todos' || p.funcao === aba);
  const total = ap.pessoas.reduce((s, p) => s + p.total, 0);
  const metaP13 = dados.metas?.metaP13 ?? 0;

  const exportar = () => exportarRevenda({
    pessoas: ap.pessoas, dsrPct: dados.dsrPct, competencia: dados.competencia, codEstabel: dados.codEstabel, base: dados.nomeBase,
    avisos: ap.avisos, geradoPor: user?.nome ?? '', demonstracao: !real,
  });

  return (
    <div>
      <PageHeader titulo="Revenda" sub={real ? 'Vendedor interno, consultores de expansão e supervisor, apurados a partir do relatório de vendas ESFT0015' : 'Demonstração com dados fictícios: quando as vendas da Revenda forem carregadas, a tela passa a usar os dados reais'}
        acoes={<Btn variante="secundario" tam="sm" onClick={exportar}><Download size={14} /> Excel e Quadro RH</Btn>} />

      <div className="flex flex-wrap items-end gap-3 mb-4">
        {real ? (
          <>
            <Campo rotulo="Mês"><select className={inputCls + ' min-w-[9rem]'} value={mes} onChange={e => setMes(e.target.value)}>{meses.map(m => <option key={m.competencia} value={m.competencia}>{m.competencia.slice(5)}/{m.competencia.slice(0, 4)}</option>)}</select></Campo>
            <Campo rotulo="Base"><select className={inputCls + ' min-w-[9rem]'} value={baseOk} onChange={e => setBase(e.target.value)}>{basesDoMes.map(b => <option key={b} value={b}>{ds.bases.find((x: { id: string }) => x.id === b)?.nome ?? b}</option>)}</select></Campo>
          </>
        ) : <Tag cor="amber">Dados de demonstração</Tag>}
        <Segmentado opcoes={[{ v: 'todos', t: 'Todos' }, { v: 'supervisor', t: 'Supervisor' }, { v: 'interno', t: 'Interno' }, { v: 'consultor', t: 'Consultores' }]} valor={aba} onChange={setAba} />
      </div>

      <Pendencias />
      {ap.avisos.length > 0 && (
        <Card className="mb-4 border-sky-200 bg-sky-50/40">
          <div className="flex items-start gap-2">
            <Info size={16} className="text-sky-700 mt-0.5 shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-800">Avisos da apuração</div>
              <ul className="mt-1 space-y-1 text-xs text-slate-700">{ap.avisos.map((a, i) => <li key={i}>{a}</li>)}</ul>
            </div>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <Kpi rotulo="Volume P13 da base" valor={`${num(ap.volP13)} un`} sub={metaP13 ? `meta ${num(metaP13)} un · ${pct(ap.volP13 / metaP13)}` : 'sem meta da matriz'} icone={<Store size={16} />} />
        <Kpi rotulo="Industrial da base" valor={`${num(ap.kgInd)} kg`} sub={ap.metaIndKg ? `meta ${num(ap.metaIndKg)} kg · ${pct(ap.kgInd / ap.metaIndKg)}` : 'sem meta da matriz'} icone={<Users size={16} />} />
        <Kpi rotulo="Faixa do supervisor" valor={ap.faixa.p13 === ap.faixa.ind ? `Faixa ${ap.faixa.p13}` : `P13 F${ap.faixa.p13} · Ind F${ap.faixa.ind}`} sub={`até ${num(PARAMS_REV.supervisor.limiteP13)} un de P13 e ${num(PARAMS_REV.supervisor.limiteIndKg)} kg`} icone={<UserCog size={16} />} />
        <Kpi rotulo="Total da base com DSR" valor={brl(total)} sub={`${dados.nomeBase} · ${dados.competencia.slice(5)}/${dados.competencia.slice(0, 4)}`} destaque="ok" />
      </div>

      {dados.dsrPct == null && dsrManual == null && (
        <div className="mb-4 max-w-xs">
          <Campo rotulo="DSR da localidade no mês do pagamento (%)" dica="Não veio da tabela dsr_localidade: informe para ver o total com DSR">
            <input className={inputCls} type="number" step="0.01" placeholder="ex.: 30,43" onBlur={e => e.target.value && setDsrManual(Number(e.target.value.replace(',', '.')) / 100)} />
          </Campo>
        </div>
      )}

      <div className="space-y-4">
        {vis.map(p => <Pessoa key={p.codRep} p={p} dsrPct={dados.dsrPct} />)}
        {!vis.length && <Card><div className="text-sm text-slate-500">Ninguém desta função na equipe da Revenda desta base.</div></Card>}
      </div>
    </div>
  );
}
