import { urlImagem } from '../imagem';
import { SIMULACAO } from '../config';
import React, { useEffect, useMemo, useState } from 'react';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { relatorioFechamento, relatorioExtrato, relatorioRH, abaLancamentos, relatorioPessoal, relatorioTransferidos, relatorioSegundaParcela, relatorioConciliacao } from '../relatorios/montar';
import { gerarExcel } from '../relatorios/excel';
import logoRel_ from '../assets/logo-consigaz.png';
const logoRel = urlImagem(logoRel_);
import { Download, CheckCircle2, Undo2, RotateCcw, AlertTriangle, Wrench, Send, Info, Lock } from 'lucide-react';
import { useApp } from '../store';
import { Card, PageHeader, brl, num, Tabela, th, td, tdNum, ClassBadge, StatusPill, Btn, Modal, Campo, inputCls, inputBase, Tag, dataHoraBR, baixarCSV, Segmentado, cx, Kpi } from '../ui/ui';
import { nomeComp, trimestreDe } from '../engine/calendario';
import { nomeProf, nomeEquipe, nomeBase, lancsVisiveis, lancsDoPeriodo } from '../derivados';
import type { Classificacao, Lancamento } from '../engine/types';
import { COMP_ATUAL } from '../sim/seed';

export function Comissoes() {
  const { st, per, periodo, escopo, abrirMemoria, statusEquipe, user, q: qUrl, comp } = useApp();
  const ds = st.ds;
  const [cls, setCls] = useState<'todos' | Classificacao>((qUrl('cls') as Classificacao) ?? 'todos');
  const [cat, setCat] = useState(qUrl('cat') ?? 'todas');
  const [q, setQ] = useState(qUrl('busca') ?? '');
  useEffect(() => { setCls((qUrl('cls') as Classificacao) ?? 'todos'); setCat(qUrl('cat') ?? 'todas'); setQ(qUrl('busca') ?? ''); }, [qUrl('cls'), qUrl('cat'), qUrl('busca')]); // eslint-disable-line
  const todos = lancsVisiveis(lancsDoPeriodo(periodo, per), escopo).sort((a, b) => b.data.localeCompare(a.data));
  const cats = [...new Set(todos.map(l => l.categoria))].sort();
  const ls = todos.filter(l => (cls === 'todos' || l.classificacao === cls) && (cat === 'todas' || l.categoria === cat) &&
    (!q || nomeProf(ds, l.profId).toLowerCase().includes(q.toLowerCase()) || (l.clienteNome ?? '').toLowerCase().includes(q.toLowerCase()) || l.chave.toLowerCase().includes(q.toLowerCase())));
  const total = ls.filter(l => l.classificacao !== 'bloqueado').reduce((s, l) => s + l.valor, 0);
  const pagamento = (l: Lancamento) => statusEquipe(l.comp, l.equipeId).status === 'aprovado' ? ((st.rhPagos ?? []).includes(l.comp) ? 'Pago (confirmado pelo RH)' : st.rhEnviados.includes(l.comp) ? 'Enviado à folha' : 'Aprovado · aguardando envio') : 'Em aprovação';
  const exportar = () => gerarExcel(`Livro de comissoes ${per.ini} a ${per.fim}.xlsx`, [abaLancamentos({ ds, periodo, noEscopo: () => true, usuario: user?.nome ?? '' }, ls, `Livro de comissões · ${per.rotulo}`)], { geradoPor: user?.nome ?? '', periodo: per.rotulo });
  return (
    <div>
      {user?.cargo === 'consultor' && <ExtratoImpressao />}
      <div className="print:hidden">
      <PageHeader titulo={user?.cargo === 'consultor' ? 'Meu extrato' : 'Livro de comissões'} sub={`${user?.cargo === 'consultor' ? 'Tudo o que você gerou, com a conta de cada valor' : 'Cada lançamento tem identificador único, chave anti-duplicidade e memória de cálculo'} · ${per.rotulo}`}
        acoes={user?.cargo === 'consultor'
          ? <div className="flex gap-2"><Btn variante="secundario" tam="sm" onClick={() => relatorioPessoal({ ds, periodo, noEscopo: () => true, usuario: user.nome }, comp, user.id)}><FileSpreadsheet size={14} />Excel</Btn><Btn variante="secundario" tam="sm" onClick={() => setTimeout(() => window.print(), 50)}><FileText size={14} />PDF</Btn></div>
          : <Btn variante="secundario" tam="sm" onClick={exportar}><Download size={14} />Exportar</Btn>} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <Kpi rotulo="Lançamentos" valor={num(ls.length)} onClick={() => { setCls('todos'); setCat('todas'); setQ(''); }} />
        <Kpi rotulo="Total (sem bloqueados)" valor={brl(total)} onClick={() => setCls('liberado')} />
        <Kpi rotulo="Bloqueados" valor={todos.filter(l => l.classificacao === 'bloqueado').length} destaque="erro" icone={<Lock size={15} />} onClick={() => setCls('bloqueado')} />
        <Kpi rotulo="Em atenção" valor={todos.filter(l => l.classificacao === 'atencao').length} destaque="alerta" icone={<AlertTriangle size={15} />} onClick={() => setCls('atencao')} />
      </div>
      <div className="flex flex-wrap gap-2 mb-3">
        <input className={inputCls + ' max-w-xs'} placeholder="Profissional, cliente ou chave" value={q} onChange={e => setQ(e.target.value)} />
        <select className={inputCls + ' max-w-[220px]'} value={cat} onChange={e => setCat(e.target.value)}><option value="todas">Todas as categorias</option>{cats.map(c => <option key={c}>{c}</option>)}</select>
        <Segmentado opcoes={[{ v: 'todos', t: 'Todos' }, { v: 'liberado', t: 'Liberado' }, { v: 'atencao', t: 'Atenção' }, { v: 'bloqueado', t: 'Bloqueado' }]} valor={cls} onChange={setCls} />
      </div>
      <Card pad={false}>
        <Tabela><thead><tr><th className={th}>Data</th><th className={th}>Profissional</th><th className={th}>Categoria</th><th className={th}>Cliente / referência</th><th className={th}>Situação</th><th className={th}>Parcela</th><th className={th}>Classificação</th><th className={th}>Pagamento</th><th className={th + ' text-right'}>Valor</th></tr></thead>
          <tbody>{ls.slice(0, 400).map(l => (
            <tr key={l.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => abrirMemoria(l)}>
              <td className={td + ' tabular-nums text-slate-500'}>{l.data.split('-').reverse().join('/')}</td>
              <td className={td}><div className="font-medium">{nomeProf(ds, l.profId)}</div><div className="text-[11px] text-slate-500">{nomeEquipe(ds, l.equipeId)}</div></td>
              <td className={td}>{l.categoria}</td><td className={td + ' max-w-[240px] truncate'}>{l.clienteNome ?? '—'}</td><td className={td + ' text-slate-600'}>{l.situacao ?? '—'}</td><td className={td}>{l.parcela}</td>
              <td className={td}><ClassBadge c={l.classificacao} /></td><td className={td + ' text-xs text-slate-500'}>{pagamento(l)}</td>
              <td className={tdNum + (l.classificacao === 'bloqueado' ? ' line-through text-slate-400' : ' font-semibold')}>{brl(l.valor)}</td>
            </tr>))}</tbody></Tabela>
        {ls.length > 400 && <div className="text-xs text-slate-500 p-3">Mostrando 400 de {ls.length}. Use os filtros ou exporte.</div>}
      </Card>
      <p className="text-xs text-slate-500 mt-3">Aprovação e pagamento são estados separados: um lançamento aprovado só vira "pago" quando o RH confirma o retorno da folha.</p>
      </div>
    </div>
  );
}

