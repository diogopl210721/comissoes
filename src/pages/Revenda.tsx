import { useMemo, useState } from 'react';
import { AlertTriangle, Download, Store, Users, UserCog, Info } from 'lucide-react';
import { Btn, Card, PageHeader, Kpi, Tabela, th, td, tdNum, Tag, Campo, inputCls, Segmentado, brl, num, pct } from '../ui/ui';
import { useApp } from '../store';
import { exportarRevenda } from '../relatorios/revenda';
import { PARAMS_REV, PENDENCIAS_REV, apurarRevendaMes, mesesRevenda, montarDadosRevenda, type DadosRevendaMes, type PessoaRev } from '../engine/revenda';
import { dadosRevendaDemo } from '../sim/seedRevenda';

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

export default function Revenda() {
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
