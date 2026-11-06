// Empacotamento local, sem instalação, rede, substituição ou limpeza de diretórios.
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFile,lstat,realpath,mkdir,writeFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {packageFiles} from '../cloudflare/package-files.mjs';

const root=await realpath(fileURLToPath(new URL('../',import.meta.url)));
if(await realpath(process.cwd())!==root)throw new Error('Execute somente na raiz física do Pastor One.');
if(process.argv.length!==2)throw new Error('Este comando não aceita argumentos.');
const output=path.join(root,'dist/pastor-one-cloud');
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
async function safePath(relative) {
  let current=root;
  for(const part of relative.split('/')){
    if(!part||part==='..'||part==='.')throw new Error('Caminho inválido.');
    current=path.join(current,part);
    try {if((await lstat(current)).isSymbolicLink())throw new Error('Link simbólico recusado: '+relative);}
    catch(e){if(e.code!=='ENOENT')throw e;}
  }
  return current;
}
const contents=new Map();
for(const source of packageFiles){
  const file=await safePath(source);
  if(!(await lstat(file)).isFile())throw new Error('Origem irregular: '+source);
  contents.set(source.replace(/^public\//,''),await readFile(file));
}
await safePath('dist/pastor-one-cloud');
let exists=false;
try {await lstat(output);exists=true;}catch(e){if(e.code!=='ENOENT')throw e;}
if(!exists){
  await mkdir(output,{recursive:true});
  for(const [relative,bytes]of contents){
    const target=path.join(output,relative);
    await mkdir(path.dirname(target),{recursive:true});
    await writeFile(target,bytes,{flag:'wx'});
  }
}
async function inventory(directory,prefix=''){
  const names=[];
  for(const entry of await readdir(directory,{withFileTypes:true})){
    if(entry.isSymbolicLink())throw new Error('Link no pacote.');
    const rel=prefix+entry.name;
    if(entry.isDirectory())names.push(...await inventory(path.join(directory,entry.name),rel+'/'));
    else if(entry.isFile())names.push(rel);
    else throw new Error('Arquivo especial no pacote.');
  }
  return names;
}
const actual=await inventory(output);
if(JSON.stringify(actual.sort())!==JSON.stringify([...contents.keys()].sort()))throw new Error('Pacote contém arquivos inesperados; nada será excluído ou sobrescrito.');
for(const [relative,bytes]of contents){
  if(digest(await readFile(path.join(output,relative)))!==digest(bytes))throw new Error('Pacote divergente; nada será sobrescrito: '+relative);
}
const manifest=Object.fromEntries([...contents].map(([rel,bytes])=>[rel,digest(bytes)]));
const reportPath=await safePath('artifacts/fase1-cloud/package-manifest.json');
await mkdir(path.dirname(reportPath),{recursive:true});
try {await writeFile(reportPath,JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});}
catch(e){if(e.code!=='EEXIST'||JSON.stringify(JSON.parse(await readFile(reportPath,'utf8')))!==JSON.stringify(manifest))throw e;}
console.log(JSON.stringify({output:path.relative(root,output),files:contents.size,integrity:'SHA-256 conferido',existingPackage:exists,manifest:'artifacts/fase1-cloud/package-manifest.json'},null,2));
