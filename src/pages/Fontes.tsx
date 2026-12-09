import { useEffect, useMemo, useState } from 'react';
import { calcularPeriodo } from '../engine/motor';
import { gerarExcel } from '../relatorios/excel';
import type { Foto } from '../store';
import { IMPORTACOES, lerArquivo, modeloCSV, type ResultadoLeitura } from '../importacao';
import { Cloud, Database, RefreshCw, Plus, CheckCircle2, FileSignature, Search, Zap, AlertTriangle, ServerCog, Camera, ShieldCheck, Download, Upload } from 'lucide-react';
import { useApp } from '../store';
import { CONFIG, api } from '../config';
import { Card, PageHeader, brl, num, Tabela, th, td, tdNum, Btn, Modal, Campo, inputCls, inputBase, Tag, dataBR, dataHoraBR, Segmentado, cx, Kpi } from '../ui/ui';
import { nomeComp } from '../engine/calendario';
import { nomeBase, nomeProf } from '../derivados';
import type { Segmento, TipoOcorrencia } from '../engine/types';

interface Diag { banco: string; microsoft: boolean; ligacao: { lidoEm: string | null; tabelas: { tabela: string; origem: string; situacao: 'ok' | 'erro' | 'nao_ligada'; linhas: number; erro?: string }[] }; cargaAutomatica: { ligado: boolean; rodando: boolean; ultimaRodada: string | null; proximaRodada: string | null; erro: string | null; resultado: unknown } }

/** Modo real (API): situação de cada tabela do arquivo de ligação e da carga automática, lida do servidor. */
function DiagnosticoLigacao() {
  const [d, setD] = useState<Diag | null>(null); const [erro, setErro] = useState<string | null>(null); const [carregando, setCarregando] = useState(false);
  const ler = () => { setCarregando(true); fetch(api('/diagnostico'), { credentials: 'include', cache: 'no-store' }).then(async r => { if (!r.ok) throw new Error((await r.json().catch(() => ({}))).erro ?? `HTTP ${r.status}`); return r.json(); }).then(j => { setD(j); setErro(null); }).catch(e => setErro(String(e.message ?? e))).finally(() => setCarregando(false)); };
  useEffect(ler, []);
  const tabs = d?.ligacao.tabelas ?? [];
  const ok = tabs.filter(t => t.situacao === 'ok').length, ruins = tabs.filter(t => t.situacao === 'erro');
  return (
    <Card pad={false} className="mb-4">
      <div className="px-4 sm:px-5 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0"><div className="font-semibold text-slate-900 flex items-center gap-2"><ServerCog size={16} /> Ligação com o banco da Consigaz</div>
          <div className="text-xs text-slate-500">{d ? `Banco ${d.banco} · ${ok} de ${tabs.length} tabelas lidas · leitura em ${dataHoraBR(d.ligacao.lidoEm ?? undefined)}` : 'Lendo a situação no servidor…'}</div></div>
        <Btn tam="sm" variante="secundario" onClick={ler} disabled={carregando}><RefreshCw size={14} className={carregando ? 'animate-spin' : ''} /> Atualizar</Btn>
      </div>
      {erro && <div className="px-4 py-3 text-sm text-red-700">{erro}</div>}
      {d && (
        <div className="px-4 sm:px-5 py-3 grid sm:grid-cols-3 gap-3 text-sm">
          <div className="rounded-xl border border-slate-200 p-3"><div className="text-xs text-slate-500">Tabelas com problema</div><div className={cx('font-semibold', ruins.length ? 'text-red-700' : 'text-emerald-700')}>{ruins.length ? `${ruins.length} com erro` : 'Nenhuma'}</div></div>
          <div className="rounded-xl border border-slate-200 p-3"><div className="text-xs text-slate-500">Carga automática do Datasul</div><div className="font-semibold">{d.cargaAutomatica.ligado ? (d.cargaAutomatica.erro ? 'Com erro' : d.cargaAutomatica.rodando ? 'Rodando agora' : 'Ligada') : 'Desligada'}</div><div className="text-xs text-slate-500">{d.cargaAutomatica.ultimaRodada ? `Última: ${dataHoraBR(d.cargaAutomatica.ultimaRodada)}` : ''}{d.cargaAutomatica.erro ? ` · ${d.cargaAutomatica.erro}` : ''}</div></div>
          <div className="rounded-xl border border-slate-200 p-3"><div className="text-xs text-slate-500">Login Microsoft</div><div className="font-semibold">{d.microsoft ? 'Ligado' : 'Desligado (login de contingência)'}</div></div>
        </div>
      )}
      {d && (
        <Tabela>
          <thead><tr><th className={th}>Informação</th><th className={th}>Onde está (ligacao.json)</th><th className={th}>Situação</th><th className={th + ' text-right'}>Linhas</th></tr></thead>
          <tbody>{tabs.map(t => (
            <tr key={t.tabela}>
              <td className={td + ' font-medium'}>{t.tabela}</td>
              <td className={td + ' font-mono text-xs'}>{t.origem || '—'}</td>
              <td className={td}>{t.situacao === 'ok' ? <Tag cor="green">ok</Tag> : t.situacao === 'nao_ligada' ? <Tag cor="slate">não ligada</Tag> : <span><Tag cor="red">erro</Tag> <span className="text-xs text-red-700">{t.erro}</span></span>}</td>
              <td className={tdNum}>{num(t.linhas)}</td>
            </tr>))}</tbody>
        </Tabela>
      )}
    </Card>
  );
}

export function Integracoes() {
  if (CONFIG.fonte === 'api') return <IntegracoesReal />;
  return <IntegracoesSimuladas />;
}

function IntegracoesReal() {
  const { user } = useApp();
  return (
    <div>
      <PageHeader titulo="Integrações" sub="Dados lidos do banco da Consigaz pelo servidor da plataforma, somente leitura" />
      {user?.cargo === 'admin' ? <DiagnosticoLigacao /> : <Card><div className="text-sm text-slate-600">A situação das integrações é acompanhada pelo administrador da plataforma.</div></Card>}
      {user?.cargo === 'admin' && <ImportarArquivo />}
      {user?.cargo === 'admin' && <FotosDasCargas />}
    </div>
  );
}

