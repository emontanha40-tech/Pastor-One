import {test,expect} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
import {districtHeading} from '../../public/demo/pastor-profile.js';

test('Distrito: usa o perfil fornecido e trata cadastro ausente',()=>{
  expect(districtHeading({district:{name:'Cornélio Procópio'}})).toBe('Distrito Cornélio Procópio');
  expect(districtHeading({district:{name:' Outro distrito '}})).toBe('Distrito Outro distrito');
  expect(districtHeading(null)).toBe('Meu distrito');
  expect(districtHeading({district:{name:' '}})).toBe('Meu distrito');
});

test('Navegação inferior: substitui sidebar e mantém destinos em Mais',async({page})=>{
  for(const width of [440,1440]){
    await page.setViewportSize({width,height:956});
    await page.goto('/demo/#/painel');
    await expect(page.locator('#sidebar,#menu-toggle')).toHaveCount(0);
    await expect(page.locator('.panel-header .eyebrow')).toHaveText('MEU MINISTÉRIO');
    await expect(page.getByRole('heading',{name:'Distrito Cornélio Procópio',exact:true})).toBeVisible();
    await expect(page.locator('.panel-header')).toContainText('Pastor One, tudo em um só lugar.');
    await page.locator('#bottom-navigation').getByRole('link',{name:'Mais',exact:true}).click();
    for(const [name,heading] of [['Igrejas e membros','Igrejas e membros'],['Projetos','Projetos e liderança'],['Meu Assessor','Vamos organizar o próximo passo?'],['Conexões e segurança','Um núcleo. Uma fonte de verdade.']]){
      await page.locator('.more-primary-menu').getByRole('link',{name,exact:true}).click();
      await expect(page.getByRole('heading',{name:heading,exact:true})).toBeVisible();
      await expect(page.locator('#bottom-navigation').getByRole('link',{name:'Mais',exact:true})).toHaveAttribute('aria-current','page');
      await page.locator('#bottom-navigation').getByRole('link',{name:'Mais',exact:true}).click();
    }
    expect(await page.evaluate(()=>getComputedStyle(document.body,'::before').animationName)).toBe('none');
  }
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.locator('#bottom-navigation').getByRole('link',{name:'Painel',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Distrito Cornélio Procópio',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>getComputedStyle(document.body,'::before').animationName)).toBe('executive-ambient');
  await page.emulateMedia({reducedMotion:'reduce'});
  expect(await page.evaluate(()=>getComputedStyle(document.body,'::before').animationName)).toBe('none');
});

test('Executive Blue: rotas e navegação cabem nas larguras mobile e desktop',async({page,context},info)=>{
  await context.route('**/*',route=>new URL(route.request().url()).origin===new URL(info.project.use.baseURL).origin?route.continue():route.abort());
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await mkdir('artifacts/executive-blue',{recursive:true});
  for(const width of [320,390,440,768,1440]){
    await page.setViewportSize({width,height:956});
    for(const route of ['painel','agenda','visitas','igrejas','inicio']){
      await page.goto(`/demo/?v=executive-blue-1#/${route}`);
      await expect(page.locator('h1')).toBeVisible();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${route} a ${width}px`).toBe(true);
      if(width<=800){
        const links=page.locator('#bottom-navigation a');
        for(const link of await links.all())expect((await link.boundingBox()).height).toBeGreaterThanOrEqual(44);
        await expect(page.locator('.mobile-brand')).toBeVisible();
      }
      if(info.project.name==='mobile'&&width===440)await page.screenshot({path:`artifacts/executive-blue/${route}-440.png`,fullPage:true});
    }
    if(info.project.name==='desktop'&&width===1440){
      await page.goto('/demo/#/painel');
      await page.screenshot({path:'artifacts/executive-blue/painel-desktop.png',fullPage:true});
    }
  }
  expect(errors).toEqual([]);
});

test('Executive Blue: atalhos usam as rotas existentes e marca mantém ordem visual',async({page})=>{
  await page.setViewportSize({width:440,height:956});
  await page.goto('/demo/#/painel');
  const gradients=await page.evaluate(()=>['.app-header','.panel-welcome','.bottom-navigation'].map(selector=>getComputedStyle(document.querySelector(selector)).backgroundImage));
  expect(gradients[0]).toContain('linear-gradient');
  expect(new Set(gradients).size).toBe(1);
  const brand=page.locator('.mobile-brand');
  const symbol=await brand.locator('img').boundingBox();
  const wordmark=await brand.locator('.brand-wordmark').boundingBox();
  expect(symbol.y+symbol.height).toBeLessThanOrEqual(wordmark.y+1);
  await page.locator('.executive-shortcuts').getByRole('link',{name:'Agenda',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Minha agenda',exact:true})).toBeVisible();
});
