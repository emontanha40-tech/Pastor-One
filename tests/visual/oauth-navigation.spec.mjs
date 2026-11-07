// CSP de navegação em browser real, com dois servidores exclusivamente loopback.
// O destino Google é mapeado para um provedor local; nenhuma conexão externa.
import {test,expect} from '@playwright/test';
import {createServer} from 'node:http';
import {once} from 'node:events';
import worker from '../../cloudflare/worker.mjs';
const origin='https://pwa-test.example.invalid';
const env={AUTH_MODE:'google-oidc',AUTH_ORIGIN:origin,AUTH_OWNER_EMAIL:'owner@example.invalid',
  AUTH_SECRET:'public-test-fixture-only-never-use-in-real-environments-1234567890',
  AUTH_GOOGLE_CLIENT_ID:'synthetic.apps.googleusercontent.com',AUTH_GOOGLE_CLIENT_SECRET:'synthetic-client-secret',
  AUTH_SESSION_VERSION:'fixture',AUTH_RATE_LIMITER:{limit:async()=>({success:true})}};
async function listen(server){server.listen(0,'127.0.0.1');await once(server,'listening');return 'http://127.0.0.1:'+server.address().port;}
async function close(server){await new Promise((resolve,reject)=>server.close(e=>e?reject(e):resolve()));}
for(const permitted of [true,false])test('OAuth: CSP '+(permitted?'permite provedor autorizado':'bloqueia provedor não autorizado'),async({page})=>{
  const provider=createServer((req,res)=>{res.setHeader('Content-Type','text/html');res.end('<h1>Provedor exclusivamente local</h1>');});
  const providerOrigin=await listen(provider);
  const login=await worker.fetch(new Request(origin+'/auth/signin',{headers:{'CF-Connecting-IP':'192.0.2.1'}}),env);
  const html=await login.text();
  const policy=login.headers.get('Content-Security-Policy').replace('https://accounts.google.com',permitted?providerOrigin:'http://127.0.0.1:1');
  const app=createServer((req,res)=>{
    if(req.url==='/auth/signin/google'){
      req.resume();res.writeHead(302,{Location:providerOrigin+'/authorization'});res.end();return;
    }
    res.writeHead(200,{'Content-Type':'text/html','Content-Security-Policy':policy});res.end(html);
  });
  try{
    const appOrigin=await listen(app);
    const violations=[];page.on('console',msg=>{if(msg.text().includes('form-action'))violations.push(msg.text());});
    await page.goto(appOrigin+'/auth/signin');
    await page.getByRole('button',{name:'Continuar com Google'}).click();
    if(permitted){
      await expect(page).toHaveURL(providerOrigin+'/authorization');
      await expect(page.getByRole('heading',{name:'Provedor exclusivamente local'})).toBeVisible();
    }else{
      await expect.poll(()=>violations.length).toBeGreaterThan(0);
      await expect(page).toHaveURL(appOrigin+'/auth/signin');
    }
  }finally{await close(app);await close(provider);}
});