export function Aprovacoes() {
  const { st, comp, comps, user, escopo, statusEquipe, aprovar, devolver, reabrir, podeAprovar, toast, q, ir } = useApp();
  const eqFoco = q('eq');
  const ds = st.ds;
  const [modal, setModal] = useState<{ tipo: 'aprovar' | 'devolver' | 'reabrir'; eq: string } | null>(null);
  const [obs, setObs] = useState('');
  const [ver, setVer] = useState(comp);
  const equipes = ds.equipes.filter(e => escopo.tudo || escopo.equipeIds.has(e.id));
  const confirmar = () => {
    if (!modal) return;
    const err = modal.tipo === 'aprovar' ? aprovar(ver, modal.eq, obs) : modal.tipo === 'devolver' ? devolver(ver, modal.eq, obs) : (reabrir(ver, modal.eq, obs || 'Reabertura formal'), null);
    if (err) toast(err, 'erro'); else { setModal(null); setObs(''); }
  };
  const etapaNome = { supervisor: 'Aprovado pelo supervisor', regional: 'Aprovado pelo gerente regional', geral: 'Aprovação final do gerente geral', devolucao: 'Devolvido para correção', reabertura: 'Reabertura formal' };
  return (
    <div>
      <PageHeader titulo="Aprovações" sub="Motor calcula → supervisor → gerente regional → gerente geral → fechamento congelado"
        acoes={<select className={inputBase + ' shrink-0 w-44'} value={ver} onChange={e => setVer(e.target.value)}>{[...comps].reverse().map(c => <option key={c} value={c}>{nomeComp(c, true)}</option>)}</select>} />
      <div className="hidden md:flex items-center gap-2 mb-4 text-xs text-slate-600">
        {['Motor calcula', 'Supervisor aprova a equipe', 'Gerente regional aprova as bases', 'Gerente geral faz a aprovação final', 'Fechamento registrado e congelado'].map((t, i) => (
          <div key={i} className="flex items-center gap-2"><span className="w-5 h-5 rounded-full bg-cg text-white text-[10px] font-bold flex items-center justify-center">{i + 1}</span>{t}{i < 4 && <span className="text-slate-300">→</span>}</div>
        ))}
      </div>
      <div className="grid lg:grid-cols-2 gap-4">
        {equipes.map(e => {
          const s = statusEquipe(ver, e.id);
          const pode = podeAprovar(ver, e);
          const podeDevolver = (user?.cargo === 'regional' && e.regionalId === user.regionalId && s.status === 'aguardando_regional') || (user?.cargo === 'gg' && e.modulo === user.modulo && s.status === 'aguardando_geral');
          return (
            <Card key={e.id} className={eqFoco === e.id ? 'ring-2 ring-cg ring-offset-2' : ''}>
              <div className="flex items-start justify-between gap-3">
                <div><button onClick={() => ir(`${e.modulo === 'COM' ? 'comercial' : 'posvendas'}?eq=${e.id}`)} className="font-semibold text-slate-900 hover:text-cg hover:underline text-left">{e.nome}</button><div className="text-xs text-slate-500">{e.modulo === 'COM' ? 'Comercial' : 'Pós-Vendas'} · supervisor {nomeProf(ds, e.supervisorId)}</div></div>
                <StatusPill s={s.status} />
              </div>
              <div className="flex items-end justify-between mt-3">
                <div><div className="text-xs text-slate-500">Total da equipe com DSR</div><div className="text-2xl font-semibold tabular-nums">{brl(s.total)}</div></div>
                {s.bloqueados > 0 && <button onClick={() => ir('excecoes?cls=bloqueado')}><Tag cor="red">{s.bloqueados} lançamento(s) bloqueado(s) →</Tag></button>}
              </div>
              {s.alterado && <div className="mt-3 rounded-lg bg-amber-50 text-amber-800 text-xs px-3 py-2 flex gap-2"><AlertTriangle size={14} className="shrink-0 mt-0.5" />Valor mudou depois da última aprovação ({brl(s.valorAprovado ?? 0)} → {brl(s.total)}). {s.status === 'aprovado' ? 'Fechamento congelado: a diferença exige reabertura formal.' : 'O fluxo volta ao supervisor para nova conferência.'}</div>}
              {s.status === 'bloqueado' && <div className="mt-3 rounded-lg bg-red-50 text-red-800 text-xs px-3 py-2">Aprovação travada até as exceções bloqueantes serem resolvidas ou justificadas.</div>}
              <ol className="mt-4 space-y-2 border-l-2 border-slate-100 pl-4">
                <li className="text-xs text-slate-500 relative"><span className="absolute -left-[21px] top-0.5 w-2.5 h-2.5 rounded-full bg-slate-300" />Motor calculou automaticamente a partir das cargas do Salesforce e do TOTVS</li>
                {s.eventos.map((ev, i) => (
                  <li key={i} className="text-xs relative">
                    <span className={cx('absolute -left-[21px] top-0.5 w-2.5 h-2.5 rounded-full', ev.etapa === 'devolucao' ? 'bg-orange-500' : ev.etapa === 'reabertura' ? 'bg-sky-500' : 'bg-emerald-500')} />
                    <div className="font-medium text-slate-800">{etapaNome[ev.etapa]} · {nomeProf(ds, ev.userId)}</div>
                    <div className="text-slate-500">{dataHoraBR(ev.data)} · valor {brl(ev.valor)}{ev.obs && ` · "${ev.obs}"`}</div>
                  </li>
                ))}
              </ol>
              {e.modulo === 'COM' && <OcorrenciasSupervisor comp={ver} equipeId={e.id} edita={(user?.cargo === 'supervisor' && user.equipeId === e.id && s.status !== 'aprovado') || user?.cargo === 'admin'} />}
              <div className="flex flex-wrap gap-2 mt-4">
                {pode && <Btn variante="ok" tam="sm" onClick={() => setModal({ tipo: 'aprovar', eq: e.id })}><CheckCircle2 size={14} />Aprovar</Btn>}
                {podeDevolver && <Btn variante="perigo" tam="sm" onClick={() => setModal({ tipo: 'devolver', eq: e.id })}><Undo2 size={14} />Devolver para correção</Btn>}
                {user?.cargo === 'admin' && s.status === 'aprovado' && <Btn variante="secundario" tam="sm" onClick={() => setModal({ tipo: 'reabrir', eq: e.id })}><RotateCcw size={14} />Reabrir formalmente</Btn>}
                {!pode && !podeDevolver && user?.cargo !== 'admin' && s.status !== 'aprovado' && <span className="text-xs text-slate-400 self-center">Aguardando outra etapa</span>}
              </div>
            </Card>
          );
        })}
      </div>
      <Modal aberto={!!modal} onClose={() => setModal(null)} titulo={modal?.tipo === 'aprovar' ? 'Aprovar fechamento' : modal?.tipo === 'devolver' ? 'Devolver para correção' : 'Reabrir competência'}
        rodape={<><Btn variante="secundario" onClick={() => setModal(null)}>Cancelar</Btn><Btn variante={modal?.tipo === 'devolver' ? 'perigo' : 'primario'} onClick={confirmar}>Confirmar</Btn></>}>
        {modal && <div className="space-y-3 text-sm">
          <div>{nomeEquipe(ds, modal.eq)} · {nomeComp(ver, true)} · <b>{brl(statusEquipe(ver, modal.eq).total)}</b></div>
          <Campo rotulo={modal.tipo === 'aprovar' ? 'Observação (opcional)' : 'Motivo (obrigatório)'}><textarea className={inputCls} rows={3} value={obs} onChange={e => setObs(e.target.value)} /></Campo>
          <div className="text-xs text-slate-500">Fica registrado: responsável, data e hora, valor e observação. {modal.tipo === 'reabrir' && 'A reabertura gera nova versão do fechamento e entra na auditoria.'}</div>
        </div>}
      </Modal>
      {ver !== COMP_ATUAL && <p className="text-xs text-slate-500 mt-4">Competências anteriores aprovadas ficam congeladas: mudança de regra não altera valores fechados.</p>}
    </div>
  );
}

