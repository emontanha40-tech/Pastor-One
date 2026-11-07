// Rasterização local da marca SVG existente; nenhuma geração externa ou dependência nativa.
import {chromium} from '@playwright/test';
import {readFile,mkdir,realpath} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=await realpath(fileURLToPath(new URL('../',import.meta.url)));
if(await realpath(process.cwd())!==root)throw new Error('Execute na raiz do Pastor-One.');
const destination=path.join(root,'public/pwa');await mkdir(destination,{recursive:true});
const svg=await readFile(path.join(root,'public/marca.svg'),'utf8');
const browser=await chromium.launch({headless:true,env:{HOME:path.join(root,'.cache/browser-home'),PATH:'/usr/local/bin:/usr/bin:/bin'}});
try{
  const page=await browser.newPage({deviceScaleFactor:1});
  await page.route('**/*',route=>route.abort());
  for(const [name,width,height,splash]of [
    ['apple-touch-icon',180,180,false],['icon-192',192,192,false],
    ['icon-512',512,512,false],['icon-maskable-512',512,512,false],
    ['splash-1320x2868',1320,2868,true],['splash-2868x1320',2868,1320,true],
  ]){
    await page.setViewportSize({width,height});
    const mark=Math.round(Math.min(width,height)*(splash?.24:.48));
    await page.setContent(`<html><style>*{box-sizing:border-box}body{margin:0;width:100vw;height:100vh;background:linear-gradient(115deg,#19475d,#22586e 52%,#2a667c);display:flex;flex-direction:column;align-items:center;justify-content:center;color:#f7fafc;font-family:Arial,sans-serif}svg{width:${mark}px;height:${Math.round(mark*1.1)}px}p{font-size:${Math.round(mark*.24)}px;font-weight:700;margin:24px 0 0}span{color:#dec48d}</style><body>${svg}${splash?'<p>Pastor <span>One</span></p>':''}</body></html>`);
    await page.screenshot({path:path.join(destination,name+'.png'),animations:'disabled'});
  }
}finally{await browser.close();}
console.log('Seis PNGs gerados da marca local, sem rede.');
