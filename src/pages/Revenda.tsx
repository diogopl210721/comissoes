import { useMemo, useState } from 'react';
import { AlertTriangle, Download, Store, Users, UserCog } from 'lucide-react';
import { Btn, Card, PageHeader, Kpi, Tabela, th, td, tdNum, Tag, Campo, inputCls, Segmentado, brl, num, pct } from '../ui/ui';
import { useApp } from '../store';
import { exportarRevenda } from '../relatorios/revenda';
import {
  PARAMS_REV, PENDENCIAS_REV, apurarVolumes, aplicarDSR, calcConsultor, calcInterno, calcSupervisor, faixaDaBase, lucroBrutoInd, lucroBrutoP13,
} from '../engine/revenda';
import { CONSULTORES_REV, METAS_REV as METAS, gerarVendasRevenda } from '../sim/seedRevenda';

// Dados de demonstração FICTÍCIOS: linhas no formato do ESFT0015 (entrada.vendas_revenda) passam
// pelo mesmo agregador que a carga real vai usar.
const APURACAO = apurarVolumes(gerarVendasRevenda());
const BASE = { P13: APURACAO.base.P13 ?? 0, P20: APURACAO.base.P20 ?? 0, P45: APURACAO.base.P45 ?? 0 };
const SC = APURACAO.semClassificacao;
const temSC = SC.semRep2 > 0 || Object.keys(SC.itens).length > 0 || Object.keys(SC.canais).length > 0;