export function Excecoes() {
  const { st, comp, periodo, escopo, abrirMemoria, concluirOS, informarNF, criarOS, user, ir, q } = useApp();
  const ds = st.ds;
  const [f, setF] = useState<'todas' | 'bloqueado' | 'atencao'>((q('cls') as any) ?? 'todas');
  const ls = lancsVisiveis(periodo[comp].lancamentos, escopo).filter(l => l.classificacao !== 'liberado' && (f === 'todas' || l.classificacao === f))
    .sort((a, b) => (a.classificacao === 'bloqueado' ? 0 : 1) - (b.classificacao === 'bloqueado' ? 0 : 1));
  const podeAgir = user?.cargo === 'admin';
  const acao = (l: Lancamento) => {
    const m = l.motivos.join(' ');
    const os = l.memoria.origem.find(o => o.tipo.startsWith('OS'));
    const cap = l.memoria.origem.find(o => o.tipo === 'Captação');
    if (/OS .* sem conclusão/.test(m)) {
      const nr = m.match(/OS (\d+)/)?.[1];
      return { t: 'Concluir a OS no TOTVS', f: nr ? () => concluirOS(nr) : undefined, dica: 'A peça só é paga com a OS concluída.' };
    }
    if (m.includes('sem OS de instalação') && cap) {
      const c = ds.captacoes.find(x => x.id === cap.id);
      const conta = c && ds.contas.find(x => x.id === c.contaId);
      const rep = ds.profissionais.find(p => p.codSF === c?.vendedorSF);
      return { t: 'Concluir a OS de instalação no TOTVS', f: c && conta ? () => criarOS({ codCliente: conta.codTotvs!, motivo: 46, item: `Tanque ${c.recipiente} – Entrega de Ativos`, recipiente: c.recipiente, qt: c.qtd, codRepres: rep?.codTotvs ?? '', concluir: true }) : undefined, dica: 'Elegibilidade exige OS concluída no mês.' };
    }
    if (m.includes('nota fiscal') && cap) return { t: 'Informar a NF no Salesforce', f: () => informarNF(cap.id), dica: 'Campo obrigatório.' };
    if (m.includes('Já pago') || m.includes('já gerou') || m.includes('duplicado')) return { t: 'Nenhuma: bloqueio correto', dica: 'O livro de comissões evitou um pagamento em duplicidade.' };
    if (m.includes('Matrícula não localizada')) return { t: 'Cadastrar o vendedor em Administração', dica: 'Código do Salesforce sem correspondência com o quadro do RH.' };
    if (m.includes('Divergência')) return { t: 'Conferir quantidade com a equipe de instalação', dica: 'Pago pelo Salesforce; aprovação exige conferência.' };
    if (m.includes('representante da OS')) return { t: 'Confirmar o vendedor responsável', dica: 'Salesforce e TOTVS apontam pessoas diferentes.' };
    if (m.includes('sem equipamento')) return { t: 'Localizar o equipamento do transferido', dica: 'Busca exata por nome nas matrizes anteriores.' };
    return { t: 'Analisar', dica: '' };
  };
  return (
    <div>
      <PageHeader titulo="Exceções e divergências" sub={`Bloqueado impede a aprovação; Atenção exige conferência · ${nomeComp(comp, true)}`}
        acoes={<Segmentado opcoes={[{ v: 'todas', t: 'Todas' }, { v: 'bloqueado', t: 'Bloqueadas' }, { v: 'atencao', t: 'Atenção' }]} valor={f} onChange={setF} />} />
      <PainelContestacoes comp={comp} />
      {ls.length === 0 ? <Card><div className="text-center py-10 text-sm text-slate-500">Nenhuma exceção nesta competência para o seu escopo.</div></Card> : (
        <div className="space-y-3">
          {ls.map(l => { const a = acao(l); return (
            <Card key={l.id}>
              <div className="flex flex-col md:flex-row md:items-center gap-3">
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <ClassBadge c={l.classificacao} />
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900">{l.categoria} · {nomeProf(ds, l.profId)} <span className="text-slate-400 font-normal">· {l.clienteNome ?? ''}</span></div>
                    {l.motivos.filter(m => !m.startsWith('Giro baixo') && !m.startsWith('Faixas')).map((m, i) => <div key={i} className="text-sm text-slate-600">{m}</div>)}
                    <div className="text-xs text-slate-400 mt-1">Ação sugerida: <b className="text-slate-600">{a.t}</b>{a.dica && ` · ${a.dica}`}</div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0 max-w-full">
                  <Btn variante="secundario" tam="sm" onClick={() => abrirMemoria(l)}><Info size={14} />Memória</Btn>
                  {a.f && podeAgir && <Btn tam="sm" onClick={a.f}><Wrench size={14} />Resolver no simulador</Btn>}
                </div>
              </div>
            </Card>); })}
        </div>
      )}
      {podeAgir && <p className="text-xs text-slate-500 mt-4">"Resolver no simulador" altera o registro na fonte simulada (Salesforce ou TOTVS); a sincronização traz a correção e o motor recalcula. Na operação real a correção é feita no sistema de origem. <button className="text-cg underline" onClick={() => ir('integracoes')}>Ver integrações</button></p>}
    </div>
  );
}

