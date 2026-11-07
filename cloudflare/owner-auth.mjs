// Auth.js faz OAuth, CSRF e criptografia da sessão. Este módulo só aplica a política
// do preview de proprietário único; não é autorização de dados pastorais multiusuário.
import {Auth} from '@auth/core';
import Google from '@auth/core/providers/google';

const lifetime=15*60;
const cookieOptions={httpOnly:true,secure:true,sameSite:'lax',path:'/'};
const names={sessionToken:'session',callbackUrl:'callback',csrfToken:'csrf',pkceCodeVerifier:'pkce',state:'state',nonce:'nonce'};
const cookies=Object.fromEntries(Object.entries(names).map(([key,suffix])=>[key,{name:`__Host-pastor-one.${suffix}`,options:{...cookieOptions,maxAge:lifetime}}]));
const plain=(text,status)=>new Response(text,{status,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}});
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function ownerConfiguration(env){
  try{
    const origin=new URL(env.AUTH_ORIGIN);
    if(origin.protocol!=='https:'||origin.origin!==env.AUTH_ORIGIN)return null;
    if(typeof env.AUTH_OWNER_EMAIL!=='string'||!/^\S+@\S+\.\S+$/.test(env.AUTH_OWNER_EMAIL))return null;
    if(typeof env.AUTH_SECRET!=='string'||env.AUTH_SECRET.length<32)return null;
    if(typeof env.AUTH_GOOGLE_CLIENT_ID!=='string'||!env.AUTH_GOOGLE_CLIENT_ID.endsWith('.apps.googleusercontent.com'))return null;
    if(typeof env.AUTH_GOOGLE_CLIENT_SECRET!=='string'||env.AUTH_GOOGLE_CLIENT_SECRET.length<8)return null;
    if(typeof env.AUTH_SESSION_VERSION!=='string'||!env.AUTH_SESSION_VERSION.trim())return null;
    if(typeof env.AUTH_RATE_LIMITER?.limit!=='function')return null;
    return {origin:origin.origin,email:env.AUTH_OWNER_EMAIL.toLowerCase(),version:env.AUTH_SESSION_VERSION};
  }catch{return null;}
}

export function authConfiguration(env){
  const cfg=ownerConfiguration(env);
  if(!cfg)throw new Error('Autenticação não configurada.');
  const ownerProfile=(account,profile)=>account?.provider==='google'&&profile?.email_verified===true&&typeof profile.sub==='string'&&profile.sub.length>0&&typeof profile.email==='string'&&profile.email.toLowerCase()===cfg.email;
  return {
    basePath:'/auth',trustHost:true,secret:env.AUTH_SECRET,useSecureCookies:true,
    providers:[Google({clientId:env.AUTH_GOOGLE_CLIENT_ID,clientSecret:env.AUTH_GOOGLE_CLIENT_SECRET,checks:['pkce','state','nonce'],authorization:{params:{scope:'openid email',prompt:'select_account',access_type:'online'}}})],
    session:{strategy:'jwt',maxAge:lifetime},jwt:{maxAge:lifetime},cookies,
    // Nunca registrar tokens, códigos OAuth, cookies, perfil ou respostas de erro.
    logger:{error(){},warn(){},debug(){}},
    callbacks:{
      async signIn({account,profile}){return ownerProfile(account,profile);},
      async redirect(){return cfg.origin+'/demo/';},
      async jwt({token,account,profile}){
        if(account){
          if(!ownerProfile(account,profile))return null;
          // Tokens de acesso, refresh e ID do Google nunca são guardados na sessão.
          return {sub:profile.sub,ownerEmail:cfg.email,provider:'google',version:cfg.version,absoluteExpires:Math.floor(Date.now()/1000)+lifetime};
        }
        if(token?.provider!=='google'||token.ownerEmail!==cfg.email||token.version!==cfg.version||typeof token.sub!=='string'||!Number.isFinite(token.absoluteExpires)||token.absoluteExpires<=Date.now()/1000)return null;
        return token;
      },
      async session({token}){return {user:{id:token.sub},expires:new Date(token.absoluteExpires*1000).toISOString()};},
    },
  };
}

