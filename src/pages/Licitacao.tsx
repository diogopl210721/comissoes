import { useMemo, useState } from 'react';
import { AlertTriangle, Download, FileText } from 'lucide-react';
import { Btn, Card, PageHeader, Kpi, Tabela, th, td, tdNum, Campo, inputCls, brl, pct } from '../ui/ui';
import { useApp } from '../store';
import { exportarLicitacao } from '../relatorios/licitacao';
import { PENDENCIAS_LIC, aplicarDSR, calcLicitacao, montarEntradaLic, type EntradaLic, type PapelLic } from '../engine/licitacao';
import { DATASET_EXTERNO } from '../config';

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
  const { user } = useApp();
  const [dsr, setDsr] = useState(0.1923);
  // Dados reais (entrada.licitacao_*), quando a fonte é a API e o mês foi carregado; senão, demonstração.
  const meses = useMemo(() => (DATASET_EXTERNO?.licitacaoMes ?? []).map(m => m.competencia).sort().reverse(), []);
  const [mes, setMes] = useState<string>(meses[0] ?? '');
  const real = DATASET_EXTERNO?.licitacaoMes?.find(m => m.competencia === mes);
  const [tabelaManual, setTabelaManual] = useState(DEMO.tabela);
  const tabela = real ? real.tabela : tabelaManual;
  const { linhas, ignoradas } = useMemo(() => {
    const ign: string[] = [];
    const l = PESSOAS.map(p => {
      if (!real) return { ...p, ...calcLicitacao({ ...DEMO, tabela, papel: p.papel }) };
      const { entrada, ignoradas: i } = montarEntradaLic(p.papel, real, (DATASET_EXTERNO?.licitacaoContratos ?? []).filter(c => c.competencia === mes));
      ign.splice(0, ign.length, ...i);
      return { ...p, ...calcLicitacao(entrada) };
    });
    return { linhas: l, ignoradas: ign };
  }, [tabela, real, mes]);
  const setTabela = setTabelaManual;
  const total = linhas.reduce((s, l) => s + l.totalSemDSR, 0);

  const exportar = () => exportarLicitacao({
    pessoas: linhas.map(l => ({ nome: l.nome, funcao: l.funcao, categorias: l.categorias, totalSemDSR: l.totalSemDSR, passos: l.passos })),
    dsrPct: dsr, periodo: real ? `${mes.slice(5)}/${mes.slice(0, 4)}` : '11/2026', geradoPor: user?.nome ?? '', demonstracao: !real,
  });

  return (
    <div>
      <PageHeader titulo="Licitações" sub={`Analista, assistente e supervisora: novos, renovações, dispensas, reajustes e peças (${real ? 'dados carregados' : 'dados de demonstração'})`}
        acoes={<div className="flex items-center gap-2">
          {meses.length > 0 && <select className={inputCls + ' !w-auto'} value={mes} onChange={e => setMes(e.target.value)}>{meses.map(m => <option key={m} value={m}>{m.slice(5)}/{m.slice(0, 4)}</option>)}</select>}
          <Btn variante="secundario" tam="sm" onClick={exportar}><Download size={14} /> Excel</Btn>
        </div>} />
      {ignoradas.length > 0 && <Card className="mb-4"><div className="text-xs text-slate-600"><span className="font-semibold text-slate-800">Linhas ignoradas (bloco ou tipo desconhecido): </span>{ignoradas.join(', ')}</div></Card>}
      <Card className="mb-4 border-amber-200 bg-amber-50/50">
        <div className="flex items-start gap-2">
          <AlertTriangle size={16} className="text-amber-600 mt-0.5 shrink-0" />
          <div className="min-w-0">
            <div className="text-sm font-semibold text-amber-900">Regras a confirmar com a Supervisora</div>
            <ul className="mt-1.5 space-y-1">
              {PENDENCIAS_LIC.map(p => <li key={p.id} className="text-xs text-amber-900/90"><span className="font-semibold">{p.id}</span> · {p.tema}. <span className="text-amber-800/70">Calculando como: {p.entendimento}.</span></li>)}
            </ul>
          </div>
        </div>
      </Card>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
        <Kpi rotulo="Total sem DSR" valor={brl(total)} icone={<FileText size={16} />} />
        <Kpi rotulo={`DSR ${pct(dsr, 2)}`} valor={brl(aplicarDSR(total, dsr).dsr)} />
        <Kpi rotulo="Total a receber" valor={brl(aplicarDSR(total, dsr).total)} destaque="ok" />
      </div>
      <Card pad={false}>
        <Tabela>
          <thead><tr><th className={th}>Pessoa</th><th className={th + ' text-right'}>Novos</th><th className={th + ' text-right'}>Renovação</th><th className={th + ' text-right'}>Dispensas</th><th className={th + ' text-right'}>Reajustes</th><th className={th + ' text-right'}>Peças</th><th className={th + ' text-right'}>Sem DSR</th><th className={th + ' text-right'}>Total</th></tr></thead>
          <tbody>{linhas.map(l => (
            <tr key={l.papel}>
              <td className={td}>{l.nome}</td>
              {Object.values(l.categorias).map((v, i) => <td key={i} className={tdNum}>{brl(v)}</td>)}
              <td className={tdNum}>{brl(l.totalSemDSR)}</td><td className={tdNum + ' font-semibold'}>{brl(aplicarDSR(l.totalSemDSR, dsr).total)}</td>
            </tr>))}</tbody>
        </Tabela>
        <div className="px-4 sm:px-5 pb-4">
          {linhas.map(l => (
            <details key={l.papel} className="mt-3 text-xs text-slate-600">
              <summary className="cursor-pointer font-medium text-crm-700">Memória de cálculo · {l.nome}</summary>
              <ul className="mt-2 space-y-1 list-disc pl-5">{l.passos.map((p, i) => <li key={i}>{p}</li>)}</ul>
            </details>))}
        </div>
      </Card>
      <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg">
        <Campo rotulo="Tabela (R$/kg)" dica="Preço de Tabela do mês; define a faixa de 55%"><input className={inputCls} type="number" step="0.01" value={tabela} disabled={!!real} onChange={e => setTabela(Number(e.target.value))} /></Campo>
        <Campo rotulo="DSR da localidade no mês do pagamento" dica="Vem do calendário da Folha"><input className={inputCls} type="number" step="0.01" value={dsr * 100} onChange={e => setDsr(Number(e.target.value) / 100)} /></Campo>
      </div>
    </div>
  );
}
