// Teste de navegador do MODO REAL com backend FALSO (dados sintéticos, só loopback). Não usa o Meu Assessor real.
// Uso: node tests/modo-real.e2e.mjs   (porta 4180 livre)
import http from 'node:http';
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';

const FAKE_PORT = 18990, COOKIE = 'sessao_teste=abc';
const hoje = new Date(); const iso = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
const dados = {
  '/api/v1/eu': { usuario: 'dono-teste', demo: false, restrito_liberado: false },
  '/api/v1/distrito': { igrejas: [{ id: 1, nome: 'Igreja Sintética Norte', membros: 120, no_c1s1: true, c1s1_pontos: 71 },
    { id: 2, nome: 'Igreja Sintética Sul', membros: 80, no_c1s1: false }] },
  '/api/v1/aniversarios/proximos': { hoje: iso, aniversariantes: [{ nome: 'Pessoa Sintética', igreja: 'Igreja Sintética Norte', data: iso, idade: 30 }] },
  '/api/v1/sem-visita': { pessoas: [{ nome: 'Membro Sintético', igreja: 'Igreja Sintética Sul', ultima: null }], ha_visitas: true },
  '/api/v1/visitas': { total: 3, por_igreja: [{ igreja: 'Igreja Sintética Norte', total: 3 }], visitas: [] },
  '/api/v1/agenda': { agenda: { dias: [{ data: iso, eventos: [{ titulo: 'Culto sintético', inicio: `${iso}T19:30:00-03:00`, fim: '', dia_inteiro: false, calendario: 'Igreja' }] }] } },
  '/api/v1/alertas': { alertas: [], tipos: [] },
};
const pedidos = [];
const fake = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x'); pedidos.push(`${req.method} ${url.pathname}`);
  const send = (status, body, headers = {}) => { res.writeHead(status, { 'Content-Type': 'application/json', ...headers }); res.end(JSON.stringify(body)); };
  if (req.method === 'POST' && url.pathname === '/api/v1/entrar') {
    let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => {
      const d = JSON.parse(b || '{}');
      if (d.usuario === 'dono-teste' && d.senha === 'senha-teste' && d.codigo === '123456') send(200, { ok: true }, { 'Set-Cookie': `${COOKIE}; Path=/api; HttpOnly; SameSite=Strict` });
      else send(401, { detail: 'não confere' });
    }); return;
  }
  if (!(req.headers.cookie || '').includes(COOKIE)) return send(401, { detail: 'sem sessão' });
  if (req.method === 'POST' && url.pathname === '/api/v1/assistente') return send(200, { resposta: 'Resposta sintética do assessor.', disponivel: true });
  if (req.method === 'POST' && url.pathname === '/api/v1/sair') return send(200, { ok: true }, { 'Set-Cookie': `sessao_teste=; Path=/api; Max-Age=0` });
  if (dados[url.pathname]) return send(200, dados[url.pathname]);
  send(404, { detail: 'não encontrado' });
});

