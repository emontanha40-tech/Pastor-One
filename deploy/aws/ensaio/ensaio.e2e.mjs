// Teste do ensaio da porta de entrada AWS (Caddy HTTPS + portão Google + lista fechada da API).
// Só dados fictícios. Executado por deploy/aws/ensaio/rodar-ensaio.sh (que sobe e derruba os contêineres).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { chromium, request as pwRequest } from '@playwright/test';

const BASE = 'https://localhost:18443';
const PORTAL = '__Host-pastorone_portal';
let browser, anonimo;

before(async () => {
  browser = await chromium.launch();
  anonimo = await pwRequest.newContext({ baseURL: BASE, ignoreHTTPSErrors: true, maxRedirects: 0 });
});
after(async () => { await anonimo?.dispose(); await browser?.close(); });

async function entrarComGoogle(botao) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, baseURL: BASE });
  const page = await ctx.newPage();
  await page.goto('/pastor/');
  assert.match(page.url(), /^http:\/\/127\.0\.0\.1:18900\/authorize\?/, 'sem login deve ir para a tela do Google (falso)');
  const [resposta] = await Promise.all([page.waitForNavigation(), page.click(botao)]);
  return { ctx, page, resposta };
}

test('sem login: o app manda para o Google e a API responde 401 (sem redirecionar)', async () => {
  const app = await anonimo.get('/pastor/');
  assert.equal(app.status(), 302);
  assert.equal(app.headers().location, '/oauth2/start?rd=/pastor/');
  const api = await anonimo.get('/api/v1/eu');
  assert.equal(api.status(), 401);
  assert.match((await api.json()).detail, /Google/);
});

test('/saude responde só "ok", sem detalhes internos', async () => {
  const r = await anonimo.get('/saude');
  assert.equal(r.status(), 200);
  assert.equal(await r.text(), 'ok');
});

test('e-mail fora da lista é recusado e não recebe cookie do portão', async () => {
  const { ctx, resposta } = await entrarComGoogle('#entrar-intruso');
  assert.equal(resposta.status(), 403);
  assert.equal((await ctx.cookies()).some((c) => c.name === PORTAL), false);
  const api = await ctx.request.get('/api/v1/eu');
  assert.equal(api.status(), 401);
  await ctx.close();
});

