import { useMemo, useState } from 'react';
import { HeroComissao } from '../ui/HeroComissao';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell } from 'recharts';
import { AlertTriangle, Download, FileText } from 'lucide-react';
import { Btn, Card, PageHeader, Kpi, Tabela, th, td, tdNum, Campo, inputCls, brl, num, pct } from '../ui/ui';
import { useApp } from '../store';
import { exportarLicitacao } from '../relatorios/licitacao';
import { dsrComManual } from '../engine/revenda';
import { PENDENCIAS_LIC, aplicarDSR, calcLicitacao, montarEntradaLic, type EntradaLic, type PapelLic } from '../engine/licitacao';

// Dados de demonstração FICTÍCIOS (mesmos valores do fechamento de nov/2026, sem nomes de pessoas).
// Na carga real, contratos e pessoas virão do banco (tabelas entrada.*), como nas demais áreas.
const DEMO: Omit<EntradaLic, 'papel'> = {
  tabela: 25, objetivoKg: 10000,
  novosGranel: [{ cliente: 'Cliente novo A', preco: 5.36, tanques: { b190: 2 } }],
  renovGranel: [{ cliente: 'Renovação A', preco: 4.7, tanques: { b190: 16 } }],
  renovCilindros: [{ cliente: 'Renovação B', preco: 9.17, vigenciaMeses: 12, p45: 640 }],
  dispensasGranel: [{ cliente: 'Dispensa A', preco: 5.04, tanques: { b4000: 1 } }],
  dispensasCilindros: [{ cliente: 'Dispensa B', preco: 10, p20: 4 }],
  pecas: [{ cliente: 'Peças A', valor: 5100 }],
};
const PESSOAS: { nome: string; papel: PapelLic; funcao: string }[] = [
  { nome: 'Analista de Licitação', papel: 'analista', funcao: 'Analista' },
  { nome: 'Assistente de Licitação', papel: 'assistente', funcao: 'Assistente' },
  { nome: 'Supervisora de Licitação', papel: 'supervisora', funcao: 'Supervisora' },
];

