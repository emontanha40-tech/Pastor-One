// Subconjunto local e determinístico de Lucide. Nunca lê outros projetos.
import { List,Calendar,Users,LayoutDashboard,ShieldCheck,Plus,House,Flag,Sparkles,Settings,Check,ArrowRight } from 'lucide';
import { writeFile,readFile } from 'node:fs/promises';
const icons={list:List,calendar:Calendar,users:Users,'layout-dashboard':LayoutDashboard,'shield-check':ShieldCheck,plus:Plus,house:House,flag:Flag,sparkles:Sparkles,settings:Settings,check:Check,'arrow-right':ArrowRight};
const escape=value=>String(value).replace(/[&"<>]/g,c=>({'&':'&amp;','"':'&quot;','<':'&lt;','>':'&gt;'}[c]));
const permitted=new Set(['path','line','rect','circle','polyline','polygon','ellipse']);
const symbols=Object.entries(icons).map(([id,nodes])=>{
  const children=nodes.map(([tag,attrs])=>{
    if(!permitted.has(tag))throw new Error('Elemento de ícone inesperado');
    return `<${tag} ${Object.entries(attrs).map(([k,v])=>{
      if(!/^[a-z][a-z0-9-]*$/i.test(k)||/^on/i.test(k))throw new Error('Atributo de ícone inesperado');
      return `${k}="${escape(v)}"`;
    }).join(' ')}/>`;
  }).join('');
  return `<symbol id="po-${id}" viewBox="0 0 24 24">${children}</symbol>`;
});
await writeFile(new URL('../public/design-system/icons.svg',import.meta.url),`<svg xmlns="http://www.w3.org/2000/svg"><defs>${symbols.join('')}</defs></svg>\n`);
await writeFile(new URL('../public/design-system/lucide-LICENSE.txt',import.meta.url),await readFile(new URL('../node_modules/lucide/LICENSE',import.meta.url)));
console.log(`${symbols.length} ícones Lucide locais gerados; licença preservada.`);
