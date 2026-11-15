// Seções ligadas ao Meu Assessor, no ensaio AWS (Caddy + portão + pacote fechado), com backend FALSO e dados SINTÉTICOS.
// Confere: números iguais à fonte, uma linha por igreja + total, selo de origem, área 🔒 com código, agentes (Secretário,
// Planejador por igreja), PDF, e o visual no iPhone (WebKit) e no Mac (Chromium). Roda com: sh deploy/aws/ensaio/rodar-ensaio.sh
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { webkit, chromium, devices } from '@playwright/test';

const BASE = process.env.ENSAIO_BASE || 'https://localhost:18443';
const FOTOS = fileURLToPath(new URL('../dist/secoes/', import.meta.url));
let wk, cr;
before(async () => { [wk, cr] = await Promise.all([webkit.launch(), chromium.launch()]); await mkdir(FOTOS, { recursive: true }); });
after(async () => { await wk?.close(); await cr?.close(); });

async function entrar(browser, opcoes) {
  const ctx = await browser.newContext({ ...opcoes, ignoreHTTPSErrors: true, baseURL: BASE, locale: 'pt-BR' });
  const page = await ctx.newPage();
  await page.goto('/pastor/#/painel');
  await Promise.all([page.waitForNavigation(), page.click('#entrar-dono')]);
  await page.waitForSelector('#lg-usuario');
  await page.fill('#lg-usuario', 'dono-teste'); await page.fill('#lg-senha', 'senha-teste'); await page.fill('#lg-codigo', '123456');
  await page.click('#login-form button[type=submit]');
  await page.waitForSelector('text=CONECTADO', { timeout: 15000 });
  return { ctx, page };
}
async function abrir(page, rota, espera) {
  await page.goto(`/pastor/#/${rota}`);
  await page.waitForFunction((t) => document.querySelector('#content')?.innerText.includes(t), espera, { timeout: 15000 });
  return (await page.innerText('#content')).replace(/\u00a0/g, ' ');   // R$ usa espaço inquebrável
}
const semRolagemLateral = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const linha = (page, texto) => page.locator('tr', { hasText: texto }).first().innerText();

