// Ícone do app Pastor One (arte do pastor, 15/11/2026): P dourado com a cruz branca (public/pwa/simbolo-app.svg)
// sobre azul-marinho com luz suave no alto. Gera os PNGs da pasta public/pwa. Uso: node scripts/gerar-icone-app.mjs
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const caminho = (rel) => fileURLToPath(new URL(rel, import.meta.url));
const simbolo = (await readFile(caminho('../public/pwa/simbolo-app.svg'), 'utf8')).replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/<title>.*?<\/title>/, '');
const icone = (tam, { margem = 0.17, cantos = true } = {}) => {
  const lado = tam * (1 - 2 * margem), r = cantos ? tam * 0.225 : 0;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${tam}" height="${tam}" viewBox="0 0 ${tam} ${tam}">
  <defs><linearGradient id="f" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="#1e4a72"/><stop offset=".55" stop-color="#11304f"/><stop offset="1" stop-color="#0a1d33"/></linearGradient>
  <radialGradient id="luz" cx=".3" cy=".1" r=".8"><stop offset="0" stop-color="#ffffff" stop-opacity=".16"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient></defs>
  <rect width="${tam}" height="${tam}" rx="${r}" fill="url(#f)"/><rect width="${tam}" height="${tam}" rx="${r}" fill="url(#luz)"/>
  <svg x="${(tam - lado) / 2}" y="${(tam - lado) / 2}" width="${lado}" height="${lado}" viewBox="0 0 100 100">${simbolo}</svg></svg>`);
};
const saidas = [['apple-touch-icon.png', 180, { cantos: false }], ['icon-192.png', 192, {}], ['icon-512.png', 512, {}], ['icon-maskable-512.png', 512, { margem: 0.25, cantos: false }]];
for (const [nome, tam, op] of saidas) await sharp(icone(tam, op)).png().toFile(caminho(`../public/pwa/${nome}`));
await sharp(icone(1024)).png().toFile(caminho('../artifacts/icone-pastor-one-1024.png'));
console.log('ícones gerados:', saidas.map((s) => s[0]).join(', '));