function IntegracoesSimuladas() {
  const { st, sincronizar, sync, pendentesSync, setAutoSync, periodo, comp, escopo, user, reiniciar, ir } = useApp();
  const ds = st.ds;
  const ultSF = st.cargas.find(c => c.fonte === 'Salesforce');
  const ultTV = st.cargas.find(c => c.fonte === 'TOTVS');
  const soma = (f: 'Salesforce' | 'TOTVS', k: 'importados' | 'erros' | 'duplicados' | 'divergencias') => st.cargas.filter(c => c.fonte === f).reduce((s, c) => s + c[k], 0);
  const lancs = periodo[comp].lancamentos.filter(l => escopo.tudo || escopo.equipeIds.has(l.equipeId));
  const diverg = lancs.filter(l => l.motivos.some(m => m.includes('Divergência') || m.includes('representante da OS') || m.includes('inativo')));
  const dup = lancs.filter(l => l.motivos.some(m => m.includes('duplic') || m.includes('Já pago') || m.includes('já gerou')));
  const erros = lancs.filter(l => l.classificacao === 'bloqueado' && !dup.includes(l));
  const Fonte = ({ nome, icone, cor, ult, cont, fonte }: { nome: string; icone: React.ReactNode; cor: string; ult?: typeof ultSF; cont: [string, number][]; fonte: 'Salesforce' | 'TOTVS' }) => (
    <Card className={user?.cargo === 'admin' ? 'cursor-pointer hover:shadow-lg transition' : ''}><div onClick={() => user?.cargo === 'admin' && ir(fonte === 'Salesforce' ? 'sim-salesforce' : 'sim-totvs')}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3"><span className={cx('w-11 h-11 rounded-xl flex items-center justify-center', cor)}>{icone}</span><div><div className="font-semibold text-slate-900">{nome}</div><div className="text-xs text-slate-500">Somente leitura · sem alterar o sistema de origem</div></div></div>
        <div className="flex flex-col items-end gap-1"><Tag cor="amber">SIMULAÇÃO</Tag><span className="flex items-center gap-1.5 text-xs text-emerald-700"><span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />Conectado (simulado)</span></div>
      </div>
      <div className="text-xs text-slate-500 mt-3">Última sincronização: <b className="text-slate-700">{dataHoraBR(ult?.fim)}</b> · {ult?.detalhe}</div>
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 mt-4">
        {cont.map(([k, v]) => <div key={k} className="rounded-lg bg-slate-50 px-2.5 py-2"><div className="text-[11px] text-slate-500 truncate">{k}</div><div className="font-semibold tabular-nums">{num(v)}</div></div>)}
      </div>
      <div className="grid grid-cols-3 gap-2 mt-2 text-xs">
        <div className="rounded-lg border border-slate-200 px-2.5 py-2"><div className="text-slate-500">Importados (cargas)</div><div className="font-semibold">{num(soma(fonte, 'importados'))}</div></div>
        <div className="rounded-lg border border-slate-200 px-2.5 py-2"><div className="text-slate-500">Com erro</div><div className="font-semibold">{num(soma(fonte, 'erros'))}</div></div>
        <div className="rounded-lg border border-slate-200 px-2.5 py-2"><div className="text-slate-500">Duplicados</div><div className="font-semibold">{num(soma(fonte, 'duplicados'))}</div></div>
      </div>
      {user?.cargo === 'admin' && <div className="text-xs text-cg font-medium mt-3">Abrir o {nome} simulado →</div>}
    </div></Card>
  );
  return (
    <div>
      <PageHeader titulo="Integrações" sub="Conexões com Salesforce e TOTVS Datasul · ambiente de SIMULAÇÃO, sem conexão com os servidores da Consigaz"
        acoes={user?.cargo === 'admin' ? <><Btn variante="secundario" onClick={() => { if (confirm('Reiniciar a demonstração? Todos os registros criados no simulador serão apagados e os dados fictícios voltam ao estado inicial.')) reiniciar(); }}>Reiniciar demonstração</Btn><Btn onClick={() => sincronizar('manual')} disabled={sync.rodando}><RefreshCw size={15} className={sync.rodando ? 'animate-spin' : ''} />{sync.rodando ? 'Sincronizando…' : 'Sincronizar agora'}</Btn></> : undefined} />
      {pendentesSync > 0 && user?.cargo === 'admin' && <div className="rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm px-4 py-3 mb-4 flex items-center justify-between gap-3"><span><b>{pendentesSync} registro(s) novo(s)</b> nos sistemas de origem aguardando sincronização.</span><Btn tam="sm" onClick={() => sincronizar('manual')}>Sincronizar</Btn></div>}
      <div className="grid xl:grid-cols-2 gap-4">
        <Fonte nome="Salesforce" fonte="Salesforce" icone={<Cloud size={22} />} cor="bg-sky-50 text-sky-600" ult={ultSF}
          cont={[['Clientes', ds.contas.length], ['Contratos', ds.captacoes.filter(c => c.assinado).length], ['Oportunidades', ds.oportunidades.length], ['Ocorrências', ds.ocorrencias.length], ['Captações', ds.captacoes.length]]} />
        <Fonte nome="TOTVS Datasul" fonte="TOTVS" icone={<Database size={22} />} cor="bg-teal-50 text-teal-600" ult={ultTV}
          cont={[['Ordens de serviço', ds.os.length], ['OS concluídas', ds.os.filter(o => o.dtConclusao).length], ['Representantes', ds.representantes.length], ['Clientes', ds.contas.filter(c => c.codTotvs).length], ['OS abertas', ds.os.filter(o => !o.dtConclusao).length]]} />
      </div>
      <div className="grid lg:grid-cols-3 gap-4 mt-4">
        <Kpi rotulo={`Divergências Salesforce × TOTVS (${nomeComp(comp)})`} valor={diverg.length} destaque="alerta" icone={<AlertTriangle size={15} />} sub="Quantidade, vendedor ou representante diferentes · ver" onClick={() => ir('excecoes?cls=atencao')} />
        <Kpi rotulo="Duplicidades barradas" valor={dup.length} destaque="erro" icone={<AlertTriangle size={15} />} sub="Pela chave de origem do livro de comissões · ver" onClick={() => ir('excecoes?cls=bloqueado')} />
        <Kpi rotulo="Registros com erro" valor={erros.length} destaque="erro" icone={<AlertTriangle size={15} />} sub="Sem matrícula, sem NF, OS sem conclusão · ver" onClick={() => ir('excecoes?cls=bloqueado')} />
      </div>
      <div className="grid lg:grid-cols-3 gap-4 mt-4">
        <Card className="lg:col-span-2" pad={false}>
          <div className="px-4 py-3 border-b border-slate-100 font-semibold">Histórico de sincronização</div>
          <Tabela><thead><tr><th className={th}>Fonte</th><th className={th}>Início</th><th className={th}>Situação</th><th className={th + ' text-right'}>Lidos</th><th className={th + ' text-right'}>Importados</th><th className={th + ' text-right'}>Erros</th><th className={th + ' text-right'}>Duplic.</th><th className={th}>Origem</th></tr></thead>
            <tbody>{st.cargas.slice(0, 16).map(c => <tr key={c.id}><td className={td}>{c.fonte}</td><td className={td + ' tabular-nums'}>{dataHoraBR(c.inicio)}</td><td className={td}><Tag cor={c.status === 'Concluída' ? 'green' : 'amber'}>{c.status}</Tag></td><td className={tdNum}>{c.lidos}</td><td className={tdNum}>{c.importados}</td><td className={tdNum}>{c.erros}</td><td className={tdNum}>{c.duplicados}</td><td className={td + ' text-xs text-slate-500'}>{c.detalhe}</td></tr>)}</tbody></Tabela>
        </Card>
        <div className="space-y-4">
          {user?.cargo === 'admin' && <Card>
            <div className="flex items-center justify-between gap-3"><div><div className="font-semibold flex items-center gap-2"><Zap size={16} className="text-amber-500" />Tempo real</div><div className="text-xs text-slate-500 mt-1">Sincroniza automaticamente a cada registro feito nos simuladores.</div></div>
              <button onClick={() => setAutoSync(!st.autoSync)} className={cx('w-11 h-6 shrink-0 rounded-full relative transition', st.autoSync ? 'bg-emerald-500' : 'bg-slate-300')}><span className={cx('absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition', st.autoSync ? 'left-[22px]' : 'left-0.5')} /></button></div>
          </Card>}
          <Card>
            <div className="font-semibold flex items-center gap-2"><ServerCog size={16} className="text-cg" />Integração real (próxima fase)</div>
            <ul className="text-xs text-slate-600 mt-2 space-y-1.5 list-disc pl-4">
              <li>Salesforce: API REST/Bulk com usuário de integração somente leitura.</li>
              <li>TOTVS Datasul: conector dentro da rede da Consigaz (API, views ou consultas autorizadas pela TI) para ESOS0301, ESOS0306 e ESCD0114.</li>
              <li>Cada carga gravada com data, hora e hash; recálculo reproduzível.</li>
              <li>Só os conectores mudam: motor, banco e telas são os mesmos desta demonstração.</li>
            </ul>
          </Card>
        </div>
      </div>
      {user?.cargo === 'admin' && <ImportarArquivo />}
      {user?.cargo === 'admin' && <FotosDasCargas />}
    </div>
  );
}

