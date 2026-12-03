import { useMemo, useState } from 'react';
import { Cloud, RefreshCw, Wrench, Calculator, UserCheck, Users, Crown, Check, X, Clock, AlertTriangle, Search } from 'lucide-react';
import { useApp } from '../store';
import { Card, PageHeader, brl, cx, Segmentado, inputBase } from '../ui/ui';
import type { Lancamento } from '../engine/types';

type EstadoEtapa = 'ok' | 'agora' | 'erro' | 'futuro' | 'alerta';
interface Etapa { t: string; icone: React.ElementType; estado: EstadoEtapa; quando?: string; detalhe?: string }
interface Venda { id: string; titulo: string; tipo: string; data: string; valor: number; lancs: Lancamento[]; etapas: Etapa[]; msg?: { texto: string; quem: string; tom: 'erro' | 'alerta' | 'ok' | 'info' } }

export function explicar(l: Lancamento): { texto: string; quem: string; tom: 'erro' | 'alerta' } | null {
  const m = l.motivos.join(' ');
  if (l.situacao === 'Aguardando OS') return { texto: 'Esperando a instalação ser concluída no TOTVS. A comissão entra sozinha quando a OS fechar.', quem: 'Equipe de instalação', tom: 'alerta' };
  if (/nota fiscal/i.test(m)) return { texto: 'Falta a nota fiscal no Salesforce.', quem: 'Você ou o faturamento', tom: 'erro' };
  if (/Já pago|já gerou/i.test(m)) return { texto: 'Este cliente já foi pago antes. O sistema bloqueou para não pagar duas vezes.', quem: 'Nenhuma ação: bloqueio correto', tom: 'erro' };
  if (/duplicad/i.test(m)) return { texto: 'O mesmo registro entrou duas vezes no Salesforce. Só um conta.', quem: 'Nenhuma ação: bloqueio correto', tom: 'erro' };
  if (/Matrícula|sem matrícula/i.test(m)) return { texto: 'O vendedor não tem cadastro no quadro do RH.', quem: 'RH / administração', tom: 'erro' };
  if (/sem conclusão/i.test(m)) return { texto: 'A OS ainda está aberta no TOTVS.', quem: 'Equipe de instalação', tom: 'erro' };
  if (/Divergência/i.test(m)) return { texto: 'A quantidade de equipamentos é diferente no Salesforce e no TOTVS. O supervisor vai conferir.', quem: 'Supervisor', tom: 'alerta' };
  if (/representante da OS/i.test(m)) return { texto: 'O vendedor no Salesforce é diferente do representante na OS do TOTVS.', quem: 'Supervisor', tom: 'alerta' };
  if (/sem equipamento/i.test(m)) return { texto: 'O equipamento do cliente transferido não foi localizado. Fica zerado até completar.', quem: 'Supervisor', tom: 'alerta' };
  if (/fora da tabela/i.test(m)) return { texto: 'Esse recipiente não está na tabela de capacidades.', quem: 'Administração', tom: 'alerta' };
  if (l.classificacao === 'bloqueado') return { texto: l.motivos[0] ?? 'Bloqueado', quem: 'Supervisor', tom: 'erro' };
  return null;
}

const fmt = (d?: string | null) => d ? d.slice(0, 10).split('-').reverse().join('/') : undefined;

