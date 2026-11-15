// Gráficos do Pastor One em SVG, sem biblioteca externa. Só desenham números que vieram do Meu Assessor: valor
// ausente aparece como "—" (nunca zero inventado). Cada gráfico tem texto alternativo com todos os valores.
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = (v) => (v == null ? '—' : `${Number(v).toFixed(1).replace(/\.0$/, '').replace('.', ',')}%`);
const corte = (t, n) => (String(t).length > n ? `${String(t).slice(0, n - 1)}…` : String(t));

/** Faixa de meta: verde a partir da meta, âmbar até 60% dela, vermelho abaixo (padrão: meta 50%). */
export const faixa = (v, meta = 50) => (v == null ? 'gx-sem' : v >= meta ? 'gx-bom' : v >= meta * 0.6 ? 'gx-medio' : 'gx-baixo');

/** Barras horizontais por igreja: itens [{rotulo, valor, texto?}], com linha de meta opcional. */
export function barras(itens, { max = 100, meta = null, unidade = pct, titulo = '' } = {}) {
  if (!itens.length) return '<p class="empty">Sem dados para o gráfico.</p>';
  const L = 640, rot = 170, area = L - rot - 70, alt = 34;
  const x = (v) => rot + (Math.max(0, Math.min(v, max)) / max) * area;
  const linhas = itens.map((it, i) => {
    const y = i * alt + 8;
    const w = it.valor == null ? 0 : Math.max(3, x(it.valor) - rot);
    return `<text x="${rot - 10}" y="${y + 17}" text-anchor="end" class="gx-rotulo">${esc(corte(it.rotulo, 22))}</text>
      <rect x="${rot}" y="${y + 4}" width="${area}" height="18" rx="9" class="gx-trilho"/>
      <rect x="${rot}" y="${y + 4}" width="${w}" height="18" rx="9" class="${faixa(it.valor, meta ?? 50)}"/>
      <text x="${rot + area + 8}" y="${y + 17}" class="gx-valor">${esc(it.texto ?? unidade(it.valor))}</text>`;
  }).join('');
  const h = itens.length * alt + 14;
  const linhaMeta = meta != null ? `<line x1="${x(meta)}" x2="${x(meta)}" y1="2" y2="${h - 4}" class="gx-meta"/><text x="${x(meta) + 4}" y="${h - 2}" class="gx-meta-txt">meta ${esc(unidade(meta))}</text>` : '';
  const alt_ = itens.map((i) => `${i.rotulo}: ${i.texto ?? unidade(i.valor)}`).join('; ');
  return `<svg class="gx" viewBox="0 0 ${L} ${h + 8}" role="img" aria-label="${esc(`${titulo} ${alt_}`)}">${linhas}${linhaMeta}</svg>`;
}

/** Linhas mês a mês: series [{nome, pontos: [{x: 'AAAA-MM', y}]}]. */
export function linhas(series, { max = null, unidade = pct, titulo = '' } = {}) {
  const todos = series.flatMap((s) => s.pontos.filter((p) => p.y != null));
  if (todos.length < 2) return '<p class="empty">Ainda não há meses suficientes para a evolução.</p>';
  const xs = [...new Set(series.flatMap((s) => s.pontos.map((p) => p.x)))].sort();
  const topo = max ?? Math.max(10, Math.ceil(Math.max(...todos.map((p) => p.y)) / 10) * 10);
  const L = 640, A = 220, m = { e: 40, d: 16, t: 14, b: 34 };
  const px = (x) => m.e + (xs.length === 1 ? 0 : (xs.indexOf(x) / (xs.length - 1)) * (L - m.e - m.d));
  const py = (y) => m.t + (1 - y / topo) * (A - m.t - m.b);
  const grade = [0, 0.5, 1].map((f) => `<line x1="${m.e}" x2="${L - m.d}" y1="${py(topo * f)}" y2="${py(topo * f)}" class="gx-grade"/><text x="${m.e - 6}" y="${py(topo * f) + 4}" text-anchor="end" class="gx-eixo">${esc(unidade(topo * f))}</text>`).join('');
  const meses = xs.map((x, i) => (xs.length <= 8 || i % Math.ceil(xs.length / 8) === 0 ? `<text x="${px(x)}" y="${A - 12}" text-anchor="middle" class="gx-eixo">${esc(`${x.slice(5, 7)}/${x.slice(2, 4)}`)}</text>` : '')).join('');
  const tracos = series.map((s, i) => {
    const pts = s.pontos.filter((p) => p.y != null);
    return `<polyline points="${pts.map((p) => `${px(p.x)},${py(p.y)}`).join(' ')}" class="gx-linha gx-s${i % 3}"/>${pts.map((p) => `<circle cx="${px(p.x)}" cy="${py(p.y)}" r="4" class="gx-ponto gx-s${i % 3}"><title>${esc(`${s.nome} ${p.x}: ${unidade(p.y)}`)}</title></circle>`).join('')}`;
  }).join('');
  const legenda = series.length > 1 ? `<div class="gx-legenda">${series.map((s, i) => `<span><i class="gx-s${i % 3}"></i>${esc(s.nome)}</span>`).join('')}</div>` : '';
  const alt_ = series.map((s) => `${s.nome}: ${s.pontos.map((p) => `${p.x} ${unidade(p.y)}`).join(', ')}`).join('; ');
  return `<svg class="gx" viewBox="0 0 ${L} ${A}" role="img" aria-label="${esc(`${titulo} ${alt_}`)}">${grade}${meses}${tracos}</svg>${legenda}`;
}

/** Barra empilhada 100% (ex.: regularidade da fidelidade): partes [{valor, nome, classe}]. */
export function empilhada(partes) {
  const total = partes.reduce((s, p) => s + (Number(p.valor) || 0), 0);
  if (!total) return '<span class="sx-sem">—</span>';
  return `<span class="gx-pilha" role="img" aria-label="${esc(partes.map((p) => `${p.nome}: ${p.valor}`).join('; '))}">${partes.map((p) => `<i class="${p.classe}" style="width:${(100 * (Number(p.valor) || 0)) / total}%" title="${esc(`${p.nome}: ${p.valor}`)}"></i>`).join('')}</span>`;
}