const TIPOS_OC: { v: TipoOcorrencia; t: string; mod: 'COM' | 'PV' }[] = [
  { v: 'transferencia', t: 'Transferência ao Pós-Vendas', mod: 'COM' }, { v: 'consumo_extra', t: 'Consumo extra', mod: 'PV' }, { v: 'reativacao', t: 'Reativação', mod: 'PV' },
  { v: 'indicacao', t: 'Indicação', mod: 'PV' }, { v: 'fid_contasim', t: 'Fidelização Conta Sim', mod: 'PV' }, { v: 'fid_pitstop', t: 'Fidelização Pit Stop', mod: 'PV' },
  { v: 'fid_granel', t: 'Fidelização Cilindro/Granel', mod: 'PV' }, { v: 'comodato', t: 'Retirada de comodato', mod: 'PV' },
];

function useResponsaveis() {
  const { st, user, escopo } = useApp();
  return st.ds.profissionais.filter(p => p.cargo === 'consultor' && !p.desligado && (user?.cargo === 'consultor' ? p.id === user.id : escopo.tudo || escopo.profIds.has(p.id)));
}

export function SimSalesforce() {
  const { st, user, escopo, criarConta, criarCaptacao, assinarContrato, criarOportunidade, criarOcorrencia, criarOS } = useApp();
  const ds = st.ds;
  const [aba, setAba] = useState<'captacoes' | 'oportunidades' | 'ocorrencias' | 'contas'>('captacoes');
  const [q, setQ] = useState('');
  const [form, setForm] = useState<null | 'captacao' | 'oportunidade' | 'ocorrencia'>(null);
  const resp = useResponsaveis();
  const visivel = (sf: string) => { const p = ds.profissionais.find(x => x.codSF === sf); return escopo.tudo || (p && escopo.profIds.has(p.id)); };
  const filtroQ = (sf: string, extra = '') => { if (!q) return true; const p = ds.profissionais.find(x => x.codSF === sf); const t = q.toLowerCase(); return (p?.nome.toLowerCase().includes(t) || p?.matricula?.includes(t) || extra.toLowerCase().includes(t)) ?? false; };
  const conta = (id: string) => ds.contas.find(c => c.id === id);

  // formulário
  const [f, setF] = useState<any>({});
  const abrir = (t: typeof form) => {
    const r0 = resp[0];
    setF({ resp: r0?.id, novaConta: true, nome: '', segmento: 'Empresa', endereco: 'Rua das Acácias, 120', cep: '', recipiente: 'B2000', qtd: 1, consumo: 1600, meses: 60, assinado: true, comNF: true, nova: true, contaId: '', valor: 4800, desconto: 0, parcelas: 1, descricao: 'Serviço – Central e rede', tipo: r0?.modulo === 'PV' ? 'consumo_extra' : 'transferencia', baseKg: 1500, precoKg: 8.5, valorComodato: 3000, concluir: true, criarOSServico: true, abrirOS: true });
    setForm(t);
  };
  const salvar = () => {
    const p = ds.profissionais.find(x => x.id === f.resp)!;
    const cep = f.cep || ({ bar: '06454-100', ara: '83702-300', pob: '88210-000', can: '92410-500' } as any)[p.baseId!];
    const c = f.novaConta || !f.contaId ? criarConta({ nome: f.nome || 'Cliente Demonstração Ltda', documento: '00.000.000/0001-00', segmento: f.segmento as Segmento, cidade: nomeBase(ds, p.baseId), baseId: p.baseId!, endereco: f.endereco, cep, tipoRegistro: f.segmento === 'Condomínio' ? 'Coletivo' : undefined }) : conta(f.contaId)!;
    if (form === 'captacao') {
      criarCaptacao({ contaId: c.id, vendedorSF: p.codSF!, recipiente: f.recipiente, qtd: Number(f.qtd), consumo: Number(f.consumo), contratoMeses: Number(f.meses), assinado: f.assinado, dataAssinatura: null, novaCaptacao: f.nova, comNF: f.comNF });
      if (f.abrirOS) criarOS({ codCliente: c.codTotvs!, motivo: 46, item: `Tanque ${f.recipiente} – Entrega de Ativos`, recipiente: f.recipiente, qt: Number(f.qtd), codRepres: p.codTotvs!, concluir: false });
    }
    if (form === 'oportunidade') {
      let osRef: string | null = null;
      if (f.criarOSServico) osRef = criarOS({ codCliente: c.codTotvs!, motivo: 12, item: f.descricao, recipiente: null, qt: 1, codRepres: p.codTotvs!, concluir: f.concluir }).nr;
      criarOportunidade({ contaId: c.id, ownerSF: p.codSF!, tipo: 'pecas', descricao: f.descricao, valor: Number(f.valor), desconto: Number(f.desconto) / 100, parcelas: Number(f.parcelas), osRef });
    }
    if (form === 'ocorrencia') criarOcorrencia({ contaId: c.id, ownerSF: p.codSF!, tipo: f.tipo, noPrazo: true, recipiente: f.tipo === 'transferencia' ? f.recipiente : undefined, qtd: Number(f.qtd), baseKg: Number(f.baseKg), precoKg: Number(f.precoKg), valor: Number(f.valorComodato), concluir: f.concluir });
    setForm(null);
  };
  const ehPV = ds.profissionais.find(x => x.id === f.resp)?.modulo === 'PV';
  const capts = useMemo(() => ds.captacoes.filter(c => visivel(c.vendedorSF) && filtroQ(c.vendedorSF, conta(c.contaId)?.nome)).sort((a, b) => b.criadoEm.localeCompare(a.criadoEm) || b.id.localeCompare(a.id)), [ds, q, escopo]);

  return (
    <div>
      <div className="rounded-2xl bg-gradient-to-r from-sky-600 to-sky-500 text-white px-5 py-4 mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3"><Cloud size={28} /><div><div className="text-lg font-semibold">Salesforce · ambiente simulado</div><div className="text-xs text-sky-100">Representa o CRM: clientes, captações (Matriz), oportunidades, ocorrências e contratos. Não é o Salesforce real.</div></div></div>
        <div className="flex flex-wrap gap-2">
          {user?.cargo !== 'presidente' && <>
            <button onClick={() => abrir('captacao')} className="inline-flex items-center gap-1.5 rounded-lg bg-white text-sky-700 px-3 py-2 text-sm font-medium"><Plus size={15} />Nova captação</button>
            <button onClick={() => abrir('oportunidade')} className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-2 text-sm font-medium"><Plus size={15} />Oportunidade de peças</button>
            <button onClick={() => abrir('ocorrencia')} className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-2 text-sm font-medium"><Plus size={15} />Ocorrência</button>
          </>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2 mb-3 items-center">
        <Segmentado opcoes={[{ v: 'captacoes', t: 'Captações (Matriz)' }, { v: 'oportunidades', t: 'Oportunidades' }, { v: 'ocorrencias', t: 'Ocorrências' }, { v: 'contas', t: 'Contas' }]} valor={aba} onChange={setAba} />
        <div className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input className={inputBase + ' pl-9 w-full sm:w-72'} placeholder="Responsável (nome ou matrícula) ou cliente" value={q} onChange={e => setQ(e.target.value)} /></div>
      </div>
      <Card pad={false}>
        {aba === 'captacoes' && <Tabela><thead><tr><th className={th}>Captação</th><th className={th}>Cliente</th><th className={th}>Vendedor</th><th className={th}>Equipamento</th><th className={th + ' text-right'}>Consumo</th><th className={th}>Contrato</th><th className={th}>NF</th><th className={th}>Criada</th><th className={th}>Sinc.</th><th className={th}></th></tr></thead>
          <tbody>{capts.slice(0, 150).map(c => { const ct = conta(c.contaId); return (
            <tr key={c.id} className={!c.sync ? 'bg-amber-50/60' : ''}>
              <td className={td + ' font-mono text-xs'}>{c.id}</td><td className={td + ' max-w-[220px] truncate'}><div className="font-medium truncate">{ct?.nome}</div><div className="text-[11px] text-slate-500">{ct?.segmento} · cód. TOTVS {ct?.codTotvs ?? '—'}</div></td>
              <td className={td}>{nomeProf(ds, ds.profissionais.find(p => p.codSF === c.vendedorSF)?.id ?? 'sem-id:' + c.vendedorSF)}</td>
              <td className={td}>{c.qtd}× {c.recipiente}{!c.novaCaptacao && <span className="ml-1"><Tag>outra linha</Tag></span>}</td><td className={tdNum}>{num(c.consumo)} kg</td>
              <td className={td}>{c.contratoMeses} m · {c.assinado ? <Tag cor="green">assinado</Tag> : <Tag cor="amber">pendente</Tag>}</td><td className={td}>{c.nf ?? <Tag cor="red">sem NF</Tag>}</td>
              <td className={td + ' tabular-nums'}>{dataBR(c.criadoEm)}</td><td className={td}>{c.sync ? <CheckCircle2 size={15} className="text-emerald-500" /> : <Tag cor="amber">novo</Tag>}</td>
              <td className={td}>{!c.assinado && user?.cargo !== 'presidente' && <Btn tam="sm" variante="secundario" onClick={() => assinarContrato(c.id)}><FileSignature size={13} />Assinar</Btn>}</td>
            </tr>); })}</tbody></Tabela>}
        {aba === 'oportunidades' && <Tabela><thead><tr><th className={th}>Proposta</th><th className={th}>Cliente</th><th className={th}>Responsável</th><th className={th}>Descrição</th><th className={th + ' text-right'}>Valor</th><th className={th + ' text-right'}>Desc.</th><th className={th + ' text-right'}>Parc.</th><th className={th}>OS</th><th className={th}>Ganha em</th></tr></thead>
          <tbody>{ds.oportunidades.filter(o => visivel(o.ownerSF) && filtroQ(o.ownerSF, conta(o.contaId)?.nome)).sort((a, b) => b.fechamento.localeCompare(a.fechamento)).slice(0, 150).map(o => (
            <tr key={o.id} className={!o.sync ? 'bg-amber-50/60' : ''}><td className={td + ' font-mono text-xs'}>{o.proposta}</td><td className={td + ' max-w-[200px] truncate'}>{conta(o.contaId)?.nome}</td><td className={td}>{nomeProf(ds, ds.profissionais.find(p => p.codSF === o.ownerSF)?.id ?? '')}</td><td className={td}>{o.descricao}</td><td className={tdNum}>{brl(o.valor)}</td><td className={tdNum}>{(o.desconto * 100).toFixed(0)}%</td><td className={tdNum}>{o.parcelas}x</td><td className={td + ' text-xs'}>{o.osRef ?? '—'}</td><td className={td}>{dataBR(o.fechamento)}</td></tr>))}</tbody></Tabela>}
        {aba === 'ocorrencias' && <Tabela><thead><tr><th className={th}>Nº</th><th className={th}>Tipo</th><th className={th}>Cliente</th><th className={th}>Proprietário</th><th className={th}>Detalhe</th><th className={th}>Conclusão</th><th className={th}>Prazo</th></tr></thead>
          <tbody>{ds.ocorrencias.filter(o => o.tipo !== 'atendimento' && visivel(o.ownerSF) && filtroQ(o.ownerSF, conta(o.contaId)?.nome)).sort((a, b) => (b.conclusao ?? 'z').localeCompare(a.conclusao ?? 'z')).slice(0, 150).map(o => (
            <tr key={o.id} className={!o.sync ? 'bg-amber-50/60' : ''}><td className={td + ' font-mono text-xs'}>{o.numero}</td><td className={td}>{TIPOS_OC.find(t => t.v === o.tipo)?.t}</td><td className={td + ' max-w-[200px] truncate'}>{conta(o.contaId)?.nome}</td><td className={td}>{nomeProf(ds, ds.profissionais.find(p => p.codSF === o.ownerSF)?.id ?? '')}</td>
              <td className={td + ' text-xs text-slate-600'}>{o.tipo === 'transferencia' ? `${o.qtd ?? 1}× ${o.recipiente ?? 'equipamento não identificado'}` : o.tipo === 'comodato' ? brl(o.valor ?? 0) : `${num(o.baseKg ?? 0)} kg × R$ ${(o.precoKg ?? 0).toFixed(4).replace('.', ',')}`}</td>
              <td className={td}>{dataBR(o.conclusao)}</td><td className={td}>{o.noPrazo ? <Tag cor="green">no prazo</Tag> : <Tag cor="red">fora</Tag>}</td></tr>))}</tbody></Tabela>}
        {aba === 'contas' && <Tabela><thead><tr><th className={th}>Conta</th><th className={th}>Nome</th><th className={th}>Documento</th><th className={th}>Segmento</th><th className={th}>Tipo de registro</th><th className={th}>Cidade</th><th className={th}>Cód. TOTVS</th></tr></thead>
          <tbody>{ds.contas.filter(c => (escopo.tudo || user?.cargo !== 'consultor' || ds.captacoes.some(k => k.contaId === c.id && k.vendedorSF === user?.codSF)) && (!q || c.nome.toLowerCase().includes(q.toLowerCase()))).slice(-150).reverse().map(c => (
            <tr key={c.id}><td className={td + ' font-mono text-xs'}>{c.id}</td><td className={td}>{c.nome}</td><td className={td + ' text-xs'}>{c.documento}</td><td className={td}>{c.segmento}</td><td className={td}>{c.tipoRegistro ?? '—'}</td><td className={td}>{c.cidade}</td><td className={td + ' tabular-nums'}>{c.codTotvs ?? <Tag cor="red">sem código</Tag>}</td></tr>))}</tbody></Tabela>}
      </Card>

      <Modal aberto={!!form} onClose={() => setForm(null)} titulo={form === 'captacao' ? 'Nova captação · Salesforce (simulado)' : form === 'oportunidade' ? 'Oportunidade de peças/serviço ganha' : 'Nova ocorrência'}
        rodape={<><Btn variante="secundario" onClick={() => setForm(null)}>Cancelar</Btn><Btn onClick={salvar}>Salvar no Salesforce simulado</Btn></>}>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2"><Campo rotulo="Responsável (vendedor / proprietário)"><select className={inputCls} value={f.resp} onChange={e => setF({ ...f, resp: e.target.value, tipo: ds.profissionais.find(x => x.id === e.target.value)?.modulo === 'PV' ? 'consumo_extra' : 'transferencia' })}>{resp.map(p => <option key={p.id} value={p.id}>{p.nome} · mat. {p.matricula} · {p.modulo === 'COM' ? 'Comercial' : 'Pós-Vendas'}</option>)}</select></Campo></div>
          <div className="col-span-2 flex gap-2 text-xs"><Segmentado opcoes={[{ v: 'nova', t: 'Novo cliente' }, { v: 'exist', t: 'Cliente existente' }]} valor={f.novaConta ? 'nova' : 'exist'} onChange={v => setF({ ...f, novaConta: v === 'nova' })} /></div>
          {f.novaConta ? <>
            <div className="col-span-2"><Campo rotulo="Nome do cliente (fictício)"><input className={inputCls} value={f.nome} onChange={e => setF({ ...f, nome: e.target.value })} placeholder="Ex.: Restaurante Demonstração Ltda" /></Campo></div>
            <Campo rotulo="Segmento"><select className={inputCls} value={f.segmento} onChange={e => setF({ ...f, segmento: e.target.value })}><option>Empresa</option><option>Condomínio</option><option>Pessoa Física</option></select></Campo>
            <Campo rotulo="Endereço de entrega"><input className={inputCls} value={f.endereco} onChange={e => setF({ ...f, endereco: e.target.value })} /></Campo>
          </> : <div className="col-span-2"><Campo rotulo="Cliente"><select className={inputCls} value={f.contaId} onChange={e => setF({ ...f, contaId: e.target.value })}><option value="">Selecione</option>{ds.contas.filter(c => c.baseId === ds.profissionais.find(x => x.id === f.resp)?.baseId).slice(-80).reverse().map(c => <option key={c.id} value={c.id}>{c.nome} · {c.segmento}</option>)}</select></Campo></div>}
          {form === 'captacao' && <>
            <Campo rotulo="Equipamento"><select className={inputCls} value={f.recipiente} onChange={e => setF({ ...f, recipiente: e.target.value })}>{Object.keys(st.versoes[st.versoes.length - 1].params.recipientes).map(r => <option key={r}>{r}</option>)}</select></Campo>
            <Campo rotulo="Quantidade"><input type="number" min={1} className={inputCls} value={f.qtd} onChange={e => setF({ ...f, qtd: e.target.value })} /></Campo>
            <Campo rotulo="Consumo mensal (kg)"><input type="number" className={inputCls} value={f.consumo} onChange={e => setF({ ...f, consumo: e.target.value })} /></Campo>
            <Campo rotulo="Contrato (meses)"><input type="number" min={1} max={360} className={inputCls} value={f.meses} onChange={e => setF({ ...f, meses: e.target.value })} /></Campo>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.assinado} onChange={e => setF({ ...f, assinado: e.target.checked })} />Contrato assinado</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.comNF} onChange={e => setF({ ...f, comNF: e.target.checked })} />Nota fiscal emitida</label>
            <label className="flex items-center gap-2 text-sm col-span-2"><input type="checkbox" checked={f.nova} onChange={e => setF({ ...f, nova: e.target.checked })} />Nova captação (desmarque para "outra linha" no mesmo endereço)</label>
            <label className="flex items-center gap-2 text-sm col-span-2"><input type="checkbox" checked={f.abrirOS} onChange={e => setF({ ...f, abrirOS: e.target.checked })} />Abrir a OS de instalação no TOTVS (fica aberta até a equipe concluir)</label>
            <div className="col-span-2 text-xs text-slate-500 bg-slate-50 rounded-lg p-2.5">A comissão só é calculada quando a OS de instalação for concluída no TOTVS (simulado), como na regra real.</div>
          </>}
          {form === 'oportunidade' && <>
            <div className="col-span-2"><Campo rotulo="Descrição"><input className={inputCls} value={f.descricao} onChange={e => setF({ ...f, descricao: e.target.value })} /></Campo></div>
            <Campo rotulo="Valor (R$)"><input type="number" className={inputCls} value={f.valor} onChange={e => setF({ ...f, valor: e.target.value })} /></Campo>
            <Campo rotulo="Desconto (%)"><input type="number" className={inputCls} value={f.desconto} onChange={e => setF({ ...f, desconto: e.target.value })} /></Campo>
            <Campo rotulo="Parcelas"><input type="number" min={1} className={inputCls} value={f.parcelas} onChange={e => setF({ ...f, parcelas: e.target.value })} /></Campo>
            <label className="flex items-center gap-2 text-sm self-end pb-2"><input type="checkbox" checked={f.criarOSServico} onChange={e => setF({ ...f, criarOSServico: e.target.checked })} />Gerar OS no TOTVS</label>
            <label className="flex items-center gap-2 text-sm col-span-2"><input type="checkbox" checked={f.concluir} onChange={e => setF({ ...f, concluir: e.target.checked })} />OS já concluída</label>
          </>}
          {form === 'ocorrencia' && <>
            <div className="col-span-2"><Campo rotulo="Tipo"><select className={inputCls} value={f.tipo} onChange={e => setF({ ...f, tipo: e.target.value })}>{TIPOS_OC.filter(t => t.mod === (ehPV ? 'PV' : 'COM')).map(t => <option key={t.v} value={t.v}>{t.t}</option>)}</select></Campo></div>
            {f.tipo === 'transferencia' ? <>
              <Campo rotulo="Equipamento"><select className={inputCls} value={f.recipiente} onChange={e => setF({ ...f, recipiente: e.target.value })}>{Object.keys(st.versoes[st.versoes.length - 1].params.recipientes).map(r => <option key={r}>{r}</option>)}</select></Campo>
              <Campo rotulo="Quantidade"><input type="number" className={inputCls} value={f.qtd} onChange={e => setF({ ...f, qtd: e.target.value })} /></Campo>
            </> : f.tipo === 'comodato' ? <Campo rotulo="Valor do comodato (R$)"><input type="number" className={inputCls} value={f.valorComodato} onChange={e => setF({ ...f, valorComodato: e.target.value })} /></Campo> : <>
              <Campo rotulo="Base (kg)"><input type="number" className={inputCls} value={f.baseKg} onChange={e => setF({ ...f, baseKg: e.target.value })} /></Campo>
              <Campo rotulo="Preço/kg (R$)"><input type="number" step="0.0001" className={inputCls} value={f.precoKg} onChange={e => setF({ ...f, precoKg: e.target.value })} /></Campo>
            </>}
            <label className="flex items-center gap-2 text-sm col-span-2"><input type="checkbox" checked={f.concluir} onChange={e => setF({ ...f, concluir: e.target.checked })} />Ocorrência concluída / aprovada hoje</label>
          </>}
        </div>
      </Modal>
    </div>
  );
}