export default function Licitacao() {
  const { user, st } = useApp();
  const ds = st.ds;
  const [dsrManual, setDsrManual] = useState(0.1923);
  // Dados reais (entrada.licitacao_*), quando a fonte é a API e o mês foi carregado; senão, demonstração.
  const meses = useMemo(() => (ds.licitacaoMes ?? []).map(m => m.competencia).sort().reverse(), [ds]);
  const [mesSel, setMes] = useState<string>(meses[0] ?? '');
  const mes = meses.includes(mesSel) ? mesSel : meses[0] ?? '';
  const real = ds.licitacaoMes?.find(m => m.competencia === mes);
  const [tabelaManual, setTabelaManual] = useState(DEMO.tabela);
  const tabela = real ? real.tabela : tabelaManual;
  // Quem recebe: entrada.licitacao_equipe (nome, matrícula, papel, localidade); sem cadastro, os três papéis genéricos.
  const pessoas = useMemo(() => {
    const real0 = (ds.licitacaoEquipe ?? []).filter(p => p.ativo !== false);
    const mats = new Set(real0.map(p => p.matricula));
    const eq = [...real0, ...Object.values(ds.manual?.equipeLic ?? {}).filter(p => !mats.has(p.matricula))];
    return eq.length ? eq.map(p => ({ nome: p.nome, papel: p.papel, funcao: { analista: 'Analista', assistente: 'Assistente', supervisora: 'Supervisora' }[p.papel], matricula: p.matricula, localidade: p.localidade ?? null }))
      : PESSOAS.map(p => ({ ...p, matricula: undefined as string | undefined, localidade: null as string | null }));
  }, [ds]);
  const dsrDe = (localidade: string | null) => {
    if (!real || !localidade) return null;
    const [a, m] = mes.split('-').map(Number); const pag = m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, '0')}`;
    const t = Object.entries(dsrComManual(ds)).find(([k]) => k.toLowerCase() === localidade.toLowerCase());
    return t?.[1]?.[pag] ?? null;
  };
  const { linhas, ignoradas } = useMemo(() => {
    const ign: string[] = [];
    const l = pessoas.map(p => {
      const r = !real ? calcLicitacao({ ...DEMO, tabela, papel: p.papel }) : (() => {
        const { entrada, ignoradas: i } = montarEntradaLic(p.papel, real, (ds.licitacaoContratos ?? []).filter(c => c.competencia === mes));
        ign.splice(0, ign.length, ...i); return calcLicitacao(entrada);
      })();
      const dsrPct = dsrDe(p.localidade) ?? dsrManual;
      const d = aplicarDSR(r.totalSemDSR, dsrPct);
      return { ...p, ...r, dsrPct, dsr: d.dsr, total: d.total };
    });
    return { linhas: l, ignoradas: ign };
  }, [tabela, real, mes, pessoas, dsrManual, ds]); // eslint-disable-line react-hooks/exhaustive-deps
  // Quem não é gestor vê só a própria linha (extrato "Minha comissão").
  const gestor = !!user && ['presidente', 'admin', 'regional', 'gg'].includes(user.cargo);
  const linhasTodas = linhas;
  const minhas = gestor ? linhasTodas : linhasTodas.filter(l => !!l.matricula && l.matricula === user?.matricula);
  const total = minhas.reduce((s, l) => s + l.total, 0);
  const totalSem = minhas.reduce((s, l) => s + l.totalSemDSR, 0);
  const contratos = real ? (ds.licitacaoContratos ?? []).filter(c => c.competencia === mes) : [];
  const BLOCO: Record<string, string> = { novo: 'Cliente novo', renovacao: 'Renovação', dispensa: 'Dispensa', reajuste: 'Reajuste', pecas: 'Peças e serviços' };
  const periodo = real ? `${mes.slice(5)}/${mes.slice(0, 4)}` : '11/2026';

  const exportar = () => exportarLicitacao({
    pessoas: minhas.map(l => ({ nome: l.nome, funcao: l.funcao, matricula: l.matricula, localidade: l.localidade, categorias: l.categorias, totalSemDSR: l.totalSemDSR, dsrPct: l.dsrPct, dsr: l.dsr, total: l.total, passos: l.passos })),
    competencia: real ? mes : '2026-11', periodo, geradoPor: user?.nome ?? '', demonstracao: !real,
  });

  return (
    <div>
      <PageHeader titulo={gestor ? 'Licitações' : 'Minha comissão · Licitações'} sub={`Analista, assistente e supervisora: novos, renovações, dispensas, reajustes e peças (${real ? 'dados carregados' : 'dados de demonstração'})`}
        acoes={<div className="flex flex-wrap items-center gap-2">
          {meses.length > 0 && <select className={inputCls + ' !w-auto'} value={mes} onChange={e => setMes(e.target.value)}>{meses.map(m => <option key={m} value={m}>{m.slice(5)}/{m.slice(0, 4)}</option>)}</select>}
          <Btn variante="secundario" tam="sm" onClick={exportar}><Download size={14} /> Excel e Quadro RH</Btn>
        </div>} />
      {ignoradas.length > 0 && <Card className="mb-4"><div className="text-xs text-slate-600"><span className="font-semibold text-slate-800">Linhas ignoradas (bloco ou tipo desconhecido): </span>{ignoradas.join(', ')}</div></Card>}
      {!gestor && minhas[0] && (() => { const eu = minhas[0]; const cats = Object.entries(eu.categorias) as [string, number][]; return (
        <div className="space-y-4 mb-4">
          <HeroComissao nome={user?.nome ?? eu.nome} periodo={`${eu.funcao} · ${periodo}`} total={eu.total} chips={[...cats, ['DSR', eu.dsr]]}
            nota="Calculado sozinho a partir da planilha mensal de Licitações, com as regras de cada papel."
            anel={{ pct: eu.atingido ?? 0, rotulo: 'do objetivo', linhas: [<span className="text-cg-100">Clientes novos</span>, <><b className="text-base tabular-nums">{num(Math.round(eu.kgNovos ?? 0))}</b> kg</>, <span className="text-cg-100">objetivo informativo</span>] }} />
          <Card>
            <div className="font-semibold text-slate-800 mb-2">De onde vem a sua comissão</div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={cats.map(([k, v]) => ({ k: k.replace('Clientes ', '').replace('Ação de ', ''), v }))} margin={{ left: 0, right: 8, top: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="k" tick={{ fontSize: 12 }} interval={0} /><YAxis tick={{ fontSize: 11 }} width={60} tickFormatter={v => brl(Number(v), 0)} />
                  <Tooltip formatter={(v) => brl(Number(v))} />
                  <Bar dataKey="v" name="Valor" radius={[6, 6, 0, 0]} animationDuration={900}>{cats.map((_, i) => <Cell key={i} fill={['#2D6FEB', '#4C86F0', '#6E9EF3', '#93B7F6', '#B9D0F9'][i % 5]} />)}</Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>); })()}
      {gestor && <details className="mb-4 rounded-2xl border border-amber-200 bg-amber-50/50 p-4">
        <summary className="cursor-pointer text-sm font-semibold text-amber-900 flex items-center gap-2"><AlertTriangle size={16} className="text-amber-600 shrink-0" />Regras a confirmar com a Supervisora ({PENDENCIAS_LIC.length})</summary>
        <ul className="mt-2 space-y-1">
          {PENDENCIAS_LIC.map(p => <li key={p.id} className="text-xs text-amber-900/90"><span className="font-semibold">{p.id}</span> · {p.tema}. <span className="text-amber-800/70">Calculando como: {p.entendimento}.</span></li>)}
        </ul>
      </details>}
      {gestor && <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
        <Kpi rotulo="Total sem DSR" valor={brl(totalSem)} icone={<FileText size={16} />} />
        <Kpi rotulo="DSR" valor={brl(total - totalSem)} />
        <Kpi rotulo="Total a receber" valor={brl(total)} destaque="ok" />
      </div>}
      <Card pad={false}>
        <Tabela>
          <thead><tr><th className={th}>Pessoa</th><th className={th + ' text-right'}>Novos</th><th className={th + ' text-right'}>Renovação</th><th className={th + ' text-right'}>Dispensas</th><th className={th + ' text-right'}>Reajustes</th><th className={th + ' text-right'}>Peças</th><th className={th + ' text-right'}>Sem DSR</th><th className={th + ' text-right'}>DSR</th><th className={th + ' text-right'}>Total</th></tr></thead>
          <tbody>{minhas.map(l => (
            <tr key={l.nome + l.papel}>
              <td className={td}>{l.nome}<div className="text-[11px] text-slate-500">{l.funcao}{l.matricula ? ` · ${l.matricula}` : ''}</div></td>
              {Object.values(l.categorias).map((v, i) => <td key={i} className={tdNum}>{brl(v)}</td>)}
              <td className={tdNum}>{brl(l.totalSemDSR)}</td><td className={tdNum}>{pct(l.dsrPct, 2)}</td><td className={tdNum + ' font-semibold'}>{brl(l.total)}</td>
            </tr>))}</tbody>
        </Tabela>
        <div className="px-4 sm:px-5 pb-4">
          {minhas.map(l => (
            <details key={l.nome + l.papel} className="mt-3 text-xs text-slate-600">
              <summary className="cursor-pointer font-medium text-crm-700">Memória de cálculo · {l.nome}</summary>
              <ul className="mt-2 space-y-1 list-disc pl-5">{l.passos.map((p, i) => <li key={i}>{p}</li>)}</ul>
            </details>))}
        </div>
      </Card>
      {contratos.length > 0 && (
        <Card pad={false} className="mt-4">
          <div className="px-4 sm:px-5 pt-4 pb-2 font-semibold text-slate-800">De onde veio · contratos do mês ({contratos.length})</div>
          <Tabela>
            <thead><tr><th className={th}>Cliente</th><th className={th}>Tipo</th><th className={th + ' text-right'}>Preço R$/kg</th><th className={th + ' text-right'}>Valor</th><th className={th}>Detalhe</th></tr></thead>
            <tbody>{contratos.map(c => (
              <tr key={c.seq + c.bloco}>
                <td className={td}>{c.cliente}</td><td className={td}>{BLOCO[c.bloco] ?? c.bloco}</td>
                <td className={tdNum}>{c.preco != null ? brl(c.preco) : '—'}</td><td className={tdNum}>{c.valor != null ? brl(c.valor) : '—'}</td>
                <td className={td + ' text-xs text-slate-500'}>{[c.tanques && Object.entries(c.tanques).filter(([, q]) => q).map(([t, q]) => `${q}× ${t.toUpperCase()}`).join(', '), c.p13 && `${c.p13} P13`, c.p20 && `${c.p20} P20`, c.p45 && `${c.p45} P45`, c.p90 && `${c.p90} P90`, c.vigenciaMeses && `${c.vigenciaMeses} meses`, c.nf && `NF ${c.nf}`].filter(Boolean).join(' · ')}</td>
              </tr>))}</tbody>
          </Tabela>
        </Card>
      )}
      {!gestor && !minhas.length && <Card className="mt-4"><div className="text-sm text-slate-500">Sua matrícula ainda não está na equipe de Licitações deste mês. Fale com o administrador.</div></Card>}
      {gestor && <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg">
        <Campo rotulo="Tabela (R$/kg)" dica="Preço de Tabela do mês; define a faixa de 55%"><input className={inputCls} type="number" step="0.01" value={tabela} disabled={!!real} onChange={e => setTabelaManual(Number(e.target.value))} /></Campo>
        <Campo rotulo="DSR (%) quando a localidade não está no calendário" dica="Com a tabela dsr_localidade carregada, o DSR de cada pessoa vem de lá"><input className={inputCls} type="number" step="0.01" value={Math.round(dsrManual * 10000) / 100} onChange={e => setDsrManual(Number(e.target.value) / 100)} /></Campo>
      </div>}
    </div>
  );
}
