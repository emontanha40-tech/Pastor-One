import {test,expect} from '@playwright/test';
test.beforeEach(async({page},info)=>{
  const origin=new URL(info.project.use.baseURL).origin;
  await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
});
test('PWA: manifest, ícones e ausência de service worker',async({page})=>{
  await page.goto('/demo/#/painel');
  const manifest=page.locator('link[rel=manifest]');
  await expect(manifest).toHaveAttribute('crossorigin','use-credentials');
  const result=await page.request.get(await manifest.getAttribute('href'));
  expect(result.ok()).toBe(true);expect((await result.json()).display).toBe('standalone');
  expect(await page.evaluate(async()=>navigator.serviceWorker?(await navigator.serviceWorker.getRegistrations()).length:0)).toBe(0);
  expect((await page.request.get('/pwa/apple-touch-icon.png')).ok()).toBe(true);
});
test('iOS: navegação e formulário em retrato, paisagem e viewport reduzido',async({page})=>{
  for(const [width,height]of [[440,956],[956,440],[440,400]]){
    await page.setViewportSize({width,height});await page.goto('/demo/#/painel');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    for(const link of await page.locator('#bottom-navigation a').all())expect((await link.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await page.locator('[data-action=new-event]').first().click();
    const dialog=page.locator('#editor');await expect(dialog).toBeVisible();
    await dialog.locator('input[name=titulo]').fill('Teste sintético PWA');
    expect(await dialog.locator('input[name=titulo]').evaluate(el=>parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
    const box=await dialog.boundingBox();expect(box.x).toBeGreaterThanOrEqual(0);expect(box.width).toBeLessThanOrEqual(width);expect(box.height).toBeLessThanOrEqual(height);
    await dialog.locator('#cancel-editor').click();await expect(dialog).not.toBeVisible();
    await page.locator('#bottom-navigation a[href="#/inicio"]').click();await expect(page.locator('.more-primary-menu')).toBeVisible();
  }
});
