// Início do app (modo REAL), no estilo de app de banco: saudação, TELÃO de campanhas com os eventos principais do
// calendário anual da ANP passando para o lado, o "seu assessor", faixas horizontais de atalhos e o dia de hoje.
// Tudo vem do Meu Assessor (só leitura); sem calendário lido, o telão diz isso em vez de inventar evento.
import { icon } from '../design-system/icons.js';
import { cenaMontanhas } from './cenas.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lista = (v) => (Array.isArray(v) ? v : []);
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const isoHoje = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dias = (de, ate) => Math.round((new Date(`${ate}T12:00:00`) - new Date(`${de}T12:00:00`)) / 864e5);
const dm = (iso) => `${String(iso).slice(8, 10)} ${MESES[+String(iso).slice(5, 7) - 1] || ''}`;
// Cor da campanha pelo departamento (sempre dentro do azul e do dourado do Pastor One)
const TEMAS = [[/jove|aventur|desbrav/i, 't-jovem'], [/mulher|famil|crian/i, 't-familia'], [/evangel|miss|batism|semana santa|colheita/i, 't-missao'],
  [/escola sabatina|discipul|pequeno/i, 't-es'], [/sa[uú]de|mordomia|fidel/i, 't-mordomia']];
const tema = (e) => (TEMAS.find(([rx]) => rx.test(`${e.departamento} ${e.titulo}`)) || [, 't-padrao'])[1];

/** Eventos para o telão: em andamento ou nos próximos 60 dias, os mais próximos primeiro (até 7). */
export function campanhas(anp, itinerario, hoje = isoHoje()) {
  const meus = lista(itinerario?.eventos);
  const vistos = new Set();
  return lista(anp?.eventos).filter((e) => { const k = `${e.inicio}|${e.titulo}`; if (vistos.has(k)) return false; vistos.add(k); return true; }).filter((e) => (e.fim || e.inicio) >= hoje && dias(hoje, e.inicio) <= 60)
    .sort((a, b) => a.inicio.localeCompare(b.inicio)).slice(0, 7).map((e) => {
      const falta = dias(hoje, e.inicio);
      const quando = e.inicio <= hoje ? (e.fim && e.fim > hoje ? `em andamento até ${dm(e.fim)}` : 'é hoje') : falta === 1 ? 'amanhã' : `faltam ${falta} dias`;
      // personalizado: onde o pastor está no itinerário nesse dia
      const ondeEu = meus.find((m) => m.inicio <= e.inicio && (m.fim || m.inicio) >= e.inicio && m.igreja);
      return { ...e, quando, tema: tema(e), ondeEu: ondeEu?.igreja || '' };
    });
}

const VERSICULO = ['Apascenta as minhas ovelhas.', 'João 21:16'];
const slideVersiculo = () => `<article class="ini-slide ini-verso" aria-roledescription="campanha" aria-label="Versículo">${cenaMontanhas('v')}
  <p class="ini-verso-txt">“${VERSICULO[0]}”<span>${VERSICULO[1]}</span></p></article>`;

function telao(itens, semFonte) {
  if (!itens.length) {
    return `<section class="ini-telao" aria-label="Campanhas do mês"><div class="ini-faixa" data-telao tabindex="0">${slideVersiculo()}<article class="ini-slide t-padrao"><span class="ini-selo">${icon('campanha')} Calendário da ANP</span>
      <h3>${esc(semFonte || 'Nenhum evento da ANP nos próximos 60 dias.')}</h3><p>Para atualizar, mande o PDF do calendário no WhatsApp do Meu Assessor.</p></article></div></section>`;
  }
  const slides = itens.map((e, i) => `<article class="ini-slide ${e.tema}" aria-roledescription="campanha" aria-label="${i + 1} de ${itens.length}">
      <span class="ini-selo">${icon('campanha')} ${esc(e.departamento || 'ANP')}</span>
      <h3>${esc(e.titulo)}</h3>
      <p class="ini-data">${esc(e.fim && e.fim !== e.inicio ? `${dm(e.inicio)} a ${dm(e.fim)}` : dm(e.inicio))}${e.hora ? ` · ${esc(e.hora)}` : ''}${e.local ? ` · ${esc(e.local)}` : ''}</p>
      <div class="ini-rodape"><strong>${esc(e.quando)}</strong>${e.ondeEu ? `<span>no seu itinerário: ${esc(e.ondeEu)}</span>` : ''}</div>
    </article>`).join('');
  return `<section class="ini-telao" aria-label="Eventos principais da ANP">
    <div class="ini-faixa" data-telao tabindex="0">${slideVersiculo()}${slides}</div>
    <div class="ini-pontos" aria-hidden="true">${[0, ...itens].map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div></section>`;
}

