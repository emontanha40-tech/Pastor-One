// Repasse da API do Meu Assessor no Worker (WEB-APP-02). Só backend FALSO; nada sai da máquina.
import test from 'node:test';
import assert from 'node:assert/strict';
import { proxyApi, apiConfiguration } from '../../cloudflare/worker.mjs';

const env = { API_ORIGIN: 'https://api.exemplo.invalid', API_CLIENT_ID: 'abc123.access', API_CLIENT_SECRET: 'segredo-sintetico-1234567890',
  AUTH_RATE_LIMITER: { limit: async () => ({ success: true }) } };
const ORIGIN = 'https://pastor-one.exemplo.invalid';
const req = (path, { method = 'GET', headers = {}, body } = {}) => new Request(ORIGIN + path, { method, headers, body });
function fakeBackend(status = 200, extra = {}) {
  const calls = [];
  const fetcher = async (url, init) => { calls.push({ url, init }); return new Response(JSON.stringify({ ok: true }), { status, headers: { 'Content-Type': 'application/json', ...extra } }); };
  return { calls, fetcher };
}

test('sem os três segredos o repasse fica desligado (503), como hoje', async () => {
  assert.equal(apiConfiguration({}), null);
  assert.equal(apiConfiguration({ ...env, API_ORIGIN: 'https://pastor-one.x.workers.dev' }), null);   // workers.dev não é túnel
  assert.equal(apiConfiguration({ ...env, API_ORIGIN: 'http://api.exemplo.invalid' }), null);         // só https
  const r = await proxyApi(req('/api/v1/eu'), {}, '/api/v1/eu', () => assert.fail('não pode chamar o backend'));
  assert.equal(r.status, 503);
});

test('leitura da lista fechada passa com o token de serviço; só o cookie do backend vai junto', async () => {
  const { calls, fetcher } = fakeBackend();
  const r = await proxyApi(req('/api/v1/distrito', { headers: { Cookie: '__Host-pastor-one.session=google; pastorone_sessao=tok123' } }), env, '/api/v1/distrito', fetcher);
  assert.equal(r.status, 200);
  assert.equal(calls[0].url, 'https://api.exemplo.invalid/api/v1/distrito');
  const h = calls[0].init.headers;
  assert.equal(h.get('CF-Access-Client-Id'), 'abc123.access');
  assert.equal(h.get('Cookie'), 'pastorone_sessao=tok123');                 // a sessão Google nunca vai ao backend
  assert.equal(calls[0].init.redirect, 'manual');
  assert.equal(r.headers.get('Cache-Control'), 'no-store');
});

test('fora da lista: webhook, outras rotas e métodos são recusados sem chamar o backend', async () => {
  const never = () => assert.fail('não pode chamar o backend');
  for (const [path, method, status] of [['/api/v1/webhook/evolution', 'GET', 404], ['/api/v1/membros/pessoa', 'GET', 404], ['/api/v1/visitas/1/detalhes', 'GET', 404],
    ['/api/v1/eu', 'DELETE', 405], ['/api/v1/distrito', 'POST', 405], ['/api/v1/../webhook', 'GET', 404]]) {
    const r = await proxyApi(req('/api/v1/eu', { method }), env, path, never);
    assert.equal(r.status, status, `${method} ${path}`);
  }
});

test('POST exige mesma origem (CSRF) e JSON; login tem limite de tentativas', async () => {
  const { fetcher } = fakeBackend();
  const corpo = JSON.stringify({ usuario: 'u', senha: 's', codigo: '123456' });
  let r = await proxyApi(req('/api/v1/entrar', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://atacante.invalid' }, body: corpo }), env, '/api/v1/entrar', fetcher);
  assert.equal(r.status, 403);
  r = await proxyApi(req('/api/v1/entrar', { method: 'POST', headers: { 'Content-Type': 'text/plain', Origin: ORIGIN }, body: corpo }), env, '/api/v1/entrar', fetcher);
  assert.equal(r.status, 415);
  const limited = { ...env, AUTH_RATE_LIMITER: { limit: async () => ({ success: false }) } };
  r = await proxyApi(req('/api/v1/entrar', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: ORIGIN }, body: corpo }), limited, '/api/v1/entrar', fetcher);
  assert.equal(r.status, 429);
});

test('cookie do backend volta Secure, Path=/api, HttpOnly, sem Domain; outros cookies do backend são descartados', async () => {
  const { fetcher } = fakeBackend(200, { 'Set-Cookie': 'pastorone_sessao=novo; Domain=127.0.0.1; Path=/api; Max-Age=43200; HttpOnly; SameSite=strict' });
  const r = await proxyApi(req('/api/v1/entrar', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: ORIGIN }, body: '{}' }), env, '/api/v1/entrar', fetcher);
  const set = r.headers.getSetCookie();
  assert.equal(set.length, 1);
  assert.match(set[0], /^pastorone_sessao=novo; Max-Age=43200; Path=\/api; HttpOnly; Secure; SameSite=Strict$/);
  assert.doesNotMatch(set[0], /Domain/);
});

test('backend fora do ar ou redirecionando: 503 sem detalhes internos', async () => {
  let r = await proxyApi(req('/api/v1/eu'), env, '/api/v1/eu', async () => { throw new Error('ECONNREFUSED 127.0.0.1:8000'); });
  assert.equal(r.status, 503);
  assert.doesNotMatch(await r.text(), /127\.0\.0\.1|ECONN/);
  r = await proxyApi(req('/api/v1/eu'), env, '/api/v1/eu', async () => new Response(null, { status: 302, headers: { Location: 'https://outro.invalid' } }));
  assert.equal(r.status, 503);
});

// A lista fechada é UMA só: app (rotas.js), Vite, Worker e Caddy (AWS) precisam bater exatamente.
test('lista de rotas do Caddy é idêntica à fonte única (rotas.js)',async()=>{
  const { readFile } = await import('node:fs/promises');
  const { API_GET_FONTE, API_POST } = await import('../../public/conexao/rotas.js');
  const caddy = await readFile(new URL('../../deploy/aws/Caddyfile', import.meta.url), 'utf8');
  assert.equal(caddy.match(/path_regexp (\^\/api\/v1\/.*)\n/)[1], API_GET_FONTE);
  const envio = caddy.match(/@envio \{\s*method POST\s*path ([^\n]+)\n/)[1].trim().split(/\s+/);
  const audio = caddy.match(/@audio \{\s*method POST\s*path ([^\n]+)\n/)[1].trim().split(/\s+/);
  assert.deepEqual([...envio, ...audio].sort(), [...API_POST].sort());
  assert.deepEqual(audio, ['/api/v1/transcrever']);   // só o áudio tem corpo grande
  assert.match(caddy, /request_body @envio \{\s*max_size 8KB/);
});
test('Worker usa a fonte única: rota nova passa, rota sensível fora da lista não',async()=>{
  const env = { API_ORIGIN: 'https://api.exemplo.invalid', API_CLIENT_ID: 'abc123.access', API_CLIENT_SECRET: 'segredo-sintetico-1234567890' };
  let chamadas = 0; const fetcher = async () => { chamadas++; return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } }); };
  const r = (p) => new Request('https://app.exemplo.invalid' + p);
  assert.equal((await proxyApi(r('/api/v1/nomeacoes/3'), env, '/api/v1/nomeacoes/3', fetcher)).status, 200);
  assert.equal((await proxyApi(r('/api/v1/membros/pessoa'), env, '/api/v1/membros/pessoa', fetcher)).status, 404);
  assert.equal(chamadas, 1);
});