export function ListaVendas({ profId, limitar }: { profId: string; limitar?: boolean }) {
  const { st, per, periodo, statusEquipe, abrirMemoria } = useApp();
  const ds = st.ds;
  const p = ds.profissionais.find(x => x.id === profId)!;
  const [filtro, setFiltro] = useState<'todas' | 'andamento' | 'travadas' | 'concluidas'>('todas');
  const [q, setQ] = useState('');

  const vendas: Venda[] = useMemo(() => {
    if (!p?.codSF) return [];
    const todos = Object.values(periodo).flatMap(r => r.lancamentos).filter(l => l.profId === p.id || l.memoria.origem.some(o => o.desc && false));
    const lancsDe = (id: string) => todos.filter(l => l.origemIds?.includes(id));
    const etapasAprov = (ls: Lancamento[]): Etapa[] => {
      const l = ls.find(x => x.classificacao !== 'bloqueado' && x.valor > 0) ?? ls[0];
      const nomes: [string, React.ElementType, 'supervisor' | 'regional' | 'geral'][] = [['Supervisor aprovou', UserCheck, 'supervisor'], ['Gerente regional aprovou', Users, 'regional'], ['Aprovação final', Crown, 'geral']];
      if (!l || l.classificacao === 'bloqueado' || l.valor <= 0) return nomes.map(([t, icone]) => ({ t, icone, estado: 'futuro' as const }));
      const s = statusEquipe(l.comp, l.equipeId);
      const evs = s.eventos;
      const iUlt = Math.max(evs.map(e => e.etapa).lastIndexOf('devolucao'), evs.map(e => e.etapa).lastIndexOf('reabertura'));
      const validos = evs.slice(iUlt + 1);
      const devolvido = s.status === 'devolvido';
      let achouAtual = false;
      return nomes.map(([t, icone, etapa]) => {
        const ev = validos.find(e => e.etapa === etapa);
        if (ev && !s.alterado) return { t, icone, estado: 'ok' as const, quando: fmt(ev.data), detalhe: ds.profissionais.find(x => x.id === ev.userId)?.nome };
        if (!achouAtual) { achouAtual = true; return { t, icone, estado: (devolvido ? 'alerta' : 'agora') as EstadoEtapa, detalhe: devolvido ? 'Devolvido para correção' : s.alterado ? 'Valores mudaram: nova conferência' : 'Aguardando' }; }
        return { t, icone, estado: 'futuro' as const };
      });
    };
    const out: Venda[] = [];
    // Captações
    for (const c of ds.captacoes.filter(x => x.vendedorSF === p.codSF)) {
      const conta = ds.contas.find(x => x.id === c.contaId);
      const ls = lancsDe(c.id).filter(l => l.tipo === 'captacao');
      const os = ds.os.filter(o => o.codCliente === conta?.codTotvs && o.recipiente === c.recipiente).sort((a, b) => (a.dtConclusao ?? '9').localeCompare(b.dtConclusao ?? '9'));
      const osOk = os.find(o => o.dtConclusao && o.sync) ?? os.find(o => o.dtConclusao);
      const osAberta = os.find(o => !o.dtConclusao);
      const val = ls.filter(l => l.classificacao !== 'bloqueado').reduce((s, l) => s + l.valor, 0);
      const bloq = ls.find(l => l.classificacao !== 'liberado' && l.valor === 0) ?? ls.find(l => l.classificacao === 'atencao');
      const exp = bloq ? explicar(bloq) : null;
      const pend = ls.some(l => l.situacao === 'Captação c/ Pendência') && !ls.some(l => l.parcela === '2/2');
      const etapas: Etapa[] = [
        { t: 'Venda no Salesforce', icone: Cloud, estado: 'ok', quando: fmt(c.criadoEm), detalhe: `${c.qtd}× ${c.recipiente} · ${c.contratoMeses} meses` },
        { t: 'Recebida pela plataforma', icone: RefreshCw, estado: c.sync ? 'ok' : 'agora', detalhe: c.sync ? 'Sincronizada' : 'Aguardando sincronização' },
        { t: 'Instalação no TOTVS', icone: Wrench, estado: osOk ? 'ok' : osAberta ? 'agora' : 'agora', quando: fmt(osOk?.dtConclusao), detalhe: osOk ? `OS ${osOk.nr} concluída` : osAberta ? `OS ${osAberta.nr} aberta` : 'Sem OS ainda' },
        { t: 'Comissão calculada', icone: Calculator, estado: ls.length === 0 || ls.every(l => l.situacao === 'Aguardando OS') ? 'futuro' : bloq?.classificacao === 'bloqueado' ? 'erro' : bloq ? 'alerta' : 'ok', detalhe: ls.length ? (val ? brl(val) : 'R$ 0,00') + (pend ? ' (50%)' : '') : undefined },
        ...etapasAprov(ls),
      ];
      out.push({
        id: c.id, titulo: conta?.nome ?? c.contaId, tipo: c.novaCaptacao ? 'Captação' : 'Captação (outra linha)', data: c.criadoEm, valor: val, lancs: ls, etapas,
        msg: exp ? { ...exp } : pend ? { texto: 'Contrato ainda sem assinatura: 50% agora e os outros 50% entram sozinhos quando for assinado.', quem: 'Cliente / você', tom: 'alerta' } : undefined,
      });
    }
    // Peças e serviços
    for (const o of ds.oportunidades.filter(x => x.ownerSF === p.codSF)) {
      const ls = lancsDe(o.id);
      const os = ds.os.find(x => x.nr === o.osRef);
      const l = ls[0];
      const exp = l ? explicar(l) : null;
      out.push({
        id: o.id, titulo: ds.contas.find(x => x.id === o.contaId)?.nome ?? '', tipo: 'Peças e serviços', data: o.fechamento, valor: ls.filter(x => x.classificacao !== 'bloqueado').reduce((s, x) => s + x.valor, 0), lancs: ls,
        etapas: [
          { t: 'Venda no Salesforce', icone: Cloud, estado: 'ok', quando: fmt(o.fechamento), detalhe: `${brl(o.valor)} · ${o.parcelas}x` },
          { t: 'Recebida pela plataforma', icone: RefreshCw, estado: o.sync ? 'ok' : 'agora' },
          { t: 'Serviço no TOTVS', icone: Wrench, estado: os?.dtConclusao ? 'ok' : 'agora', quando: fmt(os?.dtConclusao), detalhe: os ? `OS ${os.nr} ${os.dtConclusao ? 'concluída' : 'aberta'}` : 'Sem OS' },
          { t: 'Comissão calculada', icone: Calculator, estado: !l ? 'futuro' : l.classificacao === 'bloqueado' ? 'erro' : 'ok', detalhe: l ? brl(l.valor) : undefined },
          ...etapasAprov(ls),
        ], msg: exp ?? undefined,
      });
    }
    // Ocorrências que geram comissão
    for (const oc of ds.ocorrencias.filter(x => x.ownerSF === p.codSF && x.tipo !== 'atendimento')) {
      const ls = lancsDe(oc.id);
      const l = ls[0];
      const exp = l ? explicar(l) : null;
      const nome = { transferencia: 'Transferência ao Pós-Vendas', consumo_extra: 'Consumo extra', reativacao: 'Reativação', indicacao: 'Indicação', fid_contasim: 'Fidelização Conta Sim', fid_pitstop: 'Fidelização Pit Stop', fid_granel: 'Fidelização Cilindro/Granel', comodato: 'Retirada de comodato', atendimento: '' }[oc.tipo];
      out.push({
        id: oc.id, titulo: ds.contas.find(x => x.id === oc.contaId)?.nome ?? '', tipo: nome, data: oc.conclusao ?? oc.abertura, valor: ls.filter(x => x.classificacao !== 'bloqueado').reduce((s, x) => s + x.valor, 0), lancs: ls,
        etapas: [
          { t: 'Registrada no Salesforce', icone: Cloud, estado: 'ok', quando: fmt(oc.abertura), detalhe: `Ocorrência ${oc.numero}` },
          { t: 'Recebida pela plataforma', icone: RefreshCw, estado: oc.sync ? 'ok' : 'agora' },
          { t: 'Concluída / aprovada', icone: Wrench, estado: oc.conclusao ? 'ok' : 'agora', quando: fmt(oc.conclusao) },
          { t: 'Comissão calculada', icone: Calculator, estado: !l ? 'futuro' : l.classificacao === 'bloqueado' ? 'erro' : l.classificacao === 'atencao' ? 'alerta' : 'ok', detalhe: l ? brl(l.valor) : undefined },
          ...etapasAprov(ls),
        ], msg: exp ?? undefined,
      });
    }
    return out.sort((a, b) => b.data.localeCompare(a.data));
  }, [p, ds, periodo, statusEquipe]);

  const noPer = vendas.filter(v => v.data >= per.ini && v.data <= per.fim);
  const classe = (v: Venda) => v.etapas.some(e => e.estado === 'erro') ? 'travadas' : v.etapas.every(e => e.estado === 'ok') ? 'concluidas' : 'andamento';
  const lista = noPer.filter(v => (filtro === 'todas' || classe(v) === filtro) && (!q || v.titulo.toLowerCase().includes(q.toLowerCase())));
  const cont = (f: string) => noPer.filter(v => classe(v) === f).length;
  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-4 items-center">
        <Segmentado opcoes={[{ v: 'todas', t: `Todas (${noPer.length})` }, { v: 'andamento', t: `Em andamento (${cont('andamento')})` }, { v: 'travadas', t: `Travadas (${cont('travadas')})` }, { v: 'concluidas', t: `Concluídas (${cont('concluidas')})` }]} valor={filtro} onChange={setFiltro} />
        <div className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input className={inputBase + ' pl-9 w-full sm:w-60'} placeholder="Cliente" value={q} onChange={e => setQ(e.target.value)} /></div>
      </div>
      {lista.length === 0 && <Card><div className="text-center text-sm text-slate-500 py-8">Nenhuma venda neste período. Troque o período no topo da tela.</div></Card>}
      <div className="space-y-3">
        {(limitar ? lista.slice(0, 30) : lista.slice(0, 120)).map((v, i) => (
          <div key={v.id} className={cx('entrar bg-white rounded-2xl border shadow-card p-4 sm:p-5', v.etapas.some(e => e.estado === 'erro') ? 'border-red-200' : 'border-slate-200', i < 6 && `entrar-${i + 1}`)}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0"><div className="font-semibold text-slate-900 truncate">{v.titulo}</div><div className="text-xs text-slate-500">{v.tipo} · {fmt(v.data)}</div></div>
              <button disabled={!v.lancs.length} onClick={() => v.lancs[0] && abrirMemoria(v.lancs.find(l => l.valor > 0) ?? v.lancs[0])} className="text-right shrink-0 disabled:cursor-default">
                <div className={cx('text-lg font-bold tabular-nums', v.valor > 0 ? 'text-emerald-600' : 'text-slate-400')}>{brl(v.valor)}</div>
                {v.lancs.length > 0 && <div className="text-[11px] text-cg underline-offset-2 hover:underline">ver a conta</div>}
              </button>
            </div>
            {/* etapas */}
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-7 gap-0">
              {v.etapas.map((e, j) => (
                <div key={j} className="relative flex sm:flex-col items-start sm:items-center gap-3 sm:gap-1.5 pb-3 sm:pb-0 sm:text-center">
                  {j < v.etapas.length - 1 && <div className={cx('absolute sm:top-4 sm:left-1/2 sm:w-full sm:h-0.5 left-4 top-8 w-0.5 h-full sm:translate-x-4', e.estado === 'ok' ? 'bg-emerald-400' : 'bg-slate-200')} />}
                  <span className={cx('relative z-10 w-8 h-8 rounded-full flex items-center justify-center shrink-0 ring-4 ring-white transition',
                    e.estado === 'ok' ? 'bg-emerald-500 text-white' : e.estado === 'erro' ? 'bg-red-500 text-white' : e.estado === 'alerta' ? 'bg-amber-400 text-white' : e.estado === 'agora' ? 'bg-cg text-white animate-pulse' : 'bg-slate-100 text-slate-400')}>
                    {e.estado === 'ok' ? <Check size={15} /> : e.estado === 'erro' ? <X size={15} /> : e.estado === 'alerta' ? <AlertTriangle size={14} /> : e.estado === 'agora' ? <Clock size={14} /> : <e.icone size={14} />}
                  </span>
                  <div className="min-w-0 sm:px-1">
                    <div className={cx('text-xs font-semibold', e.estado === 'futuro' ? 'text-slate-400' : 'text-slate-800')}>{e.t}</div>
                    {(e.quando || e.detalhe) && <div className="text-[11px] text-slate-500 leading-tight">{[e.quando, e.detalhe].filter(Boolean).join(' · ')}</div>}
                  </div>
                </div>
              ))}
            </div>
            {v.msg && (
              <div className={cx('mt-3 rounded-xl px-3 py-2 text-sm flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3', v.msg.tom === 'erro' ? 'bg-red-50 text-red-800' : 'bg-amber-50 text-amber-800')}>
                <span className="flex-1">{v.msg.texto}</span><span className="text-xs font-semibold whitespace-nowrap">Quem resolve: {v.msg.quem}</span>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Vendas() {
  const { user, per } = useApp();
  return (
    <div>
      <PageHeader titulo="Minhas vendas" sub={`Cada venda, da entrada no Salesforce até a aprovação final · ${per.rotulo}`} />
      <ListaVendas profId={user!.id} />
    </div>
  );
}
