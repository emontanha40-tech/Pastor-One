import {test,expect} from '@playwright/test';
test('Revisão: painel de acesso tem texto escuro visível no desktop e mobile',async({page})=>{
  for(const width of [390,1440]){
    await page.setViewportSize({width,height:1000});await page.goto('/conexao/');
    const heading=page.locator('#panel-title');await expect(heading).toHaveText('Conexão ainda não disponível');
    await expect(page.locator('.access-panel')).toHaveAttribute('aria-busy','false');
    const style=await heading.evaluate(el=>{const s=getComputedStyle(el);return {color:s.color,opacity:s.opacity,visibility:s.visibility,rect:el.getBoundingClientRect().toJSON()};});
    expect(style.color).toBe('rgb(16, 46, 69)');expect(style.opacity).toBe('1');expect(style.visibility).toBe('visible');
    await expect(heading).toBeInViewport();
  }
});

test('Revisão: wordmark do estúdio fica em uma linha e tabela cabe no mobile',async({page})=>{
  for(const width of [320,390,1440]){
    await page.setViewportSize({width,height:1000});await page.goto('/studio/');
    const mark=page.locator('.studio-wordmark');
    await expect(mark).toHaveText('Pastor One');
    const bounds=await mark.evaluate(el=>({height:el.getBoundingClientRect().height,line:parseFloat(getComputedStyle(el).lineHeight)}));
    expect(bounds.height).toBeLessThanOrEqual(bounds.line+1);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    const png=await page.screenshot({fullPage:true});expect(png.readUInt32BE(16)).toBe(width);
  }
});