const atalho = (href, ic, titulo, extra = '') => `<a class="ini-atalho" href="${href}">${icon(ic)}<span>${esc(titulo)}</span>${extra ? `<b>${esc(extra)}</b>` : ''}</a>`;
const carrossel = (titulo, itens, id) => `<section class="ini-bloco"><h2>${esc(titulo)}</h2>
  <div class="ini-trilho" data-trilho="${id}">${itens.join('')}</div>
  <div class="ini-pontos" data-pontos="${id}" aria-hidden="true">${itens.length > 3 ? Array.from({ length: Math.ceil(itens.length / 3) }, (_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('') : ''}</div></section>`;

export async function inicio(ctx) {
  const hoje = isoHoje(), ano = Number(hoje.slice(0, 4));
  const pega = (p, q) => ctx.client.ler(p, q).catch((e) => { if (e?.code === 'sessao') throw e; return null; });
  const anos = Number(hoje.slice(5, 7)) >= 11 ? [ano, ano + 1] : [ano];   // em nov/dez já mostra o começo do ano seguinte
  const [anp, anp2, iti, aniv, alertas, estudos] = await Promise.all([pega('/planejamento/anp', { ano }), anos[1] ? pega('/planejamento/anp', { ano: anos[1] }) : null,
    pega('/planejamento/itinerario', { ano }), pega('/aniversarios/hoje'), pega('/alertas'), pega('/estudos')]);
  const todos = { eventos: [...lista(anp?.eventos), ...lista(anp2?.eventos)] };
  const itens = campanhas(todos, iti, hoje);
  const real = ctx.real || {};
  const nome = String(real.usuario || 'pastor');
  const eventosHoje = lista(real.events).filter((e) => e.date === hoje).sort((a, b) => String(a.time).localeCompare(String(b.time)));
  const proximo = eventosHoje.find((e) => !e.done && (e.time === 'Dia todo' || e.time >= new Date().toTimeString().slice(0, 5))) || eventosHoje[0];
  const nAniv = aniv ? lista(aniv.propostas).length + lista(aniv.sem_celular).length + lista(aniv.sem_whatsapp).length : null;
  const nAlertas = alertas ? lista(alertas.alertas).length : 0;
  const diaDia = [atalho('#/agenda', 'calendar', 'Agenda', eventosHoje.length ? `${eventosHoje.length} hoje` : ''), atalho('#/visitas', 'cuidado', 'Visitas', real.visitsMonth != null ? `${real.visitsMonth} no mês` : ''),
    atalho('#/membros', 'user', 'Pessoas'), atalho('#/aniversarios', 'cake', 'Aniversários', nAniv ? `${nAniv} hoje` : ''), atalho('#/itinerario', 'route', 'Itinerário'),
    atalho('#/secretario', 'book', 'Meu Secretário')];
  const gestao = [`<a class="ini-card g-azul" href="#/atencao">${icon('target')}<strong>Painel de atenção</strong><span>O que pede cuidado em cada igreja${nAlertas ? ` · ${nAlertas} alerta(s)` : ''}.</span></a>`,
    `<a class="ini-card g-ouro" href="#/comissao">${icon('lista')}<strong>Comissão Intencional</strong><span>Pauta do mês já preenchida, por igreja.</span></a>`,
    `<a class="ini-card g-noite" href="#/planejador">${icon('assistant')}<strong>Planejamento</strong><span>Planos e cenários com o Assessor de Planejamento.</span></a>`,
    `<a class="ini-card g-azul" href="#/igrejas">${icon('church')}<strong>Igrejas</strong><span>Ficha completa de cada igreja do distrito.</span></a>`,
    `<a class="ini-card g-ouro" href="#/indicadores">${icon('chart')}<strong>Indicadores</strong><span>C1S1 e Integrados (detalhes no site).</span></a>`];
  return `<div class="ini">
    <header class="ini-topo"><span class="ini-foto" aria-hidden="true">${esc(nome.charAt(0).toUpperCase())}</span>
      <div class="ini-quem"><p class="ini-ola">Olá, Pr. ${esc(nome.charAt(0).toUpperCase() + nome.slice(1))}</p><p class="ini-sub">${esc(real.districtName ? `Distrito ${real.districtName}` : new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }))}</p></div>
      <a href="#/atencao" class="ini-ic" aria-label="Alertas${nAlertas ? `: ${nAlertas}` : ''}">${icon('bell')}${nAlertas ? `<i aria-hidden="true"></i>` : ''}</a></header>
    ${telao(itens, anp?.sem_fonte)}
    <div class="ini-contadores">
      <a href="#/visitas"><span class="c-verde">${icon('calendar')}</span><b>${esc(real.visitsMonth ?? '—')}</b>Visitas<small>este mês</small></a>
      <a href="#/visitas"><span class="c-azul">${icon('book')}</span><b>${esc(estudos?.em_andamento ?? '—')}</b>Estudos<small>bíblicos</small></a>
      <a href="#/visitas"><span class="c-laranja">${icon('cuidado')}</span><b>${esc(estudos?.encerrados ? (estudos.encerrados.batismo ?? 0) : '—')}</b>Decisões<small>para batismo</small></a>
    </div>
    <section class="ini-bloco ini-dia"><div class="ini-cab"><h2>Hoje</h2><a href="#/agenda">Ver agenda ›</a></div>
      ${eventosHoje.length ? `<ul class="ini-lista">${eventosHoje.slice(0, 5).map((e) => `<li class="${e === proximo ? 'agora' : ''}"><a href="#/agenda"><time>${esc(e.time)}</time><span><strong>${esc(e.title)}</strong><small>${esc(e.church || '')}</small></span>${icon('chevron')}</a></li>`).join('')}</ul>`
        : '<p class="ini-vazio">Nada marcado para hoje no Google Agenda.</p>'}</section>
        <section class="ini-bloco"><h2>Seu assessor</h2>
      <div class="ini-assessor"><span class="ini-av">${icon('assistant')}</span><div><strong>Meu Assessor</strong><span>Assistente pastoral · o mesmo do WhatsApp</span>
        <button type="button" class="ini-link" data-action="abrir-assessor">Perguntar ou pedir ›</button></div>
        <button type="button" class="ini-voz" data-action="abrir-assessor" aria-label="Falar com o Meu Assessor">${icon('mic')}<span>Falar</span></button></div></section>
${carrossel('Para seu dia a dia', diaDia, 'dia')}
    ${carrossel('Gestão do distrito', gestao, 'gestao')}
    <p class="ini-rodape-dado">Campanhas: calendário anual da ANP · contadores: o que você registrou no WhatsApp.</p>
  </div>`;
}

