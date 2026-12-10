// Carga automática Datasul -> schema entrada. Uso (na pasta server):
//   node etl/index.mjs --fonte odbc [--mes 2026-10] [--simular]
//   node etl/index.mjs --fonte arquivo --pasta ./amostra --simular
// --simular: converte e mostra o resumo e os avisos, sem gravar no banco.
// Agende (Agendador de Tarefas / cron) para rodar a cada hora (cadastros) e a cada 15 min no fechamento (vendas).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CADASTROS, consultaVendasRevenda, consultaRep2, consultaOS, consultaItensOS, consultaDescItens, consultaRepCliente, consultaAcordos } from './consultas.mjs';
import { transformarCadastros, transformarVendasRevenda, transformarOS } from './transformar.mjs';
import { fonteArquivo, fonteOdbc } from './fontes.mjs';
import { gravar, limpezaVendasRevenda } from './carregar.mjs';
import { lerListaRhArquivo } from './rh.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const arg = n => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? null : (process.argv[i + 1]?.startsWith('--') || i + 1 >= process.argv.length ? true : process.argv[i + 1]); };

export async function executar({ fonte, mes, simular, cfg, rh = null, soVendas = false }) {
  const avisos = []; const tabelas = {};
  if (!soVendas) {
    const dados = {};
    for (const [nome, q] of Object.entries(CADASTROS)) dados[nome] = await fonte.consultar({ ...q, nome });
    if (rh) avisos.push(...rh.avisos);
    const cad = transformarCadastros(dados, cfg, new Date(), rh);
    Object.assign(tabelas, cad.tabelas); avisos.push(...cad.avisos);
  }

  const limpezas = [];
  const estabs = cfg.revenda?.estabelecimentos ?? [];
  if (mes && estabs.length) {
    const q = consultaVendasRevenda(estabs, mes);
    const linhas = await fonte.consultar({ ...q, nome: 'vendasRevenda' });
    // Representante 2 de cada cliente (em lotes de 500 códigos)
    const rep2 = new Map();
    const clientes = [...new Set(linhas.map(l => String(l['cod-emitente'] ?? '')).filter(Boolean))];
    for (let i = 0; i < clientes.length; i += 500) {
      const q2 = consultaRep2(clientes.slice(i, i + 500)); if (!q2) continue;
      for (const r of await fonte.consultar({ ...q2, nome: 'rep2' })) {
        const c = String(r['cod-repres-capta'] ?? '').trim();
        if (c && c !== '0') rep2.set(String(r['cod-emitente']), c);
      }
    }
    const v = transformarVendasRevenda(linhas, rep2);
    Object.assign(tabelas, v.tabelas); avisos.push(...v.avisos);
    limpezas.push(limpezaVendasRevenda([mes], estabs));
  }
  // Ordens de serviço (ESOS0301) e acordos (ESOS0306) concluídos no mês, nas bases da plataforma
  const estabsOS = cfg.posVendas?.estabelecimentos?.length ? cfg.posVendas.estabelecimentos : (tabelas.bases ?? []).map(b => b.id);
  if (mes && estabsOS.length && cfg.posVendas?.ligado !== false) {
    const emLotes = async (lista, montar, nome) => {
      const out = [];
      for (let i = 0; i < lista.length; i += 500) { const q = montar(lista.slice(i, i + 500)); if (q) out.push(...((await fonte.consultar({ ...q, nome })) ?? [])); }
      return out;
    };
    const os = (await fonte.consultar({ ...consultaOS(estabsOS, mes), nome: 'os' })) ?? [];
    const itens = await emLotes(os.map(o => o['nr-ordem-servico']), consultaItensOS, 'itensOS');
    const descricoes = new Map((await emLotes(itens.map(i => i['it-codigo']), consultaDescItens, 'descItens')).map(r => [String(r['it-codigo']).trim().toUpperCase(), r['desc-item']]));
    const repCliente = new Map((await emLotes(os.map(o => o['cod-emitente']), consultaRepCliente, 'repCliente')).map(r => [String(r['cod-emitente']).trim(), String(r['cod-rep'] ?? '').trim()]));
    const acordos = await emLotes(os.map(o => o['nr-acordo-comercial']).filter(n => Number(n) > 0), consultaAcordos, 'acordos');
    const t = transformarOS({ os, itens, descricoes, repCliente, acordos });
    Object.assign(tabelas, t.tabelas); avisos.push(...t.avisos);
  }
  const resumo = Object.fromEntries(Object.entries(tabelas).map(([k, v]) => [k, v.length]));
  if (simular) return { resumo, avisos, gravado: false };
  const gravados = await gravar(tabelas, { tipo: (process.env.DB_TIPO || 'postgres').toLowerCase(), url: process.env.DB_URL, limpezas });
  return { resumo: gravados, avisos, gravado: true };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const cfg = JSON.parse(fs.readFileSync(path.join(AQUI, 'config.json'), 'utf8'));
  const tipo = arg('fonte') || 'odbc';
  const fonte = tipo === 'arquivo' ? fonteArquivo(path.resolve(arg('pasta') || '.')) : fonteOdbc();
  const mes = arg('mes') === true ? null : arg('mes');
  const arqRh = arg('rh');
  const rhP = typeof arqRh === 'string' ? lerListaRhArquivo(path.resolve(arqRh)) : Promise.resolve(null);
  rhP.then(rh => {
  if (!rh) console.log('AVISO: sem --rh, todos os representantes do Datasul entram como ATIVOS e sem e-mail pessoal.');
  return executar({ fonte, mes, simular: !!arg('simular'), cfg, rh }).then(r => {
    console.log(r.gravado ? 'Gravado:' : 'Simulação (nada foi gravado):', r.resumo);
    for (const a of r.avisos) console.log('AVISO:', a);
  }); }).catch(e => { console.error('Falhou:', e.message); process.exit(1); });
}
