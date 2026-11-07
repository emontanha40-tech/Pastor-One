// Fixtures locais, sem conta Google, segredo operacional ou chamadas externas.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {encode} from '@auth/core/jwt';
import worker from '../../cloudflare/worker.mjs';
import {ownerConfiguration,authConfiguration} from '../../cloudflare/owner-auth.mjs';
const origin='https://private.example.invalid';
const env={
  AUTH_MODE:'google-oidc',AUTH_ORIGIN:origin,AUTH_OWNER_EMAIL:'owner@example.invalid',
  AUTH_SECRET:'public-test-fixture-only-never-use-in-real-environments-1234567890',
  AUTH_GOOGLE_CLIENT_ID:'synthetic.apps.googleusercontent.com',AUTH_GOOGLE_CLIENT_SECRET:'synthetic-client-secret',
  AUTH_SESSION_VERSION:'test-version',AUTH_RATE_LIMITER:{limit:async()=>({success:true})},
  ASSETS:{fetch:async()=>new Response('PRIVATE-ASSET')},
};
const options=authConfiguration(env);
const request=(path='/demo/',init={})=>new Request(origin+path,init);
async function session(overrides={},maxAge=900){
  const token=await encode({secret:env.AUTH_SECRET,salt:options.cookies.sessionToken.name,maxAge,token:{sub:'synthetic-google-sub',ownerEmail:env.AUTH_OWNER_EMAIL,provider:'google',version:env.AUTH_SESSION_VERSION,absoluteExpires:Math.floor(Date.now()/1000)+900,...overrides}});
  return `${options.cookies.sessionToken.name}=${token}`;
}

