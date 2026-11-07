// Gateway do preview privado, sem backend pastoral. Access é o modo original;
// Google OIDC exige seleção e configuração explícitas, sem fallback anônimo.
import {packageFiles} from './package-files.mjs';
import {ownerGate} from './owner-auth.mjs';

const allowedAssets=new Set(packageFiles.map(p=>'/'+p.replace(/^public\//,'')));
const securityHeaders={
  'Cache-Control':'no-store',
  'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer',
  'X-Frame-Options':'DENY',
  'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; worker-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
};
function secured(response,head=false,googleLogin=false){
  const headers=new Headers(response.headers);
  for(const [name,value]of Object.entries(securityHeaders))headers.set(name,value);
  // A política da página que contém o formulário também governa seu redirect.
  // Somente o login permite a origem exata do Google; ativos privados não mudam.
  if(googleLogin)headers.set('Content-Security-Policy',securityHeaders['Content-Security-Policy'].replace("form-action 'self'","form-action 'self' https://accounts.google.com"));
  if (googleLogin) {
  headers.set('Referrer-Policy', 'same-origin');
}
  return new Response(head?null:response.body,{status:response.status,statusText:response.statusText,headers});
}
const message=(body,status)=>secured(new Response(body,{status,headers:{'Content-Type':'text/plain; charset=utf-8'}}));
function configuration(env){
  const domain=env.ACCESS_TEAM_DOMAIN,owner=env.ACCESS_OWNER_EMAIL,aud=env.ACCESS_AUD;
  if(typeof domain!=='string'||!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.cloudflareaccess\.com$/.test(domain))return null;
  if(typeof owner!=='string'||!/^\S+@\S+\.\S+$/.test(owner)||typeof aud!=='string'||!aud.trim())return null;
  return {domain,owner:owner.toLowerCase(),aud};
}
function decode(part){
  if(!/^[\w-]+$/.test(part))throw new Error('Invalid JWT');
  return Uint8Array.from(atob(part.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
}
export async function verifyAccess(request,env,fetcher=fetch){
  const cfg=configuration(env);
  if(!cfg)return false;
  try{
    const token=request.headers.get('Cf-Access-Jwt-Assertion');
    if(!token||token.length>16384)return false;
    const parts=token.split('.');if(parts.length!==3)return false;
    const header=JSON.parse(new TextDecoder().decode(decode(parts[0])));
    const claims=JSON.parse(new TextDecoder().decode(decode(parts[1])));
    const now=Math.floor(Date.now()/1000);
    if(header.alg!=='RS256'||typeof header.kid!=='string')return false;
    if(claims.iss!==`https://${cfg.domain}`||!Number.isFinite(claims.exp)||claims.exp<=now)return false;
    if(claims.nbf!==undefined&&(!Number.isFinite(claims.nbf)||claims.nbf>now))return false;
    const audiences=Array.isArray(claims.aud)?claims.aud:[claims.aud];
    if(!audiences.includes(cfg.aud)||typeof claims.email!=='string'||claims.email.toLowerCase()!==cfg.owner)return false;
    const response=await fetcher(`https://${cfg.domain}/cdn-cgi/access/certs`,{redirect:'error',signal:AbortSignal.timeout(5000)});
    if(!response.ok)return false;
    const document=await response.json();
    const jwk=Array.isArray(document.keys)?document.keys.find(k=>k.kid===header.kid&&k.kty==='RSA'&&(!k.use||k.use==='sig')):null;
    if(!jwk)return false;
    const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
    return await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,decode(parts[2]),new TextEncoder().encode(parts[0]+'.'+parts[1]));
  }catch{return false;}
}
export default {
  async fetch(request,env){
    let sessionHeaders;
    if(env.AUTH_MODE==='google-oidc'){
      const gate=await ownerGate(request,env);
      if(gate.response)return secured(gate.response,request.method==='HEAD',request.method==='GET'&&new URL(request.url).pathname==='/auth/signin'&&gate.response.status===200);
      sessionHeaders=gate.headers;
    }else{
    if(env.AUTH_MODE&&env.AUTH_MODE!=='cloudflare-access')return message('Modo de autenticação inválido.',503);
    if(!configuration(env))return message('Preview privado ainda não configurado.',503);
    if(!await verifyAccess(request,env))return message('Acesso não autorizado.',403);
    }
    if(!['GET','HEAD'].includes(request.method))return message('Método não permitido.',405);
    let pathname;
    try{pathname=decodeURIComponent(new URL(request.url).pathname);}catch{return message('Caminho inválido.',400);}
    if(pathname==='/api'||pathname.startsWith('/api/'))return secured(Response.json({detail:'Ambiente privado de testes: API desconectada.'},{status:503}),request.method==='HEAD');
    if(pathname==='/')return secured(new Response(null,{status:302,headers:{Location:'/demo/'}}));
    if(pathname==='/demo'||pathname==='/conexao')return secured(new Response(null,{status:308,headers:{Location:pathname+'/'}}));
    const asset=pathname.endsWith('/')?pathname+'index.html':pathname;
    if(!allowedAssets.has(asset))return message('Não encontrado.',404);
    const url=new URL(request.url);url.pathname=pathname;
    try{
      const response=secured(await env.ASSETS.fetch(new Request(url,request)),request.method==='HEAD');
      for(const cookie of sessionHeaders?.getSetCookie()||[])response.headers.append('Set-Cookie',cookie);
      return response;
    }
    catch{return message('Recurso temporariamente indisponível.',503);}
  },
};