export function Gratificacao() {
  const { st, comp, comps, escopo, ir } = useApp();
  const ds = st.ds;
  const tri = trimestreDe(comp);
  const cs = comps.filter(c => trimestreDe(c) === tri);
  const linhas = useMemo(() => ds.profissionais.filter(p => p.cargo === 'consultor' && p.modulo === 'PV' && (escopo.tudo || escopo.profIds.has(p.id))).map(p => {
    const contratos = ds.ocorrencias.filter(o => o.ownerSF === p.codSF && ['reativacao', 'fid_contasim', 'fid_pitstop', 'fid_granel'].includes(o.tipo) && o.conclusao && cs.includes(o.conclusao.slice(0, 7)));
    return { p, n: contratos.length };
  }), [ds, escopo, cs]);
  return (
    <div>
      <PageHeader titulo="Gratificação trimestral de contratos" sub={`${tri.replace('-T', ' · ')}º trimestre (${cs.map(c => nomeComp(c)).join(', ')})`} />
      <Card className="border-amber-200 bg-amber-50/60">
        <div className="flex gap-3"><Info className="text-amber-600 shrink-0" size={20} /><div className="text-sm text-amber-900">
          <b>Regra em definição.</b> O critério aprovado é "contratos novos fechados", mas a fórmula financeira ainda não foi confirmada (a coluna "Valor a receber" da planilha de referência está vazia; o supervisor recebe metade do valor do consultor). O módulo já identifica os contratos elegíveis por profissional e trimestre; o valor fica zerado até a regra oficial ser cadastrada. Não se mistura com as comissões mensais.
        </div></div>
      </Card>
      <Card pad={false} className="mt-4">
        <Tabela><thead><tr><th className={th}>Profissional</th><th className={th}>Base</th><th className={th + ' text-right'}>Contratos elegíveis no trimestre</th><th className={th + ' text-right'}>Gratificação</th><th className={th + ' text-right'}>Supervisor (50%)</th></tr></thead>
          <tbody>{linhas.map(l => <tr key={l.p.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => ir(`ficha/${l.p.id}`)}><td className={td + ' font-medium'}>{l.p.nome}</td><td className={td}>{nomeBase(ds, l.p.baseId)}</td><td className={tdNum}>{l.n}</td><td className={tdNum + ' text-slate-400'}>aguardando regra</td><td className={tdNum + ' text-slate-400'}>aguardando regra</td></tr>)}</tbody></Tabela>
      </Card>
    </div>
  );
}

