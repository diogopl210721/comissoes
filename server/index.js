// Servidor de referência · Consigaz Comissões
// Entrega o site (pasta do build) e a API que o site consome:
//   GET  /api/saude            situação do servidor e do banco
//   GET  /api/dataset          dados de entrada já no formato da plataforma
//   GET  /api/eventos?sala&desde   eventos (aprovações, regras, auditoria) a partir de um id
//   POST /api/eventos          grava um evento (exige sessão)
//   POST /api/login            login local (plataforma.usuarios) ou por cabeçalho do SSO
//   GET  /api/diagnostico      (ADM) situação de cada tabela ligada e da carga automática
// Tudo em /api exige sessão, menos /saude, /login e o login Microsoft.
// Configuração por variáveis de ambiente: ver .env.exemplo
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { conectar, consultar, inserirEvento, tipoBanco, executarScript } from './banco.js';
import { montarDataset, ultimoDiagnostico } from './dataset.js';
import { iniciarAgendador, situacaoEtl } from './etl/agendador.mjs';
import { microsoftAtivo, inicioLogin, concluirLogin } from './microsoft.js';
import { autorizarEvento, carimbarAutor } from './permissoes.js';
import { escopoDataset, escopoEventos } from './escopo.js';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const PORTA = Number(process.env.PORTA || 8080);
const SITE = path.resolve(process.env.PASTA_SITE || path.join(AQUI, '..', 'dist'));
const SEGREDO = process.env.SEGREDO_SESSAO || crypto.randomBytes(32).toString('hex');
if (!process.env.SEGREDO_SESSAO || SEGREDO.length < 32) console.warn('AVISO: defina SEGREDO_SESSAO (texto aleatório com 32+ caracteres). Sem ele, as sessões caem a cada reinício.');
const DURACAO_SESSAO = 12 * 3600; // segundos
const CAB_SSO = (process.env.CABECALHO_SSO || '').toLowerCase(); // ex.: x-ms-client-principal-name (IIS / App Service)
const CACHE_SEG = Number(process.env.CACHE_DATASET_SEGUNDOS || 60);
const RETENCAO = Number(process.env.RETENCAO_CARGAS || 400); // quantas fotos de carga guardar

const CONFIG_PADRAO = {
  fonte: 'api', apiUrl: './api', aoVivo: 'api', intervaloSegundos: 5, hoje: process.env.DATA_REFERENCIA || '',
  modulos: (process.env.MODULOS || 'COM,PV').split(',').map(x => x.trim()).filter(Boolean),
  login: microsoftAtivo() ? 'microsoft' : 'api', faixa: process.env.FAIXA || '',
};

// ---------- sessão (cookie assinado, com validade conferida no servidor) ----------
const assinatura = v => crypto.createHmac('sha256', SEGREDO).update(v).digest('base64url');
const assinar = v => `${v}.${assinatura(v)}`;
function verificar(c) {
  if (!c) return null;
  const i = c.lastIndexOf('.'); if (i < 1) return null;
  const v = c.slice(0, i), a = Buffer.from(c.slice(i + 1)), b = Buffer.from(assinatura(v));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  const [matricula, expira] = v.split('|');
  if (!matricula || !(Number(expira) > Date.now() / 1000)) return null; // sessão vencida
  return matricula;
}
function cookie(req) {
  const o = {};
  for (const parte of (req.headers.cookie || '').split(';')) {
    const i = parte.indexOf('='); if (i < 1) continue;
    try { o[parte.slice(0, i).trim()] = decodeURIComponent(parte.slice(i + 1).trim()); } catch { /* cookie malformado: ignora */ }
  }
  return o;
}
const sessao = req => verificar(cookie(req).cgp_sessao);
const https = req => (req.headers['x-forwarded-proto'] || '').includes('https') || (process.env.URL_PUBLICA || '').startsWith('https');
const cookieSessao = (req, matricula) => {
  const valor = assinar(`${matricula}|${Math.floor(Date.now() / 1000) + DURACAO_SESSAO}`);
  return `cgp_sessao=${encodeURIComponent(valor)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${DURACAO_SESSAO}${https(req) ? '; Secure' : ''}`;
};
// Busca no dataset (respeita o ligacao.json da TI), não direto na tabela.
const profissional = async (matricula) => (await dataset()).profissionais.find(p => p.id === String(matricula)) ?? null;
const matriculaPorEmail = async (email) => (await dataset()).profissionais.find(p => (p.email || '').toLowerCase() === String(email).toLowerCase())?.id ?? null;

