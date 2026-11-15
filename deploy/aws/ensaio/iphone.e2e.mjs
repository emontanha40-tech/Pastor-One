// Teste do iPhone (motor do Safari/WebKit, tela e toque de iPhone) na porta de entrada AWS do ensaio.
// Dados FICTÍCIOS. Roda junto com o ensaio: sh deploy/aws/ensaio/rodar-ensaio.sh
// Na Fase 2, o mesmo roteiro é repetido à mão no iPhone de verdade (ver deploy/aws/TESTE-IPHONE.md).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { webkit, devices } from '@playwright/test';

const BASE = process.env.ENSAIO_BASE || 'https://localhost:18443';
// fileURLToPath: a pasta tem espaço ("Meu assessor"); .pathname gravaria em "Meu%20assessor"
const FOTOS = fileURLToPath(new URL('../dist/iphone/', import.meta.url));
const APARELHOS = ['iPhone 16', 'iPhone 15 Pro Max', 'iPhone 16e'];
const TELAS = ['painel', 'inicio', 'igrejas', 'agenda', 'visitas', 'assessor', 'mais'];
let browser;

before(async () => { browser = await webkit.launch(); await mkdir(FOTOS, { recursive: true }); });
after(async () => { await browser?.close(); });

async function entrar(aparelho) {
  const ctx = await browser.newContext({ ...devices[aparelho], ignoreHTTPSErrors: true, baseURL: BASE, locale: 'pt-BR' });
  const page = await ctx.newPage();
  await page.goto('/pastor/#/painel');
  assert.match(page.url(), /:18900\/authorize/, 'sem login, o iPhone vai para o Google');
  await Promise.all([page.waitForNavigation(), page.tap('#entrar-dono')]);
  await page.waitForSelector('#lg-usuario', { timeout: 15000 });
  return { ctx, page };
}

const semRolagemLateral = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

for (const aparelho of APARELHOS) {
  test(`${aparelho}: login, telas sem cortes, navegação por toque e sessão mantida`, async () => {
    const { ctx, page } = await entrar(aparelho);
    const nome = aparelho.replace(/\s+/g, '-');

    // Tela de acesso: campos certos para o teclado do iPhone (código numérico e preenchimento automático).
    assert.equal(await page.getAttribute('#lg-codigo', 'inputmode'), 'numeric');
    assert.equal(await page.getAttribute('#lg-codigo', 'autocomplete'), 'one-time-code');
    assert.equal(await page.getAttribute('#lg-senha', 'type'), 'password');
    assert.ok(await semRolagemLateral(page), 'tela de acesso cabe na largura');
    await page.waitForTimeout(400); // o cartão entra com animação de 0,3 s; antes disso a foto sai sem o formulário
    await page.screenshot({ path: `${FOTOS}${nome}-acesso.png` });

    if (await page.locator('.ent-abrir').isVisible().catch(() => false)) { await page.click('.ent-abrir'); await page.waitForTimeout(450); }   // arte: o formulário sobe ao tocar em Entrar

    await page.tap('#lg-usuario'); await page.fill('#lg-usuario', 'dono-teste');
    await page.fill('#lg-senha', 'senha-teste'); await page.fill('#lg-codigo', '123456');
    await page.tap('#login-form button[type=submit]');
    await page.waitForSelector('#bottom-navigation a.nav-inicio', { timeout: 15000 });   // abre no Início (arte oficial)
    await page.goto('/pastor/#/painel'); await page.waitForSelector('text=CONECTADO', { timeout: 15000 });
    assert.ok((await page.textContent('#content')).includes('Igreja Sintética Norte'));

    // Cada tela: carrega, cabe na largura do iPhone e tem a navegação inferior visível.
    for (const tela of TELAS) {
      await page.goto(`/pastor/#/${tela}`);
      await page.waitForTimeout(400);
      assert.ok(await semRolagemLateral(page), `${tela}: sem rolagem lateral`);
      await page.screenshot({ path: `${FOTOS}${nome}-${tela}.png`, fullPage: true });
      if (tela === 'painel') {
        // Agenda de hoje: o selo do horário não pode invadir o título ao lado (defeito visto no iPhone em 15/11/2026).
        const folgas = await page.locator('.panel-agenda .event-time').evaluateAll((els) =>
          els.map((e) => e.nextElementSibling.getBoundingClientRect().left - e.getBoundingClientRect().right));
        assert.ok(folgas.length > 0 && folgas.every((f) => f >= 4), `horário separado do título (${folgas.join(', ')} px)`);
      }
    }
    const nav = page.locator('#bottom-navigation');
    assert.ok(await nav.isVisible(), 'navegação inferior visível');
    const alvos = await nav.locator('a, button').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
    assert.ok(alvos.length >= 3 && alvos.every((h) => h >= 44), `botões da navegação com no mínimo 44 px de altura (${alvos.join(', ')})`);
    await nav.locator('a, button').first().tap();
    await page.waitForTimeout(300);

    // Reabrir o app (como tocar no ícone de novo): continua conectado, sem pedir login.
    await page.goto('/pastor/#/painel');
    await page.waitForSelector('text=CONECTADO', { timeout: 15000 });
    await ctx.close();
  });
}

test('instalação na Tela de Início: ícone, manifesto, tela cheia e cores', async () => {
  const { ctx, page } = await entrar('iPhone 16');
  const meta = (n) => page.getAttribute(`meta[name="${n}"]`, 'content');
  assert.equal(await meta('apple-mobile-web-app-capable'), 'yes');
  assert.equal(await meta('apple-mobile-web-app-title'), 'Pastor One');
  assert.match(await meta('viewport'), /viewport-fit=cover/);
  assert.ok(await meta('theme-color'));

  const icone = await ctx.request.get('/pwa/apple-touch-icon.png');
  assert.equal(icone.status(), 200);
  const png = await icone.body();
  assert.equal(png.readUInt32BE(16), 180); assert.equal(png.readUInt32BE(20), 180); // PNG 180 x 180

  const manifesto = JSON.parse(await (await ctx.request.get('/pwa/manifest.webmanifest')).text());
  assert.equal(manifesto.display, 'standalone');
  assert.ok(manifesto.start_url.startsWith('/pastor/'));
  for (const i of manifesto.icons) assert.equal((await ctx.request.get(i.src)).status(), 200, i.src);
  for (const s of await page.locator('link[rel="apple-touch-startup-image"]').evaluateAll((l) => l.map((x) => x.getAttribute('href')))) {
    assert.equal((await ctx.request.get(s)).status(), 200, s);
  }
  await ctx.close();
});
