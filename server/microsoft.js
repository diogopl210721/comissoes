// Login com a conta Microsoft da empresa (Microsoft Entra ID / Azure AD), sem digitar senha na plataforma.
// Fluxo OpenID Connect "authorization code": a pessoa clica em "Entrar com a conta Microsoft", faz login
// na própria tela da Microsoft (ou já entra direto, se estiver logada no Windows/Office) e volta logada.
// A plataforma usa o e-mail corporativo devolvido pela Microsoft para achar a pessoa no cadastro do RH.
import crypto from 'node:crypto';

const AUTORIDADE = (process.env.MS_AUTORIDADE || 'https://login.microsoftonline.com').replace(/\/$/, '');
const TENANT = process.env.MS_TENANT_ID || '';
const CLIENTE = process.env.MS_CLIENT_ID || '';
const SEGREDO = process.env.MS_CLIENT_SECRET || '';
const URL_PUBLICA = (process.env.URL_PUBLICA || '').replace(/\/$/, '');

export const microsoftAtivo = () => !!(TENANT && CLIENTE && SEGREDO && URL_PUBLICA);
const retorno = () => `${URL_PUBLICA}/api/entrar/microsoft/retorno`;

/** Monta o endereço da tela de login da Microsoft e o "state" que protege contra falsificação. */
export function inicioLogin() {
  const state = crypto.randomBytes(16).toString('hex');
  const nonce = crypto.randomBytes(16).toString('hex');
  const q = new URLSearchParams({
    client_id: CLIENTE, response_type: 'code', redirect_uri: retorno(), response_mode: 'query',
    scope: 'openid profile email', state, nonce, prompt: 'select_account',
  });
  return { url: `${AUTORIDADE}/${TENANT}/oauth2/v2.0/authorize?${q}`, state, nonce };
}

const b64json = (s) => JSON.parse(Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));

/** Troca o código pelo token e devolve o e-mail corporativo da pessoa. */
export async function concluirLogin(code, nonceEsperado) {
  const r = await fetch(`${AUTORIDADE}/${TENANT}/oauth2/v2.0/token`, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: CLIENTE, client_secret: SEGREDO, grant_type: 'authorization_code', code, redirect_uri: retorno(), scope: 'openid profile email' }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.id_token) throw new Error(j.error_description || j.error || `Microsoft respondeu ${r.status}`);
  // O token veio direto da Microsoft por conexão segura (TLS) com o segredo do aplicativo; conferimos os campos essenciais.
  const c = b64json(j.id_token.split('.')[1]);
  if (c.aud !== CLIENTE) throw new Error('Token emitido para outro aplicativo');
  if (TENANT !== 'common' && TENANT !== 'organizations' && c.tid && c.tid !== TENANT) throw new Error('Conta de outra empresa');
  if (nonceEsperado && c.nonce !== nonceEsperado) throw new Error('Login expirado: tente de novo');
  if (c.exp && c.exp * 1000 < Date.now()) throw new Error('Login expirado: tente de novo');
  const email = String(c.email || c.preferred_username || c.upn || '').toLowerCase();
  if (!email) throw new Error('A Microsoft não informou o e-mail');
  return { email, nome: c.name };
}
