import { test,expect } from '@playwright/test';
import {mkdir} from 'node:fs/promises';
import path from 'node:path';

test.beforeEach(async({context},testInfo)=>{
  // Os testes não podem sair do estúdio local, mesmo se uma tela ganhar um link externo.
  await context.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==new URL(testInfo.project.use.baseURL).origin)return route.abort();
    return route.continue();
  });
});
for(const [name,url,heading] of [
  ['studio','/studio/','Consistência para cuidar melhor.'],
  ['ministerio','/demo/#/inicio','Meu ministério'],
  ['painel','/demo/#/painel','Distrito Cornélio Procópio'],
  ['website','/','Liderar. Cuidar.Conectar.'],
  ['acesso','/conexao/','Conexão ainda não disponível'],
]){
  test(`smoke: ${name} carrega sem erro JS ou overflow`,async({page})=>{
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(url);
    if(name==='website')await expect(page.locator('h1')).toContainText('Liderar. Cuidar.');
    else await expect(page.getByRole('heading',{name:heading,exact:true})).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    expect(errors).toEqual([]);
  });
  test(`visual: ${name}`,async({page},testInfo)=>{
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(url);
    if(name==='website')await expect(page.locator('h1')).toContainText('Liderar. Cuidar.');
    else await expect(page.getByRole('heading',{name:heading,exact:true})).toBeVisible();
    if(name==='acesso')await expect(page.locator('.access-panel')).toHaveAttribute('aria-busy','false');
    await page.evaluate(()=>document.fonts.ready);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await expect(page).toHaveScreenshot(`${name}.png`,{fullPage:true});
    await mkdir('artifacts/screenshots',{recursive:true});
    if(name!=='painel')await page.screenshot({path:path.resolve(`artifacts/screenshots/${name}-${testInfo.project.name}.png`),fullPage:true});
    if(name==='painel'){
      await mkdir('artifacts/screenshots',{recursive:true});
      await page.screenshot({path:path.resolve(`artifacts/screenshots/painel-${testInfo.project.name}.png`),fullPage:true});
      await page.screenshot({path:path.resolve(`artifacts/screenshots/painel-${testInfo.project.name}-viewport.png`)});
      const href=await page.locator('.panel-metric svg use').first().getAttribute('href');
      expect(href).toMatch(/^\/design-system\/icons\.svg#po-/);
    }
    expect(errors).toEqual([]);
  });
}
test('estúdio: formulário, feedback e validação nativa',async({page})=>{
  await page.goto('/studio/');
  await page.getByRole('button',{name:'Salvar exemplo local'}).click();
  await expect(page.locator('#form-feedback')).toBeEmpty();
  await page.getByRole('textbox',{name:/^Título/}).fill('Planejamento fictício');
  await page.getByRole('button',{name:'Salvar exemplo local'}).click();
  await expect(page.getByRole('status').filter({hasText:'Exemplo salvo somente nesta tela.'})).toBeVisible();
  await page.getByRole('button',{name:'Tentar novamente',exact:true}).click();
  await expect(page.locator('#studio-feedback')).toContainText('nenhum serviço real');
});
test('demonstração: organizar visita altera apenas a sessão sintética',async({page})=>{
  await page.goto('/demo/#/visitas');
  await page.getByRole('button',{name:'Organizar visita',exact:true}).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button',{name:'Criar na demonstração'}).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await page.goto('/demo/#/agenda');
  await expect(page.getByText('Acompanhamento pastoral',{exact:true})).toBeVisible();
  await page.reload();
  await expect(page.getByText('Acompanhamento pastoral',{exact:true})).toHaveCount(0);
});
test('acesso: serviço desligado não solicita credenciais',async({page})=>{
  await page.goto('/conexao/');
  await expect(page.getByRole('heading',{name:'Conexão ainda não disponível'})).toBeVisible();
  await expect(page.getByLabel('Senha',{exact:true})).not.toBeVisible();
  await expect(page.locator('#connection-badge')).toHaveText('SERVIÇO NÃO CONECTADO');
});
test('isolamento: API, cópia original e arquivos fora de public',async({request})=>{
  expect((await request.get('/api/v1/eu')).status()).toBe(503);
  expect((await request.post('/api/v1/entrar',{data:{}})).status()).toBe(503);
  expect((await request.get('/app/')).status()).toBe(403);
  expect((await request.get('/@fs/Users/Windows/Documents/Meu%20assessor/Projetos/Pastor-One/package.json')).status()).toBe(403);
});
test('tokens: combinações essenciais de texto atingem contraste AA',async({page})=>{
  await page.goto('/studio/');
  const pairs=await page.evaluate(()=>{
    const s=getComputedStyle(document.documentElement);
    return [['--po-text','--po-surface'],['--po-muted','--po-surface'],['--po-blue-900','--po-gold-400'],['--po-surface','--po-blue-900']].map(p=>p.map(n=>s.getPropertyValue(n).trim()));
  });
  const luminance=hex=>{
    const rgb=hex.replace('#','').match(/.{2}/g).map(h=>parseInt(h,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
    return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
  };
  for(const [fg,bg]of pairs){const a=luminance(fg),b=luminance(bg);expect((Math.max(a,b)+.05)/(Math.min(a,b)+.05)).toBeGreaterThanOrEqual(4.5);}
});

test('painel: filtrar distrito e navegar sem duplicar telas',async({page})=>{
  await page.goto('/demo/');
  await expect(page.getByRole('heading',{name:'Distrito Cornélio Procópio',exact:true})).toBeVisible();
  await expect(page.locator('.panel-metric').filter({hasText:'Membros'})).toContainText('428');
  await page.getByLabel('Visualizar',{exact:true}).selectOption('Igreja Exemplo B');
  await expect(page.locator('.panel-metric').filter({hasText:'Membros'})).toContainText('146');
  await expect(page.locator('.panel-church-table tbody tr')).toHaveCount(1);
  await page.getByRole('link',{name:'Abrir meu assessor',exact:false}).click();
  await expect(page.getByRole('heading',{name:'Vamos organizar o próximo passo?'})).toBeVisible();
  await page.goto('/demo/#/painel');
  await page.locator('.panel-churches').getByRole('link',{name:'Ver igrejas',exact:false}).click();
  await expect(page.getByRole('heading',{name:'Igrejas e membros',exact:true})).toBeVisible();
});
test('painel: novo compromisso, cancelamento e navegação inferior',async({page},testInfo)=>{
  await page.goto('/demo/#/painel');
  await page.getByRole('button',{name:'Novo compromisso',exact:true}).click();
  await expect(page.getByRole('dialog').filter({hasText:'Novo compromisso de exemplo'})).toBeVisible();
  await page.getByRole('button',{name:'Cancelar',exact:true}).click();
  await expect(page.locator('#editor')).not.toBeVisible();
  if(testInfo.project.name==='mobile'){
    await page.locator('#bottom-navigation').getByRole('link',{name:'Agenda',exact:true}).click();
    await expect(page.getByRole('heading',{name:'Minha agenda',exact:true})).toBeVisible();
  }
});
test('painel: 320 e 768 px mantêm conteúdo e navegação sem overflow',async({page})=>{
  for(const width of [320,768]){
    await page.setViewportSize({width,height:900});
    await page.goto('/demo/#/painel');
    await expect(page.getByRole('heading',{name:'Distrito Cornélio Procópio',exact:true})).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await expect(page.locator('#bottom-navigation').getByRole('link',{name:'Painel',exact:true})).toBeVisible();
    await expect(page.locator('.panel-birthdays').getByRole('heading',{name:'Aniversários',exact:true})).toBeVisible();
  }
});