async function vite(env) {
  const p = spawn('npx', ['vite', '--config', 'vite.config.mjs'], { env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((ok, fail) => { const t = setTimeout(() => fail(new Error('vite não subiu')), 20000);
    p.stdout.on('data', (d) => { if (String(d).includes('4180')) { clearTimeout(t); ok(); } }); });
  return p;
}
const stop = (p) => new Promise((ok) => { p.once('exit', ok); p.kill('SIGTERM'); });

await new Promise((ok) => fake.listen(FAKE_PORT, '127.0.0.1', ok));
const browser = await chromium.launch({ channel: 'chrome', headless: true });   // Chrome já instalado; nada é baixado
const results = [];
let server = null;
const check = (nome, cond) => { results.push([nome, cond]); console.log(`${cond ? 'PASSOU' : 'FALHOU'} — ${nome}`); };
try {
  // 1) modo REAL (backend falso)
  server = await vite({ PASTOR_ONE_API: `http://127.0.0.1:${FAKE_PORT}` });
  let page = await browser.newPage();
  await page.goto('http://127.0.0.1:4180/pastor/#/painel', { waitUntil: 'networkidle' });
  await page.waitForSelector('#login-form', { timeout: 10000 });
  check('faixa do topo do app real não diz demonstração', !(await page.textContent('body')).includes('DEMONSTRAÇÃO'));
  check('sem sessão: aparece o login do Meu Assessor (nenhum dado de exemplo)', !(await page.textContent('#content')).includes('Exemplo'));
  await page.fill('#lg-usuario', 'dono-teste'); await page.fill('#lg-senha', 'errada'); await page.fill('#lg-codigo', '123456');
  await page.click('#login-form button[type="submit"]');
  await page.waitForSelector('#login-error:not([hidden])');
  check('senha errada: mensagem clara de que não confere', (await page.textContent('#login-error')).includes('não conferem'));
  check('senha errada: mensagem fixa, senha e código apagados', (await page.inputValue('#lg-senha')) === '' && (await page.inputValue('#lg-codigo')) === '');
  await page.fill('#lg-senha', 'senha-teste'); await page.fill('#lg-codigo', '123456');
  await Promise.all([page.waitForResponse((r) => r.url().endsWith('/api/v1/entrar') && r.status() === 200), page.click('#login-form button[type="submit"]')]);
  page.on('console', (m) => console.log('[navegador]', m.type(), m.text().slice(0, 200)));
  page.on('pageerror', (e) => console.log('[erro na página]', String(e).slice(0, 300)));
  try { await page.waitForSelector('text=CONECTADO', { timeout: 10000 }); }
  catch (e) { console.log('TELA:', (await page.textContent('#content')).slice(0, 400)); console.log('PEDIDOS:', pedidos.join(' | ')); throw e; }
  const painel = await page.textContent('#content');
  check('painel com dados do backend (igrejas, membros, aniversário, agenda)', painel.includes('Igreja Sintética Norte') && painel.includes('200')
    && painel.includes('Pessoa Sintética') && painel.includes('Culto sintético'));
  check('painel sem nenhum dado fictício da demonstração', !/Igreja Exemplo|Pessoa Exemplo|cenário sintético/.test(painel));
  check('igreja fora do C1S1 mostra — (nada inventado)', painel.includes('—'));
  await page.click('[data-action="new-event"]');
  check('ação de escrita bloqueada: avisa somente leitura e não abre o editor', !(await page.isVisible('#editor')) && (await page.textContent('#toast')).includes('Somente leitura'));
  await page.goto('http://127.0.0.1:4180/pastor/#/assessor'); await page.waitForSelector('#assistant-form');
  await page.fill('#request', 'aniversariantes da semana'); await page.click('#assistant-form button[type="submit"]');
  await page.waitForSelector('text=Resposta sintética do assessor.');
  check('Meu Assessor responde pela API (POST /assistente)', pedidos.includes('POST /api/v1/assistente'));
  const storage = await page.evaluate(() => localStorage.length + sessionStorage.length);
  check('nada guardado no navegador (localStorage/sessionStorage vazios)', storage === 0);
  const cookies = await page.context().cookies();
  check('cookie da sessão é HttpOnly e só no caminho /api', cookies.some((c) => c.name === 'sessao_teste' && c.httpOnly && c.path === '/api'));
  check('apenas leitura + login/assistente chegaram ao backend', pedidos.every((p) => p.startsWith('GET ') || ['POST /api/v1/entrar', 'POST /api/v1/assistente'].includes(p)));
  const antes = pedidos.length;
  const demoPage = await browser.newPage();
  await demoPage.goto('http://127.0.0.1:4180/demo/#/painel', { waitUntil: 'networkidle' });
  await demoPage.waitForFunction(() => document.querySelector('#content')?.textContent.includes('Igreja Exemplo A'), null, { timeout: 10000 });
  check('/demo/ com backend ligado continua demonstração e NÃO chama a API', pedidos.length === antes);
  await demoPage.close();
  await page.close(); await stop(server); server = null;

  // 2) SEM backend: a demonstração continua igual (como hoje na Cloudflare, API 503)
  server = await vite({ PASTOR_ONE_API: '' });
  page = await browser.newPage();
  await page.goto('http://127.0.0.1:4180/demo/#/painel', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.querySelector('#content')?.textContent.includes('Igreja Exemplo A'), null, { timeout: 10000 });
  check('sem backend: demonstração intacta (Igreja Exemplo A, sem login)', !(await page.isVisible('#login-form'))
    && (await page.textContent('#content')).includes('SEM INTEGRAÇÃO REAL'));
  await page.goto('http://127.0.0.1:4180/pastor/#/painel', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.querySelector('#content')?.textContent.includes('Indisponível agora'), null, { timeout: 10000 });
  check('/pastor/ sem backend: "indisponível", nunca dados fictícios', !/Igreja Exemplo|Pessoa Exemplo/.test(await page.textContent('#content')));
  await page.close(); await stop(server); server = null;
} finally {
  if (server) await stop(server);
  await browser.close(); fake.close();
}
const falhas = results.filter(([, ok]) => !ok).length;
console.log(`=== ${results.length - falhas} de ${results.length} passaram ===`);
process.exit(falhas ? 1 : 0);