async function libraryRequest(request,env,pathname){
  const cfg=ownerConfiguration(env);
  const url=new URL(pathname,cfg.origin);
  const headers=new Headers();
  // Não aceitar Bearer, Forwarded ou Host do cliente como identidade/origem.
  if(request.headers.has('cookie'))headers.set('Cookie',request.headers.get('cookie'));
  return Auth(new Request(url,{headers}),authConfiguration(env));
}

export async function ownerGate(request,env){
  const cfg=ownerConfiguration(env);
  if(!cfg)return {response:plain('Autenticação privada ainda não configurada.',503)};
  const url=new URL(request.url);
  if(url.origin!==cfg.origin)return {response:plain('Origem recusada.',403)};
  const authPath=url.pathname==='/auth'||url.pathname.startsWith('/auth/');
  if(authPath){
    const allowed={GET:['/auth/signin','/auth/error','/auth/signout','/auth/callback/google'],POST:['/auth/signin/google','/auth/signout']};
    if(!allowed[request.method]?.includes(url.pathname))return {response:plain('Não encontrado.',404)};
    if(request.method==='POST'&&request.headers.get('Origin')!==cfg.origin)return {response:plain('Origem recusada.',403)};
    if(Number(request.headers.get('Content-Length')||0)>8192)return {response:plain('Solicitação muito grande.',413)};
    if(request.method==='POST'){
      // Limitar também corpos sem Content-Length antes de entregá-los à biblioteca.
      const reader=request.body?.getReader();const chunks=[];let size=0;
      try{
        if(reader)while(true){
          const {done,value}=await reader.read();if(done)break;
          size+=value.byteLength;
          if(size>8192){await reader.cancel();return {response:plain('Solicitação muito grande.',413)};}
          chunks.push(value);
        }
      }catch{return {response:plain('Solicitação inválida.',400)};}
      request=new Request(request.url,{method:'POST',headers:request.headers,body:new Blob(chunks)});
    }
    const ip=request.headers.get('CF-Connecting-IP');
    if(!ip)return {response:plain('Contexto de rede indisponível.',503)};
    try{
      // Binding real obrigatório. Nunca usar contador volátil em memória na nuvem.
      const key=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(ip)))).map(x=>x.toString(16).padStart(2,'0')).join('');
      const global=await env.AUTH_RATE_LIMITER.limit({key:'owner-auth:all'});
      const individual=await env.AUTH_RATE_LIMITER.limit({key:'owner-auth:ip:'+key});
      if(!global.success||!individual.success)return {response:new Response('Tente novamente mais tarde.',{status:429,headers:{'Retry-After':'60','Cache-Control':'no-store'}})};
    }catch{return {response:plain('Proteção de tentativas indisponível.',503)};}
    if(url.pathname==='/auth/signin'&&request.method==='GET'){
      let csrf,data;
      try{csrf=await libraryRequest(request,env,'/auth/csrf');data=await csrf.json();}
      catch{return {response:plain('Não foi possível iniciar o acesso.',503)};}
      if(!data?.csrfToken)return {response:plain('Não foi possível iniciar o acesso.',503)};
      const headers=new Headers(csrf.headers);headers.set('Content-Type','text/html; charset=utf-8');
      return {response:new Response(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Acesso privado — Pastor One</title><h1>Pastor One</h1><p>Beta privado. Acesso exclusivo ao proprietário autorizado.</p><form method="post" action="/auth/signin/google"><input type="hidden" name="csrfToken" value="${escape(data.csrfToken)}"><button type="submit">Continuar com Google</button></form></html>`,{headers})};
    }
    // CSRF, troca do código, PKCE, state, nonce e ID token são tratados pela biblioteca.
    try{return {response:await Auth(request,authConfiguration(env))};}
    catch{return {response:plain('Não foi possível concluir o acesso.',503)};}
  }
  let response;
  try{response=await libraryRequest(request,env,'/auth/session');}catch{return {response:plain('Sessão indisponível.',503)};}
  let session;try{session=await response.json();}catch{return {response:plain('Sessão indisponível.',503)};}
  if(!session?.user?.id||Date.parse(session.expires)<=Date.now()){
    const headers=new Headers(response.headers);
    if(request.headers.get('Accept')?.includes('text/html')&&request.method==='GET'){
      headers.set('Location','/auth/signin');return {response:new Response(null,{status:302,headers})};
    }
    return {response:new Response('Sessão necessária.',{status:401,headers})};
  }
  return {headers:response.headers};
}