export function SimTotvs() {
  const { st, user, escopo, concluirOS, toggleRepresentante } = useApp();
  const ds = st.ds;
  const [aba, setAba] = useState<'os' | 'rep' | 'acordos' | 'fat'>('os');
  const [q, setQ] = useState('');
  const [so, setSo] = useState<'todas' | 'abertas'>('abertas');
  const visRep = (cod: string) => { const p = ds.profissionais.find(x => x.codTotvs === cod); return escopo.tudo || (p && escopo.profIds.has(p.id)); };
  const nomeCli = (cod: string) => ds.contas.find(c => c.codTotvs === cod)?.nome ?? '—';
  const oss = ds.os.filter(o => visRep(o.codRepres) && (so === 'todas' || !o.dtConclusao) && (!q || o.nr.includes(q) || nomeCli(o.codCliente).toLowerCase().includes(q.toLowerCase()) || ds.profissionais.find(p => p.codTotvs === o.codRepres)?.nome.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => (b.dtConclusao ?? '9999').localeCompare(a.dtConclusao ?? '9999') || b.nr.localeCompare(a.nr));
  const cab = 'text-left text-[10px] font-bold uppercase tracking-wider text-teal-900 px-2.5 py-2 bg-teal-50 border-b border-teal-100 whitespace-nowrap';
  const cel = 'px-2.5 py-2 border-b border-slate-100 whitespace-nowrap text-[13px]';
  return (
    <div>
      <div className="rounded-2xl bg-gradient-to-r from-teal-700 to-teal-600 text-white px-5 py-4 mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3"><Database size={28} /><div><div className="text-lg font-semibold">TOTVS Datasul · ambiente simulado</div><div className="text-xs text-teal-100">Representa o ERP: ordens de serviço (ESOS0301), acordos (ESOS0306), representantes (ESCD0114) e faturamento. Não é o TOTVS real.</div></div></div>
        <Tag cor="amber">SIMULAÇÃO</Tag>
      </div>
      <div className="flex flex-wrap gap-2 mb-3 items-center">
        <Segmentado opcoes={[{ v: 'os', t: 'ESOS0301 · Ordens de serviço' }, { v: 'acordos', t: 'ESOS0306 · Acordos' }, { v: 'rep', t: 'ESCD0114 · Representantes' }, { v: 'fat', t: 'Faturamento GLP' }]} valor={aba} onChange={setAba} />
        {aba === 'os' && <><Segmentado opcoes={[{ v: 'abertas', t: 'Abertas' }, { v: 'todas', t: 'Todas' }]} valor={so} onChange={setSo} /><input className={inputBase + ' w-full sm:w-64'} placeholder="Nº OS, cliente ou representante" value={q} onChange={e => setQ(e.target.value)} /></>}
      </div>
      <Card pad={false} className="border-teal-100">
        {aba === 'os' && <><Tabela><thead><tr>{['Nr Ordem', 'Cód. cliente', 'Cliente', 'Motivo', 'Descrição do item', 'Qt remessa', 'Representante', 'Situação', 'Dt conclusão serviço', ''].map(h => <th key={h} className={cab}>{h}</th>)}</tr></thead>
          <tbody>{oss.slice(0, 200).map(o => (
            <tr key={o.nr} className={cx(!o.sync && 'bg-amber-50/60', 'hover:bg-teal-50/30')}>
              <td className={cel + ' font-mono'}>{o.nr}</td><td className={cel + ' font-mono'}>{o.codCliente}</td><td className={cel + ' max-w-[200px] truncate'}>{nomeCli(o.codCliente)}</td><td className={cel}>{o.motivo}{o.motivo === 46 ? ' · nova instalação' : [1, 2, 3, 29, 45].includes(o.motivo) ? ' · central' : ' · serviço'}</td>
              <td className={cel}>{o.item}</td><td className={cel + ' text-right'}>{o.qt}</td><td className={cel}>{o.codRepres} · {ds.profissionais.find(p => p.codTotvs === o.codRepres)?.nome ?? <span className="text-red-600">não cadastrado</span>}</td>
              <td className={cel}>{o.dtConclusao ? <Tag cor="green">{o.situacao}</Tag> : <Tag cor="amber">Aberta</Tag>}</td><td className={cel + ' tabular-nums'}>{dataBR(o.dtConclusao)}</td>
              <td className={cel}>{!o.dtConclusao && user?.cargo !== 'presidente' && <Btn tam="sm" onClick={() => concluirOS(o.nr)}><CheckCircle2 size={13} />Concluir hoje</Btn>}</td>
            </tr>))}</tbody></Tabela>{oss.length === 0 && <div className="p-6 text-sm text-slate-500 text-center">Nenhuma OS {so === 'abertas' ? 'aberta' : ''} no seu escopo.</div>}</>}
        {aba === 'acordos' && <Tabela><thead><tr>{['Acordo', 'Cliente', 'Situação', 'Data conclusão', 'Valor serviço', 'Representante'].map(h => <th key={h} className={cab}>{h}</th>)}</tr></thead>
          <tbody>{ds.oportunidades.filter(o => ds.contas.find(c => c.id === o.contaId)?.segmento === 'Condomínio' && visRep(ds.profissionais.find(p => p.codSF === o.ownerSF)?.codTotvs ?? '')).slice(-120).reverse().map(o => { const os = ds.os.find(x => x.nr === o.osRef); return (
            <tr key={o.id}><td className={cel + ' font-mono'}>{o.proposta.replace('PROP', 'AC')}</td><td className={cel}>{ds.contas.find(c => c.id === o.contaId)?.nome}</td><td className={cel}>{os?.dtConclusao ? 'Atendida' : 'Pendente'}</td><td className={cel}>{dataBR(os?.dtConclusao)}</td><td className={cel + ' text-right tabular-nums'}>{brl(o.valor)}</td><td className={cel}>{ds.profissionais.find(p => p.codSF === o.ownerSF)?.codTotvs}</td></tr>); })}</tbody></Tabela>}
        {aba === 'rep' && <Tabela><thead><tr>{['Cod Repres', 'Nome', 'Departamento', 'Supervisor', 'Ativo', ''].map(h => <th key={h} className={cab}>{h}</th>)}</tr></thead>
          <tbody>{ds.representantes.filter(r => visRep(r.cod)).map(r => (
            <tr key={r.cod}><td className={cel + ' font-mono'}>{r.cod}</td><td className={cel}>{r.nome}</td><td className={cel}>{r.departamento}</td><td className={cel}>{r.supervisorCod ?? '—'}</td><td className={cel}>{r.ativo ? <Tag cor="green">Sim</Tag> : <Tag cor="red">Não</Tag>}</td>
              <td className={cel}>{user?.cargo === 'admin' && <Btn tam="sm" variante="secundario" onClick={() => toggleRepresentante(r.cod)}>{r.ativo ? 'Inativar' : 'Ativar'}</Btn>}</td></tr>))}</tbody></Tabela>}
        {aba === 'fat' && <Tabela><thead><tr>{['Representante', 'Competência', 'Kg faturado', 'Valor', 'Custo', 'Lucro bruto'].map(h => <th key={h} className={cab}>{h}</th>)}</tr></thead>
          <tbody>{ds.faturamento.filter(f => visRep(f.codRepres)).slice(-64).reverse().map(f => (
            <tr key={f.codRepres + f.mes}><td className={cel}>{f.codRepres} · {ds.profissionais.find(p => p.codTotvs === f.codRepres)?.nome}</td><td className={cel}>{nomeComp(f.mes)}</td><td className={cel + ' text-right tabular-nums'}>{num(f.kg)}</td><td className={cel + ' text-right tabular-nums'}>{brl(f.valor)}</td><td className={cel + ' text-right tabular-nums'}>{brl(f.custo)}</td><td className={cel + ' text-right tabular-nums font-medium'}>{brl(f.valor - f.custo)}</td></tr>))}</tbody></Tabela>}
      </Card>
    </div>
  );
}

async function sha256(texto: string) {
  try {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  } catch {
    let h = 2166136261; for (let i = 0; i < texto.length; i++) { h ^= texto.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16).padStart(8, '0');
  }
}

/** Fotos das cargas (especificação §3.2): cada leitura guardada com data/hora e impressão digital (hash);
 *  permite refazer o cálculo de um mês com os dados exatamente como estavam naquele dia e comparar com o atual. */
export function FotosDasCargas() {
  const { fotos, datasetDaFoto, versaoDe, comps, comp, periodo, user, toast } = useApp();
  const [sel, setSel] = useState<Foto | null>(null);
  const [mes, setMes] = useState(comp);
  const [res, setRes] = useState<null | { foto: Foto; hash: string; integra: boolean | null; linhas: { nome: string; antes: number; agora: number }[]; registros: number }>(null);
  const [rodando, setRodando] = useState(false);
  const [hashes, setHashes] = useState<Record<string, string>>({});
  useEffect(() => { setRes(null); }, [sel, mes]);
  const recalcular = async () => {
    if (!sel) return;
    setRodando(true);
    try {
      const { ds, texto } = await datasetDaFoto(sel);
      const hash = await sha256(texto);
      setHashes(h => ({ ...h, [sel.id]: hash }));
      const ate = comps.filter(c => c <= mes);
      const antigo = calcularPeriodo(ds, versaoDe, ate)[mes];
      const atual = periodo[mes];
      const ids = [...new Set([...antigo.resultados, ...atual.resultados].map(x => x.profId))];
      const nome = (id: string) => ds.profissionais.find(p => p.id === id)?.nome ?? id;
      const linhas = ids.map(id => ({ nome: nome(id), antes: antigo.resultados.find(x => x.profId === id)?.total ?? 0, agora: atual.resultados.find(x => x.profId === id)?.total ?? 0 }))
        .sort((a, b) => Math.abs(b.agora - b.antes) - Math.abs(a.agora - a.antes) || b.agora - a.agora);
      const registros = ['contas', 'captacoes', 'oportunidades', 'ocorrencias', 'os', 'acordos'].reduce((s, k) => s + (((ds as any)[k] as unknown[] | undefined)?.length ?? 0), 0);
      setRes({ foto: sel, hash, integra: sel.hash ? sel.hash === hash : null, linhas, registros });
    } catch (e: any) { toast(`Não foi possível abrir a foto: ${e?.message ?? e}`, 'erro'); }
    setRodando(false);
  };
  const exportar = () => res && gerarExcel(`Comparacao com a carga de ${res.foto.data.slice(0, 10)}.xlsx`, [{
    nome: 'Comparação', titulo: `Recálculo de ${nomeComp(mes, true)} com a carga de ${dataHoraBR(res.foto.data)}`,
    subtitulo: `Impressão digital (SHA-256): ${res.hash}${res.integra === true ? ' · íntegra' : ''}`,
    colunas: [{ h: 'Profissional', w: 30 }, { h: 'Com a carga escolhida', tipo: 'brl', w: 20, total: true }, { h: 'Com os dados atuais', tipo: 'brl', w: 20, total: true }, { h: 'Diferença', tipo: 'brl', w: 16, total: true }],
    linhas: res.linhas.map(l => [l.nome, l.antes, l.agora, l.agora - l.antes]),
    nota: 'O recálculo usa as mesmas regras vigentes no mês. Diferenças vêm de dados alterados nos sistemas de origem depois daquela carga.',
  }], { geradoPor: user?.nome ?? '', periodo: nomeComp(mes, true), rotulo: 'AUDITORIA DE CARGA' });
  const totAntes = res?.linhas.reduce((s, l) => s + l.antes, 0) ?? 0, totAgora = res?.linhas.reduce((s, l) => s + l.agora, 0) ?? 0;
  const mudou = res?.linhas.filter(l => Math.abs(l.agora - l.antes) >= 0.01) ?? [];
  return (
    <Card className="mt-4">
      <div className="flex items-center gap-2 font-semibold text-slate-800"><Camera size={18} className="text-cg" />Fotos das cargas</div>
      <div className="text-sm text-slate-500 mt-1 mb-3">Cada leitura dos dados fica guardada como estava, com data, hora e impressão digital. Escolha uma e refaça o cálculo de um mês para comparar com os dados de hoje (contestação, auditoria).</div>
      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] gap-4">
        <div className="max-h-80 overflow-auto rounded-lg border border-slate-200 divide-y divide-slate-100">
          {fotos.length === 0 && <div className="p-3 text-sm text-slate-500">Nenhuma carga registrada ainda.</div>}
          {fotos.slice(0, 40).map(f => (
            <button key={f.id} onClick={() => setSel(f)} className={cx('w-full text-left px-3 py-2 text-sm flex items-center gap-3 hover:bg-slate-50', sel?.id === f.id && 'bg-cg-50')}>
              <Camera size={14} className="text-slate-400 shrink-0" />
              <div className="flex-1 min-w-0"><div className="font-medium text-slate-800">{dataHoraBR(f.data)}</div><div className="text-xs text-slate-500">{f.origem}{f.registros ? ` · ${num(f.registros)} registros` : ''}</div></div>
              <span className="font-mono text-[11px] text-slate-400">{(f.hash ?? hashes[f.id])?.slice(0, 10) ?? '—'}</span>
            </button>
          ))}
        </div>
        <div>
          {!sel ? <div className="text-sm text-slate-500 rounded-lg bg-slate-50 p-4">Escolha uma carga na lista.</div> : <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm">Recalcular</span>
              <select value={mes} onChange={e => setMes(e.target.value)} className={inputBase + ' w-full sm:w-44 min-w-0'}>{[...comps].reverse().map(c => <option key={c} value={c}>{nomeComp(c, true)}</option>)}</select>
              <span className="text-sm">com a carga de <b>{dataHoraBR(sel.data)}</b></span>
              <Btn tam="sm" onClick={recalcular} disabled={rodando}><RefreshCw size={14} className={rodando ? 'animate-spin' : ''} />{rodando ? 'Calculando…' : 'Recalcular'}</Btn>
            </div>
            {res && <div className="mt-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className={cx('inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium', res.integra === false ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700')}><ShieldCheck size={13} />{res.integra === false ? 'Impressão digital não confere: carga alterada' : 'Carga íntegra'}</span>
                <span className="font-mono text-slate-500 break-all">{res.hash}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 mt-3 text-sm">
                <div className="rounded-lg bg-slate-50 p-2"><div className="text-xs text-slate-500">Com a carga</div><b className="tabular-nums">{brl(totAntes)}</b></div>
                <div className="rounded-lg bg-slate-50 p-2"><div className="text-xs text-slate-500">Com os dados de hoje</div><b className="tabular-nums">{brl(totAgora)}</b></div>
                <div className={cx('rounded-lg p-2', Math.abs(totAgora - totAntes) >= 0.01 ? 'bg-amber-50' : 'bg-emerald-50')}><div className="text-xs text-slate-500">Diferença</div><b className="tabular-nums">{brl(totAgora - totAntes)}</b></div>
              </div>
              <div className="text-xs text-slate-500 mt-2">{mudou.length ? `${mudou.length} profissional(is) com valor diferente.` : 'Nenhuma diferença: o mês continua igual ao calculado com esta carga.'} {num(res.registros)} registros na carga.</div>
              {mudou.length > 0 && <div className="mt-2 max-h-48 overflow-auto"><Tabela><thead><tr><th className={th}>Profissional</th><th className={th + ' text-right'}>Com a carga</th><th className={th + ' text-right'}>Hoje</th><th className={th + ' text-right'}>Diferença</th></tr></thead>
                <tbody>{mudou.map(l => <tr key={l.nome}><td className={td}>{l.nome}</td><td className={tdNum}>{brl(l.antes)}</td><td className={tdNum}>{brl(l.agora)}</td><td className={tdNum + (l.agora - l.antes >= 0 ? ' text-emerald-700' : ' text-red-600')}>{brl(l.agora - l.antes)}</td></tr>)}</tbody></Tabela></div>}
              <Btn className="mt-3" variante="secundario" tam="sm" onClick={exportar}><Download size={14} />Exportar comparação (Excel)</Btn>
            </div>}
          </>}
        </div>
      </div>
    </Card>
  );
}

