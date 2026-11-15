// Cenas da arte do Pastor One desenhadas em vetor (nítidas em qualquer tela, sem foto externa):
// montanhas ao nascer do sol (cartão do versículo e telão) e estrada com o pastor caminhando (tela de entrada).
const pinheiro = (x, base, h, cor) => `<path d="M${x} ${base - h} L${x - h * 0.28} ${base - h * 0.45} L${x - h * 0.12} ${base - h * 0.45} L${x - h * 0.34} ${base} L${x + h * 0.34} ${base} L${x + h * 0.12} ${base - h * 0.45} L${x + h * 0.28} ${base - h * 0.45} Z" fill="${cor}"/>`;

export function cenaMontanhas(id = 'm') {
  return `<svg class="cena" viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
  <defs><linearGradient id="${id}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5d7fa0"/><stop offset=".45" stop-color="#d9a873"/><stop offset=".7" stop-color="#f3c98c"/><stop offset="1" stop-color="#f6dcae"/></linearGradient>
  <radialGradient id="${id}s" cx=".72" cy=".62" r=".35"><stop offset="0" stop-color="#fff6dc"/><stop offset=".25" stop-color="#ffe2a3" stop-opacity=".85"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient></defs>
  <rect width="400" height="200" fill="url(#${id}c)"/><rect width="400" height="200" fill="url(#${id}s)"/>
  <path d="M0 130 L60 92 L105 118 L160 70 L215 112 L262 84 L300 104 L345 76 L400 108 V200 H0Z" fill="#7c86a0" opacity=".55"/>
  <path d="M0 150 L48 120 L96 140 L150 104 L200 138 L250 112 L300 140 L352 116 L400 136 V200 H0Z" fill="#3d4f6c" opacity=".8"/>
  <path d="M0 170 L70 148 L140 166 L210 150 L280 170 L340 152 L400 166 V200 H0Z" fill="#1d2c43"/>
  ${pinheiro(330, 182, 52, '#142236')}${pinheiro(352, 186, 64, '#101c2e')}${pinheiro(372, 184, 46, '#142236')}${pinheiro(28, 186, 40, '#142236')}
  </svg>`;
}

export function cenaEstrada(id = 'e') {
  return `<svg class="cena" viewBox="0 0 300 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
  <defs><linearGradient id="${id}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d2238"/><stop offset=".38" stop-color="#4f6f8f"/><stop offset=".55" stop-color="#e7b277"/><stop offset=".62" stop-color="#f7d9a2"/><stop offset="1" stop-color="#2b2a2a"/></linearGradient>
  <radialGradient id="${id}s" cx=".5" cy=".57" r=".42"><stop offset="0" stop-color="#fff8e4"/><stop offset=".18" stop-color="#ffe0a0" stop-opacity=".9"/><stop offset="1" stop-color="#ffcf7a" stop-opacity="0"/></radialGradient>
  <linearGradient id="${id}r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a8c7c"/><stop offset="1" stop-color="#2a2622"/></linearGradient></defs>
  <rect width="300" height="420" fill="url(#${id}c)"/><rect width="300" height="420" fill="url(#${id}s)"/>
  <path d="M0 250 L50 214 L95 236 L150 196 L205 232 L250 210 L300 236 V420 H0Z" fill="#5a6a83" opacity=".55"/>
  <path d="M0 268 L60 244 L120 262 L180 238 L240 262 L300 248 V420 H0Z" fill="#26324a"/>
  ${pinheiro(28, 300, 70, '#121c2b')}${pinheiro(58, 296, 52, '#16212f')}${pinheiro(262, 302, 84, '#101a28')}${pinheiro(286, 298, 60, '#121c2b')}
  <path d="M0 290 H300 V420 H0Z" fill="#3a3a33"/>
  <path d="M140 250 L160 250 L270 420 L30 420 Z" fill="url(#${id}r)"/>
  <path d="M149 262 L151 262 L156 300 L144 300 Z M142 318 L158 318 L163 360 L137 360 Z" fill="#f2e3c4" opacity=".55"/>
  <g fill="#0b1018" transform="translate(196 236) scale(1.55)">
    <!-- pastor de costas, caminhando: cabeça, terno, braços, passada e maleta -->
    <ellipse cx="0" cy="0" rx="7" ry="8"/>
    <path d="M-4 7 h8 v4 h-8z"/>
    <path d="M-16 14 C-12 9 12 9 16 14 L19 30 L17 58 L13 64 L-13 64 L-17 58 L-19 30 Z"/>
    <path d="M-19 30 C-21 42 -21 50 -20 58 L-15 58 L-14 34 Z"/>
    <path d="M19 30 C21 40 22 48 22 54 L17 55 L15 34 Z"/>
    <path d="M-12 63 L-2 63 L-4 92 L-3 108 L-11 108 L-12 92 Z"/>
    <path d="M2 63 L12 63 L13 86 L17 102 L10 104 L5 88 Z"/>
    <path d="M-12 108 h10 v3 h-12z M9 103 l9 -2 l1 3 l-10 2z"/>
    <rect x="17" y="54" width="13" height="16" rx="2"/><path d="M20 54 v-3 h7 v3" fill="none" stroke="#0b1018" stroke-width="1.6"/>
    <path d="M-16 14 C-12 9 12 9 16 14 L17 20 C10 15 -10 15 -17 20 Z" fill="#1d2633"/>
  </g></svg>`;
}
