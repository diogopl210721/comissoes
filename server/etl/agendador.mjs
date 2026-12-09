// Carga automática dentro do servidor: a TI só preenche as variáveis e liga o serviço.
//   ETL_AUTOMATICO=1                      liga o agendador
//   ETL_INTERVALO_MINUTOS=60              de quanto em quanto tempo lê o Datasul (cadastros + vendas da Revenda)
//   DATASUL_ODBC_MGCAD / _EMS2ESP / _EMS2MOV   conexões ODBC só de leitura (ver etl/LEIA-ME.md)
//   ETL_LISTA_RH=/caminho/quadro-rh.xlsx  (opcional) Quadro RH da folha ou lista do RH em CSV: ativos, matrícula, e-mail
//   ETL_PASTA_LICITACAO=/caminho/pasta    (opcional) pasta onde a área deixa a planilha mensal de Licitações (.xlsx)
// O mês corrente é recarregado a cada rodada; nos dias 1 a 10 o mês anterior também (fechamento e NF atrasada).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { executar } from './index.mjs';
import { fonteOdbc } from './fontes.mjs';
import { lerListaRhArquivo } from './rh.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
export const situacaoEtl = { ligado: false, rodando: false, ultimaRodada: null, proximaRodada: null, resultado: null, erro: null, licitacao: [] };

const mesIso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
export function mesesParaRecarregar(hoje = new Date()) {
  const atual = mesIso(hoje);
  if (hoje.getDate() > 10) return [atual];
  const ant = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
  return [mesIso(ant), atual];
}

async function rodarLicitacao(pasta) {
  const { executar: carregarPlanilha } = await import('./licitacao.mjs');
  const feitos = [];
  for (const nome of fs.readdirSync(pasta).filter(n => /\.xlsx$/i.test(n) && !n.startsWith('~$'))) {
    const arq = path.join(pasta, nome);
    const st = fs.statSync(arq);
    const ja = situacaoEtl.licitacao.find(x => x.arquivo === nome && x.modificado === st.mtimeMs);
    if (ja) continue;
    try {
      const r = await carregarPlanilha({ arquivo: arq, simular: false });
      feitos.push({ arquivo: nome, modificado: st.mtimeMs, ok: true, competencia: r.competencia, contratos: r.resumo.licitacao_contratos, avisos: r.avisos });
    } catch (e) { feitos.push({ arquivo: nome, modificado: st.mtimeMs, ok: false, erro: String(e.message ?? e) }); }
  }
  situacaoEtl.licitacao = [...situacaoEtl.licitacao.filter(x => !feitos.some(f => f.arquivo === x.arquivo)), ...feitos];
  return feitos.length;
}

/** Liga o agendador. `aoTerminar` é chamado depois de cada carga (o servidor limpa o cache do dataset). */
export function iniciarAgendador({ aoTerminar = () => {}, env = process.env } = {}) {
  const ligado = ['1', 'sim', 'true'].includes(String(env.ETL_AUTOMATICO ?? '').toLowerCase());
  if (!ligado) return situacaoEtl;
  situacaoEtl.ligado = true;
  const minutos = Math.max(5, Number(env.ETL_INTERVALO_MINUTOS || 60));
  const temDatasul = ['MGCAD', 'EMS2ESP', 'EMS2MOV'].every(b => env[`DATASUL_ODBC_${b}`]);
  const rodada = async () => {
    if (situacaoEtl.rodando) return;
    situacaoEtl.rodando = true; situacaoEtl.erro = null;
    try {
      const cfg = JSON.parse(fs.readFileSync(env.ETL_CONFIG || path.join(AQUI, 'config.json'), 'utf8'));
      const rh = env.ETL_LISTA_RH ? await lerListaRhArquivo(env.ETL_LISTA_RH) : null;
      const resultados = [];
      if (temDatasul) {
        const meses = mesesParaRecarregar();
        for (const [i, mes] of meses.entries()) {
          // cadastros uma vez por rodada; vendas de cada mês
          const r = await executar({ fonte: fonteOdbc(env), mes, simular: false, cfg, rh, soVendas: i > 0 });
          resultados.push({ mes, gravado: r.resumo, avisos: r.avisos });
        }
      } else resultados.push({ aviso: 'Datasul não configurado (faltam DATASUL_ODBC_MGCAD, _EMS2ESP ou _EMS2MOV): só a pasta de Licitações é lida' });
      if (env.ETL_PASTA_LICITACAO) resultados.push({ licitacao: await rodarLicitacao(env.ETL_PASTA_LICITACAO) });
      situacaoEtl.resultado = resultados;
      aoTerminar();
    } catch (e) {
      situacaoEtl.erro = String(e.message ?? e);
      console.error('Carga automática falhou:', situacaoEtl.erro);
    } finally {
      situacaoEtl.rodando = false; situacaoEtl.ultimaRodada = new Date().toISOString();
      situacaoEtl.proximaRodada = new Date(Date.now() + minutos * 60e3).toISOString();
    }
  };
  setTimeout(rodada, 5000);
  setInterval(rodada, minutos * 60e3).unref();
  console.log(`Carga automática ligada: a cada ${minutos} min${temDatasul ? '' : ' (Datasul ainda não configurado)'}`);
  return situacaoEtl;
}