// ---------- limite de tentativas de login (por IP e por usuário) ----------
const tentativas = new Map();
// Por usuário: 10 erros em 15 min. Por IP: 50 (na empresa muita gente sai pelo mesmo IP).
function bloqueado(chave) {
  const agora = Date.now(), t = tentativas.get(chave);
  if (!t || agora - t.ini > 15 * 60e3) return false;
  return t.n >= (chave.startsWith('ip:') ? 50 : 10);
}
function falhou(chave) {
  const agora = Date.now(), t = tentativas.get(chave);
  if (!t || agora - t.ini > 15 * 60e3) tentativas.set(chave, { ini: agora, n: 1 }); else t.n++;
  if (tentativas.size > 10000) tentativas.clear();
}
const ipDe = req => String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || '';

// ---------- proteção contra requisição forjada (CSRF) ----------
// POST só com JSON e, quando o navegador informa a origem, da mesma origem do site.
function origemOk(req) {
  if (!String(req.headers['content-type'] || '').includes('application/json')) return false;
  const origem = req.headers.origin; if (!origem) return true;
  try {
    const o = new URL(origem).host;
    const publico = process.env.URL_PUBLICA ? new URL(process.env.URL_PUBLICA).host : '';
    return o === req.headers.host || o === req.headers['x-forwarded-host'] || (publico && o === publico);
  } catch { return false; }
}
const CABECALHOS_SEG = {
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()', 'Content-Security-Policy': "frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
};
// Página do site: só carrega o que vem do próprio servidor (o site é um arquivo único, com script e estilo embutidos).
const CSP_SITE = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self' https://login.microsoftonline.com";
const hsts = req => (https(req) ? { 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' } : {});
// O cabeçalho do SSO só vale vindo do proxy da TI (IIS/App Service/Nginx). Direto da internet, qualquer um o forjaria.
const PROXIES_SSO = (process.env.SSO_PROXY_IPS || '127.0.0.1,::1,::ffff:127.0.0.1').split(',').map(x => x.trim()).filter(Boolean);
const viaProxySSO = req => PROXIES_SSO.includes(req.socket.remoteAddress || '');
const siteBase = () => (process.env.URL_PUBLICA || '').replace(/\/$/, '') || '';

// ---------- senha (scrypt) ----------
export function hashSenha(senha) {
  const sal = crypto.randomBytes(16).toString('hex');
  return `scrypt$${sal}$${crypto.scryptSync(senha, sal, 32).toString('hex')}`;
}
const HASH_FALSO = hashSenha(crypto.randomBytes(8).toString('hex'));
function conferirSenha(senha, hash) {
  const [alg, sal, h] = String(hash || HASH_FALSO).split('$'); // usuário inexistente gasta o mesmo tempo
  if (alg !== 'scrypt' || !sal || !h) return false;
  const calc = crypto.scryptSync(senha, sal, 32), alvo = Buffer.from(h, 'hex');
  return alvo.length === calc.length && crypto.timingSafeEqual(calc, alvo) && !!hash;
}

// ---------- utilidades ----------
const json = (res, cod, obj, extra = {}) => { res.writeHead(cod, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...CABECALHOS_SEG, ...hsts(res.req ?? {headers:{}}), ...extra }); res.end(JSON.stringify(obj)); };
class ErroPedido extends Error { constructor(m) { super(m); this.http = 400; } }
const corpo = req => new Promise((ok, erro) => {
  let t = '';
  req.on('data', c => { t += c; if (t.length > 1e6) { erro(new ErroPedido('Pedido grande demais')); req.destroy(); } });
  req.on('end', () => { try { const j = t ? JSON.parse(t) : {}; ok(j && typeof j === 'object' ? j : {}); } catch { erro(new ErroPedido('JSON inválido')); } });
});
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

const url_sem_query = u => String(u).split('?')[0];

/** Na partida, cria o que faltar das tabelas da plataforma (scripts idempotentes). PREPARAR_BANCO=0 desliga;
 *  PREPARAR_BANCO=completo cria também as tabelas de entrada (quando a TI não usa views próprias). */
async function prepararBanco() {
  const modo = String(process.env.PREPARAR_BANCO ?? '1').toLowerCase();
  if (['0', 'nao', 'não', 'false'].includes(modo)) return;
  const pasta = process.env.PASTA_SQL || path.join(AQUI, '..', 'sql', tipoBanco === 'sqlserver' ? 'sqlserver' : 'postgres');
  const arquivos = modo === 'completo' ? ['01_entrada.sql', '02_plataforma.sql'] : ['02_plataforma.sql'];
  for (const a of arquivos) {
    const arq = path.join(pasta, a);
    if (!fs.existsSync(arq)) { console.warn(`Preparar banco: ${arq} não encontrado`); continue; }
    try { await executarScript(fs.readFileSync(arq, 'utf8')); console.log(`Banco preparado: ${a}`); }
    catch (e) { console.warn(`Preparar banco (${a}): ${e.message}. Se o usuário não pode criar tabelas, a TI roda o script uma vez.`); }
  }
}

const servidor = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname.replace(/^.*?\/api\//, '/api/');
  try {
    if (p === '/api/saude') {
      const t0 = Date.now(); await consultar('select 1 as ok');
      return json(res, 200, { ok: true, banco: tipoBanco, msBanco: Date.now() - t0, versao: '1.0.0' });
    }
    if (req.method === 'POST' && !origemOk(req)) return json(res, 403, { erro: 'Pedido recusado' });
    const PUBLICAS = ['/api/saude', '/api/login', '/api/entrar/microsoft', '/api/entrar/microsoft/retorno', '/api/sair', '/api/eu'];
    const quemId = sessao(req);
    if (p.startsWith('/api/') && !PUBLICAS.includes(p) && !quemId) return json(res, 401, { erro: 'Sessão expirada: entre de novo' });
    const protegida = p.startsWith('/api/') && !PUBLICAS.includes(p);
    const quem = protegida ? await profissional(quemId) : null;
    if (protegida && (!quem || quem.desligado)) return json(res, 403, { erro: 'Acesso bloqueado' });

    if (p === '/api/dataset' && req.method === 'GET') return json(res, 200, escopoDataset(await dataset(), quem));
    if (p === '/api/cargas' && req.method === 'GET') {
      if (quem.cargo !== 'admin') return json(res, 200, []);
      return json(res, 200, await consultar('select id, hash, linhas, lida_em from plataforma.cargas order by id desc', []).then(l => l.slice(0, 100)));
    }
    const mFoto = p.match(/^\/api\/cargas\/(\d+)$/);
    if (mFoto && req.method === 'GET') {
      if (quem.cargo !== 'admin') return json(res, 403, { erro: 'Somente o administrador' });
      const r = await consultar('select dados from plataforma.cargas where id = $1', [Number(mFoto[1])]);
      if (!r[0]) return json(res, 404, { erro: 'Carga não encontrada' });
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...CABECALHOS_SEG });
      return res.end(r[0].dados);
    }
    if (p === '/api/eventos' && req.method === 'GET') {
      const sala = String(url.searchParams.get('sala') || 'producao').slice(0, 30);
      const desde = Math.max(0, Math.floor(Number(url.searchParams.get('desde')) || 0));
      const linhas = await consultar('select id, uid, criado_em, tipo, dados, autor from plataforma.eventos where sala = $1 and id > $2 order by id', [sala, desde]);
      const evs = linhas.map(r => ({ id: Number(r.id), uid: r.uid, ts: new Date(r.criado_em).toISOString(), tipo: r.tipo, dados: typeof r.dados === 'string' ? JSON.parse(r.dados) : r.dados, autor: r.autor }));
      return json(res, 200, escopoEventos(evs, quem));
    }
    if (p === '/api/eventos' && req.method === 'POST') {
      const e = await corpo(req);
      if (!e.uid || typeof e.tipo !== 'string' || !/^[A-Za-z]{1,40}$/.test(e.tipo)) return json(res, 400, { erro: 'Evento inválido' });
      if (e.dados != null && typeof e.dados !== 'object') return json(res, 400, { erro: 'Evento inválido' });
      const recusa = autorizarEvento(e.tipo, e.dados, quem, await dataset());
      if (recusa) return json(res, 403, { erro: recusa });
      const id = await inserirEvento({ sala: String(e.sala || 'producao').slice(0, 30), uid: String(e.uid).slice(0, 60), tipo: e.tipo, dados: carimbarAutor(e.tipo, e.dados, quem), autor: quem.id });
      return json(res, 201, { id });
    }
    if (p === '/api/login' && req.method === 'POST') {
      let matricula = null;
      const sso = CAB_SSO && viaProxySSO(req) && req.headers[CAB_SSO];
      if (sso) {
        matricula = await matriculaPorEmail(sso);
      } else {
        const { usuario, senha } = await corpo(req);
        const u = String(usuario || '').trim().toLowerCase().slice(0, 120);
        const chaves = [`ip:${ipDe(req)}`, `u:${u}`];
        if (chaves.some(bloqueado)) return json(res, 429, { erro: 'Muitas tentativas. Aguarde 15 minutos e tente de novo.' });
        const r = await consultar('select u.matricula, u.senha_hash from plataforma.usuarios u where lower(u.login) = $1 or u.matricula = $1', [u]);
        if (conferirSenha(String(senha || '').slice(0, 200), r[0]?.senha_hash)) matricula = r[0].matricula;
        else chaves.forEach(falhou);
        if (matricula) tentativas.delete(`u:${u}`);
      }
      if (!matricula) return json(res, 401, { erro: 'Usuário ou senha inválidos' });
      const pLogin = await profissional(matricula);
      if (!pLogin) return json(res, 403, { erro: 'Usuário sem cadastro na plataforma' });
      if (pLogin.desligado) return json(res, 403, { erro: 'Usuário desligado: acesso bloqueado' });
      return json(res, 200, { profId: String(matricula) }, { 'Set-Cookie': cookieSessao(req, matricula) });
    }
    // ---------- login Microsoft (sem senha) ----------
    if (p === '/api/entrar/microsoft' && req.method === 'GET') {
      if (!microsoftAtivo()) return json(res, 404, { erro: 'Login Microsoft não configurado' });
      const { url: destino, state, nonce } = inicioLogin();
      res.writeHead(302, { Location: destino, 'Set-Cookie': `cgp_ms=${state}.${nonce}; HttpOnly; SameSite=Lax; Path=/; Max-Age=600` });
      return res.end();
    }
    if (p === '/api/entrar/microsoft/retorno' && req.method === 'GET') {
      const volta = (erro) => { res.writeHead(302, { Location: `${siteBase()}/?erro=${encodeURIComponent(erro)}`, 'Set-Cookie': 'cgp_ms=; Path=/; Max-Age=0' }); res.end(); };
      try {
        const [state, nonce] = String(cookie(req).cgp_ms || '').split('.');
        if (url.searchParams.get('error')) return volta(url.searchParams.get('error_description') || 'Login cancelado');
        if (!state || state !== url.searchParams.get('state')) return volta('Login expirado: tente de novo');
        const { email } = await concluirLogin(url.searchParams.get('code'), nonce);
        const matricula = await matriculaPorEmail(email);
        if (!matricula) return volta(`O e-mail ${email} não está no cadastro do RH da plataforma`);
        if ((await profissional(matricula))?.desligado) return volta('Usuário desligado: acesso bloqueado');
        res.writeHead(302, { Location: `${siteBase()}/`, 'Set-Cookie': [cookieSessao(req, matricula), 'cgp_ms=; Path=/; Max-Age=0'] });
        return res.end();
      } catch (e) { console.error('login microsoft:', e); return volta('Não foi possível concluir o login Microsoft. Tente de novo.'); }
    }
    if (p === '/api/eu' && req.method === 'GET') {
      const m = sessao(req);
      const pEu = m ? await profissional(m) : null;
      return pEu && !pEu.desligado ? json(res, 200, { profId: m }) : json(res, 401, { erro: 'Sem sessão' });
    }
    if (p === '/api/diagnostico' && req.method === 'GET') {
      if (quem.cargo !== 'admin') return json(res, 403, { erro: 'Somente o administrador' });
      await dataset().catch(() => null);
      return json(res, 200, { banco: tipoBanco, ligacao: ultimoDiagnostico, cargaAutomatica: situacaoEtl, microsoft: microsoftAtivo() });
    }
    if (p === '/api/sair' && req.method === 'POST') return json(res, 200, { ok: true }, { 'Set-Cookie': `cgp_sessao=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${https(req) ? '; Secure' : ''}` });
    if (p.startsWith('/api/')) return json(res, 404, { erro: 'Rota não encontrada' });

    // ---------- site ----------
    let arq; try { arq = decodeURIComponent(url.pathname); } catch { res.writeHead(400); return res.end(); }
    if (arq.endsWith('/')) arq += 'index.html';
    if (path.basename(arq) === 'config.json' && !fs.existsSync(path.join(SITE, 'config.json'))) return json(res, 200, CONFIG_PADRAO);
    const caminho = path.join(SITE, path.normalize(arq).replace(/^(\.\.[/\\])+/, ''));
    if (!(caminho === SITE || caminho.startsWith(SITE + path.sep)) || !fs.existsSync(caminho) || fs.statSync(caminho).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Não encontrado');
    }
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(caminho)] || 'application/octet-stream', 'Cache-Control': 'no-cache', ...CABECALHOS_SEG, ...hsts(req), ...(path.extname(caminho) === '.html' ? { 'Content-Security-Policy': CSP_SITE } : {}) });
    fs.createReadStream(caminho).pipe(res);
  } catch (e) {
    if (e instanceof ErroPedido) return json(res, 400, { erro: e.message });
    console.error(new Date().toISOString(), req.method, url_sem_query(req.url), e);
    json(res, 500, { erro: 'Erro interno', detalhe: process.env.MOSTRAR_ERROS ? String(e.message) : undefined });
  }
});

conectar().then(async b => {
  await prepararBanco();
  iniciarAgendador({ aoTerminar: () => { cache = { em: 0, dados: null }; } });
  servidor.listen(PORTA, () => console.log(`Consigaz Comissões · porta ${PORTA} · banco ${b} · site em ${SITE}`));
}).catch(e => { console.error('Não foi possível conectar ao banco:', e.message); process.exit(1); });