function Pendencias() {
  return (
    <Card className="mb-4 border-amber-200 bg-amber-50/50">
      <div className="flex items-start gap-2">
        <AlertTriangle size={16} className="text-amber-600 mt-0.5 shrink-0" />
        <div className="min-w-0">
          <div className="text-sm font-semibold text-amber-900">Regras a confirmar com a Gerência</div>
          <ul className="mt-1.5 space-y-1">
            {PENDENCIAS_REV.map(p => (
              <li key={p.id} className="text-xs text-amber-900/90"><span className="font-semibold">{p.id}</span> · {p.tema}. <span className="text-amber-800/70">Calculando como: {p.entendimento}.</span></li>
            ))}
          </ul>
        </div>
      </div>
    </Card>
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

function Totais({ semDSR, dsrPct }: { semDSR: number; dsrPct: number }) {
  const d = aplicarDSR(semDSR, dsrPct);
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
      <Kpi rotulo="Total sem DSR" valor={brl(semDSR)} />
      <Kpi rotulo={`DSR ${pct(dsrPct, 2)}`} valor={brl(d.dsr)} />
      <Kpi rotulo="Total a receber" valor={brl(d.total)} destaque="ok" />
    </div>
  );
}

export default function Revenda() {
  const { user } = useApp();
  const [aba, setAba] = useState<'interno' | 'consultor' | 'supervisor'>('interno');
  const [dsr, setDsr] = useState(0.3043);
  const [margemP13, setMargemP13] = useState(1.53);
  const [margemInd, setMargemInd] = useState(1.71);

  const interno = useMemo(() => calcInterno({
    volumeBase: BASE, metaBaseP13: METAS.p13, metaBaseIndKg: METAS.indKg,
    vasilhame: { p13: 440, p20p45: 70 }, // valor por faixa de preço (planilha de controle): ainda fictício; as quantidades vendidas já vêm do canal 908
    padronizacoes: { direto: 0, terceiro: 0 },
  }), []);
  const consultores = useMemo(() => CONSULTORES_REV.map(c => ({ nome: c.nome, ...calcConsultor({ volume: APURACAO.porRep2[c.cod] ?? {}, meta: c.meta, expansoes: [], nnLojas: 0 }) })), []);
  const kgInd = BASE.P20 * 20 + BASE.P45 * 45;
  const sup = useMemo(() => calcSupervisor({
    faixa: faixaDaBase(BASE.P13, kgInd),
    metaVolP13: METAS.p13, realVolP13: BASE.P13, metaVolIndKg: METAS.indKg, realVolIndKg: kgInd,
    metaLbP13: METAS.lbP13, realLbP13: lucroBrutoP13(BASE.P13, margemP13), metaLbInd: METAS.lbInd, realLbInd: lucroBrutoInd(kgInd, margemInd),
    vasilhame: 500, planoExpansao: 0, gasbom: 0,
  }), [kgInd, margemP13, margemInd]);

  const exportar = () => exportarRevenda({
    pessoas: [
      { nome: 'Vendedor interno', funcao: 'Vendedor interno', totalSemDSR: interno.totalSemDSR, passos: interno.passos },
      ...consultores.map(c => ({ nome: c.nome, funcao: 'Consultor de expansão', totalSemDSR: c.totalSemDSR, passos: c.passos })),
      { nome: 'Supervisor', funcao: 'Supervisor', totalSemDSR: sup.totalSemDSR, passos: sup.passos },
    ],
    dsrPct: dsr, periodo: '10/2026', base: 'Canoas', geradoPor: user?.nome ?? '', demonstracao: true,
  });

  return (
    <div>
      <PageHeader titulo="Revenda" sub="Vendedor interno, consultores de expansão e supervisor, apurados a partir do relatório de vendas ESFT0015 (dados de demonstração)"
        acoes={<div className="flex items-center gap-2"><Btn variante="secundario" tam="sm" onClick={exportar}><Download size={14} /> Excel</Btn><Segmentado opcoes={[{ v: 'interno', t: 'Vendedor interno' }, { v: 'consultor', t: 'Consultores' }, { v: 'supervisor', t: 'Supervisor' }]} valor={aba} onChange={setAba} /></div>} />
      <Pendencias />
      {temSC && (
        <Card className="mb-4">
          <div className="text-xs text-slate-600">
            <span className="font-semibold text-slate-800">Fora dos consultores (não classificado): </span>
            {SC.semRep2 > 0 && <span>{num(SC.semRep2)} un sem Representante 2. </span>}
            {Object.entries(SC.canais).map(([c, q]) => <span key={c}>{num(q)} un no canal {c} (desconhecido). </span>)}
            {Object.entries(SC.itens).map(([i, q]) => <span key={i}>{num(q)} un do item {i} (sem produto). </span>)}
          </div>
        </Card>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
        <Kpi rotulo="Volume P13 da base" valor={`${num(BASE.P13)} un`} sub={`meta ${num(METAS.p13)} un · ${pct(BASE.P13 / METAS.p13)}`} icone={<Store size={16} />} />
        <Kpi rotulo="Industrial da base" valor={`${num(kgInd)} kg`} sub={`meta ${num(METAS.indKg)} kg · ${pct(kgInd / METAS.indKg)}`} icone={<Users size={16} />} />
        <Kpi rotulo="Faixa do supervisor" valor={`Faixa ${faixaDaBase(BASE.P13, kgInd)}`} sub={`limite ${num(PARAMS_REV.supervisor.limiteP13)} un de P13 e ${num(PARAMS_REV.supervisor.limiteIndKg)} kg`} icone={<UserCog size={16} />} />
      </div>

      {aba === 'interno' && (
        <Card>
          <div className="font-semibold text-slate-900 mb-3">Vendedor interno</div>
          <Tabela>
            <thead><tr><th className={th}>Componente</th><th className={th + ' text-right'}>Valor sem DSR</th></tr></thead>
            <tbody>{Object.entries(interno.categorias).map(([k, v]) => <tr key={k}><td className={td}>{k}</td><td className={tdNum}>{brl(v)}</td></tr>)}</tbody>
          </Tabela>
          <Totais semDSR={interno.totalSemDSR} dsrPct={dsr} />
          <Memoria passos={interno.passos} />
        </Card>
      )}

      {aba === 'consultor' && (
        <Card pad={false}>
          <div className="px-4 sm:px-5 py-4 font-semibold text-slate-900">Consultores de expansão</div>
          <Tabela>
            <thead><tr><th className={th}>Consultor</th><th className={th}>P13</th><th className={th}>P20</th><th className={th}>P45</th><th className={th + ' text-right'}>Sem DSR</th><th className={th + ' text-right'}>Total</th></tr></thead>
            <tbody>{consultores.map(c => (
              <tr key={c.nome}>
                <td className={td}>{c.nome}</td>
                {(['P13', 'P20', 'P45'] as const).map(k => <td key={k} className={td}><Tag cor={c.superada[k] ? 'green' : 'slate'}>{c.superada[k] ? 'meta superada' : 'meta não atingida'}</Tag></td>)}
                <td className={tdNum}>{brl(c.totalSemDSR)}</td><td className={tdNum + ' font-semibold'}>{brl(aplicarDSR(c.totalSemDSR, dsr).total)}</td>
              </tr>))}</tbody>
          </Tabela>
          <div className="px-4 sm:px-5 pb-4"><Memoria passos={consultores.flatMap(c => [c.nome, ...c.passos])} /></div>
        </Card>
      )}

      {aba === 'supervisor' && (
        <Card>
          <div className="font-semibold text-slate-900 mb-3">Supervisor</div>
          <div className="grid grid-cols-2 gap-3 mb-4 max-w-md">
            <Campo rotulo="Margem P13 (R$/kg, Controladoria)"><input className={inputCls} type="number" step="0.01" value={margemP13} onChange={e => setMargemP13(Number(e.target.value))} /></Campo>
            <Campo rotulo="Margem Industrial (R$/kg)"><input className={inputCls} type="number" step="0.01" value={margemInd} onChange={e => setMargemInd(Number(e.target.value))} /></Campo>
          </div>
          <Tabela>
            <thead><tr><th className={th}>Componente</th><th className={th + ' text-right'}>Atingimento</th><th className={th + ' text-right'}>Valor sem DSR</th></tr></thead>
            <tbody>
              {sup.itens.map(i => <tr key={i.nome}><td className={td}>{i.nome}</td><td className={tdNum}>{pct(i.ating)}</td><td className={tdNum}>{brl(i.valor)}</td></tr>)}
              {['Venda de vasilhame', 'Plano de expansão', 'Reativação Gasbom'].map(k => <tr key={k}><td className={td}>{k}</td><td className={tdNum}>—</td><td className={tdNum}>{brl(sup.categorias[k])}</td></tr>)}
            </tbody>
          </Tabela>
          <Totais semDSR={sup.totalSemDSR} dsrPct={dsr} />
          <Memoria passos={sup.passos} />
        </Card>
      )}

      <div className="mt-4 max-w-xs">
        <Campo rotulo="DSR da localidade no mês do pagamento" dica="Vem do calendário de feriados da Folha (Canoas em novembro: 30,43%)">
          <input className={inputCls} type="number" step="0.01" value={dsr * 100} onChange={e => setDsr(Number(e.target.value) / 100)} />
        </Campo>
      </div>
    </div>
  );
}
