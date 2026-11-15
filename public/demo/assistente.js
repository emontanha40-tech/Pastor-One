// Assessor flutuante (modo REAL): em qualquer tela, perguntar ou pedir algo ao MESMO Meu Assessor do WhatsApp.
// - Perguntar: /assistente (só leitura), com o contexto da tela e da igreja escolhida.
// - Pedir para fazer: /comando → mostra o pedido → só executa ao tocar em "Confirmar" (e de novo, se a ação tiver
//   confirmação própria). Nunca envia WhatsApp a ninguém.
// - Falar: grava no navegador e transcreve com o Whisper do Meu Assessor; o texto volta para conferir antes de enviar.
// Nada fica guardado no navegador: a conversa some ao fechar a página.
import { ApiError } from '../conexao/api.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const formatar = (t) => esc(t).replace(/\*([^*\n]+)\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');
const MAX_GRAVACAO_MS = 170000;

export function montarAssistente({ client, contexto, aoSair }) {
  if (document.querySelector('#fab-assessor')) return;
  const itens = [];
  let modo = 'perguntar';
  document.body.insertAdjacentHTML('beforeend', `
    <button id="fab-assessor" class="fab-assessor" type="button" aria-haspopup="dialog" aria-controls="painel-assessor" hidden>
      <span aria-hidden="true">✦</span><span>Assessor</span></button>
    <dialog id="painel-assessor" class="painel-assessor" aria-labelledby="pa-titulo">
      <div class="pa-topo"><div><p class="eyebrow">MEU ASSESSOR</p><h2 id="pa-titulo">Como posso ajudar?</h2><p class="pa-contexto" id="pa-contexto"></p></div>
        <button type="button" class="pa-fechar" id="pa-fechar" aria-label="Fechar o assessor">×</button></div>
      <div class="pa-modos" role="radiogroup" aria-label="O que você quer fazer">
        <button type="button" role="radio" aria-checked="true" data-pa-modo="perguntar">Perguntar</button>
        <button type="button" role="radio" aria-checked="false" data-pa-modo="comando">Pedir para fazer</button></div>
      <p class="pa-aviso" id="pa-aviso">Consulta e cruza os dados do distrito. Só leitura.</p>
      <div class="pa-historico" id="pa-historico" aria-live="polite"></div>
      <form id="pa-form" class="pa-form"><label for="pa-texto" class="sr-only">Sua mensagem</label>
        <textarea id="pa-texto" rows="2" maxlength="1000" placeholder="Pergunte ou fale…" required></textarea>
        <div class="pa-botoes"><button type="button" class="button outline pa-mic" id="pa-mic" aria-label="Gravar áudio">🎤</button>
          <label class="pa-ctx"><input type="checkbox" id="pa-usar-ctx" checked> usar esta tela</label>
          <button class="button" type="submit">Enviar →</button></div></form>
    </dialog>`);
  const $ = (s) => document.querySelector(s);
  const dlg = $('#painel-assessor');
  const desenhar = () => {
    $('#pa-historico').innerHTML = itens.map((it, i) => `<article class="pa-msg ${it.tipo}"><p class="pa-eu">${it.tipo === 'comando' ? '🛠️' : '🙋'} ${esc(it.texto)}</p>
      ${it.carregando ? '<p class="empty">Consultando o Meu Assessor…</p>' : `<div class="pa-resp">${formatar(it.resposta || '')}</div>`}
      ${it.token ? `<div class="pa-confirmar"><button type="button" class="button" data-pa-sim="${i}">Confirmar</button><button type="button" class="button outline" data-pa-nao="${i}">Cancelar</button></div>` : ''}
      ${it.nota ? `<p class="po-source">${esc(it.nota)}</p>` : ''}</article>`).join('');
    $('#pa-historico').scrollTop = $('#pa-historico').scrollHeight;
  };
  const sessaoCaiu = (e) => { if (e?.code === 'sessao') { dlg.close(); aoSair(); return true; } return false; };

  $('#fab-assessor').addEventListener('click', () => {
    const c = contexto();
    $('#pa-contexto').textContent = c ? `Nesta tela: ${c}` : '';
    $('#pa-usar-ctx').closest('label').hidden = !c;
    dlg.showModal(); $('#pa-texto').focus();
  });
  $('#pa-fechar').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pa-modo]'); if (!b) return;
    modo = b.dataset.paModo;
    dlg.querySelectorAll('[data-pa-modo]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    $('#pa-aviso').textContent = modo === 'comando'
      ? 'Marcar, registrar, anotar… Nada é feito antes de você tocar em Confirmar. Não envia mensagens a ninguém.'
      : 'Consulta e cruza os dados do distrito. Só leitura.';
    $('#pa-texto').placeholder = modo === 'comando' ? 'Ex.: marcar visita à Ana sexta às 15h' : 'Pergunte ou fale…';
  });

  $('#pa-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const texto = $('#pa-texto').value.trim(); if (texto.length < 3) return;
    $('#pa-texto').value = '';
    const it = { texto, tipo: modo, carregando: true }; itens.push(it); desenhar();
    try {
      if (modo === 'comando') {
        const r = await client.comando(texto);
        Object.assign(it, { resposta: `Vou pedir ao Meu Assessor: *${r.texto}*`, token: r.token, nota: r.aviso });
      } else {
        const c = $('#pa-usar-ctx').checked ? contexto() : '';
        const r = await client.assistente(c ? `${texto} (contexto: ${c})` : texto);
        it.resposta = r.disponivel === false ? 'O Meu Assessor está sem IA agora. Tente uma pergunta direta.' : String(r.resposta || '');
        it.nota = `O mesmo Meu Assessor do WhatsApp · só leitura${r.restrito ? ' · 🔒 dado restrito' : ''}`;
      }
    } catch (err) { if (sessaoCaiu(err)) return; it.resposta = err instanceof ApiError ? err.message : 'Não foi possível agora.'; }
    it.carregando = false; desenhar();
  });

  $('#pa-historico').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-pa-sim],[data-pa-nao]'); if (!b) return;
    const it = itens[Number(b.dataset.paSim ?? b.dataset.paNao)]; if (!it?.token) return;
    const resposta = b.dataset.paSim !== undefined ? 'sim' : 'nao';
    const token = it.token; it.token = null; it.carregando = true; desenhar();
    try {
      const r = await client.confirmarComando(token, resposta);
      it.resposta = String(r.resposta || '');
      if (r.precisa_confirmar) { it.token = r.token; it.nota = 'Esta ação tem confirmação própria: confira e confirme de novo.'; }
      else it.nota = r.feito ? '✅ Feito pelo Meu Assessor (registrado na auditoria).' : 'Nada foi feito.';
    } catch (err) { if (sessaoCaiu(err)) return; it.resposta = err instanceof ApiError ? err.message : 'Não foi possível agora.'; it.nota = 'Nada foi feito.'; }
    it.carregando = false; desenhar();
  });

  // Áudio: grava → Whisper do Meu Assessor → texto para conferir. Sem gravador, usa o ditado do navegador.
  let gravador = null, partes = [], parar = null;
  $('#pa-mic').addEventListener('click', async () => {
    const botao = $('#pa-mic');
    if (gravador) { gravador.stop(); return; }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { ditar(botao, $('#pa-texto')); return; }
    try {
      const fluxo = await navigator.mediaDevices.getUserMedia({ audio: true });
      const tipo = ['audio/webm', 'audio/mp4', 'audio/ogg'].find((t) => MediaRecorder.isTypeSupported?.(t)) || '';
      gravador = new MediaRecorder(fluxo, tipo ? { mimeType: tipo } : undefined); partes = [];
      gravador.ondataavailable = (ev) => { if (ev.data.size) partes.push(ev.data); };
      gravador.onstop = async () => {
        clearTimeout(parar); fluxo.getTracks().forEach((t) => t.stop());
        const formato = /mp4|m4a|aac/.test(gravador.mimeType) ? 'mp4' : /ogg/.test(gravador.mimeType) ? 'ogg' : 'webm';
        gravador = null; botao.textContent = '⏳'; botao.disabled = true;
        try {
          const b64 = await paraBase64(new Blob(partes, { type: formato === 'mp4' ? 'audio/mp4' : `audio/${formato}` }));
          const { texto } = await client.transcrever(b64, formato);
          $('#pa-texto').value = texto; $('#pa-texto').focus();
        } catch (err) { if (!sessaoCaiu(err)) $('#pa-aviso').textContent = err instanceof ApiError ? `Áudio: ${err.message}` : 'Não consegui transcrever.'; }
        botao.textContent = '🎤'; botao.disabled = false; botao.classList.remove('gravando');
      };
      gravador.start(); botao.textContent = '■'; botao.classList.add('gravando'); botao.setAttribute('aria-label', 'Parar a gravação');
      parar = setTimeout(() => gravador?.stop(), MAX_GRAVACAO_MS);
    } catch { $('#pa-aviso').textContent = 'Sem acesso ao microfone. Libere nas configurações do navegador.'; }
  });
}
export const mostrarAssistente = (ligado) => { const b = document.querySelector('#fab-assessor'); if (b) b.hidden = !ligado; };

function paraBase64(blob) {
  return new Promise((ok, falha) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = falha; r.readAsDataURL(blob); });
}
function ditar(botao, area) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR || !area) return;
  const r = new SR(); r.lang = 'pt-BR';
  r.onresult = (e) => { area.value = `${area.value ? `${area.value} ` : ''}${e.results[0][0].transcript}`; };
  r.onend = () => { botao.textContent = '🎤'; }; botao.textContent = '🎙️'; try { r.start(); } catch { r.onend(); }
}