export function Relatorios() {
  const { st, comp, comps, periodo, escopo, enviarRH, user, statusEquipe, toast, confirmarPagamento } = useApp();
  const ds = st.ds;
  const [rh, setRh] = useState(false);
  const [gerando, setGerando] = useState('');
  const ctx = { ds, periodo, noEscopo: (e: string) => escopo.tudo || escopo.equipeIds.has(e), usuario: user?.nome ?? '' };
  const res = periodo[comp].resultados.filter(x => ctx.noEscopo(x.equipeId));
  const aprovadas = ds.equipes.filter(e => statusEquipe(comp, e.id).status === 'aprovado').length;
  const roda = async (id: string, f: () => Promise<void>) => { setGerando(id); try { await f(); toast('Relatório gerado: verifique os downloads'); } catch { toast('Não foi possível gerar o arquivo neste navegador', 'erro'); } setGerando(''); };
  const cards: { id: string; t: string; d: string; icone: React.ReactNode; f: () => Promise<void> | void; tipo: string }[] = [
    { id: 'fech', t: 'Fechamento completo do mês', d: 'Resumo por base, consultores, supervisores e todos os lançamentos, em abas, com logo e totais.', icone: <FileSpreadsheet size={22} />, tipo: 'Excel', f: () => roda('fech', () => relatorioFechamento(ctx, comp)) },
    { id: 'ext', t: 'Extrato por profissional', d: 'Uma linha por consultor e supervisor: categorias, DSR e total a pagar.', icone: <FileSpreadsheet size={22} />, tipo: 'Excel', f: () => roda('ext', () => relatorioExtrato(ctx, comp)) },
    { id: 'rh', t: 'Quadro para a folha', d: 'Uma aba por filial, só quem recebe, período do dia 1 ao último dia do mês.', icone: <FileSpreadsheet size={22} />, tipo: 'Excel', f: () => roda('rh', () => relatorioRH(ctx, comp)) },
    { id: 'trf', t: 'Transferidos ao Pós-Vendas', d: 'Por base, por supervisor e por vendedor, com o detalhe de cada ocorrência.', icone: <FileSpreadsheet size={22} />, tipo: 'Excel', f: () => roda('trf', () => relatorioTransferidos(ctx, comp)) },
    { id: 'p2', t: 'Pagamentos a receber (2ª parcela)', d: 'Captações pagas em 50% que ainda aguardam a assinatura do contrato.', icone: <FileSpreadsheet size={22} />, tipo: 'Excel', f: () => roda('p2', () => relatorioSegundaParcela(ctx, comps)) },
    { id: 'conc', t: 'Conciliação mensal', d: 'Apurado × aprovado × enviado à folha × pago, mês a mês.', icone: <FileSpreadsheet size={22} />, tipo: 'Excel', f: () => roda('conc', () => relatorioConciliacao(ctx, comps, { aprovado: (cp, eq) => statusEquipe(cp, eq).status === 'aprovado', enviados: st.rhEnviados, pagos: st.rhPagos ?? [] })) },
    { id: 'pdf', t: 'Relatório executivo', d: 'Uma página com indicadores, bases e ranking de consultores, pronta para imprimir ou salvar em PDF.', icone: <FileText size={22} />, tipo: 'PDF', f: () => { setTimeout(() => window.print(), 50); } },
  ];
  return (
    <div>
      <div className="print:hidden">
        <PageHeader titulo="Relatórios" sub={`Comercial · ${nomeComp(comp, true)} · arquivos com a identidade Consigaz`} />
        <div className="grid md:grid-cols-2 gap-4">
          {cards.map(c => (
            <div key={c.id} className="entrar group relative overflow-hidden rounded-2xl bg-white border border-slate-200 shadow-card p-5 flex gap-4 hover:shadow-lg transition">
              <div className={cx('w-12 h-12 rounded-xl flex items-center justify-center shrink-0', c.tipo === 'PDF' ? 'bg-red-50 text-flame' : 'bg-emerald-50 text-emerald-700')}>{c.icone}</div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2"><span className="font-semibold text-slate-900">{c.t}</span><Tag cor={c.tipo === 'PDF' ? 'red' : 'green'}>{c.tipo}</Tag></div>
                <div className="text-sm text-slate-500 mt-1">{c.d}</div>
                <Btn className="mt-3" variante="secundario" tam="sm" disabled={!!gerando} onClick={() => c.f()}><Download size={14} />{gerando === c.id ? 'Gerando…' : 'Gerar'}</Btn>
              </div>
            </div>
          ))}
          {(user?.cargo === 'gg' || user?.cargo === 'admin') && (
            <div className="rounded-2xl bg-white border border-cg-200 shadow-card p-5">
              <div className="font-semibold text-slate-800 flex items-center gap-2"><Send size={16} className="text-cg" />Enviar ao RH</div>
              <div className="text-sm text-slate-500 mt-1 mb-4">Função demonstrativa: simula o envio do fechamento aprovado. Nada é enviado. {aprovadas} de {ds.equipes.length} equipes aprovadas.</div>
              <Btn onClick={() => setRh(true)}><Send size={15} />Enviar ao RH (demonstração)</Btn>
              {st.rhEnviados.includes(comp) && <div className="text-xs text-emerald-700 mt-2">Envio demonstrativo registrado para {nomeComp(comp, true)}.</div>}
              {st.rhEnviados.includes(comp) && !(st.rhPagos ?? []).includes(comp) && <Btn className="mt-3" variante="secundario" tam="sm" onClick={() => confirmarPagamento(comp)}><CheckCircle2 size={14} />Confirmar pagamento (retorno da folha)</Btn>}
              {(st.rhPagos ?? []).includes(comp) && <div className="text-xs text-emerald-700 mt-1 font-semibold">Pagamento confirmado: lançamentos de {nomeComp(comp, true)} marcados como pagos.</div>}
            </div>
          )}
        </div>
      </div>
      <RelatorioImpressao />
      <Modal aberto={rh} onClose={() => setRh(false)} titulo="Envio ao RH · demonstração"
        rodape={<><Btn variante="secundario" onClick={() => setRh(false)}>Fechar</Btn><Btn onClick={() => { enviarRH(comp); setRh(false); }}>Registrar envio demonstrativo</Btn></>}>
        <div className="text-sm space-y-3">
          <div className="rounded-lg bg-amber-50 text-amber-800 p-3"><b>Simulação.</b> Nesta fase o RH não está envolvido: nada sai da plataforma.</div>
          <div>Seriam enviados {res.filter(x => x.total > 0).length} profissionais, total de <b>{brl(res.reduce((s, x) => s + x.total, 0))}</b>, separados por filial.</div>
        </div>
      </Modal>
    </div>
  );
}

