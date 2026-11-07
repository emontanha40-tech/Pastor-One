// Testes exclusivamente locais: certificados e identidade são sintéticos.
// Nenhuma consulta ao Cloudflare Access real ou a outro backend.
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import worker,{verifyAccess} from '../../cloudflare/worker.mjs';
import {packageFiles} from '../../cloudflare/package-files.mjs';
import {readFile,readdir} from 'node:fs/promises';
import path from 'node:path';

const env={ACCESS_TEAM_DOMAIN:'pastor-one-unit-tests.cloudflareaccess.com',ACCESS_AUD:'synthetic-audience',ACCESS_OWNER_EMAIL:'owner@example.invalid'};
let keys,jwk,realFetch;
const b64=bytes=>Buffer.from(bytes).toString('base64url');
async function jwt(overrides={},headerOverrides={}){
  const now=Math.floor(Date.now()/1000);
  const h=b64(JSON.stringify({alg:'RS256',kid:'test-key',...headerOverrides}));
  const p=b64(JSON.stringify({iss:`https://${env.ACCESS_TEAM_DOMAIN}`,aud:[env.ACCESS_AUD],email:env.ACCESS_OWNER_EMAIL,exp:now+300,nbf:now-5,...overrides}));
  const signature=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',keys.privateKey,new TextEncoder().encode(h+'.'+p));
  return h+'.'+p+'.'+b64(signature);
}
const request=(url='/demo/',token,method='GET')=>new Request('https://private.example.invalid'+url,{method,headers:token?{'Cf-Access-Jwt-Assertion':token}:{}});
const certs=async url=>{
  assert.equal(url,`https://${env.ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs`);
  return Response.json({keys:[jwk]});
};
before(async()=>{
  keys=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
  jwk={...await crypto.subtle.exportKey('jwk',keys.publicKey),kid:'test-key',use:'sig'};
  realFetch=globalThis.fetch;globalThis.fetch=certs;
});
after(()=>{globalThis.fetch=realFetch;});

