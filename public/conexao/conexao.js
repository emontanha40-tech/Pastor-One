import { createAssessorClient } from './api.js';
const api = createAssessorClient();
const $ = selector => document.querySelector(selector);
const panel = $('.access-panel');
const esc = value => String(value).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let session = null;
let generation = 0;
let busy = false;
function clearCredentials() { $('#login').elements.senha.value = ''; $('#login').elements.codigo.value = ''; }
function view(mode, title, message) {
  for (const id of ['login','unavailable','connected']) $(`#${id}`).hidden = id !== mode;
  $('#panel-title').textContent = title; $('#connection-message').textContent = message;
  $('#connection-badge').textContent = ({login:'ACESSO AUTENTICADO', unavailable:'SERVIÇO NÃO CONECTADO', connected:session?.demo ? 'DADOS DE TESTE' : 'SESSÃO AUTENTICADA'})[mode] || 'VERIFICANDO DISPONIBILIDADE';
  if (mode !== 'connected') { session = null; $('#reading').replaceChildren(); $('#session-label').textContent = ''; }
}
function fail(error) {
  clearCredentials();
  if (error.code === 'sessao') view('login','Entre no seu espaço','Use sua senha e o código de seis dígitos do autenticador.');
  else view('unavailable','Conexão ainda não disponível',error.message);
}
function setBusy(value) {
  busy = value; panel.setAttribute('aria-busy',String(value));
  panel.querySelectorAll('button').forEach(b=>b.disabled=value);
}
async function checkSession() {
  const current = ++generation; setBusy(true); clearCredentials();
  try {
    const result = await api.sessao();
    if (current !== generation) return;
    if (typeof result.usuario !== 'string' || typeof result.demo !== 'boolean') throw new Error('Resposta de sessão incompatível.');
    session = result;
    view('connected','Seu espaço está disponível','Escolha uma consulta para carregar somente o necessário.');
    $('#session-label').textContent = result.demo ? 'Ambiente de demonstração do backend · dados de teste.' : 'Sessão validada pelo Meu Assessor.';
  } catch(error) { if (current === generation) fail(error); }
  finally { if (current === generation) setBusy(false); }
}
$('#retry').addEventListener('click',checkSession);
$('#login').addEventListener('submit',async event=>{
  event.preventDefault(); if (busy) return; const form=event.currentTarget;
  let senha=form.elements.senha.value, codigo=form.elements.codigo.value;
  clearCredentials(); $('#login-error').textContent=''; setBusy(true);
  try { await api.entrar(form.elements.usuario.value,senha,codigo); senha=''; codigo=''; await checkSession(); }
  catch(error) { $('#login-error').textContent=error.code === 'sessao' ? 'Acesso recusado. Confira os dados ou aguarde antes de tentar novamente.' : error.message; }
  finally { senha=''; codigo=''; setBusy(false); }
});
document.addEventListener('click',async event=>{
  const button=event.target.closest('[data-read]'); if (!button || !session || busy) return;
  const action=button.dataset.read;
  if (!['distrito','igrejas','fontes'].includes(action)) return;
  const current=generation; setBusy(true); $('#reading').textContent='Carregando consulta autenticada…';
  try {
    const data=await api[action](); if (current !== generation) return;
    if (action === 'igrejas') {
      if (!Array.isArray(data) || data.some(i=>typeof i.nome !== 'string')) throw new Error('Resposta de igrejas incompatível.');
      $('#reading').innerHTML=data.length ? `<h3>Igrejas cadastradas</h3><ul>${data.map(i=>`<li>${esc(i.nome)}</li>`).join('')}</ul><small>Fonte: cadastro do Meu Assessor · consulta atual.</small>` : '<p>Sem igrejas cadastradas.</p>';
    } else if (action === 'distrito') {
      const members=data.cadastro?.membros;
      const count=Number.isSafeInteger(members) && members>=0 ? members : null;
      $('#reading').innerHTML=`<h3>Cadastro do distrito</h3><span class="result-number">${count === null ? 'Sem dados' : count}</span><p>Membros no cadastro</p><small>Fonte: ACMS · referência: ${esc(data.referencias?.acms || 'data não registrada')}.</small>`;
    } else {
      $('#reading').innerHTML=`<h3>Referências de dados</h3><p>Cadastro ACMS: ${esc(typeof data.acms === 'string' ? data.acms : 'Sem data registrada')}.</p><small>Demais indicadores continuam na interface original; nenhuma fonte externa foi aberta por esta tela.</small>`;
    }
  } catch(error) { if (current === generation) { $('#reading').replaceChildren(); fail(error); } }
  finally { if (current === generation) setBusy(false); }
});
$('#logout').addEventListener('click',async()=>{
  if (busy) return; ++generation; setBusy(true); session=null; $('#reading').replaceChildren();
  try { await api.sair(); view('login','Sessão encerrada','Entre novamente quando precisar.'); }
  catch(error) { view('unavailable','Não foi possível confirmar a saída','Os dados foram retirados da tela, mas a sessão no servidor pode continuar ativa. Verifique a conexão e tente novamente.'); }
  finally { clearCredentials(); setBusy(false); }
});
window.addEventListener('pagehide',()=>{ ++generation; session=null; clearCredentials(); $('#reading').replaceChildren(); $('#session-label').textContent=''; });
window.addEventListener('pageshow',event=>{ if (event.persisted) checkSession(); });
checkSession();