/** Relatório executivo de uma página, visível só na impressão (Salvar como PDF). */
function RelatorioImpressao() {
  const { st, comp, periodo, escopo, user } = useApp();
  const ds = st.ds; const r = periodo[comp];
  const ok = (e: string) => escopo.tudo || escopo.equipeIds.has(e);
  const eqs = ds.equipes.filter(e => e.modulo === 'COM' && ok(e.id));
  const bases = eqs.map(e => { const rs = r.resultados.filter(x => x.equipeId === e.id); const sup = rs.find(x => x.profId === e.supervisorId);
    return { nome: ds.bases.find(b => b.id === e.baseId)?.nome ?? '', uf: ds.bases.find(b => b.id === e.baseId)?.uf ?? '', kg: sup?.kgRanking ?? 0, meta: e.posicoes * 3000, total: rs.reduce((s, x) => s + x.total, 0) }; }).sort((a, b) => b.total - a.total);
  const cons = r.resultados.filter(x => ok(x.equipeId) && ds.profissionais.find(p => p.id === x.profId)?.cargo === 'consultor').sort((a, b) => b.total - a.total).slice(0, 10);
  const total = bases.reduce((s, b) => s + b.total, 0), kg = bases.reduce((s, b) => s + b.kg, 0), meta = bases.reduce((s, b) => s + b.meta, 0);
  const max = Math.max(1, ...bases.map(b => b.total));
  return (
    <div className="hidden print:block text-slate-900" style={{ fontFamily: 'Inter, Arial, sans-serif' }}>
      <div className="flex items-end justify-between border-b-4 pb-3" style={{ borderColor: '#EE1B24' }}>
        <img src={logoRel} alt="Consigaz" style={{ height: 34 }} />
        <div className="text-right"><div className="text-xl font-bold" style={{ color: '#003E88' }}>Relatório executivo de comissões</div><div className="text-xs text-slate-500">Comercial · {nomeComp(comp, true)} · gerado por {user?.nome} em {new Date().toLocaleDateString('pt-BR')}</div></div>
      </div>
      <div className="grid grid-cols-4 gap-3 mt-5">
        {[['Total de comissões', brl(total)], ['Kg captado', `${num(kg)} kg`], ['% da meta', `${Math.round((kg / (meta || 1)) * 100)}%`], ['Comissão por kg', brl(kg ? total / kg : 0)]].map(([a, b]) => (
          <div key={a} className="rounded-lg p-3" style={{ background: '#EEF4FB' }}><div className="text-[10px] uppercase tracking-wide text-slate-500">{a}</div><div className="text-lg font-bold" style={{ color: '#003E88' }}>{b}</div></div>
        ))}
      </div>
      <div className="mt-6 font-semibold" style={{ color: '#003E88' }}>Bases</div>
      <table className="w-full text-xs mt-2 border-collapse">
        <thead><tr style={{ background: '#003E88', color: '#fff' }}>{['Base', 'UF', 'Kg captado', 'Meta', '% meta', 'Comissões', ''].map(h => <th key={h} className="text-left px-2 py-1.5">{h}</th>)}</tr></thead>
        <tbody>{bases.map((b, i) => <tr key={b.nome} style={{ background: i % 2 ? '#F8FAFC' : '#fff' }}><td className="px-2 py-1.5 font-medium">{b.nome}</td><td className="px-2">{b.uf}</td><td className="px-2">{num(b.kg)} kg</td><td className="px-2">{num(b.meta)} kg</td><td className="px-2">{Math.round((b.kg / b.meta) * 100)}%</td><td className="px-2 font-semibold">{brl(b.total)}</td><td className="px-2 w-40"><div style={{ height: 8, borderRadius: 4, background: '#E2E8F0' }}><div style={{ height: 8, borderRadius: 4, width: `${(b.total / max) * 100}%`, background: '#003E88' }} /></div></td></tr>)}</tbody>
      </table>
      <div className="mt-6 font-semibold" style={{ color: '#003E88' }}>Top 10 consultores</div>
      <table className="w-full text-xs mt-2 border-collapse">
        <thead><tr style={{ background: '#003E88', color: '#fff' }}>{['#', 'Consultor', 'Base', 'Captações', 'Kg', '% meta', 'Total com DSR'].map(h => <th key={h} className="text-left px-2 py-1.5">{h}</th>)}</tr></thead>
        <tbody>{cons.map((x, i) => { const p = ds.profissionais.find(q => q.id === x.profId)!; return <tr key={x.profId} style={{ background: i % 2 ? '#F8FAFC' : '#fff' }}><td className="px-2 py-1.5">{i + 1}</td><td className="px-2 font-medium">{p.nome}</td><td className="px-2">{ds.bases.find(b => b.id === p.baseId)?.nome}</td><td className="px-2">{x.captacoes}</td><td className="px-2">{num(x.kgRanking ?? 0)}</td><td className="px-2">{Math.round((x.pctMeta ?? 0) * 100)}%</td><td className="px-2 font-semibold">{brl(x.total)}</td></tr>; })}</tbody>
      </table>
      <div className="mt-8 text-[9px] text-slate-400 border-t pt-2">Consigaz Comissões{SIMULACAO ? ' · ambiente de simulação com dados fictícios' : ''} · valores calculados automaticamente a partir do Salesforce e do TOTVS, com memória de cálculo na plataforma.</div>
    </div>
  );
}