test('dono: Google + senha/código do Meu Assessor → painel com os dados (fictícios), cabeçalhos e bloqueios', async () => {
  const { ctx, page, resposta } = await entrarComGoogle('#entrar-dono');
  assert.equal(new URL(page.url()).pathname, '/pastor/');
  assert.equal(resposta.status(), 200);

  // Cookie do portão: só HTTPS, invisível ao JavaScript, sem domínio (prefixo __Host-).
  const portal = (await ctx.cookies()).find((c) => c.name === PORTAL);
  assert.ok(portal, 'cookie do portão criado');
  assert.equal(portal.secure, true); assert.equal(portal.httpOnly, true); assert.equal(portal.path, '/');

  // Cabeçalhos de segurança na página.
  const h = (await ctx.request.get('/pastor/')).headers();
  assert.match(h['content-security-policy'], /default-src 'self'/);
  assert.match(h['content-security-policy'], /frame-ancestors 'none'/);
  assert.match(h['strict-transport-security'], /max-age=31536000/);
  assert.equal(h['x-frame-options'], 'DENY');
  assert.equal(h['x-content-type-options'], 'nosniff');
  assert.equal(h.server, undefined);

  // Só o Google não basta: a API pede a sessão própria do Meu Assessor.
  assert.equal((await ctx.request.get('/api/v1/eu')).status(), 401);

  // Login do Meu Assessor pela própria tela (mesmo caminho do uso real).
  const falhas = [];
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('/api/v1/')) falhas.push(`${r.status()} ${r.url()}`); });
  await page.goto('/pastor/#/painel');
  await page.waitForSelector('#lg-usuario', { timeout: 15000 });
  if (await page.locator('.ent-abrir').isVisible().catch(() => false)) { await page.click('.ent-abrir'); await page.waitForTimeout(450); }   // arte: o formulário sobe ao tocar em Entrar

  await page.fill('#lg-usuario', 'dono-teste');
  await page.fill('#lg-senha', 'senha-teste');
  await page.fill('#lg-codigo', '123456');
  await page.click('#login-form button[type=submit]');
  await page.waitForSelector('text=CONECTADO', { timeout: 15000 });
  { const painel = await page.textContent('#content'); assert.ok(painel.includes('Igreja Sintética Norte') && painel.includes('Pessoa Sintética') && painel.includes('Culto sintético'), 'painel com os dados do backend'); }
  const sessao = (await ctx.cookies()).find((c) => c.name === 'pastorone_sessao');
  assert.ok(sessao && sessao.secure && sessao.httpOnly && sessao.path === '/api', 'cookie do backend seguro e restrito a /api');
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('text=CONECTADO', { timeout: 15000 });
  { const painel = await page.textContent('#content'); assert.ok(painel.includes('Igreja Sintética Norte') && painel.includes('Pessoa Sintética') && painel.includes('Culto sintético'), 'painel com os dados do backend'); }
  assert.deepEqual(falhas, [], 'nenhum arquivo do app pode faltar');

  const api = ctx.request;
  assert.equal((await api.get('/api/v1/distrito')).status(), 200);
  // CSRF: POST sem a origem certa é recusado; sem JSON também; corpo grande demais também.
  assert.equal((await api.post('/api/v1/assistente', { data: { pergunta: 'oi' } })).status(), 403, 'POST sem Origin');
  assert.equal((await api.post('/api/v1/assistente', { data: { pergunta: 'oi' }, headers: { Origin: 'https://site-estranho.invalid' } })).status(), 403);
  assert.equal((await api.post('/api/v1/assistente', { data: 'pergunta=oi', headers: { Origin: BASE, 'Content-Type': 'text/plain' } })).status(), 415);
  assert.equal((await api.post('/api/v1/assistente', { data: { pergunta: 'x'.repeat(9000) }, headers: { Origin: BASE } })).status(), 413);
  const ok = await api.post('/api/v1/assistente', { data: { pergunta: 'Quantas igrejas?', canal: 'app' }, headers: { Origin: BASE } });
  assert.equal(ok.status(), 200);

  // Lista fechada: nada fora dela chega ao backend, mesmo logado.
  for (const caminho of ['/webhook', '/api/v1/admin-secreto', '/api/v2/eu', '/app/', '/.env', '/evolution/', '/n8n/']) {
    assert.equal((await api.get(caminho)).status(), 404, caminho);
  }
  assert.equal((await api.put('/api/v1/eu', { headers: { Origin: BASE } })).status(), 404, 'PUT');
  assert.equal((await api.get('/api/v1/agenda?x=' + 'a'.repeat(250))).status(), 400, 'consulta longa');

  // Cabeçalho de identidade forjado pelo navegador não chega ao backend.
  await api.get('/api/v1/igrejas', { headers: { 'X-Auth-Request-Email': 'forjado@exemplo.invalid' } });
  const vistos = JSON.parse(execSync(`docker exec pastor-one-ensaio-backend-falso-1 wget -qO- http://127.0.0.1:8000/__vistos`).toString());
  assert.ok(vistos.length > 0);
  assert.equal(vistos.some((v) => v.email), false, 'nenhum X-Auth-Request-Email chegou ao backend');
  assert.equal(vistos.some((v) => ['/webhook', '/api/v1/admin-secreto'].includes(v.caminho)), false);

  // PWA: manifesto e ícones servidos atrás do portão.
  const manifesto = await api.get('/pwa/manifest.webmanifest');
  assert.equal(manifesto.status(), 200);
  const m = JSON.parse(await manifesto.text());
  for (const icone of m.icons) assert.equal((await api.get(new URL(icone.src, BASE + '/pwa/').pathname)).status(), 200, icone.src);
  assert.equal((await api.get('/pwa/apple-touch-icon.png')).status(), 200);

  // Sair do Google: o portão volta a exigir login.
  await page.goto('/oauth2/sign_out');
  assert.equal((await ctx.cookies()).some((c) => c.name === PORTAL), false);
  assert.equal((await ctx.request.get('/api/v1/eu')).status(), 401);
  await ctx.close();
});
