const names={menu:'list',home:'house',calendar:'calendar',people:'users',project:'flag',assistant:'sparkles',settings:'settings',check:'check',arrow:'arrow-right',dashboard:'layout-dashboard',shield:'shield-check',plus:'plus',cake:'cake',book:'book-open',route:'route',bell:'bell',sair:'log-out',mic:'mic',chat:'message-circle',user:'user-round',grid:'layout-grid',chevron:'chevron-right',cuidado:'heart-handshake',church:'church',target:'target',chart:'chart-column',campanha:'megaphone',lista:'clipboard-list'};
// Sprite precisa continuar externo: SVG <use> não resolve símbolos de data: URLs.
// Ambos os previews servem os ativos a partir desta raiz mesma origem.
const sprite='/design-system/icons.svg';
export const icon=name=>`<svg class="po-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="${sprite}#po-${names[name]||'calendar'}"/></svg>`;