/** Extrato pessoal do consultor em uma página, visível só na impressão (Salvar como PDF). */
function ExtratoImpressao() {
  const { st, comp, periodo, user } = useApp();
  const ds = st.ds; const r = periodo[comp];
  const p = ds.profissionais.find(x => x.id === user?.id);
  if (!p) return null;
  const x = r.resultados.find(y => y.profId === p.id);
  const k = x?.categorias ?? {};
  const cats = ['Captações', 'Transferidos', 'Prêmio meta', 'Prêmio granel', 'Peças e serviços'];
  const ls = r.lancamentos.filter(l => l.profId === p.id && l.tipo !== 'dsr').sort((a, b) => b.data.localeCompare(a.data));
  const max = Math.max(1, ...cats.map(c => k[c] ?? 0));
  return (
    <div className="hidden print:block text-slate-900" style={{ fontFamily: 'Inter, Arial, sans-serif' }}>
      <div className="flex items-end justify-between border-b-4 pb-3" style={{ borderColor: '#EE1B24' }}>
        <img src={logoRel} alt="Consigaz" style={{ height: 34 }} />
        <div className="text-right"><div className="text-xl font-bold" style={{ color: '#003E88' }}>Meu extrato de comissões</div><div className="text-xs text-slate-500">{p.nome} · matrícula {p.matricula ?? '—'} · {ds.bases.find(b => b.id === p.baseId)?.nome} · {nomeComp(comp, true)}</div></div>
      </div>
      <div className="grid grid-cols-4 gap-3 mt-5">
        {[['Total a receber', brl(x?.total ?? 0)], ['Captações', String(x?.captacoes ?? 0)], ['Kg captado', `${num(x?.kgRanking ?? 0)} kg`], ['% da meta', `${Math.round((x?.pctMeta ?? 0) * 100)}%`]].map(([a, b]) => (
          <div key={a} className="rounded-lg p-3" style={{ background: '#EEF4FB' }}><div className="text-[10px] uppercase tracking-wide text-slate-500">{a}</div><div className="text-lg font-bold" style={{ color: '#003E88' }}>{b}</div></div>
        ))}
      </div>
      <div className="mt-6 font-semibold" style={{ color: '#003E88' }}>Composição</div>
      <table className="w-full text-xs mt-2 border-collapse">
        <tbody>
          {cats.map((c, i) => <tr key={c} style={{ background: i % 2 ? '#F8FAFC' : '#fff' }}><td className="px-2 py-1.5 font-medium w-40">{c}</td><td className="px-2 w-56"><div style={{ height: 8, borderRadius: 4, background: '#E2E8F0' }}><div style={{ height: 8, borderRadius: 4, width: `${((k[c] ?? 0) / max) * 100}%`, background: '#003E88' }} /></div></td><td className="px-2 text-right">{brl(k[c] ?? 0)}</td></tr>)}
          <tr><td className="px-2 py-1.5 font-medium">DSR</td><td /><td className="px-2 text-right">{brl(x?.dsr ?? 0)}</td></tr>
          <tr style={{ background: '#EEF4FB', borderTop: '2px solid #003E88' }}><td className="px-2 py-2 font-bold" style={{ color: '#003E88' }}>Total</td><td /><td className="px-2 text-right font-bold" style={{ color: '#003E88' }}>{brl(x?.total ?? 0)}</td></tr>
        </tbody>
      </table>
      <div className="mt-6 font-semibold" style={{ color: '#003E88' }}>Lançamentos do mês</div>
      <table className="w-full text-xs mt-2 border-collapse">
        <thead><tr style={{ background: '#003E88', color: '#fff' }}>{['Data', 'Categoria', 'Cliente', 'Situação', 'Valor'].map(h => <th key={h} className="text-left px-2 py-1.5">{h}</th>)}</tr></thead>
        <tbody>{ls.map((l, i) => <tr key={l.id} style={{ background: i % 2 ? '#F8FAFC' : '#fff' }}><td className="px-2 py-1">{l.data.split('-').reverse().join('/')}</td><td className="px-2">{l.categoria}</td><td className="px-2">{l.clienteNome ?? '—'}</td><td className="px-2">{l.classificacao === 'bloqueado' ? 'Bloqueado' : l.situacao ?? 'Liberado'}</td><td className="px-2 text-right">{brl(l.classificacao === 'bloqueado' ? 0 : l.valor)}</td></tr>)}</tbody>
      </table>
      <div className="mt-8 text-[9px] text-slate-400 border-t pt-2">Consigaz Comissões{SIMULACAO ? ' · ambiente de simulação com dados fictícios' : ''} · gerado em {new Date().toLocaleString('pt-BR')} · aprovado não significa pago: o pagamento depende da folha.</div>
    </div>
  );
}

