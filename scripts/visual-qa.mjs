// Execução local em ambiente mínimo; nenhum token herdado pelo navegador.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const mode=process.argv[2];
if(!['test','smoke','functional','candidates','install','diagnostic'].includes(mode)||process.argv.length!==3)throw new Error('Modo fechado: test, smoke, functional, candidates, diagnostic ou install');
const isolatedHome=path.join(root,'.cache/browser-home');mkdirSync(isolatedHome,{recursive:true});
const env={HOME:isolatedHome,PATH:process.env.PATH||'/usr/local/bin:/usr/bin:/bin',LANG:'pt_BR.UTF-8',TZ:'America/Sao_Paulo',PLAYWRIGHT_BROWSERS_PATH:path.join(root,'.cache/ms-playwright')};
if(process.env.PASTOR_ONE_QA_PORT)env.PASTOR_ONE_QA_PORT=process.env.PASTOR_ONE_QA_PORT;
if(process.env.TMPDIR)env.TMPDIR=process.env.TMPDIR;
const args=mode==='install'?['install','chromium','--only-shell']:['test','--config=playwright.config.mjs',...(mode==='candidates'?['--update-snapshots']:[]),...(mode==='functional'?['--grep-invert','visual:']:[]),...(mode==='smoke'?['--grep','smoke:|isolamento:|tokens:|acesso:']:[])];
const child=spawn(process.execPath,mode==='diagnostic'?[path.join(root,'scripts/diagnose-rendering.mjs')]:[path.join(root,'node_modules/playwright/cli.js'),...args],{cwd:root,env,stdio:'inherit',shell:false});
process.on('SIGINT',()=>child.kill('SIGINT'));
process.on('SIGTERM',()=>child.kill('SIGTERM'));
child.on('error',()=>{console.error('Não foi possível iniciar o QA local.');process.exitCode=1;});
child.on('exit',code=>{process.exitCode=code??1;});
