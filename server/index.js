// Servidor de referência · Consigaz Comissões
// Entrega o site (pasta do build) e a API que o site consome:
//   GET  /api/saude            situação do servidor e do banco
//   GET  /api/dataset          dados de entrada já no formato da plataforma
//   GET  /api/eventos?sala&desde   eventos (aprovações, regras, auditoria) a partir de um id
//   POST /api/eventos          grava um evento (exige sessão)
//   POST /api/login            login local (plataforma.usuarios) ou por cabeçalho do SSO
// Configuração por variáveis de ambiente: ver .env.exemplo
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { conectar, consultar, inserirEvento, tipoBanco } from './banco.js';
import { montarDataset } from './dataset.js';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const PORTA = Number(process.env.PORTA || 8080);
const SITE = path.resolve(process.env.PASTA_SITE || path.join(AQUI, '..', 'dist'));
const SEGREDO = process.env.SEGREDO_SESSAO || crypto.randomBytes(32).toString('hex');
const CAB_SSO = (process.env.CABECALHO_SSO || '').toLowerCase(); // ex.: x-ms-client-principal-name (IIS / App Service)
const CACHE_SEG = Number(process.env.CACHE_DATASET_SEGUNDOS || 60);
const RETENCAO = Number(process.env.RETENCAO_CARGAS || 400); // quantas fotos de carga guardar

const CONFIG_PADRAO = {
  fonte: 'api', apiUrl: './api', aoVivo: 'api', intervaloSegundos: 5, hoje: process.env.DATA_REFERENCIA || '',
  modulos: (process.env.MODULOS || 'COM').split(',').map(x => x.trim()).filter(Boolean),
  login: 'api', faixa: process.env.FAIXA || '',
};

// ---------- sessão (cookie assinado) ----------
const assinar = v => `${v}.${crypto.createHmac('sha256', SEGREDO).update(v).digest('base64url')}`;
const verificar = c => { if (!c) return null; const i = c.lastIndexOf('.'); const v = c.slice(0, i); return assinar(v) === c ? v : null; };
const cookie = req => Object.fromEntries((req.headers.cookie || '').split(';').map(x => x.trim().split('=').map(decodeURIComponent)).filter(x => x[0]));
const sessao = req => verificar(cookie(req).cgp_sessao);

// ---------- senha (scrypt) ----------
export function hashSenha(senha) {
  const sal = crypto.randomBytes(16).toString('hex');
  return `scrypt$${sal}$${crypto.scryptSync(senha, sal, 32).toString('hex')}`;
}
function conferirSenha(senha, hash) {
  const [alg, sal, h] = String(hash).split('$');
  if (alg !== 'scrypt') return false;
  const calc = crypto.scryptSync(senha, sal, 32);
  return crypto.timingSafeEqual(calc, Buffer.from(h, 'hex'));
}