test('OIDC fecha por padrão sem configuração, HTTPS ou limitador',async()=>{
  for(const overrides of [{AUTH_SECRET:''},{AUTH_GOOGLE_CLIENT_SECRET:''},{AUTH_RATE_LIMITER:undefined},{AUTH_ORIGIN:'http://private.example.invalid'},{AUTH_OWNER_EMAIL:''}]){
    assert.equal(ownerConfiguration({...env,...overrides}),null);
    assert.equal((await worker.fetch(request(),{...env,...overrides})).status,503);
  }
  assert.equal((await worker.fetch(request(),{AUTH_MODE:'unknown'})).status,503);
});
test('Anônimo não recebe rotas privadas; navegação HTML é levada ao login',async()=>{
  for(const path of ['/demo/','/design-system/icons.svg','/api/v1/eu'])assert.equal((await worker.fetch(request(path),env)).status,401);
  const response=await worker.fetch(request('/demo/',{headers:{Accept:'text/html'}}),env);
  assert.equal(response.status,302);assert.equal(response.headers.get('Location'),'/auth/signin');
});
test('Cookie inválido, Bearer e e-mail em cabeçalho não autenticam',async()=>{
  for(const headers of [{Cookie:'__Host-pastor-one.session=forged'},{Authorization:'Bearer forged'},{'Cf-Access-Authenticated-User-Email':env.AUTH_OWNER_EMAIL}])assert.equal((await worker.fetch(request('/demo/',{headers}),env)).status,401);
});
test('Sessão criptografada do proprietário libera ativo e mantém cookie seguro',async()=>{
  const response=await worker.fetch(request('/demo/',{headers:{Cookie:await session()}}),env);
  assert.equal(response.status,200);assert.equal(await response.text(),'PRIVATE-ASSET');
  assert.equal(response.headers.get('Cache-Control'),'no-store');
  assert.match(response.headers.get('Content-Security-Policy'),/form-action 'self'$/);
  const cookie=response.headers.getSetCookie().find(c=>c.startsWith('__Host-pastor-one.session='));
  assert.ok(cookie);for(const flag of ['HttpOnly','Secure','SameSite=Lax','Path=/'])assert.ok(cookie.includes(flag));
  assert.equal(cookie.includes('Domain='),false);
});
test('Sessão expirada, usuário diferente ou versão revogada são recusados',async()=>{
  for(const [overrides,maxAge]of [[{},-120],[{absoluteExpires:0},900],[{ownerEmail:'other@example.invalid'},900],[{version:'revoked'},900]]){
    assert.equal((await worker.fetch(request('/demo/',{headers:{Cookie:await session(overrides,maxAge)}}),env)).status,401);
  }
});
test('Sessão não pode acessar API real, arquivos internos ou métodos de escrita',async()=>{
  const headers={Cookie:await session()};
  assert.equal((await worker.fetch(request('/api/v1/eu',{headers}),env)).status,503);
  for(const path of ['/app/','/studio/','/.env','/cloudflare/owner-auth.mjs'])assert.equal((await worker.fetch(request(path,{headers}),env)).status,404);
  assert.equal((await worker.fetch(request('/demo/',{method:'POST',headers}),env)).status,405);
});
test('Política OAuth aceita somente Google, e-mail verificado e proprietário exato',async()=>{
  const account={provider:'google'},profile={sub:'synthetic-sub',email:env.AUTH_OWNER_EMAIL,email_verified:true};
  assert.equal(await options.callbacks.signIn({account,profile}),true);
  for(const p of [{...profile,email_verified:false},{...profile,email:'other@example.invalid'},{...profile,sub:''}])assert.equal(await options.callbacks.signIn({account,profile:p}),false);
  assert.equal(await options.callbacks.signIn({account:{provider:'other'},profile}),false);
  const token=await options.callbacks.jwt({token:{},account:{...account,access_token:'not-to-be-stored',refresh_token:'not-to-be-stored'},profile});
  assert.equal(token.sub,profile.sub);assert.equal(token.access_token,undefined);assert.equal(token.refresh_token,undefined);
  assert.equal((await options.callbacks.session({token})).user.email,undefined);
});
test('Cookies são HttpOnly/Secure/SameSite=Lax e provider exige PKCE/state/nonce',()=>{
  for(const cookie of Object.values(options.cookies)){
    assert.ok(cookie.name.startsWith('__Host-'));assert.equal(cookie.options.httpOnly,true);assert.equal(cookie.options.secure,true);assert.equal(cookie.options.sameSite,'lax');assert.equal(cookie.options.path,'/');assert.equal(cookie.options.domain,undefined);
  }
  assert.deepEqual(options.providers[0].options.checks,['pkce','state','nonce']);
});
test('Login respeita limitador, falha fechada, método e origem',async()=>{
  const headers={'CF-Connecting-IP':'192.0.2.1'};
  assert.equal((await worker.fetch(request('/auth/signin',{headers}),{...env,AUTH_RATE_LIMITER:{limit:async()=>({success:false})}})).status,429);
  assert.equal((await worker.fetch(request('/auth/signin',{headers}),{...env,AUTH_RATE_LIMITER:{limit:async()=>{throw new Error('offline');}}})).status,503);
  assert.equal((await worker.fetch(request('/auth/signin'),env)).status,503);
  assert.equal((await worker.fetch(request('/auth/signout',{method:'POST',headers:{...headers,Origin:'https://evil.example.invalid'}}),env)).status,403);
  assert.equal((await worker.fetch(request('/auth/session',{headers}),env)).status,404);
});
test('Login gera CSRF pela biblioteca; POST sem CSRF não libera sessão',async()=>{
  const headers={'CF-Connecting-IP':'192.0.2.1'};
  const login=await worker.fetch(request('/auth/signin',{headers}),env);
  assert.equal(login.status,200);assert.ok((await login.text()).includes('Continuar com Google'));
  assert.match(login.headers.get('Content-Security-Policy'),/form-action 'self' https:\/\/accounts\.google\.com$/);
  assert.ok(login.headers.getSetCookie().some(c=>c.startsWith('__Host-pastor-one.csrf=')&&c.includes('HttpOnly')&&c.includes('Secure')));
  const forged=await worker.fetch(request('/auth/signin/google',{method:'POST',headers:{...headers,Origin:origin,'Content-Type':'application/x-www-form-urlencoded'},body:'csrfToken=forged'}),env);
  assert.equal(forged.headers.getSetCookie().some(c=>c.startsWith('__Host-pastor-one.session=')),false);
  assert.equal((await worker.fetch(new Request('https://evil.example.invalid/demo/'),env)).status,403);
});
test('Logout exige CSRF válido e apaga o cookie de sessão',async()=>{
  const headers={'CF-Connecting-IP':'192.0.2.1'};
  const login=await worker.fetch(request('/auth/signin',{headers}),env);
  const csrf=(await login.text()).match(/name="csrfToken" value="([^"]+)"/)[1];
  const cookie=login.headers.getSetCookie().map(c=>c.split(';')[0]).join('; ')+'; '+await session();
  const logout=await worker.fetch(request('/auth/signout',{method:'POST',headers:{...headers,Origin:origin,Cookie:cookie,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({csrfToken:csrf})}),env);
  assert.equal(logout.status,302);
  assert.ok(logout.headers.getSetCookie().some(c=>c.startsWith('__Host-pastor-one.session=;')&&c.includes('Max-Age=0')));
});
test('Corpo excessivo sem Content-Length é recusado antes do OAuth',async()=>{
  const result=await worker.fetch(request('/auth/signin/google',{method:'POST',headers:{Origin:origin,'CF-Connecting-IP':'192.0.2.1'},body:'x'.repeat(8193)}),env);
  assert.equal(result.status,413);
});
test('Manifest e ícones PWA continuam privados e exigem sessão válida',async()=>{
  for(const path of ['/pwa/manifest.webmanifest','/pwa/apple-touch-icon.png','/pwa/splash-1320x2868.png']){
    assert.equal((await worker.fetch(request(path),env)).status,401);
    const response=await worker.fetch(request(path,{headers:{Cookie:await session()}}),env);
    assert.equal(response.status,200);assert.equal(response.headers.get('Cache-Control'),'no-store');
  }
});