for (const [nome, navegador, opcoes] of [['iPhone 16', () => wk, devices['iPhone 16']], ['Mac', () => cr, { viewport: { width: 1440, height: 900 } }]]) {
  test(`${nome}: seções com números da fonte, por igreja, origem e sem cortes`, async () => {
    const { ctx, page } = await entrar(navegador(), opcoes);
    const foto = async (t) => { await page.waitForTimeout(500); /* animação de entrada dos cartões */ assert.ok(await semRolagemLateral(page), `${t}: sem rolagem lateral`); await page.screenshot({ path: `${FOTOS}${nome.replace(/\s+/g, '-')}-${t}.png`, fullPage: true }); };

    // Igrejas: uma linha por igreja + total; números iguais à fonte; "—" onde não há dado (nunca zero inventado).
    let t = await abrir(page, 'igrejas', 'Por igreja');
    const norte = await linha(page, 'Igreja Sintética Norte');
    for (const v of ['120', '75%', '71', '55,5%', '40%', '62%', '60%', '3', '7/10']) assert.ok(norte.includes(v), `Norte mostra ${v}: ${norte}`);
    const sul = await linha(page, 'Igreja Sintética Sul');
    assert.ok(sul.includes('80') && sul.includes('50%') && sul.includes('—') && sul.includes('3/10'), `Sul: ${sul}`);
    assert.ok(t.includes('200') && t.includes('soma das 2 igrejas: 200'), 'total do distrito = soma das igrejas');
    assert.ok(t.includes('Oficial · Power BI') && t.includes('Cadastro ACMS') && t.includes('Registro no WhatsApp'), 'selos de origem');
    await foto('igrejas');

    // Ficha da igreja: o cruzamento (nomeações, comissão, itinerário, ES, acompanhamento) da MESMA igreja.
    t = await abrir(page, 'igreja/1', 'FICHA DA IGREJA');
    for (const v of ['18/25', '7 vagos', '7/10', '6', 'atendimento', '70 matriculados', '15', 'Monte Sintético', 'Pequenos grupos (8)']) assert.ok(t.includes(v), `ficha mostra ${v}`);
    const pdf = await page.locator('[data-sx-pdf]').first().boundingBox();
    assert.ok(pdf.width > 100 && (await page.locator('[data-sx-pdf]').first().innerText()).includes('Exportar PDF'), 'botão de PDF com texto, não só ícone');
    await foto('ficha');

    t = await abrir(page, 'nomeacoes/1', 'Cargos com ocupante');
    assert.ok(t.includes('18/25') && t.includes('vago') && t.includes('p. 99'), 'nomeações com vagos e procedimento do Manual');
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('[data-sx-pdf]')]);
    assert.equal(download.suggestedFilename(), 'relacao-oficiais-sintetica.pdf');
    await foto('nomeacoes');

    t = await abrir(page, 'comissao/1', 'Pendências');
    assert.ok(t.includes('7/10') && t.includes('Missão: interessados') && t.includes('falta'), 'comissão: preenchidos, pendências e "falta"');
    await foto('comissao');

    t = await abrir(page, 'indicadores', 'Dizimistas');
    assert.ok(t.includes('47,3%') && t.includes('55,5%') && t.includes('28%') && t.includes('já lido'), 'indicadores iguais ao Power BI sintético');
    await foto('indicadores');

    t = await abrir(page, 'itinerario', 'Atendimento por igreja');
    assert.ok((await linha(page, 'Igreja Sintética Sul')).includes('nenhum'), 'igreja sem atendimento aparece');
    await foto('itinerario');

    t = await abrir(page, 'projetos', 'Liderança por departamento');
    assert.ok(t.includes('Líder Sintético') && t.includes('Interessado Sintético') && t.includes('Visitas no mês'), 'liderança, estudos e relatório');
    await foto('projetos');

    // Área 🔒: pede o código; código errado NÃO derruba a sessão; código certo libera fidelidade e finanças.
    t = await abrir(page, 'fidelidade', 'Código de 6 dígitos');
    await page.fill('[data-sx-codigo] input', '000000'); await page.click('[data-sx-codigo] button');
    await page.waitForSelector('text=Código não confere');
    assert.ok(!(await page.innerText('#content')).includes('Entrar no Meu Assessor'), 'continua conectado');
    await page.fill('[data-sx-codigo] input', '654321'); await page.click('[data-sx-codigo] button');
    await page.waitForFunction(() => document.querySelector('#content').innerText.includes('Regulares'));
    t = await page.innerText('#content');
    assert.ok(t.includes('60%') && t.includes('Distrito (total)'), 'fidelidade por igreja + total');
    await foto('fidelidade');
    t = await abrir(page, 'financas', 'Ganhos no mês');
    assert.ok(t.includes('R$ 1.000,00') && t.includes('R$ 600,00'), 'finanças iguais à fonte');

    // Agentes: Meu Secretário (com página do Manual) e Planejador com cenário da igreja escolhida.
    await abrir(page, 'secretario', 'Secretário de campo');
    await page.fill('#sx-q-secretario', 'Grupo pode ter ancião?'); await page.click('[data-sx-form="secretario"] button[type=submit]');
    await page.waitForSelector('text=Resposta sintética do secretário');
    assert.ok((await page.innerText('#content')).includes('p. 99'), 'secretário cita a página');
    await foto('secretario');
    await abrir(page, 'planejador', 'Planos e cenários');
    await page.selectOption('[data-sx-igreja]', '1');
    await page.waitForSelector('text=Cenário para');
    await page.fill('textarea', 'Plano de evangelismo'); await page.click('[data-sx-chat] button[type=submit]');
    await page.waitForSelector('text=Proposta sintética');
    t = await page.innerText('#content');
    assert.ok(t.includes('cenário só da igreja Igreja Sintética Norte') && t.includes('Proposta da IA'), 'planejador por igreja, marcado como proposta');
    await foto('planejador');

    // Menu "Mais": as seções abrem de verdade (nada de aviso "em breve").
    await abrir(page, 'inicio', 'Meu ministério');
    for (const r of ['secretario', 'nomeacoes', 'comissao', 'indicadores', 'fidelidade', 'financas', 'itinerario', 'anp', 'planejador']) {
      assert.equal(await page.locator(`a.ministry-item[href="#/${r}"]`).count(), 1, `menu leva a ${r}`);
    }
    await ctx.close();
  });
}
