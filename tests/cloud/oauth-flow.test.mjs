// Fluxo Auth.js completo com Google simulado. Nenhuma rede/credencial operacional.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker from '../../cloudflare/worker.mjs';
const origin='https://pastor-one.emontanha40.workers.dev';
const issuer='https://accounts.google.com';
const env={AUTH_MODE:'google-oidc',AUTH_ORIGIN:origin,AUTH_OWNER_EMAIL:'owner@example.invalid',
  AUTH_SECRET:'public-test-fixture-only-never-use-in-real-environments-1234567890',
  AUTH_GOOGLE_CLIENT_ID:'synthetic.apps.googleusercontent.com',AUTH_GOOGLE_CLIENT_SECRET:'synthetic-client-secret',
  AUTH_SESSION_VERSION:'fixture-v1',AUTH_RATE_LIMITER:{limit:async()=>({success:true})},
  ASSETS:{fetch:async()=>new Response('PRIVATE-ASSET')}};
const b64=value=>Buffer.from(value).toString('base64url');
async function flow(t,{claims={},stateTampered=false,omitCookies=false}={}){
  const keys=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
  const jwk={...await crypto.subtle.exportKey('jwk',keys.publicKey),kid:'fixture',alg:'RS256',use:'sig'};
  const jar=new Map();let authorization,tokenCalls=0;
  const request=async(path,init={})=>{
    const headers=new Headers(init.headers);headers.set('CF-Connecting-IP','192.0.2.1');
    if(!omitCookies||!path.startsWith('/auth/callback'))headers.set('Cookie',[...jar].map(([k,v])=>k+'='+v).join('; '));
    const result=await worker.fetch(new Request(origin+path,{...init,headers}),env);
    for(const cookie of result.headers.getSetCookie()){
      const first=cookie.split(';')[0],i=first.indexOf('=');jar.set(first.slice(0,i),first.slice(i+1));
    }
    return result;
  };
  t.mock.method(globalThis,'fetch',async(input,init)=>{
    const url=typeof input==='string'?input:input.url??String(input);
    if(url===issuer+'/.well-known/openid-configuration')return Response.json({issuer,authorization_endpoint:issuer+'/o/oauth2/v2/auth',token_endpoint:'https://oauth2.googleapis.com/token',jwks_uri:'https://www.googleapis.com/oauth2/v3/certs',userinfo_endpoint:'https://openidconnect.googleapis.com/v1/userinfo',response_types_supported:['code'],subject_types_supported:['public'],id_token_signing_alg_values_supported:['RS256'],code_challenge_methods_supported:['S256']});
    if(url==='https://www.googleapis.com/oauth2/v3/certs')return Response.json({keys:[jwk]});
    if(url==='https://oauth2.googleapis.com/token'){
      tokenCalls++;
      const body=new URLSearchParams(init.body);
      assert.equal(body.get('redirect_uri'),origin+'/auth/callback/google');
      const verifier=body.get('code_verifier');assert.ok(verifier);
      assert.equal(b64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))),authorization.searchParams.get('code_challenge'));
      const now=Math.floor(Date.now()/1000);
      const payload={iss:issuer,aud:env.AUTH_GOOGLE_CLIENT_ID,sub:'fixture-owner-sub',email:env.AUTH_OWNER_EMAIL,email_verified:true,iat:now,exp:now+300,nonce:authorization.searchParams.get('nonce'),...claims};
      const signed=b64(JSON.stringify({alg:'RS256',kid:'fixture'}))+'.'+b64(JSON.stringify(payload));
      const signature=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',keys.privateKey,new TextEncoder().encode(signed));
      return Response.json({token_type:'Bearer',access_token:'synthetic-provider-access-token',expires_in:300,id_token:signed+'.'+b64(signature)});
    }
    throw new Error('Rede não prevista recusada no teste OAuth');
  });
  const login=await request('/auth/signin');assert.equal(login.status,200);
  const csrf=(await login.text()).match(/name="csrfToken" value="([^"]+)"/)[1];
  const signin=await request('/auth/signin/google',{method:'POST',headers:{Origin:origin,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({csrfToken:csrf,callbackUrl:'https://evil.example.invalid/'})});
  assert.equal(signin.status,302);
  authorization=new URL(signin.headers.get('Location'));
  assert.equal(authorization.origin,issuer);
  assert.equal(authorization.searchParams.get('redirect_uri'),origin+'/auth/callback/google');
  for(const p of ['state','nonce','code_challenge'])assert.ok(authorization.searchParams.get(p));
  assert.equal(authorization.searchParams.get('code_challenge_method'),'S256');
  const state=stateTampered?'forged':authorization.searchParams.get('state');
  const callback=await request('/auth/callback/google?'+new URLSearchParams({code:'synthetic-code',state}));
  const asset=await request('/demo/');
  return {callback,asset,tokenCalls};
}
test('OAuth completo: callback planejado, PKCE e sessão do proprietário sem redirect externo',async t=>{
  const {callback,asset,tokenCalls}=await flow(t);
  assert.equal(tokenCalls,1,callback.headers.get('Location'));assert.equal(callback.status,302);
  assert.equal(callback.headers.get('Location'),origin+'/demo/');
  assert.equal(asset.status,200);assert.equal(await asset.text(),'PRIVATE-ASSET');
});
for(const [name,options]of [
  ['outra conta',{claims:{email:'other@example.invalid'}}],
  ['email não verificado',{claims:{email_verified:false}}],
  ['nonce inválido',{claims:{nonce:'forged'}}],
  ['audience inválida',{claims:{aud:'other-client'}}],
  ['ID token expirado',{claims:{exp:1}}],
  ['state inválido',{stateTampered:true}],
  ['cookies de transação ausentes',{omitCookies:true}],
])test('OAuth completo recusa '+name,async t=>{
  const {asset,tokenCalls}=await flow(t,options);assert.equal(asset.status,401);
  assert.equal(tokenCalls,options.stateTampered||options.omitCookies?0:1);
});
