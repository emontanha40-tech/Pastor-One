// Monta deploy/aws/dist/site com a MESMA lista fechada usada no Worker (cloudflare/package-files.mjs).
// Nada fora da lista vai para o servidor (nem a interface antiga, nem o estúdio, nem .env).
// Uso: node deploy/aws/empacotar.mjs
import { cp, mkdir, rm, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { packageFiles } from '../../cloudflare/package-files.mjs';

const projeto = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const destino = path.join(projeto, 'deploy/aws/dist/site');

await rm(destino, { recursive: true, force: true });
const manifesto = [];
for (const arquivo of packageFiles) {
  if (!arquivo.startsWith('public/') || arquivo.includes('..')) throw new Error(`Caminho recusado: ${arquivo}`);
  const relativo = arquivo.slice('public/'.length);
  const alvo = path.join(destino, relativo);
  await mkdir(path.dirname(alvo), { recursive: true });
  await cp(path.join(projeto, arquivo), alvo);
  const hash = createHash('sha256').update(await readFile(alvo)).digest('hex');
  manifesto.push(`${hash}  ${relativo}`);
}
await writeFile(path.join(projeto, 'deploy/aws/dist/MANIFESTO-SHA256.txt'), manifesto.join('\n') + '\n');
console.log(`Pacote pronto: ${packageFiles.length} arquivos em deploy/aws/dist/site (manifesto SHA-256 em deploy/aws/dist).`);