/** O supervisor informa ou confirma o % de ocorrências no prazo (base do bônus · especificação §2 e §12.12). */
function OcorrenciasSupervisor({ comp, equipeId, edita }: { comp: string; equipeId: string; edita: boolean }) {
  const { st, informarOcorrencias, versaoDe, toast } = useApp();
  const atual = st.ds.ocorrenciasSup[equipeId]?.[comp] ?? 0;
  const [v, setV] = useState('');
  const min = versaoDe(comp).params.com.supBonusMinimo;
  return (
    <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs flex flex-wrap items-center gap-2">
      <span className="text-slate-600">Ocorrências no prazo: <b className={atual >= min ? 'text-emerald-700' : 'text-amber-700'}>{(atual * 100).toFixed(1).replace('.', ',')}%</b> {atual >= min ? '(com bônus)' : `(bônus a partir de ${Math.round(min * 100)}%)`}</span>
      {edita && <span className="flex items-center gap-1 ml-auto">
        <input value={v} onChange={e => setV(e.target.value)} placeholder="Novo %" inputMode="decimal" className={inputBase + ' w-20 py-1 text-xs'} />
        <Btn tam="sm" variante="secundario" onClick={() => { const n = Number(v.replace(',', '.')); if (!(n >= 0 && n <= 100)) { toast('Informe um percentual entre 0 e 100', 'erro'); return; } informarOcorrencias(comp, equipeId, n / 100); setV(''); toast('Percentual de ocorrências registrado'); }}>Salvar</Btn>
      </span>}
    </div>
  );
}

/** Contestações, alertas do mês e ajustes (ADM). */
export function PainelContestacoes({ comp }: { comp: string }) {
  const { st, user, responderContestacao, lancarAjuste, periodo, escopo, toast } = useApp();
  const ds = st.ds;
  const abertas = (st.contestacoes ?? []).filter(c => c.comp === comp && (escopo.tudo || escopo.profIds.has(c.profId)));
  const alertas = periodo[comp]?.alertas ?? [];
  const adm = user?.cargo === 'admin';
  const [aj, setAj] = useState({ profId: '', valor: '', motivo: '' });
  const [resp, setResp] = useState<Record<string, string>>({});
  if (!abertas.length && !alertas.length && !adm) return null;
  return (
    <div className="grid lg:grid-cols-2 gap-4 mb-4">
      {(abertas.length > 0 || adm) && <Card>
        <div className="font-semibold text-slate-800 mb-2">Contestações ({abertas.filter(c => c.status === 'aberta').length} em aberto)</div>
        {abertas.length === 0 && <div className="text-sm text-slate-500">Nenhuma contestação neste mês.</div>}
        <div className="space-y-2">
          {abertas.map(c => (
            <div key={c.id} className="rounded-lg border border-slate-200 p-3 text-sm">
              <div className="flex justify-between gap-2"><b>{nomeProf(ds, c.profId)}</b><Tag cor={c.status === 'aberta' ? 'amber' : c.status === 'aceita' ? 'green' : 'slate'}>{c.status}</Tag></div>
              <div className="text-slate-600 mt-1">"{c.texto}" · por {nomeProf(ds, c.autor)}</div>
              <div className="text-[11px] text-slate-400 font-mono break-all">{c.chave}</div>
              {c.resposta && <div className="text-xs text-slate-600 mt-1">Resposta: {c.resposta}</div>}
              {adm && c.status === 'aberta' && <div className="flex gap-2 mt-2">
                <input value={resp[c.id] ?? ''} onChange={e => setResp({ ...resp, [c.id]: e.target.value })} placeholder="Resposta" className={inputBase + ' flex-1 py-1 text-xs'} />
                <Btn tam="sm" variante="ok" onClick={() => responderContestacao(c.id, 'aceita', resp[c.id] || 'Aceita: será lançado ajuste')}>Aceitar</Btn>
                <Btn tam="sm" variante="secundario" onClick={() => responderContestacao(c.id, 'recusada', resp[c.id] || 'Recusada')}>Recusar</Btn>
              </div>}
            </div>
          ))}
        </div>
        {adm && <div className="mt-4 border-t border-slate-100 pt-3">
          <div className="text-xs font-semibold text-slate-600 mb-2">Lançar ajuste ou estorno (não altera o histórico)</div>
          <div className="flex flex-wrap gap-2">
            <select value={aj.profId} onChange={e => setAj({ ...aj, profId: e.target.value })} className={inputBase + ' flex-1 min-w-[160px] py-1 text-xs'}><option value="">Profissional</option>{ds.profissionais.filter(p => p.cargo === 'consultor' || p.cargo === 'supervisor').map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}</select>
            <input value={aj.valor} onChange={e => setAj({ ...aj, valor: e.target.value })} placeholder="Valor (− para estorno)" className={inputBase + ' w-40 py-1 text-xs'} />
            <input value={aj.motivo} onChange={e => setAj({ ...aj, motivo: e.target.value })} placeholder="Motivo" className={inputBase + ' flex-1 min-w-[160px] py-1 text-xs'} />
            <Btn tam="sm" onClick={() => { const v = Number(aj.valor.replace(/\./g, '').replace(',', '.')); if (!aj.profId || !v || !aj.motivo) { toast('Preencha profissional, valor e motivo', 'erro'); return; } lancarAjuste({ comp, profId: aj.profId, valor: v, motivo: aj.motivo }); setAj({ profId: '', valor: '', motivo: '' }); toast('Ajuste lançado'); }}>Lançar</Btn>
          </div>
        </div>}
      </Card>}
      {alertas.length > 0 && <Card>
        <div className="font-semibold text-slate-800 mb-2">Alertas de cadastro ({alertas.length})</div>
        <div className="space-y-1.5 text-sm">{alertas.map((a, i) => <div key={i} className="flex gap-2"><Tag cor="amber">{a.tipo}</Tag><span className="text-slate-600">{a.texto}</span></div>)}</div>
      </Card>}
    </div>
  );
}
