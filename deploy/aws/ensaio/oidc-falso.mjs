// "Google" FALSO só para o ensaio local (OIDC mínimo, sem dependências). Nunca usar fora do ensaio.
// Tela de login com dois botões: o e-mail do dono (autorizado) e um intruso (deve ser recusado pelo portão).
import http from 'node:http';
import { generateKeyPairSync, createSign, randomBytes } from 'node:crypto';

const PORTA = 18900, ISSUER = process.env.ISSUER || `http://oidc-falso:${PORTA}`;
const DONO = process.env.EMAIL_DONO || 'dono@exemplo.invalid', INTRUSO = 'intruso@exemplo.invalid';
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'ensaio-1', use: 'sig', alg: 'RS256' };
const codigos = new Map();
const b64 = (v) => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function idToken(clientId, email, nonce) {
  const agora = Math.floor(Date.now() / 1000);
  const corpo = { iss: ISSUER, aud: clientId, sub: `sub-${email}`, email, email_verified: true, iat: agora, exp: agora + 600, ...(nonce ? { nonce } : {}) };
  const base = `${b64({ alg: 'RS256', kid: jwk.kid, typ: 'JWT' })}.${b64(corpo)}`;
  return `${base}.${createSign('RSA-SHA256').update(base).sign(privateKey).toString('base64url')}`;
}

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/jwks') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ keys: [jwk] })); }
  if (url.pathname === '/authorize') {
    const p = url.searchParams, volta = p.get('redirect_uri') || '';
    const link = (email) => {
      const code = randomBytes(16).toString('hex');
      codigos.set(code, { email, clientId: p.get('client_id'), nonce: p.get('nonce') });
      const u = new URL(volta); u.searchParams.set('code', code); u.searchParams.set('state', p.get('state') || '');
      return u.toString();
    };
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    // viewport de celular (como a tela real do Google), para o teste do iPhone tocar no lugar certo
    return res.end(`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><title>Google falso (ensaio)</title>
<style>a{display:block;padding:14px;margin:10px 0;border:1px solid #888;border-radius:8px}</style><h1>Google falso — ensaio local</h1>
<a id="entrar-dono" href="${esc(link(DONO))}">Entrar como ${esc(DONO)}</a>
<a id="entrar-intruso" href="${esc(link(INTRUSO))}">Entrar como ${esc(INTRUSO)}</a>`);
  }
  if (url.pathname === '/token' && req.method === 'POST') {
    let corpo = ''; req.on('data', (c) => { corpo += c; });
    req.on('end', () => {
      const dados = codigos.get(new URLSearchParams(corpo).get('code'));
      if (!dados) { res.writeHead(400, { 'Content-Type': 'application/json' }); return res.end('{"error":"invalid_grant"}'); }
      codigos.delete(new URLSearchParams(corpo).get('code'));
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ token_type: 'Bearer', access_token: randomBytes(16).toString('hex'), expires_in: 600,
        id_token: idToken(dados.clientId, dados.email, dados.nonce) }));
    });
    return;
  }
  res.writeHead(404); res.end();
}).listen(PORTA, '0.0.0.0', () => console.log(`oidc-falso pronto na porta ${PORTA}`));
