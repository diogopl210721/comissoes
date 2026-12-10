import { AppProvider, useApp } from './store';
import Layout, { useMenu, Avisos } from './ui/Layout';
import Login from './pages/Login';
import Painel, { ModoTV } from './pages/Painel';
import Vendas from './pages/Vendas';
import { Comercial, PosVendas } from './pages/Fechamentos';
import { Profissionais, Ficha } from './pages/Pessoas';
import { Comissoes, Aprovacoes, Excecoes, Gratificacao, Relatorios } from './pages/Controle';
import { Integracoes, SimSalesforce, SimTotvs } from './pages/Fontes';
import { Comparativo, Administracao } from './pages/Gestao';
import Revenda from './pages/Revenda';
import Licitacao from './pages/Licitacao';
import Completar from './pages/Completar';
import { Card } from './ui/ui';

function Rotas() {
  const { user, rota: rotaQ, toasts } = useApp();
  const menu = useMenu();
  if (!user) return <Login />;
  const [rota0, param] = rotaQ.split('/');
  // Quem não tem a tela Início (só Revenda ou Licitações) cai direto na própria comissão.
  const rota = rota0 === 'painel' && !menu.some(m => m.id === 'painel') && menu[0] ? menu[0].id : rota0;
  const permitido = rota === 'ficha' || menu.some(m => m.id === rota);
  let pagina: JSX.Element;
  if (!permitido) pagina = <Card>Esta área não faz parte do seu perfil de acesso.</Card>;
  else switch (rota) {
    case 'tv': return <><ModoTV /><Avisos toasts={toasts} /></>;
    case 'vendas': pagina = <Vendas />; break;
    case 'comercial': pagina = <Comercial />; break;
    case 'posvendas': pagina = <PosVendas />; break;
    case 'revenda': pagina = <Revenda />; break;
    case 'licitacao': pagina = <Licitacao />; break;
    case 'completar': pagina = <Completar />; break;
    case 'profissionais': pagina = <Profissionais />; break;
    case 'ficha': pagina = <Ficha id={param} key={param} />; break;
    case 'comissoes': pagina = <Comissoes />; break;
    case 'gratificacao': pagina = <Gratificacao />; break;
    case 'aprovacoes': pagina = <Aprovacoes />; break;
    case 'excecoes': pagina = <Excecoes />; break;
    case 'integracoes': pagina = <Integracoes />; break;
    case 'sim-salesforce': pagina = <SimSalesforce />; break;
    case 'sim-totvs': pagina = <SimTotvs />; break;
    case 'comparativo': pagina = <Comparativo />; break;
    case 'relatorios': pagina = <Relatorios />; break;
    case 'administracao': pagina = <Administracao />; break;
    default: pagina = <Painel />;
  }
  return <Layout>{pagina}</Layout>;
}

export default function App() {
  return <AppProvider><Rotas /></AppProvider>;
}
