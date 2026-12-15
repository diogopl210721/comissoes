import { urlImagem } from '../imagem';
import { useState } from 'react';
import { CONFIG, api } from '../config';
import { Lock, Mail, ChevronRight, Calculator, ShieldCheck, Activity, Building2 } from 'lucide-react';
import { useApp } from '../store';
import { Avatar, cx, inputCls } from '../ui/ui';
import logo_ from '../assets/logo-consigaz.png';
const logo = urlImagem(logo_);
import logoBranca_ from '../assets/logo-consigaz-branca.png';
const logoBranca = urlImagem(logoBranca_);
import type { Cargo } from '../engine/types';

const GRUPOS: { t: string; cargos: Cargo[]; filtro?: (m?: string) => boolean }[] = [
  { t: 'Diretoria', cargos: ['presidente', 'gg'] },
  { t: 'Gerentes regionais', cargos: ['regional'] },
  { t: 'Supervisores', cargos: ['supervisor'] },
  { t: 'Consultores comerciais', cargos: ['consultor'], filtro: m => m === 'COM' },
  { t: 'Consultores de Pós-Vendas', cargos: ['consultor'], filtro: m => m === 'PV' },
  { t: 'TI', cargos: ['admin'] },
];

export default function Login() {
  const { st, login } = useApp();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState(() => { try { return new URLSearchParams(location.search).get('erro') ?? ''; } catch { return ''; } });
  const ms = CONFIG.login === 'microsoft';
  const [comSenha, setComSenha] = useState(!ms);
  const simulacao = CONFIG.fonte === 'simulador';
  const entrar = async (e?: React.FormEvent) => { e?.preventDefault(); const r = await login(email, senha); setErro(r ?? ''); };

  return (
    <div className="min-h-screen grid lg:grid-cols-[1.05fr_1fr] bg-white">
      <div className="hidden lg:flex flex-col justify-between bg-gradient-to-br from-cg-800 via-cg to-cg-500 text-white p-12 relative overflow-hidden">
        <div className="absolute -right-24 -bottom-24 w-[28rem] h-[28rem] rounded-full bg-white/5" />
        <div className="absolute right-24 top-32 w-40 h-40 rounded-full bg-flame/20 blur-3xl" />
        <div className="relative">
          <img src={logoBranca} alt="Consigaz" className="h-9" />
          <div className="mt-3 text-xs font-semibold tracking-[0.22em] text-cg-100 uppercase">Comissões</div>
        </div>
        <div className="relative max-w-md">
          <h1 className="text-3xl xl:text-[34px] font-semibold leading-tight">Comissões calculadas sozinhas, com a conta aberta para quem quiser conferir.</h1>
          <p className="mt-4 text-cg-100">Os dados vêm do Salesforce e do TOTVS, o motor aplica as regras vigentes e cada valor mostra de onde veio.</p>
          <div className="mt-8 grid gap-3 text-sm">
            {[[Activity, 'Comissões do Comercial em tempo real'], [Calculator, 'Memória de cálculo em cada lançamento'], [ShieldCheck, 'Aprovação em três níveis e bloqueio de duplicidade']].map(([I, t], i) => (
              <div key={i} className="flex items-center gap-3"><span className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center"><I size={16} /></span>{t as string}</div>
            ))}
          </div>
        </div>
        <div className="relative text-xs text-cg-100">{simulacao ? 'Ambiente de simulação · dados fictícios · nenhuma conexão com servidores da Consigaz' : 'Consigaz Comissões'}</div>
      </div>

      <div className="flex flex-col">
        {CONFIG.faixa && <div className="bg-amber-400 text-amber-950 text-xs font-semibold text-center py-1">{simulacao ? 'AMBIENTE DE SIMULAÇÃO · dados 100% fictícios' : CONFIG.faixa}</div>}
        <div className="flex-1 overflow-y-auto px-5 sm:px-10 py-8 max-w-2xl w-full mx-auto">
          <img src={logo} alt="Consigaz" className="h-8 lg:hidden mb-6" />
          <h2 className="text-2xl font-semibold text-slate-900">Entrar</h2>
          <p className="text-sm text-slate-500 mt-1">{ms ? 'Use a mesma conta Microsoft do seu e-mail corporativo. Não precisa criar senha.' : 'Use o seu e-mail e a sua senha de acesso.'}</p>
          {ms && <button onClick={() => { location.href = api('/entrar/microsoft'); }} className="mt-6 w-full sm:w-auto inline-flex items-center justify-center gap-3 rounded-xl bg-crm text-white px-6 py-3.5 text-base font-semibold hover:bg-crm-700 shadow-lg shadow-cg/20">
            <Building2 size={20} />Entrar com a conta Microsoft da empresa<ChevronRight size={18} />
          </button>}
          {ms && !comSenha && <button onClick={() => setComSenha(true)} className="block mt-4 text-xs text-slate-400 hover:text-slate-600 underline">Entrar com e-mail e senha (contingência)</button>}
          {comSenha && <form noValidate onSubmit={entrar} className="mt-6 grid sm:grid-cols-[1fr_1fr_auto] gap-3 items-end">
            <label className="block"><span className="text-xs font-medium text-slate-600">E-mail</span>
              <div className="relative mt-1"><Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input className={inputCls + ' pl-9'} value={email} onChange={e => setEmail(e.target.value)} placeholder="nome@demo.test" autoComplete="username" type="email" inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} /></div>
            </label>
            <label className="block"><span className="text-xs font-medium text-slate-600">Senha</span>
              <div className="relative mt-1"><Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input id="senha" type="password" className={inputCls + ' pl-9'} value={senha} onChange={e => setSenha(e.target.value)} placeholder="••••••••" autoComplete="current-password" autoCapitalize="none" autoCorrect="off" spellCheck={false} /></div>
            </label>
            <button type="submit" className="h-[38px] rounded-lg bg-crm text-white px-5 text-sm font-medium hover:bg-crm-700">Entrar</button>
          </form>}
          {erro && <div className="mt-3 text-sm text-red-700 bg-red-50 rounded-lg px-3 py-2">{erro}</div>}

          <div className="mt-8 text-xs text-slate-400">{ms ? 'Cada pessoa entra com o próprio e-mail corporativo e vê só o que é seu.' : 'Acesso individual por e-mail e senha.'} Em caso de dúvida, procure o administrador da plataforma.</div>
        </div>
      </div>
    </div>
  );
}
