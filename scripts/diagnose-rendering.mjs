// Diagnóstico local: separa carregamento, layout, frames e screenshot.
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
process.env.PLAYWRIGHT_BROWSERS_PATH=path.join(root,'.cache/ms-playwright');
const {chromium}=await import('playwright');
const out=path.join(root,'artifacts/render-diagnostic');await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true});
try{
  const page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce',serviceWorkers:'block'});
  await page.route('**/*',route=>new URL(route.request().url()).origin==='http://127.0.0.1:4179'?route.continue():route.abort());
  for(const [name,url]of [['minimal',null],['studio','http://127.0.0.1:4179/studio/'],['demo','http://127.0.0.1:4179/demo/']]){
    if(url)await page.goto(url,{waitUntil:'domcontentloaded',timeout:5000});
    else await page.setContent('<!doctype html><h1>Diagnóstico sintético</h1>');
    const result=await page.evaluate(async()=>{
      const frame=await Promise.race([new Promise(resolve=>requestAnimationFrame(()=>resolve(true))),new Promise(resolve=>setTimeout(()=>resolve(false),500))]);
      const h=document.querySelector('h1');const box=h?.getBoundingClientRect();
      return {frame,readyState:document.readyState,heading:!!h,box:box?{width:box.width,height:box.height}:null};
    });
    console.log(name,JSON.stringify(result));
    try{await page.screenshot({path:path.join(out,`${name}.png`),timeout:2500});console.log(name,'screenshot OK');}
    catch(e){console.log(name,'screenshot:',e.name);}
  }
}finally{await browser.close();}
