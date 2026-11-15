// Demonstração em memória OU modo REAL: o backend decide. Com sessão do Meu Assessor (mesma origem, só leitura) as telas
// mostram os dados reais; sem sessão, o login do Meu Assessor; sem backend (preview/Cloudflare sem API), a demonstração.
// Nada é guardado no navegador (sem storage/cache) e nenhum corpo de erro é exibido.
import { icon } from '../design-system/icons.js';
import { createAssessorClient, ApiError } from '../conexao/api.js';
import { loadReal, missingNote, dayLabel } from './real-data.js';
import { demoPastorProfile, districtHeading } from './pastor-profile.js';
import { SECOES, TITULOS, mostrarSecao, ligarEventos } from './secoes.js';
import { montarAssistente, mostrarAssistente } from './assistente.js';
import { inicio, ligarInicio } from './inicio.js';
import { cenaEstrada } from './cenas.js';
SECOES.inicio = inicio; TITULOS.inicio = 'Início';
const COM_DEMO = ['igrejas','projetos','agenda','visitas','inicio'];   // telas que têm versão de demonstração
let pararInicio = null;
const esc = (value) => String(value).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $ = (selector) => document.querySelector(selector);
let exampleDate = '2026-11-05';
let churches = ['Igreja Exemplo A', 'Igreja Exemplo B', 'Igreja Exemplo C'];
const state = {
  pastorProfile: demoPastorProfile, page: 'painel', dashboardChurch: 'todas', filter: 'todas', next: 10, editorVisit: null,
  events: [
    { id: 1, title: 'Devocional e planejamento do dia', date: exampleDate, time: '07:00', church: 'Tempo pessoal', done: true, kind: 'calendar' },
    { id: 2, title: 'Conversa com a liderança', date: exampleDate, time: '10:00', church: churches[0], done: false, kind: 'people' },
    { id: 3, title: 'Visita pastoral de acompanhamento', date: exampleDate, time: '14:00', church: churches[1], done: false, kind: 'home' },
    { id: 4, title: 'Preparação do encontro de sábado', date: exampleDate, time: '19:30', church: churches[2], done: false, kind: 'project' },
  ],
  visits: [
    { id: 1, title: 'Acompanhamento pastoral', church: churches[0], description: 'Reservar um momento para ouvir e acompanhar.', status: 'pendente' },
    { id: 2, title: 'Encontro com novos participantes', church: churches[1], description: 'Acolher, conversar e combinar os próximos passos.', status: 'pendente' },
    { id: 3, title: 'Conversa com equipe de apoio', church: churches[2], description: 'Ouvir a equipe e revisar as necessidades do mês.', status: 'agendada' },
  ],
  projects: [
    { id: 1, title: 'Semana de acolhimento', church: churches[0], progress: 65, task: 'Confirmar a equipe de recepção' },
    { id: 2, title: 'Encontro de liderança', church: churches[1], progress: 40, task: 'Alinhar a pauta do encontro' },
    { id: 3, title: 'Rede de cuidado', church: churches[2], progress: 80, task: 'Revisar o calendário de visitas' },
  ], draft: '',
};
// Demo e real SEPARADOS (missão WEB-APP-02): /demo/ nunca chama a API; /pastor/ (body data-modo="real") nunca mostra dados fictícios.
const MODO = document.body.dataset.modo === 'real' ? 'real' : 'demo';
const client = createAssessorClient();
const mode = { kind: MODO === 'real' ? 'carregando' : 'demo', real: null, error: '', user: '', igrejas: [], igreja: '', estado: {} };
const isReal = () => mode.kind === 'real';
const READ_ONLY = 'Somente leitura no app. Registre pelo WhatsApp do Meu Assessor.';
const pages = [['inicio','Meu ministério','home'],['painel','Painel','home'],['igrejas','Igrejas e membros','people'],['agenda','Minha agenda','calendar'],['visitas','Visitas e cuidado','people'],['projetos','Projetos','project'],['assessor','Meu Assessor','assistant'],['integracoes','Conexões e segurança','settings'],['mais','Mais','menu'],...Object.entries(TITULOS).filter(([id])=>!COM_DEMO.includes(id)).map(([id,t])=>[id,t,'project'])];
let toastTimer;
function toast(text) { $('#toast').textContent = text; $('#toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 4500); }
const heading = (eyebrow, title, subtitle, action = '') => `<div class="page-heading"><div><p class="eyebrow">${esc(eyebrow)}</p><h1>${esc(title)}</h1><p>${esc(subtitle)}</p></div><div class="heading-actions">${action}</div></div>`;
const newButton = `<button class="button" data-action="new-event"><span aria-hidden="true">＋</span> Novo compromisso</button>`;
const stat = (title, value, detail, note, symbol) => `<article class="stat"><div class="stat-top">${esc(title)}${icon(symbol)}</div><div class="stat-value">${esc(value)}<small>${esc(detail)}</small></div><div class="stat-note">${esc(note)}</div></article>`;
function eventList(events, withDate = false) {
  if (!events.length) return '<p class="empty">Nenhum compromisso neste filtro.</p>';
  return [...events].sort((a,b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)).map((e) => `<div class="event ${e.done ? 'done' : ''}"><time class="event-time">${esc(e.time)}${withDate ? `<br>${esc(e.date.slice(5).split('-').reverse().join('/'))}` : ''}</time><div><p class="event-title">${esc(e.title)}</p><span class="event-detail">${esc(e.church)}</span></div>${e.done ? `<span class="event-icon" title="Concluído">${icon('check')}</span>` : `<button data-action="complete-event" data-id="${e.id}" aria-label="Concluir ${esc(e.title)}">Concluir</button>`}</div>`).join('');
}
function projectList(actions = false) {
  return state.projects.map((p) => `<div class="project"><div class="project-top"><strong>${esc(p.title)}</strong><span class="muted">${p.progress}%</span></div><small>${esc(p.church)} · dados de exemplo</small><progress max="100" value="${p.progress}" aria-label="Progresso de ${esc(p.title)}"></progress>${actions ? `<p class="activity-caption">Próximo passo: ${esc(p.task)}</p><button data-action="project-step" data-id="${p.id}" ${p.progress === 100 ? 'disabled' : ''}>${p.progress === 100 ? 'Concluído na demonstração' : 'Registrar avanço de exemplo'}</button><button data-action="project-reminder" data-id="${p.id}">Preparar lembrete</button>` : ''}</div>`).join('');
}
const ministryGroups = [
  { title: 'Dia a dia', entries: [
    ['Painel','home','painel','Visão do seu ministério'],
    ['Painel de atenção','shield','atencao','O que pede cuidado agora'],
    ['Igrejas','home','igrejas','Comunidades e indicadores'],
    ['Membros','people','membros','Cadastro e acompanhamento'],
    ['Aniversários','calendar','aniversarios','Datas para lembrar'],
    ['Visitas','people','visitas','Presença e cuidado'],
    ['Escola Sabatina','people','escola','Presença, lição e discipulado'],
    ['Agenda','calendar','agenda','Seu dia, organizado'],
  ] },
  { title: 'Planejamento', entries: [
    ['Meu itinerário','calendar','itinerario','Consulta por mês e igreja'],
    ['Agenda da ANP','calendar','anp','Calendário oficial por ano'],
    ['Itinerário dos departamentais','project','departamentais','Agenda dos departamentos'],
    ['Assessor de planejamento','project','planejador','Planos e cenários por igreja'],
  ] },
  { title: 'Assessores', entries: [
    ['Meu Secretário','assistant','secretario','Manual da Igreja'],
    ['Nomeações','people','nomeacoes','Comissão e quadro de cargos'],
    ['Comissão Intencional','project','comissao','Pauta 7Mount por igreja'],
    ['Projetos e liderança','project','projetos','Acompanhe os próximos passos'],
  ] },
  { title: 'Indicadores e sistema', entries: [
    ['Indicadores','project','indicadores','C1S1 e Integrados · fontes oficiais'],
    ['Boletins do Power BI','project','boletins','Pontos e metas do mês'],
    ['Automações e IA','settings','automacoes','Rotinas, custo e motores da IA'],
  ] },
  { title: 'Área restrita', restricted: true, entries: [
    ['Finanças','settings','financas','Finanças pessoais'],
    ['Fidelidade','people','fidelidade','Dízimos e ofertas'],
  ] },
];
function ministryItem([title,symbol,route,subtitle]) {
  const content=`${icon(symbol)}<span><strong>${esc(title)}</strong><small>${esc(subtitle)}</small></span><b aria-hidden="true">›</b>`;
  return route ? `<a class="ministry-item" href="#/${route}">${content}</a>` : `<button class="ministry-item" type="button" data-action="module-info" data-module="${esc(title)}">${content}</button>`;
}
function ministryGroup(g) {
  return `<section class="ministry-group"><h2>${g.restricted ? '<span aria-hidden="true">◇</span> ' : ''}${esc(g.title)}</h2><div class="ministry-items">${g.entries.map(ministryItem).join('')}</div>${g.restricted ? '<p class="restriction-caption">◇ Acesso individual com código de seis dígitos.</p>' : ''}</section>`;
}
function ministryHome() {
  const signature=`<section class="ministry-signature"><img src="../marca.svg" width="55" height="60" alt=""><div><strong>Mais tempo para pessoas.</strong><span>Mais inteligência para a missão.</span></div><small>LIDERAR · CUIDAR · CONECTAR · MULTIPLICAR</small></section>`;
  return `<div class="ministry-profile"><span class="ministry-avatar">P</span><div><h1>Meu ministério</h1><p>${isReal() ? `Pastor · ${esc(mode.real.usuario)}` : 'Pastor · ambiente de exemplo'}</p></div><a href="#/integracoes" aria-label="Conexões do meu ministério">›</a></div><nav class="more-primary-menu" aria-label="Itens de Mais">${[['igrejas','Igrejas e membros','people'],['projetos','Projetos','project'],['assessor','Meu Assessor','assistant'],['integracoes','Conexões e segurança','shield']].map(([route,title,symbol])=>`<a class="ministry-item" href="#/${route}">${icon(symbol)}<span><strong>${esc(title)}</strong></span><b aria-hidden="true">›</b></a>`).join('')}</nav><div class="ministry-grid"><div class="ministry-column">${ministryGroup(ministryGroups[0])}</div><div class="ministry-column">${ministryGroup(ministryGroups[1])}${ministryGroup(ministryGroups[2])}</div><div class="ministry-column">${ministryGroup(ministryGroups[3])}${ministryGroup(ministryGroups[4])}${signature}</div></div><p class="ministry-footnote">${isReal() ? 'Dados reais do Meu Assessor, só leitura. Módulos ainda não conectados mostram seu estado de preparação.' : 'Demonstração com dados fictícios. Módulos ainda não conectados mostram seu estado de preparação.'}</p><a class="more-about" href="../">Sobre o Pastor One ${icon('arrow')}</a>`;
}
let districtDemo = [
  {name:churches[0],members:168,visits:4,indicator:78,delta:'+6 pts',status:'Em dia'},
  {name:churches[1],members:146,visits:5,indicator:64,delta:'+3 pts',status:'Acompanhar'},
  {name:churches[2],members:114,visits:3,indicator:85,delta:'+8 pts',status:'Em dia'},
];
let birthdaysDemo = [
  {label:'Pessoa Exemplo 01',church:churches[0],day:'05',month:'NOV',today:true},
  {label:'Pessoa Exemplo 02',church:churches[1],day:'06',month:'NOV'},
  {label:'Pessoa Exemplo 03',church:churches[2],day:'08',month:'NOV'},
  {label:'Pessoa Exemplo 04',church:churches[0],day:'10',month:'NOV'},
];
function dashboard() {
  const selection=state.dashboardChurch;
  const records=districtDemo.filter(c=>selection==='todas'||c.name===selection);
  const today=state.events.filter(e=>e.date===exampleDate&&(selection==='todas'||e.church===selection));
  const birthdays=birthdaysDemo.filter(p=>selection==='todas'||p.church===selection);
  const members=records.reduce((sum,c)=>sum+c.members,0), visits=records.reduce((sum,c)=>sum+c.visits,0);
  const metric=(title,value,symbol,detail,link)=>`<a class="po-card panel-metric" href="${link}" ${title==='Aniversários'?'data-action="birthdays"':''}><div class="panel-metric-label">${esc(title)}<span>${icon(symbol)}</span></div><strong>${value}</strong><span class="panel-metric-detail">${esc(detail)}</span></a>`;
  return `<div class="panel-header"><div><p class="eyebrow">MEU MINISTÉRIO</p><h1>${esc(districtHeading(state.pastorProfile))}</h1><p>Pastor One, tudo em um só lugar.</p></div><label class="panel-selector">Visualizar<select id="dashboard-church" aria-label="Visualizar"><option value="todas">${isReal() ? 'Todo o distrito' : 'Distrito de demonstração'}</option>${churches.map(c=>`<option ${selection===c?'selected':''}>${esc(c)}</option>`).join('')}</select></label></div>
  <section class="panel-welcome"><div><span class="panel-day">${isReal() ? esc(dayLabel(exampleDate)) : 'QUINTA, 05 NOV'}</span><h2>Clareza para decidir.<br><span>Presença para cuidar.</span></h2><p>Agenda, cuidado e liderança em uma visão do seu dia.</p><button class="po-button panel-gold-button" data-action="new-event">${icon('plus')} Novo compromisso</button></div><div class="panel-welcome-aside"><span class="panel-welcome-symbol" aria-hidden="true">${icon('home')}</span><p>Seu próximo encontro</p><strong>${esc(today.find(e=>!e.done)?.time||'Sem pendências')}</strong><span>${esc(today.find(e=>!e.done)?.title||'Nenhum compromisso pendente neste filtro.')}</span></div></section>
  <div class="panel-metrics">${metric('Igrejas',records.length,'home','Comunidades acompanhadas','#/inicio')}${metric('Membros',members,'people',isReal()?'Cadastro do ACMS':'Cadastro demonstrativo','#/igrejas')}${metric('Visitas no mês',isReal()&&mode.real.visitsMonth==null?'—':visits,'people',isReal()?'Registradas pelo WhatsApp':'Novembro · cenário sintético','#/visitas')}${metric('Aniversários',birthdays.length,'calendar',isReal()?'Próximos 7 dias · ACMS':'Próximos 7 dias · exemplo','#/painel')}</div>
  <section class="executive-shortcuts" aria-labelledby="shortcuts-title"><h2 id="shortcuts-title">Ações rápidas</h2><div><a href="#/visitas">${icon('people')}<span>Visitas</span></a><a href="#/agenda">${icon('calendar')}<span>Agenda</span></a><a href="#/igrejas">${icon('home')}<span>Membros</span></a><a href="#/projetos">${icon('project')}<span>Projetos</span></a></div></section>
  <div class="panel-main-grid"><section class="po-card panel-agenda"><div class="panel-card-heading"><div><p class="panel-overline">CADA ENCONTRO IMPORTA</p><h2>Agenda de hoje</h2></div><a href="#/agenda">Ver agenda ${icon('arrow')}</a></div>${eventList(today)}<span class="po-source">${isReal() ? 'Fonte: Google Agenda · hoje' : 'Fonte: agenda sintética · 05/11/2026'}</span></section><section class="po-card panel-assessor"><div class="panel-assessor-top">${icon('assistant')}<span class="po-badge">${isReal() ? 'CONECTADO' : 'SEM INTEGRAÇÃO REAL'}</span></div><p class="panel-overline">MEU ASSESSOR IA</p><h2>Um apoio para<br>cada próximo passo.</h2><p>Prepare uma conversa, organize uma ideia ou crie um rascunho de lembrete.</p><a href="#/assessor" class="po-button panel-gold-button">Abrir meu assessor ${icon('arrow')}</a><small>${isReal() ? 'O mesmo Meu Assessor do WhatsApp, só leitura.' : 'Modelos locais, sem IA externa ou envios.'}</small></section></div>
  <div class="panel-main-grid panel-second-grid"><section class="po-card panel-churches"><div class="panel-card-heading"><div><p class="panel-overline">CAMINHANDO JUNTOS</p><h2>Igrejas do distrito</h2></div><a href="#/igrejas">Ver igrejas ${icon('arrow')}</a></div><div class="panel-table-scroll" role="region" aria-label="Resumo demonstrativo das igrejas" tabindex="0"><table class="po-table panel-church-table"><thead><tr><th scope="col">Igreja</th><th scope="col" class="po-number">Membros</th><th scope="col">Acompanhamento</th><th scope="col" class="po-number">Indicador</th></tr></thead><tbody>${records.map((c,i)=>`<tr><td><span class="panel-church-name"><span class="panel-church-monogram">${esc(c.name.slice(-1))}</span>${esc(c.name)}</span></td><td class="po-number">${c.members}</td><td><span class="po-badge ${c.status==='Em dia'?'po-badge-success':'po-badge-warning'}">${esc(c.status)}</span></td><td class="po-number">${c.indicator ?? '—'}<small>${isReal() ? 'pontos C1S1' : 'pontos de exemplo'}</small></td></tr>`).join('')}</tbody></table></div><span class="po-source">${isReal() ? 'Fonte: Meu Assessor (cadastro do ACMS e boletins oficiais).' : 'Fonte: cenário sintético · nov/2026. Não representa cadastro ou indicador oficial.'}</span></section><section id="aniversarios-painel" class="po-card panel-birthdays"><div class="panel-card-heading"><div><p class="panel-overline">LEMBRAR É CUIDAR</p><h2>Aniversários</h2></div><span class="po-badge">7 dias</span></div>${birthdays.map(p=>`<div class="panel-birthday"><div class="panel-birthday-date ${p.today?'is-today':''}"><strong>${p.day}</strong><span>${p.month}</span></div><div><strong>${esc(p.label)}</strong><span>${esc(p.church)}</span></div>${p.today?'<span class="panel-today-tag">Hoje</span>':''}</div>`).join('')}${isReal() && !birthdays.length ? '<p class="empty">Ninguém nos próximos 7 dias.</p>' : ''}<span class="po-source">${isReal() ? 'Fonte: cadastro do ACMS · nenhum envio.' : 'Pessoas inteiramente fictícias · nenhum envio.'}</span></section></div>
  <section class="po-card panel-indicators"><div class="panel-card-heading"><div><p class="panel-overline">UMA VISÃO PARA ACOMPANHAR</p><h2>Indicadores do ministério</h2></div><span class="po-badge">${isReal() ? 'C1S1 oficial' : 'Cenário demonstrativo'}</span></div><div class="panel-indicator-grid">${records.map(c=>`<article><div class="panel-indicator-top"><strong>${esc(c.name)}</strong><span>${esc(c.delta)}</span></div><div class="panel-indicator-number">${c.indicator ?? '—'}<small>/ 100 pontos</small></div><progress max="100" value="${c.indicator ?? 0}" aria-label="Indicador de ${esc(c.name)}"></progress><span class="po-source">${isReal() ? (c.indicator == null ? 'Fora da tabela do C1S1' : '7Mount C1S1') : 'Índice ilustrativo · nov/2026'}</span></article>`).join('')}</div></section>
  <p class="panel-source-note">${isReal() ? esc(`Dados reais do Meu Assessor, só leitura. ${missingNote(mode.real.missing)}`) : 'Todos os nomes, números e compromissos deste painel são demonstrativos. Fonte: cenário sintético local · novembro de 2026.'}</p>`;
}
function churchOverview() {
  if (isReal()) return heading('CADASTRO DO DISTRITO','Igrejas e membros','Resumo por igreja, direto do Meu Assessor.')+`<div class="full-grid">${districtDemo.map(c=>`<article class="po-card"><h2>${esc(c.name)}</h2><span class="po-metric">${c.members}</span><p>Membros (ACMS)</p><span class="po-source">${c.indicator == null ? 'Fora da tabela do C1S1' : `C1S1 ${c.indicator} pts`}</span></article>`).join('')}</div><p class="notice">Ficha completa de cada igreja: pergunte ao Meu Assessor ou use o WhatsApp.</p>`;
  return heading('CADASTRO DEMONSTRATIVO','Igrejas e membros','Resumo sintético por igreja. Nenhum cadastro pastoral real foi consultado.')+`<div class="full-grid">${districtDemo.map(c=>`<article class="po-card"><h2>${esc(c.name)}</h2><span class="po-metric">${c.members}</span><p>Membros de exemplo</p><span class="po-source">Fonte: cenário sintético · nov/2026</span></article>`).join('')}</div><p class="notice">Nomes individuais e dados pessoais reais não fazem parte deste ambiente.</p>`;
}
function agenda() {
  const events = state.events.filter(e => state.filter === 'todas' || e.church === state.filter);
  if (isReal()) return heading('ORGANIZE SUA PRESENÇA','Minha agenda','Seus compromissos de hoje no Google Agenda (só leitura).') + `<section class="card"><div class="card-header"><h2>Hoje</h2><span class="label">Google Agenda</span></div>${mode.real.missing.includes('agenda') ? '<p class="empty">Agenda indisponível agora (Google Agenda não conectado ao Meu Assessor).</p>' : eventList(events,true)}</section>`;
  return heading('ORGANIZE SUA PRESENÇA','Minha agenda','Compromissos de exemplo. Nenhum evento é criado no Google Agenda.',newButton) + `<div class="filter-row"><button class="filter ${state.filter === 'todas' ? 'active' : ''}" data-action="filter" data-value="todas">Todas</button>${churches.map(c=>`<button class="filter ${state.filter === c ? 'active' : ''}" data-action="filter" data-value="${esc(c)}">${esc(c)}</button>`).join('')}</div><section class="card"><div class="card-header"><h2>Compromissos da demonstração</h2><span class="label">Somente nesta sessão</span></div>${eventList(events,true)}</section>`;
}
function visits() {
  if (isReal()) return heading('CUIDAR É ESTAR PERTO','Visitas e acompanhamento','Membros há mais tempo sem visita, pelo que você registrou no WhatsApp.') + `<p class="notice">${esc(mode.real.visitsMonth == null ? 'Visitas do mês: sem dados agora.' : `Visitas registradas neste mês: ${mode.real.visitsMonth}.`)} Para registrar uma visita, conte pelo WhatsApp.</p>${state.visits.length ? `<div class="full-grid">${state.visits.map(v=>`<article class="card visit-card"><span class="label">A visitar</span><h2>${esc(v.title)}</h2><p>${esc(v.church)}</p><p>${esc(v.description)}</p></article>`).join('')}</div>` : '<p class="empty">Sem dados de visitas agora.</p>'}`;
  return heading('CUIDAR É ESTAR PERTO','Visitas e acompanhamento','Organize a presença sem expor nomes, famílias ou motivos confidenciais.') + `<p class="notice">Os cartões são fictícios. Agendar aqui apenas cria um compromisso na demonstração; ninguém recebe uma mensagem.</p><div class="full-grid">${state.visits.map(v=>`<article class="card visit-card"><span class="label">${v.status === 'pendente' ? 'A organizar' : 'Agendada na demonstração'}</span><h2>${esc(v.title)}</h2><p>${esc(v.church)}</p><p>${esc(v.description)}</p><button class="button outline" data-action="schedule-visit" data-id="${v.id}" ${v.status !== 'pendente' ? 'disabled' : ''}>${v.status === 'pendente' ? 'Organizar visita' : 'Já organizada'}</button></article>`).join('')}</div>`;
}
function projects() { if (isReal()) return heading('DO PLANO AO PRÓXIMO PASSO','Projetos e liderança','Projetos ainda não fazem parte do Meu Assessor.') + '<p class="notice">Esta área será ligada quando o Meu Assessor tiver projetos. Nenhum dado de exemplo é mostrado no modo real.</p>'; return heading('DO PLANO AO PRÓXIMO PASSO','Projetos e liderança','Um espaço para acompanhar combinados. Lembretes são rascunhos, nunca envios automáticos.') + `<div class="full-grid">${state.projects.map(p=>`<section class="card"><span class="label">${esc(p.church)}</span><div class="project"><div class="project-top"><strong>${esc(p.title)}</strong><span>${p.progress}%</span></div><small>Fonte: cenário sintético</small><progress max="100" value="${p.progress}" aria-label="Progresso de ${esc(p.title)}"></progress><p class="activity-caption">Próximo passo: ${esc(p.task)}</p><button data-action="project-step" data-id="${p.id}" ${p.progress === 100 ? 'disabled' : ''}>${p.progress === 100 ? 'Concluído na demonstração' : 'Registrar avanço de exemplo'}</button><button data-action="project-reminder" data-id="${p.id}">Preparar lembrete →</button></div></section>`).join('')}</div>`; }
function assistant() {
  if (isReal()) return heading('MEU ASSESSOR','O que você quer saber?','O mesmo Meu Assessor do WhatsApp, só leitura. Dado restrito pede o código.') + `<div class="assistant-layout"><section class="card"><form id="assistant-form"><label for="request">Sua pergunta</label><textarea id="request" name="pedido" maxlength="2000" placeholder="Ex.: quem faz aniversário esta semana?" required></textarea><button class="button" type="submit">Perguntar →</button></form><div id="draft" class="draft-output" role="status" ${state.draft ? '' : 'hidden'}>${esc(state.draft)}</div></section></div>`;
  return heading('MEU ASSESSOR','Vamos organizar o próximo passo?','Simulador local de rascunhos. Não usa IA externa nem conecta ao WhatsApp.') + `<div class="assistant-layout"><section class="card"><h2>O que vamos preparar?</h2><p class="muted">Use somente informações fictícias neste espaço.</p><div class="prompt-chips"><button data-action="prompt" data-value="Organizar as visitas desta semana">Organizar visitas</button><button data-action="prompt" data-value="Preparar um lembrete para a liderança">Lembrete para a liderança</button><button data-action="prompt" data-value="Organizar os compromissos da agenda">Revisar a agenda</button></div><form id="assistant-form"><label for="request">Seu pedido de exemplo</label><textarea id="request" name="pedido" maxlength="800" placeholder="Ex.: prepare um lembrete respeitoso sobre o próximo encontro." required></textarea><button class="button" type="submit">Preparar rascunho local →</button></form><div id="draft" class="draft-output" role="status" ${state.draft ? '' : 'hidden'}>${esc(state.draft)}</div></section><aside class="card"><p class="eyebrow">VOCÊ CONTINUA NO CONTROLE</p><h2>Uma boa automação começa com limites claros.</h2><ul><li>Destinatário e finalidade precisam ser autorizados.</li><li>Visitas e mudanças de agenda pedem confirmação.</li><li>Lembretes devem respeitar horários e frequência.</li><li>Informações confidenciais não entram em cobranças.</li></ul><p>Nenhuma ação desta tela é executada em serviços reais. Recarregar a página apaga a sessão.</p></aside></div>`;
}
function integrations() {
  if (isReal()) return heading('CONEXÕES E SEGURANÇA','Um núcleo. Uma fonte de verdade.','O Pastor One mostra o que está no Meu Assessor.')+`<section class="card">${[['Meu Assessor · API',`Conectado (${mode.real.usuario})`],['Modo','Somente leitura'],['Agenda', mode.real.missing.includes('agenda') ? 'Indisponível agora' : 'Google Agenda conectada'],['Dados restritos','Pedem o código de 6 dígitos']].map(([t,v])=>`<div class="status-row"><strong>${esc(t)}</strong><span>${esc(v)}</span></div>`).join('')}<button class="button outline" data-action="logout">Sair do Meu Assessor</button></section>`;
  const rows = [['Meu Assessor · API','Não conectado'],['WhatsApp · mensagens','Envios desligados'],['Google Agenda','Sem acesso nesta demonstração'],['Cadastro e indicadores','Somente exemplos sintéticos'],['Dados restritos','Não disponíveis neste ambiente']];
  return heading('CONEXÕES E SEGURANÇA','Um núcleo. Uma fonte de verdade.','O Pastor One é a interface visual. Dados e regras permanecem no Meu Assessor.')+`<section class="card">${rows.map(([title,status])=>`<div class="status-row"><strong>${esc(title)}</strong><span>${esc(status)}</span></div>`).join('')}<p class="integration-note">A interface original já foi preservada em <strong>/app/</strong>, com login e chamadas à API existente. A integração operacional exige servir os arquivos junto ao backend autenticado. Este preview não conecta ao backend nem solicita credenciais.</p><p class="integration-note">Dados reais só serão usados após validar autorização, isolamento, fontes e acesso. O modo de proprietário único não dispensa proteção dos dados de terceiros.</p></section>`;
}
let lastRenderedPage;
let secaoAtual = null;
ligarEventos(() => secaoAtual);
let pageTransition;
function render() {
  const [page, param = ''] = (location.hash.replace('#/','') || (MODO === 'real' ? 'inicio' : 'painel')).split('/');
  state.page = pages.some(p=>p[0]===page) ? page : 'inicio';
  state.param = /^\d{1,6}$/.test(param) ? param : '';
  document.body.dataset.page=state.page;
  const label = pages.find(p=>p[0]===state.page)[1];
  $('#breadcrumb').innerHTML = `Meu espaço <span>/</span> ${esc(label)}`;
  document.title = `${label} — Pastor One${isReal() ? '' : ' · demonstração'}`;
  if (mode.kind === 'carregando') { $('#content').innerHTML = '<p class="empty">Conectando ao Meu Assessor…</p>'; return; }
  document.body.dataset.tela = mode.kind === 'login' ? 'entrar' : '';
  if (mode.kind === 'login') { $('#content').innerHTML = loginView(); return; }
  if (mode.kind === 'indisponivel') { $('#content').innerHTML = heading('MEU ASSESSOR','Indisponível agora','Não consegui falar com o Meu Assessor. Nenhum dado de exemplo é mostrado no modo real.') + '<section class="card"><button class="button" data-action="retry">Tentar de novo</button></section>'; return; }
  mostrarAssistente(isReal());
  if (SECOES[state.page] && (isReal() || !COM_DEMO.includes(state.page))) {
    pararInicio?.(); pararInicio = null;
    if (isReal()) secaoAtual = { pagina: state.page, param: state.param, client, igrejas: mode.igrejas, igreja: mode.igreja, estado: mode.estado, alvo: $('#content'), real: mode.real,
      aoDesenhar: (alvo) => { if (state.page === 'inicio') { pararInicio?.(); pararInicio = ligarInicio(alvo); } },
      definirIgreja: (v) => { mode.igreja = /^\d{1,6}$/.test(v) ? v : ''; secaoAtual.igreja = mode.igreja; }, aoSair: () => { mode.kind = 'login'; secaoAtual = null; render(); }, aviso: toast };
    if (isReal()) { if (state.param) mode.igreja = state.param; secaoAtual.igreja = mode.igreja; mostrarSecao(secaoAtual); }
    else $('#content').innerHTML = heading('MEU ASSESSOR', TITULOS[state.page], 'Esta seção mostra dados reais do Meu Assessor.') + '<p class="notice">Não há versão de demonstração desta seção. Ela aparece com o Meu Assessor conectado (endereço /pastor/).</p>';
  } else { secaoAtual = null; pararInicio?.(); pararInicio = null;
  $('#content').innerHTML = ({inicio:ministryHome,painel:dashboard,igrejas:churchOverview,agenda,visitas:visits,projetos:projects,assessor:assistant,integracoes:integrations,mais:ministryHome}[state.page])(); }
  $('#bottom-navigation').innerHTML = isReal()
    ? [['inicio','Início','home'],['agenda','Agenda','calendar'],['membros','Pessoas','people'],['indicadores','Indicadores','chart'],['mais','Mais','menu']].map(([id,label,symbol])=>
      `<a href="#/${id}" class="nav-${id}" ${(state.page===id||(id==='mais'&&!['inicio','agenda','membros','indicadores'].includes(state.page))) ? 'aria-current="page"' : ''}>${icon(symbol)}<span>${label}</span></a>`).join('')
    : [['painel','Painel','home'],['agenda','Agenda','calendar'],['visitas','Visitas','people'],['inicio','Mais','menu']].map(([id,label,symbol])=>`<a href="#/${id}" ${(state.page===id||(id==='inicio'&&!['painel','agenda','visitas'].includes(state.page))) ? 'aria-current="page"' : ''}>${icon(symbol)}<span>${label}</span></a>`).join('');
  pageTransition?.cancel();
  if(lastRenderedPage!==state.page) window.scrollTo(0,0);   // cada tela abre no topo
  if(lastRenderedPage!==state.page&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    pageTransition=$('#content').animate([{opacity:.3,transform:'translateY(8px)'},{opacity:1,transform:'translateY(0)'}],{duration:260,easing:'cubic-bezier(.22,1,.36,1)'});
  }
  lastRenderedPage=state.page;
}
function openEditor(visit = null) {
  state.editorVisit = visit?.id ?? null;
  $('#editor-title').textContent = visit ? 'Organizar visita de exemplo' : 'Novo compromisso de exemplo';
  const form = $('#editor-form'); form.reset();
  form.elements.data.value = exampleDate; form.elements.hora.value = '15:00';
  if (visit) { form.elements.titulo.value = visit.title; form.elements.igreja.value = visit.church; }
  $('#editor').showModal();
}
document.addEventListener('change',event=>{if(event.target.id==='dashboard-church'){state.dashboardChurch=event.target.value;render();}});
document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]'); if (!button) return;
  const id = Number(button.dataset.id);
  if (isReal() && ['new-event','complete-event','schedule-visit','project-step','project-reminder'].includes(button.dataset.action)) { event.preventDefault(); toast(READ_ONLY); return; }
  if (button.dataset.action === 'abrir-entrada') { event.preventDefault(); const e = button.closest('.ent'); e.classList.add('aberta'); e.querySelector('#lg-usuario')?.focus({ preventScroll: true }); return; }
  if (button.dataset.action === 'abrir-assessor') { event.preventDefault(); document.querySelector('#fab-assessor')?.click(); return; }
  if (button.dataset.action === 'retry') { mode.kind = 'carregando'; render(); boot(); return; }
  if (button.dataset.action === 'logout') { client.sair().catch(() => {}).finally(() => { location.hash = '#/painel'; location.reload(); }); return; }
  switch (button.dataset.action) {
    case 'module-info': $('#module-title').textContent=button.dataset.module; $('#module-info').showModal(); break;
    case 'birthdays': event.preventDefault(); $('#aniversarios-painel').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'}); break;
    case 'new-event': openEditor(); break;
    case 'filter': state.filter = button.dataset.value; render(); break;
    case 'complete-event': { const e = state.events.find(e=>e.id===id); if (e) e.done = true; render(); toast('Concluído apenas na demonstração.'); break; }
    case 'schedule-visit': openEditor(state.visits.find(v=>v.id===id)); break;
    case 'project-step': { const p = state.projects.find(p=>p.id===id); if (p) p.progress = Math.min(100,p.progress+10); render(); toast('Avanço ilustrativo registrado nesta sessão.'); break; }
    case 'project-reminder': { const p = state.projects.find(p=>p.id===id); if (!p) break; state.draft = `RASCUNHO DE EXEMPLO · NÃO ENVIADO\n\nOlá, equipe! Podemos alinhar o próximo passo do projeto “${p.title}”?\n\n• Combinado: ${p.task}.\n• Quando puderem, compartilhem o andamento e se precisam de apoio.\n\nAntes de enviar: o pastor deve revisar destinatário, prazo, horário e frequência. Nenhum destinatário foi selecionado nesta demonstração.`; if (state.page === 'assessor') render(); else location.hash = '#/assessor'; break; }
    case 'prompt': $('#request').value = button.dataset.value; $('#request').focus(); break;
  }
});
$('#editor-form').addEventListener('submit', event => {
  event.preventDefault(); const form = event.currentTarget;
  const title = form.elements.titulo.value.trim();
  if (!title) { form.elements.titulo.setCustomValidity('Informe um título de exemplo.'); form.elements.titulo.reportValidity(); return; }
  form.elements.titulo.setCustomValidity('');
  state.events.push({id:state.next++,title,date:form.elements.data.value,time:form.elements.hora.value,church:form.elements.igreja.value,done:false,kind:'calendar'});
  if (state.editorVisit !== null) { const visit = state.visits.find(v=>v.id===state.editorVisit); if (visit) visit.status = 'agendada'; }
  $('#editor').close(); render(); toast('Compromisso criado só nesta sessão. A agenda real não foi alterada.');
});
$('#editor-form').elements.titulo.addEventListener('input', event => event.target.setCustomValidity(''));
$('#close-module').addEventListener('click',()=>$('#module-info').close());
$('#cancel-editor').addEventListener('click',()=>$('#editor').close());
$('#close-editor').addEventListener('click',()=>$('#editor').close());
document.addEventListener('submit',event=>{
  if (event.target.id === 'login-form') { event.preventDefault(); login(event.target); return; }
  if (event.target.id !== 'assistant-form') return;
  if (isReal()) { event.preventDefault(); askReal($('#request').value); return; }
  event.preventDefault(); const request=$('#request').value.toLocaleLowerCase('pt-BR');
  let text;
  if (/visita|cuidado/.test(request)) text='Separe um período para as visitas e confirme a disponibilidade de cada pessoa antes de marcar. Na aba Visitas e cuidado, você pode organizar um compromisso fictício.';
  else if (/agenda|compromisso|semana/.test(request)) text=`Há ${state.events.filter(e=>!e.done).length} compromissos de exemplo ainda não concluídos nesta sessão. Revise a agenda e reserve intervalos entre os encontros. Nenhum calendário externo foi consultado.`;
  else text='Olá, equipe! Como está o andamento do nosso combinado? Quando puderem, compartilhem o próximo passo e se precisam de apoio. Obrigado pelo cuidado e pela parceria!\n\nAntes do envio real, confirme destinatário, projeto, prazo e horário adequado.';
  state.draft='RASCUNHO LOCAL · NÃO ENVIADO\n\n'+text+'\n\nEste texto é um modelo fixo de demonstração, sem resposta de IA ou consulta a dados reais.';
  $('#draft').textContent=state.draft; $('#draft').hidden=false;
});
window.addEventListener('hashchange',()=>{ state.filter='todas'; render(); $('#content').focus({preventScroll:true}); });
function loginView() {
  if (MODO === 'real') return `<section class="ent${mode.error || mode.user ? ' aberta' : ''}">${cenaEstrada('ent')}<div class="ent-marca"><img src="/pwa/simbolo-app.svg" alt="" width="92" height="92"><h1>Pastor <span>One</span></h1></div><p class="ent-frase">Mais tempo para pessoas. Mais inteligência para a missão.</p><button type="button" class="ent-abrir" data-action="abrir-entrada">Entrar</button><form id="login-form" class="ent-form" autocomplete="on"><h2>Entrar no Meu Assessor</h2><label for="lg-usuario">Usuário</label><input id="lg-usuario" name="usuario" autocomplete="username" maxlength="80" value="${esc(mode.user)}" required><label for="lg-senha">Senha</label><input id="lg-senha" name="senha" type="password" autocomplete="current-password" maxlength="200" required><label for="lg-codigo">Código de 6 dígitos</label><input id="lg-codigo" name="codigo" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" required><button class="ent-entrar" type="submit">Entrar</button><p id="login-error" class="ent-erro" role="alert" ${mode.error ? '' : 'hidden'}>${esc(mode.error)}</p></form><p class="ent-rodape">Com a graça de Deus, mais longe.</p></section>`;
  return heading('ACESSO SEGURO','Entrar no Meu Assessor','Mesmo usuário, senha e código de 6 dígitos do aplicativo. Nada fica salvo neste navegador.') + `<section class="card"><form id="login-form" autocomplete="on"><label for="lg-usuario">Usuário</label><input id="lg-usuario" name="usuario" autocomplete="username" maxlength="80" value="${esc(mode.user)}" required><label for="lg-senha">Senha</label><input id="lg-senha" name="senha" type="password" autocomplete="current-password" maxlength="200" required><label for="lg-codigo">Código de 6 dígitos</label><input id="lg-codigo" name="codigo" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" required><button class="button" type="submit">Entrar</button><p id="login-error" class="notice" role="alert" ${mode.error ? '' : 'hidden'}>${esc(mode.error)}</p></form></section>`;
}
function applyReal(vm) {
  mode.real = vm; churches = vm.churches; districtDemo = vm.district; birthdaysDemo = vm.birthdays; exampleDate = vm.today;
  state.events = vm.events; state.visits = vm.visitCards; state.projects = []; state.draft = ''; state.dashboardChurch = 'todas';
  state.pastorProfile = { district: { name: vm.districtName } };
}
async function boot() {
  try {
    const [vm, igs] = await Promise.all([loadReal(client), client.igrejas().catch(() => [])]);
    applyReal(vm); mode.igrejas = (Array.isArray(igs) ? igs : Array.isArray(igs?.igrejas) ? igs.igrejas : [])
      .filter((i) => Number.isInteger(i?.id)).map((i) => ({ id: i.id, nome: String(i.nome || '') }));
    mode.kind = 'real'; mode.error = '';
    montarAssistente({ client, aoSair: () => { mode.kind = 'login'; secaoAtual = null; render(); },
      contexto: () => { const t = TITULOS[state.page] || pages.find(p=>p[0]===state.page)?.[1] || ''; const ig = mode.igrejas.find(i=>String(i.id)===String(mode.igreja))?.nome; return [t, ig && `igreja ${ig}`].filter(Boolean).join(' · '); } });
  }
  catch (error) { mode.kind = error instanceof ApiError && error.code === 'sessao' ? 'login' : 'indisponivel'; }
  render();
}
async function login(form) {
  const button = form.querySelector('button[type="submit"]'); button.disabled = true;
  mode.user = form.elements.usuario.value.slice(0, 80);       // o usuário fica; senha e código nunca
  try { await client.entrar(form.elements.usuario.value, form.elements.senha.value, form.elements.codigo.value); mode.error = ''; await boot(); }
  catch (error) { mode.error = error instanceof ApiError ? (error.code === 'sessao' ? 'Usuário, senha ou código não conferem (ou acesso bloqueado por 15 minutos).' : error.message) : 'Não foi possível entrar.'; form.elements.senha.value = ''; form.elements.codigo.value = ''; render(); }
  finally { button.disabled = false; }
}
async function askReal(pergunta) {
  $('#draft').hidden = false; $('#draft').textContent = 'Consultando o Meu Assessor…';
  try { const r = await client.assistente(pergunta); state.draft = r.disponivel === false ? 'O Meu Assessor está sem IA agora. Tente uma pergunta direta, como “aniversariantes da semana”.' : String(r.resposta || ''); }
  catch (error) { state.draft = error instanceof ApiError ? error.message : 'Não foi possível consultar.'; if (error?.code === 'sessao') { mode.kind = 'login'; render(); return; } }
  $('#draft').textContent = state.draft;
}
render();
if (MODO === 'real') boot();