/** Importação manual (contingência e meses antigos): CSV ou Excel no formato do contrato de dados. */
export function ImportarArquivo() {
  const { importar, toast } = useApp();
  const [tipo, setTipo] = useState(IMPORTACOES[0].id);
  const [arq, setArq] = useState<File | null>(null);
  const [res, setRes] = useState<ResultadoLeitura | null>(null);
  const def = IMPORTACOES.find(d => d.id === tipo)!;
  const ler = async (f: File | null) => {
    setArq(f); setRes(null);
    if (!f) return;
    try { setRes(await lerArquivo(f, def)); } catch (e: any) { toast(`Não foi possível ler o arquivo: ${e?.message ?? e}`, 'erro'); }
  };
  const baixarModelo = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([modeloCSV(def)], { type: 'text/csv;charset=utf-8' }));
    a.download = `modelo - ${def.nome.split(' (')[0]}.csv`; a.click();
  };
  return (
    <Card className="mt-4">
      <div className="flex items-center gap-2 font-semibold text-slate-800"><Upload size={18} className="text-cg" />Importar arquivo (contingência)</div>
      <div className="text-sm text-slate-500 mt-1 mb-3">Se a ligação automática falhar, ou para carregar meses antigos: envie o relatório em CSV ou Excel. A plataforma confere as colunas, avisa o que falta e recalcula tudo.</div>
      <div className="flex flex-wrap items-center gap-2">
        <select value={tipo} onChange={e => { setTipo(e.target.value as any); setArq(null); setRes(null); }} className={inputBase + ' w-full sm:w-72 min-w-0'}>{IMPORTACOES.map(d => <option key={d.id} value={d.id}>{d.nome} · {d.origem}</option>)}</select>
        <label className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"><Upload size={14} />{arq ? arq.name : 'Escolher arquivo'}<input type="file" accept=".csv,.xlsx" className="hidden" onChange={e => ler(e.target.files?.[0] ?? null)} /></label>
        <Btn variante="secundario" tam="sm" onClick={baixarModelo}><Download size={14} />Baixar modelo</Btn>
      </div>
      <div className="text-xs text-slate-500 mt-2">Colunas obrigatórias: <span className="font-mono">{def.obrigatorias.join(', ')}</span></div>
      {res && <div className="mt-3 text-sm">
        {!res.ok && res.faltando.length > 0 && <div className="rounded-lg bg-red-50 text-red-800 px-3 py-2">Faltam colunas: <b>{res.faltando.join(', ')}</b>. Baixe o modelo para ver o formato.</div>}
        {res.ok && <div className="rounded-lg bg-emerald-50 text-emerald-800 px-3 py-2 flex flex-wrap items-center gap-3">
          <span><b>{num(res.registros.length)}</b> registro(s) prontos para importar{res.erros.length ? `; ${res.erros.length} linha(s) com problema` : ''}.</span>
          {res.registros.length > 0 && <Btn tam="sm" onClick={() => { importar(def.campo as string, def.chave, def.nome, arq?.name ?? '', res.registros); toast(`${res.registros.length} registro(s) importado(s): cálculos atualizados`); setArq(null); setRes(null); }}><CheckCircle2 size={14} />Importar</Btn>}
        </div>}
        {res.erros.length > 0 && <div className="mt-2 max-h-28 overflow-auto text-xs text-amber-800 bg-amber-50 rounded-lg px-3 py-2">{res.erros.slice(0, 50).map(e => <div key={e}>{e}</div>)}</div>}
      </div>}
    </Card>
  );
}