// ---------- utilidades ----------
const json = (res, cod, obj, extra = {}) => { res.writeHead(cod, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra }); res.end(JSON.stringify(obj)); };
const corpo = req => new Promise((ok, erro) => { let t = ''; req.on('data', c => { t += c; if (t.length > 1e6) req.destroy(); }); req.on('end', () => { try { ok(t ? JSON.parse(t) : {}); } catch (e) { erro(e); } }); });
const TIPOS = { '.html': 'text/html; charset=utf-8', '.json': 'application/json; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

let cache = { em: 0, dados: null };
let ultimoHash = '';
async function dataset() {
  if (cache.dados && Date.now() - cache.em < CACHE_SEG * 1000) return cache.dados;
  const dados = await montarDataset();
  // Registra cada carga diferente com hash (staging imutável · especificação §3.2)
  const txt = JSON.stringify(dados);
  const hash = crypto.createHash('sha256').update(txt).digest('hex');
  if (hash !== ultimoHash) {
    ultimoHash = hash;
    const linhas = Object.values(dados).reduce((s, v) => s + (Array.isArray(v) ? v.length : 0), 0);
    try {
      await consultar('insert into plataforma.cargas (hash, linhas, dados) values ($1, $2, $3)', [hash, linhas, txt]);
      await consultar('delete from plataforma.cargas where id < (select max(id) from plataforma.cargas) - $1', [RETENCAO]);
    } catch (e) { console.error('cargas:', e.message); }
  }
  cache = { em: Date.now(), dados };
  return cache.dados;
}

const servidor = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname.replace(/^.*?\/api\//, '/api/');
  try {
    if (p === '/api/saude') {
      const t0 = Date.now(); await consultar('select 1 as ok');
      return json(res, 200, { ok: true, banco: tipoBanco, msBanco: Date.now() - t0, versao: '1.0.0' });
    }
    if (p === '/api/dataset' && req.method === 'GET') return json(res, 200, await dataset());
    if (p === '/api/cargas' && req.method === 'GET') return json(res, 200, await consultar('select id, hash, linhas, lida_em from plataforma.cargas order by id desc', []).then(l => l.slice(0, 100)));
    const mFoto = p.match(/^\/api\/cargas\/(\d+)$/);
    if (mFoto && req.method === 'GET') {
      if (!sessao(req)) return json(res, 401, { erro: 'Sessão expirada: entre de novo' });
      const r = await consultar('select dados from plataforma.cargas where id = $1', [Number(mFoto[1])]);
      if (!r[0]) return json(res, 404, { erro: 'Carga não encontrada' });
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(r[0].dados);
    }
    if (p === '/api/eventos' && req.method === 'GET') {
      const sala = url.searchParams.get('sala') || 'producao';
      const desde = Number(url.searchParams.get('desde') || 0);
      const linhas = await consultar('select id, uid, criado_em, tipo, dados, autor from plataforma.eventos where sala = $1 and id > $2 order by id', [sala, desde]);
      return json(res, 200, linhas.map(r => ({ id: Number(r.id), uid: r.uid, ts: new Date(r.criado_em).toISOString(), tipo: r.tipo, dados: typeof r.dados === 'string' ? JSON.parse(r.dados) : r.dados, autor: r.autor })));
    }
    if (p === '/api/eventos' && req.method === 'POST') {
      const quem = sessao(req);
      if (!quem) return json(res, 401, { erro: 'Sessão expirada: entre de novo' });
      const e = await corpo(req);
      if (!e.uid || !e.tipo || String(e.tipo).length > 40) return json(res, 400, { erro: 'Evento inválido' });
      const id = await inserirEvento({ sala: String(e.sala || 'producao').slice(0, 30), uid: String(e.uid).slice(0, 60), tipo: e.tipo, dados: e.dados, autor: quem });
      return json(res, 201, { id });
    }
    if (p === '/api/login' && req.method === 'POST') {
      let matricula = null;
      const sso = CAB_SSO && req.headers[CAB_SSO];
      if (sso) {
        const r = await consultar('select matricula from entrada.profissionais where lower(email) = lower($1)', [String(sso)]);
        matricula = r[0]?.matricula ?? null;
      } else {
        const { usuario, senha } = await corpo(req);
        const u = String(usuario || '').trim().toLowerCase();
        const r = await consultar('select u.matricula, u.senha_hash from plataforma.usuarios u where lower(u.login) = $1 or u.matricula = $1', [u]);
        if (r[0] && conferirSenha(String(senha || ''), r[0].senha_hash)) matricula = r[0].matricula;
      }
      if (!matricula) return json(res, 401, { erro: 'Usuário ou senha inválidos' });
      const seguro = (req.headers['x-forwarded-proto'] || '').includes('https') ? '; Secure' : '';
      return json(res, 200, { profId: String(matricula) }, { 'Set-Cookie': `cgp_sessao=${encodeURIComponent(assinar(String(matricula)))}; HttpOnly; SameSite=Lax; Path=/; Max-Age=43200${seguro}` });
    }
    if (p.startsWith('/api/')) return json(res, 404, { erro: 'Rota não encontrada' });

    // ---------- site ----------
    let arq = decodeURIComponent(url.pathname);
    if (arq.endsWith('/')) arq += 'index.html';
    if (path.basename(arq) === 'config.json' && !fs.existsSync(path.join(SITE, 'config.json'))) return json(res, 200, CONFIG_PADRAO);
    const caminho = path.join(SITE, path.normalize(arq).replace(/^(\.\.[/\\])+/, ''));
    if (!caminho.startsWith(SITE) || !fs.existsSync(caminho) || fs.statSync(caminho).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Não encontrado');
    }
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(caminho)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
    fs.createReadStream(caminho).pipe(res);
  } catch (e) {
    console.error(new Date().toISOString(), req.method, req.url, e);
    json(res, 500, { erro: 'Erro interno', detalhe: process.env.MOSTRAR_ERROS ? String(e.message) : undefined });
  }
});

conectar().then(b => {
  servidor.listen(PORTA, () => console.log(`Consigaz Comissões · porta ${PORTA} · banco ${b} · site em ${SITE}`));
}).catch(e => { console.error('Não foi possível conectar ao banco:', e.message); process.exit(1); });
