import { defineConfig } from 'vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const project=path.dirname(fileURLToPath(import.meta.url));
const root=path.join(project,'public');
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
