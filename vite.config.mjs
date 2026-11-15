import { defineConfig } from 'vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { API_GET, API_POST } from './public/conexao/rotas.js';
const project=path.dirname(fileURLToPath(import.meta.url));
const root=path.join(project,'public');
// Modo real LOCAL (opcional): PASTOR_ONE_API=http://127.0.0.1:8000 repassa só /api/v1 ao backend do Meu Assessor,
// na MESMA origem do estúdio (cookie HttpOnly do backend). Só loopback; sem a variável, a API segue desconectada (503).
const apiTarget=(()=>{const v=process.env.PASTOR_ONE_API||'';return /^http:\/\/127\.0\.0\.1:\d{2,5}$/.test(v)?v:'';})();
const apiPosts=new Set(API_POST);   // lista fechada única (public/conexao/rotas.js)
const headers={
  'Cache-Control':'no-store',
  'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer',
  'X-Frame-Options':'DENY',
  // Política exclusiva do dev server: nonce para CSS/HMR e websocket só em loopback.
  'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'nonce-pastor-one-local-dev'; img-src 'self' data:; connect-src 'self' ws://127.0.0.1:4180; worker-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
};
export default defineConfig({
  root, publicDir:false, envDir:false, appType:'mpa',
  cacheDir:path.join(project,'.cache/vite'),
  html:{cspNonce:'pastor-one-local-dev'},
  server:{
    host:'127.0.0.1',port:4180,strictPort:true,cors:false,headers,
    ...(apiTarget?{proxy:{'/api/v1':{target:apiTarget,changeOrigin:false,xfwd:false}}}:{}),
    fs:{strict:true,allow:[root],deny:['**/.env*','**/.git/**','**/credenciais/**','**/dados/**','**/*.pem','**/*.key']},
  },
  plugins:[{
    name:'pastor-one-isolated-studio',
    configureServer(server){
      server.middlewares.use((req,res,next)=>{
        let pathname;
        try{pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);}catch{res.statusCode=400;res.end();return;}
        // A cópia original é preservada, mas não executada pelo estúdio/HMR.
        if(pathname==='/app'||pathname.startsWith('/app/')){res.statusCode=403;res.end('Interface de referência preservada. Use o preview estático.');return;}
        if(apiTarget&&pathname.startsWith('/api/v1/')){
          if(((req.method==='GET'||req.method==='HEAD')&&API_GET.test(pathname))||(req.method==='POST'&&apiPosts.has(pathname))){next();return;}
          if(req.method==='GET'||req.method==='HEAD'){res.statusCode=404;res.end();return;}
          res.statusCode=405;res.end();return;
        }
        if(pathname.startsWith('/api/')){
          res.statusCode=503;res.setHeader('Content-Type','application/json');
          res.end(JSON.stringify({detail:'Estúdio isolado: API real não conectada.'}));return;
        }
        if(!['GET','HEAD'].includes(req.method)){res.statusCode=405;res.end();return;}
        next();
      });
    },
  }],
});