/** Liga o telão (passa sozinho a cada 5 s, para ao tocar) e os pontinhos dos carrosséis. Devolve a função de parar. */
export function ligarInicio(alvo) {
  const paradas = [];
  const pontos = (trilho, caixa) => {
    const atual = () => { const n = caixa.children.length; if (!n) return; const i = Math.round(trilho.scrollLeft / Math.max(1, trilho.scrollWidth - trilho.clientWidth) * (n - 1)); [...caixa.children].forEach((p, k) => p.classList.toggle('on', k === i)); };
    trilho.addEventListener('scroll', atual, { passive: true });
  };
  const faixa = alvo.querySelector('[data-telao]');
  if (faixa) {
    pontos(faixa, faixa.parentElement.querySelector('.ini-pontos'));
    const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let pausa = false;
    ['pointerdown', 'focusin', 'mouseenter'].forEach((ev) => faixa.addEventListener(ev, () => { pausa = true; }));
    ['mouseleave', 'focusout'].forEach((ev) => faixa.addEventListener(ev, () => { pausa = false; }));
    if (!calmo && faixa.children.length > 1) {
      const t = setInterval(() => {
        if (pausa || document.hidden || !faixa.isConnected) return;
        const passo = faixa.children[0].getBoundingClientRect().width + 12;
        const fim = faixa.scrollLeft + faixa.clientWidth >= faixa.scrollWidth - 4;
        faixa.scrollTo({ left: fim ? 0 : faixa.scrollLeft + passo, behavior: 'smooth' });
      }, 5000);
      paradas.push(() => clearInterval(t));
    }
  }
  alvo.querySelectorAll('[data-trilho]').forEach((t) => { const c = alvo.querySelector(`[data-pontos="${t.dataset.trilho}"]`); if (c) pontos(t, c); });
  return () => paradas.forEach((f) => f());
}