test('Configuração vazia fecha todos os caminhos sem consultar ativos',async()=>{
  for(const url of ['/','/demo/','/design-system/icons.svg','/api/v1/eu']){
    const response=await worker.fetch(request(url),{});
    assert.equal(response.status,503);assert.equal(response.headers.get('Cache-Control'),'no-store');
  }
});
test('Ausência de JWT e cabeçalhos forjados não liberam acesso',async()=>{
  assert.equal((await worker.fetch(request(),env)).status,403);
  const forged=request('/demo/','abc.def.ghi');forged.headers.set('Cf-Access-Authenticated-User-Email',env.ACCESS_OWNER_EMAIL);
  assert.equal((await worker.fetch(forged,env)).status,403);
});
test('JWT assinado exige dono, emissor, audience, validade e RS256 corretos',async()=>{
  assert.equal(await verifyAccess(request('/demo/',await jwt()),env,certs),true);
  for(const overrides of [{email:'other@example.invalid'},{iss:'https://wrong.example.invalid'},{aud:['wrong']},{exp:0},{nbf:Date.now()}]){
    assert.equal(await verifyAccess(request('/demo/',await jwt(overrides)),env,certs),false);
  }
  assert.equal(await verifyAccess(request('/demo/',await jwt({}, {alg:'none'})),env,certs),false);
});
test('Assinatura adulterada e indisponibilidade dos certificados recusam acesso',async()=>{
  const parts=(await jwt()).split('.');const signature=Buffer.from(parts[2],'base64url');signature[0]^=1;
  parts[2]=signature.toString('base64url');
  assert.equal(await verifyAccess(request('/demo/',parts.join('.')),env,certs),false);
  assert.equal(await verifyAccess(request('/demo/',await jwt()),env,async()=>{throw new Error('offline');}),false);
});
test('Domínio de certificados externo e configuração incompleta são recusados',async()=>{
  assert.equal(await verifyAccess(request(),{...env,ACCESS_TEAM_DOMAIN:'internal.example.invalid'},()=>{throw new Error('não deve consultar');}),false);
  assert.equal((await worker.fetch(request(),{...env,ACCESS_AUD:''})).status,503);
});
test('Dono autenticado recebe ativos com cabeçalhos de segurança',async()=>{
  const token=await jwt();let calls=0;
  const response=await worker.fetch(request('/demo/?v=5',token),{...env,ASSETS:{fetch:async req=>{
    calls++;assert.equal(new URL(req.url).pathname,'/demo/');return new Response('<html lang="pt-BR"></html>',{headers:{'Content-Type':'text/html'}});
  }}});
  assert.equal(calls,1);assert.equal(response.status,200);
  assert.match(response.headers.get('Content-Security-Policy'),/frame-ancestors 'none'/);
  assert.equal(response.headers.get('Cache-Control'),'no-store');
});
test('API continua 503 e originais, estúdio, segredos e métodos de escrita não são servidos',async()=>{
  const token=await jwt();
  const guarded={...env,ASSETS:{fetch:async()=>{throw new Error('Caminho indevido chegou ao binding');}}};
  assert.equal((await worker.fetch(request('/api/v1/eu',token),guarded)).status,503);
  for(const url of ['/app/','/studio/','/.env','/package.json','/demo/unknown.js','/backups/'])assert.equal((await worker.fetch(request(url,token),guarded)).status,404);
  assert.equal((await worker.fetch(request('/demo/',token,'POST'),guarded)).status,405);
});
test('Raiz retorna à aplicação; HEAD preserva status sem corpo do ativo',async()=>{
  const token=await jwt();
  const response=await worker.fetch(request('/',token),env);
  assert.equal(response.status,302);assert.equal(response.headers.get('Location'),'/demo/');
  const head=await worker.fetch(request('/marca.svg',token,'HEAD'),{...env,ASSETS:{fetch:async()=>new Response('svg')}});
  assert.equal(await head.text(),'');
});
test('Configuração de publicação mantém URLs desativadas e Worker antes dos ativos',async()=>{
  const cfg=JSON.parse(await readFile(new URL('../../cloudflare/wrangler.json',import.meta.url),'utf8'));
  assert.equal(cfg.workers_dev,false);assert.equal(cfg.preview_urls,false);assert.equal(cfg.assets.run_worker_first,true);
  assert.equal(cfg.routes,undefined);assert.equal(cfg.vars,undefined);
  assert.equal(cfg.name,'pastor-one');assert.equal(cfg.keep_vars,true);
  assert.equal(cfg.secrets,undefined);
  assert.equal(cfg.build.cwd,'.');
  assert.equal(cfg.build.command,'node scripts/package-cloud.mjs');
  assert.equal(cfg.d1_databases,undefined);assert.equal(cfg.kv_namespaces,undefined);
});
test('Rate limiter tem binding compatível e namespace único nesta configuração',async()=>{
  const cfg=JSON.parse(await readFile(new URL('../../cloudflare/wrangler.json',import.meta.url),'utf8'));
  assert.deepEqual(cfg.ratelimits,[{name:'AUTH_RATE_LIMITER',namespace_id:'73920461',simple:{limit:20,period:60}}]);
  assert.equal(new Set(cfg.ratelimits.map(r=>r.namespace_id)).size,cfg.ratelimits.length);
  assert.equal(cfg.vars?.AUTH_RATE_LIMITER,undefined);
  // Este teste não comprova exclusividade na conta Cloudflare.
});
test('Pacote contém somente a lista fechada, com bytes iguais às fontes',async()=>{
  const root=new URL('../../',import.meta.url);const output=new URL('../../dist/pastor-one-cloud-pwa/',import.meta.url);
  async function inventory(url,prefix=''){
    const files=[];
    for(const e of await readdir(url,{withFileTypes:true})){
      assert.equal(e.isSymbolicLink(),false);
      if(e.isDirectory())files.push(...await inventory(new URL(e.name+'/',url),prefix+e.name+'/'));
      else files.push(prefix+e.name);
    }
    return files;
  }
  const expected=packageFiles.map(p=>p.replace(/^public\//,''));
  assert.deepEqual((await inventory(output)).sort(),expected.sort());
  for(const source of packageFiles)assert.deepEqual(await readFile(new URL(source,root)),await readFile(new URL(source.replace(/^public\//,''),output)));
  assert.equal(packageFiles.some(p=>/public\/(app|studio)\/|public\/index.html/.test(p)),false);
});
