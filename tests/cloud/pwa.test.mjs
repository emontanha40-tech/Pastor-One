import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import worker from '../../cloudflare/worker.mjs';
import {packageFiles} from '../../cloudflare/package-files.mjs';
const read=name=>readFile(new URL('../../'+name,import.meta.url));
test('Manifest mantém escopo OAuth e conexao na mesma origem, sem identificação privada',async()=>{
  const manifest=JSON.parse(await read('public/pwa/manifest.webmanifest'));
  assert.equal(manifest.display,'standalone');assert.equal(manifest.scope,'/');
  assert.equal(manifest.start_url,'/pastor/#/painel');assert.equal(manifest.id,'/pastor/');   // WEB-APP-02: o app instalado é o modo real
  assert.equal(manifest.name,'Pastor One');assert.equal(manifest.orientation,undefined);
  for(const icon of manifest.icons)assert.ok(packageFiles.includes('public'+icon.src));
});
test('PNGs locais têm dimensões corretas para ícones e splash do iPhone',async()=>{
  for(const [name,w,h]of [['apple-touch-icon',180,180],['icon-192',192,192],['icon-512',512,512],['icon-maskable-512',512,512],['splash-1320x2868',1320,2868],['splash-2868x1320',2868,1320]]){
    const png=await read('public/pwa/'+name+'.png');
    assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    assert.equal(png.readUInt32BE(16),w);assert.equal(png.readUInt32BE(20),h);
  }
});
test('Metadados iOS não desabilitam zoom e não registram cache offline',async()=>{
  for(const name of ['public/demo/index.html','public/conexao/index.html','public/pastor/index.html']){
    const html=(await read(name)).toString();
    assert.match(html,/viewport-fit=cover/);assert.match(html,/crossorigin="use-credentials"/);
    assert.match(html,/apple-touch-icon/);assert.match(html,/apple-touch-startup-image/);
    assert.doesNotMatch(html,/user-scalable=no|maximum-scale=1|serviceWorker|caches\.open/);
  }
  assert.equal(packageFiles.filter(p=>p.startsWith('public/pwa/')).length,9);   // +simbolo-app.svg (arte oficial)
  assert.equal(packageFiles.length,36);   /* +inicio.js, inicio.css (Início estilo app, 15/11/2026) */ //   // +real-data.js (14/11) · +secoes, rotas (15/11) · +graficos.js, assistente.js (IA e visual, 15/11/2026)
});
test('Metadados PWA não abrem exceção na autenticação do Worker',async()=>{
  for(const file of packageFiles.filter(p=>p.startsWith('public/pwa/'))){
    const response=await worker.fetch(new Request('https://private.example.invalid/'+file.slice(7)),{});
    assert.equal(response.status,503);assert.equal(response.headers.get('Cache-Control'),'no-store');
    assert.match(response.headers.get('Content-Security-Policy'),/worker-src 'none'/);
  }
});
