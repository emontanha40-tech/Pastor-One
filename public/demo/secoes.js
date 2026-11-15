// Seções do Pastor One ligadas ao Meu Assessor (modo REAL). Só leitura: cada tela usa uma rota /api/v1 que já existe
// (a mesma da interface original e do WhatsApp) e reaproveita os agentes do Meu Assessor (assistente, Meu Secretário,
// Assessor de Planejamento). Regras: nada é inventado ("—"/"falta" quando não há dado); cada número diz de onde veio
// (oficial Power BI, cadastro ACMS, registro local no WhatsApp, proposta da IA); tudo por igreja, com o distrito em linhas;
// nada guardado no navegador; todo texto vindo dos dados passa por esc().
import { icon } from '../design-system/icons.js';
import { ApiError } from '../conexao/api.js';
import { barras, linhas, empilhada } from './graficos.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const ROTULO = { c1s1: 'C1S1', bim: 'Integrados' };
export const lista = (v) => (Array.isArray(v) ? v : []);
const SEM = '<span class="sx-sem">—</span>';
const FALTA = '<span class="sx-falta">falta</span>';
export const pct = (v) => (v == null ? '—' : `${Number(v).toFixed(1).replace(/\.0$/, '').replace('.', ',')}%`);
const pctInt = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '—');
const dataBR = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '');
const diaMes = (iso) => (iso ? `${String(iso).slice(8, 10)}/${String(iso).slice(5, 7)}` : '');
const mesCurto = (p) => (p ? `${MESES[+String(p).slice(5, 7) - 1]?.slice(0, 3) || ''}/${String(p).slice(0, 4)}` : '');
const reais = (v) => (v == null ? '—' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
const classe = (v) => (v == null ? '' : v >= 50 ? 'sx-bom' : v >= 30 ? 'sx-medio' : 'sx-baixo');

// Selos de origem do dado (pedido da missão: distinguir oficial, cadastro, registro local, estimativa e proposta)
export const ORIGENS = {
  oficial: ['Oficial · Power BI', 'sx-oficial'], acms: ['Cadastro ACMS', 'sx-acms'], local: ['Registro no WhatsApp', 'sx-local'],
  minhaes: ['Minha ES', 'sx-acms'], pdf: ['PDF lido pelo assessor', 'sx-acms'], ia: ['Proposta da IA (não oficial)', 'sx-ia'],
  manual: ['Manual da Igreja', 'sx-acms'], agenda: ['Google Agenda', 'sx-local'],
};
const origem = (k) => `<span class="sx-origem ${ORIGENS[k][1]}">${esc(ORIGENS[k][0])}</span>`;
const titulo = (eyebrow, t, sub, acoes = '') => `<div class="page-heading"><div><p class="eyebrow">${esc(eyebrow)}</p><h1>${esc(t)}</h1><p>${esc(sub)}</p></div><div class="heading-actions">${acoes}</div></div>`;
const cartao = (h2, corpo, extra = '') => `<section class="po-card sx-card"${extra}>${h2 ? `<h2>${h2}</h2>` : ''}${corpo}</section>`;
const fonte = (t) => `<p class="po-source sx-fonte">Fonte: ${esc(t)}</p>`;
const tabela = (cab, linhas, vazio = 'Sem dados.') => (linhas.length
  ? `<div class="sx-rolagem" role="region" tabindex="0"><table class="po-table sx-tabela"><thead><tr>${cab.map((c) => `<th scope="col"${c.startsWith('#') ? ' class="po-number"' : ''}>${esc(c.replace(/^#/, ''))}</th>`).join('')}</tr></thead><tbody>${linhas.join('')}</tbody></table></div>`
  : `<p class="empty">${esc(vazio)}</p>`);
const kpi = (rot, valor, det = '') => `<article class="stat"><div class="stat-top">${esc(rot)}</div><div class="stat-value">${valor}</div><div class="stat-note">${esc(det)}</div></article>`;
const botaoPdf = (rota, params = {}) => `<button class="button outline sx-pdf" type="button" data-sx-pdf="${esc(rota)}" data-sx-params="${esc(JSON.stringify(params))}">${icon('arrow')} Exportar PDF</button>`;

// ---- seletor de igreja: toda seção responde para uma igreja ou para o distrito (regra "dados sempre por igreja") ----
function seletor(ctx, { distrito = true } = {}) {
  const ops = ctx.igrejas.map((i) => `<option value="${i.id}" ${String(i.id) === String(ctx.igreja) ? 'selected' : ''}>${esc(i.nome)}</option>`).join('');
  return `<label class="panel-selector sx-seletor">Igreja<select data-sx-igreja>${distrito ? `<option value="">Todo o distrito</option>` : ''}${ops}</select></label>`;
}
const nomeIgreja = (ctx, id) => ctx.igrejas.find((i) => String(i.id) === String(id))?.nome || '';
const igrejaOuPrimeira = (ctx) => ctx.igreja || String(ctx.igrejas[0]?.id || '');

// ---- chat contextual: liga a seção ao agente que já existe (assistente do WhatsApp, Secretário ou Planejador) ----
const conversas = {};   // só na memória desta página; some ao fechar
const EXEMPLOS = {
  secretario: ['Por quantos anos o ancião é eleito?', 'Grupo pode ter diaconisa?', 'Como funciona a comissão de nomeações?', 'Quando remover um membro do rol?', 'Como transferir um membro para outra igreja?'],
  planejador: ['Monte meu plano de evangelismo de 2027', 'Quais igrejas estão com pouco atendimento no itinerário?', 'Simule o 1º trimestre de 2027 equilibrando as igrejas'],
};
const formatar = (t) => esc(t).replace(/\*([^*\n]+)\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');
export function chat(id, agente, { rotulo = 'Sua pergunta', dica = '', contexto = '' } = {}) {
  const itens = conversas[id] || [];
  const falar = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)
    ? `<button class="button outline sx-falar" type="button" data-sx-falar="${esc(id)}" aria-label="Ditar a pergunta por voz">🎤 Falar</button>` : '';
  const ex = (EXEMPLOS[agente] || []).map((e) => `<button type="button" class="filter" data-sx-exemplo="${esc(id)}">${esc(e)}</button>`).join('');
  const historico = [...itens].reverse().map((it) => `<article class="sx-msg"><p class="sx-pergunta">🙋 ${esc(it.pergunta)}</p>${it.carregando ? '<p class="empty">Consultando…</p>' : `<div class="sx-resposta">${formatar(it.resposta)}</div>${it.extra || ''}`}</article>`).join('');
  return `<section class="po-card sx-card sx-chat" data-sx-chat="${esc(id)}" data-sx-agente="${esc(agente)}" data-sx-contexto="${esc(contexto)}">
    <form data-sx-form="${esc(id)}"><label for="sx-q-${esc(id)}">${esc(rotulo)}</label>
    <textarea id="sx-q-${esc(id)}" maxlength="${agente === 'secretario' ? 1000 : 2000}" rows="3" placeholder="${esc(dica)}" required></textarea>
    <div class="sx-acoes"><button class="button" type="submit">Perguntar →</button>${falar}</div></form>
    ${ex ? `<div class="prompt-chips sx-exemplos">${ex}</div>` : ''}
    <div class="sx-historico" aria-live="polite">${historico}</div></section>`;
}
function blocoTrechos(d) {
  const t = lista(d.trechos);
  return `${d.aviso ? `<p class="notice">${esc(d.aviso)}</p>` : ''}${lista(d.paginas).length ? `<p class="po-source">${origem('manual')} p. ${esc(d.paginas.join(', '))}${d.motor ? ` · IA: ${esc(d.motor)}` : ''}</p>` : ''}
    ${t.length ? `<details class="sx-detalhes"><summary>Conferir no Manual (${t.length} trecho(s))</summary><ul>${t.map((x) => `<li><strong>p. ${esc(x.pagina)}</strong> · ${esc(x.capitulo || 'Manual')}<br><span class="sx-trecho">“${esc(String(x.texto || '').slice(0, 700))}…”</span></li>`).join('')}</ul></details>` : ''}`;
}
async function perguntar(ctx, id, agente, contexto, pergunta) {
  const itens = (conversas[id] ||= []);
  const item = { pergunta, carregando: true };
  itens.push(item); ctx.redesenhar();
  try {
    if (agente === 'secretario') {
      const d = await ctx.client.secretario(pergunta);
      item.resposta = String(d.resposta || ''); item.extra = blocoTrechos(d);
    } else if (agente === 'planejador') {
      const historico = itens.filter((i) => !i.carregando).slice(-2).flatMap((i) => [['pastor', i.pergunta], ['assessor', i.resposta]]);
      const d = await ctx.client.planejador(contexto ? `${pergunta}\n(Contexto: ${contexto})` : pergunta, historico);
      item.resposta = String(d.resposta || ''); item.extra = `<p class="po-source">${origem('ia')} Nada foi marcado: para pôr na agenda, peça no WhatsApp.</p>`;
    } else {
      const d = await ctx.client.assistente(contexto ? `${pergunta} (${contexto})` : pergunta);
      item.resposta = d.disponivel === false ? 'O Meu Assessor está sem IA agora. Tente uma pergunta direta.' : String(d.resposta || '');
      item.extra = `<p class="po-source">O mesmo Meu Assessor do WhatsApp · só leitura${d.restrito ? ' · 🔒 dado restrito' : ''}</p>`;
    }
  } catch (e) {
    if (e?.code === 'sessao') throw e;
    item.resposta = e instanceof ApiError ? e.message : 'Não foi possível consultar agora.';
  }
  item.carregando = false; ctx.redesenhar();
}

// ================================ seções ================================
async function igrejas(ctx) {
  const [d, v] = await Promise.all([ctx.client.distrito(), ctx.client.visitas().catch(() => null)]);
  const visitas = new Map(lista(v?.por_igreja).map((p) => [p.igreja, p.total]));
  const linhas = lista(d.igrejas).map((i) => `<tr><td><a href="#/igreja/${Number(i.id)}"><strong>${esc(i.nome)}</strong></a></td>
    <td class="po-number">${i.membros ?? SEM}</td><td class="po-number">${esc(pctInt(i.frequentes, i.membros))}</td>
    <td class="po-number">${i.no_c1s1 ? esc(i.c1s1_pontos) : SEM}</td><td class="po-number ${classe(i.dizimistas)}">${esc(pct(i.dizimistas))}</td>
    <td class="po-number ${classe(i.comunhao)}">${esc(pct(i.comunhao))}</td><td class="po-number ${classe(i.presenca_es)}">${esc(pct(i.presenca_es))}</td>
    <td class="po-number">${i.dizimo_total ? esc(pctInt(i.dizimo_regulares, i.dizimo_total)) : SEM}</td>
    <td class="po-number">${v ? esc(visitas.get(i.nome) ?? 0) : SEM}</td>
    <td class="po-number">${i.ci_total ? `${esc(i.ci_com_dados)}/${esc(i.ci_total)}` : SEM}</td></tr>`);
  const c = d.cadastro || {};
  const tot = lista(d.igrejas).reduce((s, i) => s + (Number(i.membros) || 0), 0);
  return titulo('CADASTRO E INDICADORES', 'Igrejas do distrito', 'Uma linha por igreja, cruzando cadastro, Power BI, fidelidade, Escola Sabatina e o que você registrou.')
    + `<div class="stats">${kpi('Membros (ACMS)', esc(c.membros ?? tot), `soma das ${lista(d.igrejas).length} igrejas: ${tot}`)}
      ${kpi('7Mount C1S1', d.c1s1_geral ? `${esc(d.c1s1_geral.pontos)}<small> pts</small>` : SEM, d.c1s1_geral?.monte || 'distrito')}
      ${kpi('Integrados', d.bim_geral?.pontos != null ? `${esc(d.bim_geral.pontos)}<small> pts</small>` : SEM, d.bim_geral?.monte || 'distrito')}
      ${kpi('Visitas no mês', v ? esc(v.total) : SEM, 'registradas no WhatsApp')}</div>`
    + `<div class="sx-grade">${cartao(`Dizimistas por igreja ${origem('oficial')}`, barras(lista(d.igrejas).map((i) => ({ rotulo: i.nome, valor: i.dizimistas })), { meta: 50, titulo: 'Dizimistas por igreja' }))}
      ${cartao(`Presença na Escola Sabatina ${origem('oficial')}`, barras(lista(d.igrejas).map((i) => ({ rotulo: i.nome, valor: i.presenca_es })), { meta: 50, titulo: 'Presença na Escola Sabatina' }))}</div>`
    + cartao('Por igreja', tabela(['Igreja', '#Membros', '#Frequentes', '#C1S1', '#Dizimistas', '#Comunhão', '#Presença ES', '#Dízimo regular', '#Visitas no mês', '#Comissão intencional'], linhas)
      + `<p class="po-source">${origem('acms')} membros e frequentes · ${origem('oficial')} C1S1, dizimistas, comunhão e presença ES · ${origem('local')} visitas. Toque numa igreja para a ficha completa. Cores: verde 50%+, âmbar 30–49%, vermelho abaixo de 30%.</p>`)
    + referencias(d.referencias);
}

function referencias(ref) {
  if (!ref) return '';
  const pbi = lista(ref.powerbi).map((b) => `${ROTULO[b.boletim] || b.boletim} ${mesCurto(b.periodo)}${b.atualizado ? ` (atualizado ${dataBR(b.atualizado)})` : ''}`);
  return `<p class="panel-source-note">Fontes: ${ref.acms ? `cadastro do ACMS de ${esc(dataBR(ref.acms))}` : 'cadastro do ACMS (data não registrada)'}${pbi.length ? ` · Power BI ${esc(pbi.join(', '))}` : ''}.</p>`;
}

// Ficha da igreja: o cruzamento completo (cadastro × Power BI × ES × visitas/estudos × liderança × nomeações × comissão × itinerário)
async function ficha(ctx) {
  const id = Number(ctx.param || ctx.igreja);
  if (!id) return igrejas(ctx);
  const ano = new Date().getFullYear();
  const [d, al, lid, nom, ci, iti] = await Promise.all([ctx.client.ler(`/igrejas/${id}`), ctx.client.ler('/alertas', { igreja_id: id }).catch(() => null),
    ctx.client.ler('/lideres', { igreja_id: id }).catch(() => null), ctx.client.ler(`/nomeacoes/${id}`).catch(() => null),
    ctx.client.ler(`/comissao-intencional/${id}`).catch(() => null), ctx.client.ler('/planejamento/itinerario', { ano, igreja_id: id }).catch(() => null)]);
  const c = d.cadastro || {}, cl = c.classes || {}, g = d.c1s1?.geral, b = d.bim?.geral, es = d.escola_sabatina, ac = d.acompanhamento || {};
  const ind = lista(d.indicadores).map((i) => { const f = lista(i.fontes)[0] || {};
    return `<tr><td>${esc(i.nome)}</td><td class="po-number ${classe(f.valor)}">${esc(pct(f.valor))}</td><td class="po-number">${esc(f.pessoas ?? '')}</td><td>${esc(ROTULO[f.boletim] || f.boletim || '')}${f.definicao ? ` <small>${esc(f.definicao)}</small>` : ''}</td></tr>`; });
  const atend = lista(iti?.por_igreja).find((x) => x.igreja === d.igreja?.nome);
  const alertasHtml = lista(al?.alertas).length ? `<ul class="sx-lista">${lista(al.alertas).map((a) => `<li>${esc(String(a.texto || '').replace(/\*/g, ''))}</li>`).join('')}</ul>` : '<p class="empty">Nenhum alerta agora.</p>';
  const liderancaHtml = lid && lista(lid.por_departamento).length ? `<details class="sx-detalhes"><summary>Ver a liderança (${lista(lid.pessoas).length})</summary>${tabela(['Departamento', 'Nome', 'Cargo'], lista(lid.por_departamento).flatMap((gp) => lista(gp.pessoas).map((p, n) => `<tr><td>${n ? '' : `<strong>${esc(gp.departamento)}</strong>`}</td><td>${esc(p.nome)}</td><td>${esc(p.cargo)}</td></tr>`)))}</details>` : '<p class="empty">Sem cargos no cadastro do ACMS.</p>';
  return `<p><a class="sx-voltar" href="#/igrejas">← Todas as igrejas</a></p>`
    + titulo('FICHA DA IGREJA', d.igreja?.nome || nomeIgreja(ctx, id), 'Tudo o que o Meu Assessor sabe desta igreja, com a origem de cada número.', botaoPdf(`/relatorios/igreja/${id}.pdf`))
    + `<div class="stats">${kpi('Membros', esc(c.membros ?? '—'), c.membros ? `${cl.frequentes ?? 0} frequentes · ${cl.nao_frequentes ?? 0} não frequentes · ${cl.a_resgatar ?? 0} a resgatar` : '')}
      ${kpi('7Mount C1S1', g ? `${esc(g.pontos)}<small> pts</small>` : SEM, g ? `${g.monte || ''}${g.variacao_mes != null ? ` (${g.variacao_mes > 0 ? '+' : ''}${g.variacao_mes} no mês)` : ''}` : 'fora da tabela do boletim')}
      ${kpi('Integrados', b?.pontos != null ? `${esc(b.pontos)}<small> pts</small>` : SEM, b?.monte || '')}
      ${kpi('Novas gerações / batismos', c.membros ? `${esc(c.novas_geracoes ?? '—')} / ${esc(c.batizados_12m ?? '—')}` : SEM, '10 a 30 anos · batizados em 12 meses')}</div>`
    + `<div class="sx-grade">`
    + cartao(`Indicadores ${origem('oficial')}`, tabela(['Indicador', '#Valor', '#Pessoas', 'Boletim'], ind, 'Esta igreja ainda não aparece nos boletins.')
      + (lista(d.c1s1?.mais_pontos_a_ganhar).length ? `<p>🎯 Mais pontos a ganhar: ${d.c1s1.mais_pontos_a_ganhar.map((f) => `${esc(f.nome)} (${esc(f.pontos)})`).join(', ')}</p>` : ''))
    + cartao(`Acompanhamento ${origem('local')}`, `<ul class="sx-lista"><li><strong>${esc(ac.visitas_mes ?? '—')}</strong> visitas no mês</li><li><strong>${esc(ac.estudos_ativos ?? '—')}</strong> estudos bíblicos ativos</li><li><strong>${esc(ac.sem_visita_90d ?? '—')}</strong> membros sem visita há 90 dias</li></ul>
      ${atend ? `<p>Itinerário ${esc(ano)}: <strong>${esc(atend.atendimentos || 0)}</strong> atendimento(s) · último ${atend.ultimo ? esc(dataBR(atend.ultimo)) : '—'} · próximo ${atend.proximo ? esc(dataBR(atend.proximo)) : 'nada marcado'} ${origem('pdf')}</p>` : ''}`)
    + cartao(`Escola Sabatina ${origem('minhaes')}`, es ? `<p>${esc(es.matriculados)} matriculados · ${esc(es.vieram)} vieram ao menos uma vez · ${esc(es.todos_sabados)} todos os sábados · ${esc(es.com_licao)} com lição · ${esc(es.discipulando)} discipulando</p>${fonte(`Minha ES, ${mesCurto(es.periodo)}`)}` : '<p class="empty">Sem dados da lista do Minha ES para esta igreja.</p>')
    + cartao('Alertas', alertasHtml)
    + cartao(`Nomeações ${origem('acms')}`, nom ? `<p><strong>${esc(nom.preenchidos)}/${esc(nom.total)}</strong> cargos com ocupante · ${esc(lista(nom.vagos).length)} vagos · ${esc(lista(nom.atencao?.acumulo).length)} acumulam 4+ cargos</p><a href="#/nomeacoes/${id}">Abrir nomeações →</a>` : '<p class="empty">Sem dados.</p>')
    + cartao('Comissão Intencional', ci ? `<p><strong>${esc(ci.com_dados)}/${esc(ci.total)}</strong> itens da pauta de ${esc(ci.mes_nome || 'este mês')} já preenchidos · ${esc(lista(ci.faltam).length)} para a comissão levantar</p><a href="#/comissao/${id}">Abrir a pauta →</a>` : '<p class="empty">Ainda não disponível no Meu Assessor em uso (precisa da atualização do backend).</p>')
    + `</div>`
    + cartao(`Liderança ${origem('acms')}`, liderancaHtml)
    + chat(`ficha-${id}`, 'assistente', { rotulo: `Perguntar sobre ${d.igreja?.nome || 'esta igreja'}`, dica: 'Ex.: quem está sem visita há mais tempo?', contexto: `igreja ${d.igreja?.nome || ''}` })
    + referencias(d.referencias);
}

async function membros(ctx) {
  const p = ctx.igreja ? { igreja_id: ctx.igreja } : {};
  const [cont, ls] = await Promise.all([ctx.client.ler('/membros/contagem', p), ctx.client.ler('/membros', p)]);
  const por = lista(cont.por_classificacao);
  return titulo('CADASTRO DO ACMS', 'Membros', ctx.igreja ? `Somente ${nomeIgreja(ctx, ctx.igreja)}.` : 'Todo o distrito, com a igreja de cada pessoa.', seletor(ctx))
    + `<div class="stats">${kpi('Membros', esc(cont.total ?? '—'), cont.descricao || '')}</div>`
    + cartao(`Por classificação ${origem('acms')}`, tabela(['Classificação', '#Pessoas', '#%'], por.map((x) => `<tr><td>${esc(x.classificacao)}</td><td class="po-number">${esc(x.total)}</td><td class="po-number">${esc(pctInt(x.total, cont.total))}</td></tr>`)))
    + cartao(`Lista (${lista(ls.pessoas).length})`, `<label class="sx-filtro">Filtrar pelo nome<input data-sx-filtro="membros" autocomplete="off"></label>${tabela(ls.por_igreja ? ['Nome', 'Igreja'] : ['Nome'], lista(ls.pessoas).map((x) => `<tr data-sx-nome="${esc(String(x.nome).toLowerCase())}"><td>${esc(x.nome)}</td>${ls.por_igreja ? `<td>${esc(x.igreja)}</td>` : ''}</tr>`))}`)
    + `<p class="po-source">Dados pessoais: só para o pastor, sem cópia no navegador.</p>`;
}

async function aniversarios(ctx) {
  const mes = new Date().getMonth() + 1;
  const [prox, doMes] = await Promise.all([ctx.client.ler('/aniversarios/proximos', { dias: 30 }), ctx.client.ler(`/aniversarios/mes/${mes}`, ctx.igreja ? { igreja_id: ctx.igreja } : {})]);
  const linhas = (l, hoje) => l.map((a) => `<tr><td>${a.data === hoje ? '<strong>hoje</strong>' : esc(diaMes(a.data))}</td><td>${esc(a.nome)}</td><td>${esc(a.igreja)}</td><td class="po-number">${esc(a.idade ?? '')}</td></tr>`);
  const filtro = (l) => (ctx.igreja ? l.filter((a) => a.igreja === nomeIgreja(ctx, ctx.igreja)) : l);
  return titulo('LEMBRAR É CUIDAR', 'Aniversários', 'Datas de nascimento do cadastro. As felicitações saem pelo WhatsApp, só com o seu comando.', seletor(ctx))
    + `<div class="sx-grade">${cartao('Próximos 30 dias', tabela(['Dia', 'Nome', 'Igreja', '#Idade'], linhas(filtro(lista(prox.aniversariantes)), prox.hoje), 'Ninguém nesse período.'))}
      ${cartao(`${MESES[mes - 1]} (${lista(doMes.aniversariantes).length})`, tabela(['Dia', 'Nome', 'Igreja', '#Idade'], linhas(lista(doMes.aniversariantes), prox.hoje), 'Ninguém neste mês.'))}</div>`
    + `<p class="po-source">${origem('acms')}</p>`;
}

const TITULOS_PLAN = { itinerario: ['Meu itinerário', 'Seu itinerário pastoral, lido do PDF que você mandou no WhatsApp.'],
  anp: ['Agenda da ANP', 'Calendário oficial da Associação.'], departamentais: ['Itinerário dos departamentais', 'Visitas e programas dos departamentos.'] };
const quando = (e) => `${e.fim && e.fim !== e.inicio ? `${diaMes(e.inicio)} a ${diaMes(e.fim)}` : diaMes(e.inicio)}${e.hora ? ` · ${e.hora}${e.hora_fim ? `–${e.hora_fim}` : ''}` : ''}`;
function planejamento(tipo) {
  return async (ctx) => {
    const ano = Number(ctx.estado[`ano_${tipo}`]) || new Date().getFullYear();
    const d = await ctx.client.ler(`/planejamento/${tipo}`, { ano, ...(ctx.igreja ? { igreja_id: ctx.igreja } : {}) });
    const mes = ctx.estado[`mes_${tipo}`] ?? (d.ano === Number(String(d.hoje).slice(0, 4)) ? String(d.hoje).slice(5, 7) : '');
    const ini = mes ? `${d.ano}-${mes}-01` : `${d.ano}-01-01`, fim = mes ? `${d.ano}-${mes}-31` : `${d.ano}-12-31`;
    const evs = lista(d.eventos).filter((e) => e.inicio <= fim && (e.fim || e.inicio) >= ini);
    const comDep = tipo !== 'itinerario';
    const linhas = evs.map((e) => `<tr class="${(e.fim || e.inicio) < d.hoje ? 'sx-passado' : ''}"><td>${esc(quando(e))}</td><td><strong>${esc(e.titulo)}</strong>${e.revisar ? ' <span class="sx-origem sx-ia">a conferir</span>' : ''}${e.local ? `<br><small>📍 ${esc(e.local)}</small>` : ''}</td>${comDep ? `<td>${esc(e.departamento || '')}</td>` : ''}${d.por_igreja && !d.igreja ? `<td>${esc(e.igreja || '')}</td>` : ''}</tr>`);
    const porIgreja = d.por_igreja && tipo !== 'anp' ? cartao(`Atendimento por igreja em ${esc(d.ano)}`, tabela(['Igreja', '#No ano', 'Último', 'Próximo'], lista(d.por_igreja).map((i) => `<tr><td>${esc(i.igreja)}</td><td class="po-number ${i.atendimentos ? '' : 'sx-baixo'}">${esc(i.atendimentos || 'nenhum')}</td><td>${i.ultimo ? esc(dataBR(i.ultimo)) : '—'}</td><td>${i.proximo ? esc(dataBR(i.proximo)) : 'nada marcado'}</td></tr>`))
      + '<p class="po-source">Contagem pelos compromissos que citam a igreja (nome ou apelido) no título ou no local.</p>') : '';
    const anos = lista(d.anos).length ? d.anos : [d.ano];
    const fontes = lista(d.fontes).map((f) => `"${f.pdf}" (versão ${f.versao}${f.lido_em ? `, lido em ${dataBR(f.lido_em)}` : ''})`).join('; ');
    return titulo('PLANEJAMENTO', TITULOS_PLAN[tipo][0], TITULOS_PLAN[tipo][1], seletor(ctx))
      + `<div class="filter-row sx-controles"><label>Ano<select data-sx-estado="ano_${tipo}">${anos.map((a) => `<option ${a === d.ano ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select></label>
        <label>Mês<select data-sx-estado="mes_${tipo}"><option value="">Ano todo</option>${MESES.map((m, i) => { const v = String(i + 1).padStart(2, '0'); return `<option value="${v}" ${v === mes ? 'selected' : ''}>${esc(m)}</option>`; }).join('')}</select></label></div>`
      + (d.sem_fonte ? `<p class="notice">${esc(d.sem_fonte)}</p>` : porIgreja + cartao(mes ? `${esc(MESES[+mes - 1])} de ${esc(d.ano)} (${evs.length})` : `${esc(d.ano)} (${evs.length})`, tabela(['Quando', 'O quê', ...(comDep ? ['Departamento'] : []), ...(d.por_igreja && !d.igreja ? ['Igreja'] : [])], linhas, 'Nada neste período.')))
      + `<p class="po-source">${origem('pdf')} ${esc(fontes)} · Só consulta: para atualizar, mande o PDF novo no WhatsApp.</p>`
      + `<p><a href="#/planejador">Planejar com o Assessor de Planejamento →</a></p>`;
  };
}

async function planejador(ctx) {
  const ig = ctx.igreja ? nomeIgreja(ctx, ctx.igreja) : '';
  return titulo('ASSESSOR DE PLANEJAMENTO', 'Planos e cenários', 'Cruza o seu itinerário, a agenda da ANP, os departamentais e os dados de cada igreja. Tudo o que ele monta é proposta: nada é marcado daqui.', seletor(ctx))
    + `<p class="notice">${ig ? `Cenário para <strong>${esc(ig)}</strong>: a igreja escolhida vai junto da pergunta.` : 'Escolha uma igreja acima para um cenário só dela, ou pergunte pelo distrito todo.'} Respostas são ${origem('ia')}.</p>`
    + chat(`planejador-${ctx.igreja || 'distrito'}`, 'planejador', { rotulo: 'O que vamos planejar?', dica: 'Ex.: monte meu plano de evangelismo de 2027', contexto: ig ? `cenário só da igreja ${ig}` : '' });
}

async function secretario(ctx) {
  return titulo('MEU SECRETÁRIO', 'Secretário de campo', 'Orientação prática para o dia a dia pastoral, fundamentada no Manual da Igreja (edição 2025), sempre com a página para conferir.')
    + `<p class="notice">Ele orienta com base nos documentos que o Meu Assessor tem; não é palavra oficial da Associação nem substitui a comissão ou a assembleia. Quando o Manual não trata do assunto, ele diz.</p>`
    + `<p class="po-source">Fontes disponíveis: Manual da Igreja 2025 e Relação de Oficiais Padrão. As Regras de Ordem (condução de assembleias) ainda não estão no Meu Assessor: mande o PDF no WhatsApp para ele passar a consultar.</p>`
    + chat('secretario', 'secretario', { rotulo: 'Sua pergunta ao secretário', dica: 'Ex.: grupo pode ter ancião?' });
}

async function nomeacoes(ctx) {
  const id = Number(ctx.param || igrejaOuPrimeira(ctx));
  if (!id) return titulo('NOMEAÇÕES', 'Nomeações', 'Sem igrejas no cadastro.');
  const d = await ctx.client.ler(`/nomeacoes/${id}`);
  const at = d.atencao || {};
  const ocup = (c) => (c.vago ? '<span class="sx-baixo">vago</span>' : lista(c.ocupantes).map((o) => `${esc(o.nome)}${o.outra_igreja ? ` <small>(${esc(o.outra_igreja)})</small>` : ''}${o.frequente ? '' : ' <span class="sx-medio">não frequente</span>'}`).join('<br>'));
  const secoes = lista(d.secoes).map((s) => cartao(esc(s.secao), tabela(['Departamento', 'Cargo', 'Ocupante (ACMS)'], lista(s.departamentos).flatMap((dep) => lista(dep.cargos).map((c, n) => `<tr><td>${n ? '' : `<strong>${esc(dep.departamento)}</strong>`}</td><td>${esc(c.cargo)}</td><td>${ocup(c)}</td></tr>`))))).join('');
  return titulo('COMISSÃO DE NOMEAÇÕES', `Nomeações · ${d.igreja?.nome || nomeIgreja(ctx, id)}`, 'Cargos da Relação de Oficiais Padrão, quem ocupa cada um hoje no ACMS e o que está vago. Só consulta: nada é votado aqui.', seletor({ ...ctx, igreja: String(id) }, { distrito: false }) + botaoPdf(`/relatorios/nomeacoes/${id}.pdf`))
    + `<div class="stats">${kpi('Cargos com ocupante', `${esc(d.preenchidos)}/${esc(d.total)}`, d.igreja?.tipo === 'grupo' ? 'grupo' : 'igreja organizada')}${kpi('Vagos', esc(lista(d.vagos).length), 'segundo o ACMS')}${kpi('Acumulam cargos', esc(lista(at.acumulo).length), '4 ou mais cargos')}</div>`
    + cartao('Pontos de atenção', `${lista(at.acumulo).length ? `<p><strong>Acumulam cargos:</strong> ${at.acumulo.map((a) => `${esc(a.nome)} (${lista(a.cargos).length})`).join(', ')}</p>` : ''}
      ${lista(at.nao_frequentes).length ? `<p><strong>Líderes não frequentes:</strong> ${esc(at.nao_frequentes.join(', '))}</p>` : ''}
      <h3>Procedimentos ${origem('manual')}</h3><ul class="sx-lista">${lista(d.manual).map((m) => `<li><strong>${esc(m.tema)}:</strong> ${esc(m.texto)} <small>(p. ${esc(lista(m.paginas).join(', '))})</small></li>`).join('')}</ul>
      <button class="button outline" type="button" data-sx-acao="fid-lideres" data-sx-id="${id}">🔒 Fidelidade dos líderes</button><div data-sx-alvo="fid-lideres"></div>
      ${d.fora_do_acms ? `<p class="po-source">Fora do ACMS (preencher na comissão): ${esc(d.fora_do_acms)}.</p>` : ''}`)
    + secoes + fonte(d.fonte || 'cadastro do ACMS')
    + chat(`nomeacoes-${id}`, 'secretario', { rotulo: 'Dúvida de procedimento (Meu Secretário)', dica: 'Ex.: quem pode ser membro da comissão de nomeações?' });
}

async function comissao(ctx) {
  const id = Number(ctx.param || igrejaOuPrimeira(ctx));
  if (!id) return titulo('COMISSÃO INTENCIONAL', 'Comissão Intencional', 'Sem igrejas no cadastro.');
  const mes = ctx.estado.ci_mes || '';
  const d = await ctx.client.ler(`/comissao-intencional/${id}`, mes ? { mes } : {});
  const valor = (i) => (i.tem ? esc(i.valor) : FALTA);
  const itens = (l) => tabela(['Item', '#Qtde / valor', 'Fonte'], l.map((i) => `<tr><td>${esc(i.rotulo)}</td><td class="po-number">${valor(i)}</td><td><small>${esc(i.fonte)}${i.detalhe ? ` · ${esc(i.detalhe)}` : ''}</small></td></tr>`));
  const roda = (p) => `<p class="po-source">Trimestre: ${esc(p.trimestre)}</p>${tabela(['Índice', ...lista(p.meses).map((m) => `#${mesCurto(m)}`), 'Fonte'], lista(p.roda).map((r) => `<tr><td>${esc(r.nome)}</td>${lista(r.meses).map((v) => `<td class="po-number ${classe(v.valor)}">${v.valor == null ? FALTA : `${esc(pct(v.valor))}${v.pessoas != null ? ` <small>(${esc(v.pessoas)})</small>` : ''}`}</td>`).join('')}<td><small>${esc(r.fonte)}</small></td></tr>`))}`;
  const novos = (p) => (lista(p.lista).length ? tabela(['Novo na fé', 'Batismo', 'Classificação', '#Na ES', 'Cargo'], p.lista.map((x) => `<tr><td>${esc(x.nome)}</td><td>${esc(dataBR(x.batismo))}</td><td class="${x.frequente ? '' : 'sx-medio'}">${esc(x.classificacao)}</td><td class="po-number">${x.presenca_es == null ? '—' : `${esc(x.presenca_es)}%`}</td><td>${x.com_cargo ? 'sim' : ''}</td></tr>`)) : '');
  const pautas = lista(d.pautas).map((p) => cartao(`${esc(p.titulo)} <small>· ${esc(p.verbo || '')}</small>`, `<p>Propõe-se: ${esc(p.proposta || '')}</p>
    ${p.codigo === 'roda_discipulado' ? roda(p) + itens(lista(p.itens).filter((i) => String(i.rotulo).startsWith('Escola Sabatina'))) : itens(lista(p.itens))}${novos(p)}
    ${lista(p.analise).length ? `<h3>Base de análise</h3><ul class="sx-lista">${p.analise.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}
    ${p.nota ? `<p class="po-source">${esc(p.nota)}</p>` : ''}${lista(p.campos_comissao).length ? `<p class="po-source">Para a comissão escrever (no PDF): ${esc(p.campos_comissao.join(' · '))}.</p>` : ''}`)).join('');
  const opMes = [['', 'Mês atual'], ...lista(d.agenda).map((a) => [String(a.mes), `${a.mes_nome}: ${lista(a.pautas).join(', ')}`]), ['todas', 'Plano anual (todas)']];
  return titulo('7MOUNT', `Comissão Intencional · ${d.igreja?.nome || nomeIgreja(ctx, id)}`, 'A pauta do plano anual já preenchida com o que o Meu Assessor tem. Onde está "falta", a comissão levanta.', seletor({ ...ctx, igreja: String(id) }, { distrito: false }) + botaoPdf(`/relatorios/comissao-intencional/${id}.pdf`, mes ? { mes } : {}))
    + `<div class="filter-row sx-controles"><label>Pauta<select data-sx-estado="ci_mes">${opMes.map(([v, r]) => `<option value="${esc(v)}" ${v === mes ? 'selected' : ''}>${esc(r)}</option>`).join('')}</select></label></div>`
    + `<div class="stats">${kpi('Pauta', esc(d.todas ? 'plano anual' : d.mes_nome), lista(d.pautas).map((p) => p.titulo).join(', '))}${kpi('Já preenchidos', `${esc(d.com_dados)}/${esc(d.total)}`, 'itens com dado no assessor')}${kpi('Pendências', esc(lista(d.faltam).length), 'itens sem fonte no sistema')}</div>`
    + (lista(d.faltam).length ? cartao('Pendências da comissão', `<ul class="sx-lista">${d.faltam.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>`) : '')
    + pautas + fonte(d.fonte || 'ACMS, Minha ES, Power BI e fidelidade')
    + chat(`comissao-${id}`, 'assistente', { rotulo: 'Perguntar sobre esta pauta', dica: 'Ex.: quais novos na fé ainda não estão na Escola Sabatina?', contexto: `comissão intencional da igreja ${d.igreja?.nome || ''}` });
}

async function indicadores(ctx) {
  const cat = (ctx.estado.catalogo ||= await ctx.client.ler('/catalogo'));
  const todos = [];
  lista(cat.boletins).forEach((b) => lista(b.indicadores).forEach((i) => { if (!todos.some((t) => t.codigo === i.codigo)) todos.push(i); }));
  const codigo = ctx.estado.indicador || todos[0]?.codigo || 'dizimistas';
  const p = ctx.igreja ? { igreja_id: ctx.igreja } : {};
  const [d, h, lei] = await Promise.all([ctx.client.ler(`/indicadores/${codigo}`, p), ctx.client.ler(`/indicadores/${codigo}/historico`, p).catch(() => null), ctx.client.ler('/leituras').catch(() => null)]);
  const fontes = lista(d.fontes).map((f) => cartao(`${esc(ROTULO[f.boletim] || f.boletim)} · ${esc(d.nome)}: ${esc(pct(f.valor))} ${origem('oficial')}`,
    barras(lista(f.por_igreja).map((x) => ({ rotulo: x.igreja, valor: x.valor })), { meta: 50, titulo: d.nome }) + tabela(['Igreja', '#Valor'], lista(f.por_igreja).map((x) => `<tr><td>${esc(x.igreja)}</td><td class="po-number ${classe(x.valor)}"><span class="sx-barra" style="--v:${Math.max(0, Math.min(100, Number(x.valor) || 0))}%"></span>${esc(pct(x.valor))}</td></tr>`), 'Sem valores por igreja neste boletim.'))).join('');
  const serie = lista(h?.series).length ? linhas(lista(h.series).map((s) => ({ nome: ROTULO[s.boletim] || s.boletim, pontos: lista(s.pontos).map((pt) => ({ x: String(pt.periodo).slice(0, 7), y: pt.valor })) })), { titulo: `Evolução de ${d.nome}` }) : '';
  const leit = lei ? lista(lei.boletins).map((l) => `<li><strong>${esc(l.nome || l.codigo)}</strong> (${esc(mesCurto(lei.periodo))}): ${l.ja_lido ? 'já lido' : `<span class="sx-medio">ainda não lido</span> · esperado no dia ${esc(l.dia_esperado)}`}</li>`).join('') : '';
  return titulo('INDICADORES OFICIAIS', 'Indicadores', 'C1S1 (7Mount) e Integrados na Missão, como saem no Power BI, por igreja.', seletor(ctx))
    + `<div class="filter-row sx-controles"><label>Indicador<select data-sx-estado="indicador">${todos.map((i) => `<option value="${esc(i.codigo)}" ${i.codigo === codigo ? 'selected' : ''}>${esc(i.nome)}</option>`).join('')}</select></label></div>`
    + (fontes || '<p class="empty">Sem dados deste indicador.</p>')
    + (serie ? cartao('Evolução mês a mês', serie) : '')
    + (leit ? cartao('Leituras do Power BI', `<ul class="sx-lista">${leit}</ul>`) : '')
    + `<p class="po-source">ACMS e Integrados entram pelo Power BI lido pelo Meu Assessor. Campos sem leitura aparecem como "—".</p>`
    + referencias(d.referencias)
    + chat(`indicadores-${codigo}`, 'assistente', { rotulo: 'Perguntar sobre os indicadores', dica: 'Ex.: qual igreja mais caiu em dizimistas?', contexto: `indicador ${d.nome || codigo}` });
}

async function fidelidade(ctx) {
  const tipo = ctx.estado.tipo_fid || 'dizimo';
  const d = await ctx.client.ler('/fidelidade', { tipo, ...(ctx.igreja ? { igreja_id: ctx.igreja } : {}) });
  const tot = d.distrito || lista(d.igrejas)[0];
  const pilha = (x) => empilhada([{ valor: x.recorrentes, nome: 'recorrentes', classe: 'gx-bom' }, { valor: x.sazonais, nome: 'sazonais', classe: 'gx-medio' }, { valor: x.pontuais, nome: 'pontuais', classe: 'gx-baixo' }, { valor: x.nenhum, nome: 'sem registro', classe: 'gx-sem' }]);
  const linha = (rot, x) => `<tr><td>${esc(rot)}<br>${pilha(x)}</td><td class="po-number">${esc(x.total)}</td><td class="po-number">${esc(pctInt(x.regulares, x.total))}</td><td class="po-number">${esc(x.recorrentes)}</td><td class="po-number">${esc(x.sazonais)}</td><td class="po-number">${esc(x.pontuais)}</td><td class="po-number">${esc(x.nenhum)}</td></tr>`;
  const cab = ['', '#Pessoas', '#Regulares', '#Recorrentes', '#Sazonais', '#Pontuais', '#Sem registro'];
  return titulo('ÁREA RESTRITA 🔒', `Fidelidade · ${tipo === 'dizimo' ? 'dízimo' : 'oferta'}`, 'Só regularidade (meses com lançamento em 12), nunca valores. Ausência de registro não significa ausência de contribuição.', seletor(ctx))
    + `<div class="filter-row sx-controles"><label>Tipo<select data-sx-estado="tipo_fid"><option value="dizimo" ${tipo === 'dizimo' ? 'selected' : ''}>Dízimo</option><option value="oferta" ${tipo === 'oferta' ? 'selected' : ''}>Oferta</option></select></label></div>`
    + (d.periodo && tot ? `<div class="stats">${kpi('Regulares (4+ meses)', esc(pctInt(tot.regulares, tot.total)), `${tot.regulares} de ${tot.total}`)}${kpi('Recorrentes', esc(tot.recorrentes), '8 a 12 meses')}${kpi('Sazonais', esc(tot.sazonais), '4 a 7 meses')}${kpi('Pontuais', esc(tot.pontuais), '1 a 3 meses')}</div>`
      + cartao('Por igreja', tabela(cab.map((c, i) => (i ? c : 'Igreja')), [...lista(d.igrejas).map((i) => linha(i.nome, i)), ...(d.distrito ? [linha('Distrito (total)', d.distrito)] : [])]))
      + (ctx.igreja && lista(d.igrejas)[0]?.classes ? cartao('Por classificação do ACMS', tabela(cab.map((c, i) => (i ? c : 'Classificação')), d.igrejas[0].classes.map((c) => linha(c.classe, c)))) : '')
      + fonte(`ACMS, Fidelidade da Igreja (12 meses até ${mesCurto(d.periodo)})`) : '<p class="notice">Sem dados de fidelidade importados.</p>')
    + `<section class="po-card sx-card"><h2>🔒 Consultar uma pessoa</h2><p class="po-source">Uma pessoa por vez; o nome vai no corpo do pedido (nunca na URL) e cada consulta fica registrada.</p>
      <form data-sx-form-fid><label for="sx-fid-nome">Nome</label><input id="sx-fid-nome" autocomplete="off" required minlength="2"><div class="sx-acoes"><button class="button" type="submit">Consultar</button></div></form><div data-sx-alvo="fid-pessoa"></div></section>`;
}

async function financas(ctx) {
  const [m, o] = await Promise.all([ctx.client.ler('/financas/mes'), ctx.client.ler('/financas/ontem')]);
  const maiores = lista(m.maiores_gastos);
  return titulo('ÁREA RESTRITA 🔒', 'Finanças pessoais', 'Só o que você anotou no WhatsApp ("gastei 30 de gasolina"). Nada é calculado por estimativa.')
    + (m.vazio ? '<p class="notice">Sem dados: nenhum ganho ou gasto anotado neste mês.</p>' : `<div class="stats">${kpi('Ganhos no mês', esc(reais(m.ganhos)))}${kpi('Gastos no mês', esc(reais(m.gastos)))}${kpi('Saldo', esc(reais(m.saldo)), m.fechado ? 'mês fechado' : `até ${dataBR(m.ate)}`)}</div>`
      + cartao('Onde mais saiu', tabela(['Categoria', '#Valor'], maiores.map((g) => `<tr><td>${esc(g.categoria)}</td><td class="po-number">${esc(reais(g.valor))}</td></tr>`))))
    + cartao(`Ontem (${esc(dataBR(o.ontem))})`, o.dia ? `<p>Entrou ${esc(reais(o.dia.ganhos))} · saiu ${esc(reais(o.dia.gastos))}</p><ul class="sx-lista">${lista(o.dia.lancamentos).map((l) => `<li>${l.tipo === 'ganho' ? '💵' : '💸'} ${esc(l.descricao)} — ${esc(reais(l.valor))}</li>`).join('')}</ul>` : '<p class="empty">Nada anotado ontem.</p>')
    + `<p class="po-source">${origem('local')}</p>`;
}

// Projetos e liderança: liderança por igreja + estudos bíblicos + relatório pastoral do mês; planos/simulações pelo Planejador.
async function projetos(ctx) {
  const p = ctx.igreja ? { igreja_id: ctx.igreja } : {};
  const [lid, est, rel] = await Promise.all([ctx.client.ler('/lideres', p).catch(() => null), ctx.client.ler('/estudos').catch(() => null), ctx.client.ler('/relatorio-pastoral').catch(() => null)]);
  // relatório do mês: visitas por tipo e por igreja + estudos (o que você registrou no WhatsApp)
  const relItens = rel ? [['Visitas no mês', rel.visitas?.total], ...lista(rel.visitas?.por_igreja).map((x) => [`· ${x.igreja}`, x.total]),
    ...lista(rel.visitas?.por_tipo).map((x) => [`· tipo: ${x.tipo}`, x.total]), ['Estudos que começaram', rel.estudos?.comecaram],
    ['Estudos concluídos', rel.estudos?.concluidos], ['Encaminhados ao batismo', rel.estudos?.para_batismo]]
    .filter(([, v]) => v != null).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="po-number">${esc(v)}</td></tr>`) : [];
  const deps = lista(lid?.por_departamento);
  return titulo('PROJETOS E LIDERANÇA', 'Projetos e liderança', 'Quem lidera cada área, os estudos em andamento e o que foi feito no mês. Para planos e simulações, use o Assessor de Planejamento.', seletor(ctx))
    + `<div class="stats">${kpi('Líderes com cargo', lid ? esc(lista(lid.pessoas).length) : SEM, ctx.igreja ? nomeIgreja(ctx, ctx.igreja) : 'distrito')}${kpi('Estudos bíblicos', est ? esc(est.em_andamento ?? '—') : SEM, est?.total ? `${est.encerrados?.concluido ?? 0} concluídos · ${est.encerrados?.batismo ?? 0} para batismo` : 'em andamento')}${kpi('Departamentos', lid ? esc(deps.length) : SEM, 'com liderança no ACMS')}</div>`
    + cartao(`Liderança por departamento ${origem('acms')}`, deps.length ? tabela(['Departamento', 'Nome', 'Cargo', ...(ctx.igreja ? [] : ['Igreja'])], deps.flatMap((g) => lista(g.pessoas).map((x, n) => `<tr><td>${n ? '' : `<strong>${esc(g.departamento)}</strong> <small>(${lista(g.pessoas).length})</small>`}</td><td>${esc(x.nome)}</td><td>${esc(x.cargo)}</td>${ctx.igreja ? '' : `<td>${esc(x.igreja || '')}</td>`}</tr>`))) : '<p class="empty">Sem cargos no cadastro do ACMS.</p>')
    + (lista(lid?.avisos).length ? `<p class="notice"><strong>Para corrigir no ACMS:</strong> ${esc(lid.avisos.join(' · '))}</p>` : '')
    + cartao(`Estudos bíblicos ${origem('local')}`, tabela(['Interessado', 'Série', '#Lição'], lista(est?.abertos).map((e) => `<tr><td>${esc(e.interessado)}</td><td>${esc(e.serie)}</td><td class="po-number">${esc(e.licao)}${e.total_licoes ? `/${esc(e.total_licoes)}` : ''}${e.status === 'pausado' ? ' (pausado)' : ''}</td></tr>`), 'Nenhum estudo em andamento.'))
    + (relItens.length ? cartao(`Relatório pastoral ${rel ? `de ${esc(dataBR(rel.inicio))} a ${esc(dataBR(rel.fim))}` : ''} ${origem('local')}`, tabela(['Item', '#Total'], relItens)) : '')
    + `<p class="notice">Planos, metas e simulações: <a href="#/planejador">Assessor de Planejamento →</a> (proposta da IA; nada é marcado sozinho).</p>`
    + chat(`projetos-${ctx.igreja || 'distrito'}`, 'assistente', { rotulo: 'Perguntar sobre liderança e projetos', dica: 'Ex.: quem é o diretor de jovens?', contexto: ctx.igreja ? `igreja ${nomeIgreja(ctx, ctx.igreja)}` : '' });
}

export const SECOES = { igrejas, igreja: ficha, membros, aniversarios, itinerario: planejamento('itinerario'), anp: planejamento('anp'),
  departamentais: planejamento('departamentais'), planejador, secretario, nomeacoes, comissao, indicadores, fidelidade, financas, projetos };
export const TITULOS = { igrejas: 'Igrejas e membros', igreja: 'Ficha da igreja', membros: 'Membros', aniversarios: 'Aniversários',
  itinerario: 'Meu itinerário', anp: 'Agenda da ANP', departamentais: 'Itinerário dos departamentais', planejador: 'Assessor de planejamento',
  secretario: 'Meu Secretário', nomeacoes: 'Nomeações', comissao: 'Comissão Intencional', indicadores: 'Indicadores',
  fidelidade: 'Fidelidade', financas: 'Finanças', projetos: 'Projetos e liderança' };

// ================================ motor das seções ================================
// Desenha a seção no #content e liga os controles. `ctx` vem do demo.js: { client, igrejas, igreja, param, estado, alvo, aoSair }.
export async function mostrarSecao(ctx) {
  const pagina = ctx.pagina;
  const alvo = ctx.alvo;
  const chave = location.hash;
  ctx.redesenhar = () => { if (location.hash === chave) desenhar(false); };
  async function desenhar(carregando = true) {
    if (carregando) alvo.innerHTML = '<p class="empty">Carregando do Meu Assessor…</p>';
    try {
      const html = await SECOES[pagina](ctx);
      if (location.hash !== chave) return;   // o pastor já foi para outra tela
      const rolagem = window.scrollY;
      alvo.innerHTML = html;
      ctx.aoDesenhar?.(alvo);
      if (!carregando) window.scrollTo(0, rolagem);
    } catch (e) {
      if (location.hash !== chave) return;
      if (e?.code === 'sessao') { ctx.aoSair(); return; }
      if (e?.code === 'restrito') { alvo.innerHTML = titulo('ÁREA RESTRITA 🔒', TITULOS[pagina], 'Confirme o código de 6 dígitos do aplicativo autenticador para ver. Vale por alguns minutos.') + formCodigo(); return; }
      alvo.innerHTML = titulo('MEU ASSESSOR', TITULOS[pagina], '') + `<p class="notice">${esc(e instanceof ApiError ? e.message : 'Não foi possível carregar agora.')}</p><button class="button outline" type="button" data-sx-acao="recarregar">Tentar de novo</button>`;
    }
  }
  ctx.desenhar = desenhar;
  await desenhar(true);
}
const formCodigo = (alvo = '') => `<section class="po-card sx-card"><form data-sx-codigo="${esc(alvo)}"><label for="sx-codigo${esc(alvo)}">Código de 6 dígitos</label><input id="sx-codigo${esc(alvo)}" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" required><div class="sx-acoes"><button class="button" type="submit">Liberar</button></div><p class="notice" data-sx-erro hidden></p></form></section>`;

// Eventos (delegados; ligados uma vez pelo demo.js). `obterCtx()` devolve o contexto da seção na tela.
export function ligarEventos(obterCtx) {
  document.addEventListener('change', (ev) => {
    const ctx = obterCtx(); if (!ctx) return;
    const t = ev.target;
    if (t.matches('[data-sx-igreja]')) {
      const v = t.value; ctx.definirIgreja(v);
      if (['igreja', 'nomeacoes', 'comissao'].includes(ctx.pagina)) location.hash = `#/${ctx.pagina}/${v}`; else ctx.desenhar(true);
    } else if (t.matches('[data-sx-estado]')) { ctx.estado[t.dataset.sxEstado] = t.value; ctx.desenhar(true); }
  });
  document.addEventListener('input', (ev) => {
    if (!ev.target.matches('[data-sx-filtro]')) return;
    const f = ev.target.value.trim().toLowerCase();
    ev.target.closest('.sx-card')?.querySelectorAll('tr[data-sx-nome]').forEach((tr) => { tr.hidden = Boolean(f) && !tr.dataset.sxNome.includes(f); });
  });
  document.addEventListener('click', async (ev) => {
    const ctx = obterCtx(); if (!ctx) return;
    const b = ev.target.closest('[data-sx-exemplo],[data-sx-pdf],[data-sx-acao],[data-sx-falar]'); if (!b) return;
    if (b.dataset.sxExemplo) { const area = document.querySelector(`#sx-q-${CSS.escape(b.dataset.sxExemplo)}`); if (area) { area.value = b.textContent; area.form.requestSubmit(); } return; }
    if (b.dataset.sxFalar) { ditar(b, document.querySelector(`#sx-q-${CSS.escape(b.dataset.sxFalar)}`)); return; }
    if (b.dataset.sxAcao === 'recarregar') { ctx.desenhar(true); return; }
    if (b.dataset.sxPdf) {
      b.disabled = true;
      try {
        const { blob, nome } = await ctx.client.pdf(b.dataset.sxPdf, JSON.parse(b.dataset.sxParams || '{}'));
        const url = URL.createObjectURL(blob); const a = Object.assign(document.createElement('a'), { href: url, download: nome });
        document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
      } catch (e) {
        if (e?.code === 'restrito') { b.insertAdjacentHTML('afterend', formCodigo('pdf')); }
        else if (e?.code === 'sessao') ctx.aoSair(); else ctx.aviso(e instanceof ApiError ? e.message : 'Não foi possível gerar o PDF.');
      } finally { b.disabled = false; }
      return;
    }
    if (b.dataset.sxAcao === 'fid-lideres') {
      const alvo = document.querySelector('[data-sx-alvo="fid-lideres"]');
      try {
        const f = await ctx.client.ler(`/nomeacoes/${Number(b.dataset.sxId)}/fidelidade`);
        alvo.innerHTML = tabela(['Líder', '#Meses com dízimo (12)', 'Categoria'], lista(f.lideres).map((l) => `<tr><td>${esc(l.nome)}</td><td class="po-number ${l.meses < 4 ? 'sx-baixo' : ''}">${esc(l.meses)}</td><td>${esc(l.categoria)}</td></tr>`)) + `<p class="po-source">${esc(f.nota || '')} Período: ${esc(f.periodo || 'sem dados')}.</p>`;
      } catch (e) { if (e?.code === 'restrito') alvo.innerHTML = formCodigo('fid'); else if (e?.code === 'sessao') ctx.aoSair(); else alvo.innerHTML = `<p class="notice">${esc(e?.message || 'Falhou.')}</p>`; }
    }
  });
  document.addEventListener('submit', async (ev) => {
    const ctx = obterCtx(); if (!ctx) return;
    const f = ev.target;
    if (f.dataset.sxForm) {
      ev.preventDefault();
      const caixa = f.closest('[data-sx-chat]'); const area = f.querySelector('textarea'); const pergunta = area.value.trim();
      if (pergunta.length < 3) return;
      area.value = '';
      try { await perguntar(ctx, f.dataset.sxForm, caixa.dataset.sxAgente, caixa.dataset.sxContexto, pergunta); } catch { ctx.aoSair(); }
    } else if (f.matches('[data-sx-codigo]')) {
      ev.preventDefault();
      const erro = f.querySelector('[data-sx-erro]'); const campo = f.querySelector('input');
      try { await ctx.client.confirmar(campo.value); ctx.desenhar(true); }
      catch (e) { if (e?.code === 'sessao') { ctx.aoSair(); return; } erro.hidden = false; erro.textContent = e instanceof ApiError ? e.message : 'Não confere.'; campo.value = ''; }
    } else if (f.matches('[data-sx-form-fid]')) {
      ev.preventDefault();
      const alvo = document.querySelector('[data-sx-alvo="fid-pessoa"]');
      try { alvo.innerHTML = pessoaFidelidade(await ctx.client.fidelidadePessoa(f.querySelector('input').value, ctx.estado.tipo_fid)); }
      catch (e) { if (e?.code === 'restrito') alvo.innerHTML = formCodigo('fidp'); else if (e?.code === 'sessao') ctx.aoSair(); else alvo.innerHTML = `<p class="notice">${esc(e?.message || 'Falhou.')}</p>`; }
    }
  });
}
function pessoaFidelidade(p) {
  if (!p.achados) return '<p class="empty">Não achei ninguém com esse nome.</p>';
  if (!p.pessoa) return `<p>Achei ${esc(p.achados)} pessoas. Escreva o nome completo:</p><ul class="sx-lista">${lista(p.opcoes).map((o) => `<li>${esc(o.nome)} <small>(${esc(o.igreja)})</small></li>`).join('')}</ul>`;
  const blocos = lista(p.registros).map((r) => `<h3>${r.tipo === 'dizimo' ? 'Dízimo' : 'Oferta'} — ${esc(r.meses)} de 12 meses · ${esc(r.categoria)}</h3>${lista(r.mensal).length ? tabela(['Mês', '#Valor'], r.mensal.map((m) => `<tr><td>${esc(mesCurto(m.periodo))}</td><td class="po-number">${m.valor ? esc(reais(m.valor)) : 'sem lançamento'}</td></tr>`)) : '<p class="empty">Valores mês a mês ainda não importados do ACMS.</p>'}`).join('');
  return `<h3>${esc(p.pessoa.nome)} <small>— ${esc(p.pessoa.igreja)} · ${esc(p.pessoa.classe)}</small></h3>${blocos || '<p class="empty">Sem dado de fidelidade importado.</p>'}<p class="po-source">🔒 Só para o pastor. Fonte: ACMS.</p>`;
}

// Ditado por voz do próprio navegador (Safari/Chrome). Só preenche o campo; o pastor confere e envia.
function ditar(botao, area) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR || !area) return;
  const r = new SR(); r.lang = 'pt-BR'; r.interimResults = false; r.maxAlternatives = 1;
  botao.disabled = true; botao.textContent = '🎙️ Ouvindo…';
  r.onresult = (e) => { area.value = `${area.value ? `${area.value} ` : ''}${e.results[0][0].transcript}`.slice(0, Number(area.maxLength) || 2000); area.focus(); };
  r.onend = () => { botao.disabled = false; botao.textContent = '🎤 Falar'; };
  r.onerror = r.onend;
  try { r.start(); } catch { r.onend(); }
}


// ================================ telas que faltavam (15/11/2026) ================================
async function escola(ctx) {
  const d = await ctx.client.ler('/escola-sabatina', ctx.igreja ? { igreja_id: ctx.igreja } : {});
  const cab = titulo('ESCOLA SABATINA', 'Escola Sabatina', 'Presença, lição e discipulado, por igreja.', seletor(ctx));
  if (d.tipo === 'distrito_powerbi') {
    const falta = ctx.igrejas.map((i) => i.nome).filter((n) => !lista(d.igrejas).some((x) => x.nome === n));
    return cab + `<div class="stats">${kpi('Presença (distrito)', esc(pct(d.distrito?.presenca)), `Integrados ${mesCurto(d.periodo)}`)}${kpi('Participação (distrito)', esc(pct(d.distrito?.participacao)), 'Power BI')}</div>`
      + cartao(`Presença por igreja ${origem('oficial')}`, barras(lista(d.igrejas).map((i) => ({ rotulo: i.nome, valor: i.presenca })), { meta: 50, titulo: 'Presença na ES' })
        + tabela(['Igreja', '#Presença', '#Participação'], lista(d.igrejas).map((i) => `<tr><td>${esc(i.nome)}</td><td class="po-number ${classe(i.presenca)}">${esc(pct(i.presenca))}</td><td class="po-number">${esc(pct(i.participacao))}</td></tr>`)))
      + (falta.length ? `<p class="notice">Sem número no Power BI: ${esc(falta.join(', '))}.</p>` : '')
      + (lista(d.com_lista).length ? `<p class="po-source">Lista nominal do Minha ES disponível para: ${esc(d.com_lista.join(', '))} (escolha a igreja acima).</p>` : '');
  }
  if (d.tipo === 'minhaes') {
    const f = d.faixas || {};
    return cab + `<div class="stats">${kpi('Matriculados', esc(d.matriculados), `${d.batizados} batizados · ${d.interessados} interessados`)}${kpi('Vieram ao menos 1 vez', esc(d.vieram), pctInt(d.vieram, d.matriculados))}${kpi('Com lição', esc(d.com_licao), pctInt(d.com_licao, d.matriculados))}${kpi('Discipulando', esc(d.discipulando), `${d.estudo_biblico} dando estudo bíblico`)}</div>`
      + cartao(`Frequência no trimestre ${origem('minhaes')}`, barras(['100', '75', '50', '25', '0'].map((k) => ({ rotulo: `${k}% dos sábados`, valor: f[k] ?? null, texto: String(f[k] ?? '—') })), { max: Math.max(1, ...Object.values(f).map(Number)), unidade: (v) => String(v), titulo: 'Faixas de presença' }))
      + `<p class="po-source">${origem('minhaes')} ${esc(mesCurto(d.periodo))} · ${esc(lista(d.igrejas).join(', '))}${d.sem_ligacao ? ` · ${esc(d.sem_ligacao)} sem ligação com o cadastro` : ''}</p>`;
  }
  if (d.tipo === 'igreja_powerbi') return cab + `<div class="stats">${kpi('Presença', esc(pct(d.presenca)), `Integrados ${mesCurto(d.periodo)}`)}${kpi('Participação', esc(pct(d.participacao)), 'Power BI')}</div><p class="notice">Sem a lista do Minha ES desta igreja: mande a planilha no WhatsApp para ver por pessoa.</p>`;
  return cab + `<p class="notice">Sem dados da Escola Sabatina para ${esc(d.onde || 'esta escolha')}.</p>`;
}

const PERIODOS = { semana: 'Próximos 7 dias', mes: 'Este mês', proximo: 'Próximo mês' };
const CATEGORIAS = { '': 'Todas', anp: 'ANP', itinerario: 'Itinerário pastoral', reunioes: 'Reuniões e comissões', visitas: 'Visitas', estudos: 'Estudos bíblicos', pessoal: 'Pessoal e família', distritais: 'Compromissos distritais', rotina: 'Rotina semanal' };
const isoData = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
async function agenda(ctx) {
  const per = ctx.estado.ag_periodo || 'semana', cat = ctx.estado.ag_categoria || '';
  const h = new Date(); let ini = h, fim = new Date(h.getTime() + 6 * 864e5);
  if (per === 'mes') { ini = new Date(h.getFullYear(), h.getMonth(), 1); fim = new Date(h.getFullYear(), h.getMonth() + 1, 0); }
  if (per === 'proximo') { ini = new Date(h.getFullYear(), h.getMonth() + 1, 1); fim = new Date(h.getFullYear(), h.getMonth() + 2, 0); }
  const op = (o, a, k) => `<label>${k}<select data-sx-estado="${k === 'Período' ? 'ag_periodo' : 'ag_categoria'}">${Object.entries(o).map(([v, r]) => `<option value="${esc(v)}" ${v === a ? 'selected' : ''}>${esc(r)}</option>`).join('')}</select></label>`;
  const cab = titulo('ORGANIZE SUA PRESENÇA', 'Minha agenda', 'Google Agenda, com as pausas do itinerário. Para marcar, use o Assessor (com confirmação) ou o WhatsApp.')
    + `<div class="filter-row sx-controles">${op(PERIODOS, per, 'Período')}${op(CATEGORIAS, cat, 'Categoria')}</div>`;
  let d;
  try { d = await ctx.client.ler('/agenda', { inicio: isoData(ini), fim: isoData(fim), categoria: cat }); } catch (e) { if (e?.code === 'sessao') throw e; return cab + '<p class="notice">Agenda indisponível agora (Google Agenda não conectado ao Meu Assessor).</p>'; }
  const vezes = {}; lista(d.agenda?.dias).forEach((dia) => lista(dia.eventos).forEach((e) => { vezes[e.titulo] = (vezes[e.titulo] || 0) + 1; }));
  const rotina = (e) => cat !== 'rotina' && vezes[e.titulo] >= 3;
  const dias = lista(d.agenda?.dias).map((dia) => {
    const evs = lista(dia.eventos).filter((e) => !rotina(e));
    if (!evs.length && !dia.pausa && per !== 'semana') return '';
    const nome = new Date(`${dia.data}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' });
    return `<div class="sx-dia"><h3>${esc(nome)}</h3>${dia.pausa ? `<p class="notice">Rotina pausada: ${esc(dia.pausa)}</p>` : ''}${evs.length ? `<ul class="sx-eventos">${evs.map((e) => `<li><time>${e.dia_inteiro ? 'dia todo' : `${esc(String(e.inicio).slice(11, 16))}${e.fim ? `–${esc(String(e.fim).slice(11, 16))}` : ''}`}</time><span><strong>${esc(e.titulo)}</strong><small>${esc(e.calendario || '')}</small></span></li>`).join('')}</ul>` : '<p class="empty">Nada marcado.</p>'}</div>`;
  }).join('');
  const ocultos = Object.keys(vezes).filter((t) => cat !== 'rotina' && vezes[t] >= 3);
  const conflitos = lista(d.agenda?.conflitos);
  return cab + (conflitos.length ? cartao('⚠️ Conflitos', `<ul class="sx-lista">${conflitos.map((c) => `<li>${esc(String(c.inicio).slice(11, 16))}–${esc(String(c.fim).slice(11, 16))}: ${esc(c.a)} × ${esc(c.b)}</li>`).join('')}</ul><p class="po-source">Nada é mudado sem você pedir.</p>`) : '')
    + cartao('', dias || '<p class="empty">Nada marcado nesse período.</p>') + (ocultos.length ? `<p class="po-source">Ocultos ${ocultos.length} compromissos de rotina (repetem 3+ vezes): ${esc(ocultos.slice(0, 6).join(', '))}.</p>` : '')
    + `<p class="po-source">${origem('agenda')}</p>`;
}

const ICONE_VISITA = { visita: '🏠', enfermo: '🙏', aconselhamento: '🤝', outro: '🗒️' };
async function visitas(ctx) {
  const p = ctx.igreja ? { igreja_id: ctx.igreja } : {};
  const [v, sv, est] = await Promise.all([ctx.client.visitas(), ctx.client.ler('/sem-visita', p), ctx.client.ler('/estudos').catch(() => null)]);
  const por = lista(v.por_igreja);
  const lst = lista(v.visitas).filter((x) => !ctx.igreja || !x.igreja || x.igreja === nomeIgreja(ctx, ctx.igreja));
  return titulo('CUIDAR É ESTAR PERTO', 'Visitas e acompanhamento', 'O que você registrou no WhatsApp ou pelo Assessor, por igreja.', seletor(ctx))
    + `<div class="stats">${kpi('Visitas no mês', esc(v.total ?? '—'), v.inicio && v.fim ? `${dataBR(v.inicio)} a ${dataBR(v.fim)}` : 'registradas no WhatsApp')}${kpi('Estudos em andamento', est ? esc(est.em_andamento) : SEM, est?.total ? `${est.encerrados?.concluido ?? 0} concluídos · ${est.encerrados?.batismo ?? 0} para batismo` : '')}${kpi('Sem visita registrada', esc(lista(sv.pessoas).filter((x) => !x.ultima).length), 'na lista abaixo')}</div>`
    + `<div class="sx-grade">${cartao(`Visitas por igreja ${origem('local')}`, por.length ? barras(por.map((x) => ({ rotulo: x.igreja, valor: x.total, texto: String(x.total) })), { max: Math.max(1, ...por.map((x) => x.total)), unidade: String, titulo: 'Visitas por igreja' }) : '<p class="empty">Nenhuma visita no mês.</p>')}
      ${cartao('Visitas do mês', tabela(['Dia', 'Pessoa', 'Resumo'], lst.slice().reverse().map((x) => `<tr><td>${esc(diaMes(x.data))}</td><td>${ICONE_VISITA[x.tipo] || '🏠'} ${esc(x.pessoa)}</td><td><small>${esc(x.resumo || '')}${x.tem_detalhes ? ' 🔒' : ''}</small></td></tr>`), 'Nenhuma visita registrada nesse período.'))}</div>`
    + cartao(`Há mais tempo sem visita ${origem('local')}`, tabela(['Nome', ...(sv.por_igreja ? ['Igreja'] : []), 'Última', 'Situação'], lista(sv.pessoas).slice(0, 30).map((x) => `<tr><td>${esc(x.nome)}</td>${sv.por_igreja ? `<td>${esc(x.igreja)}</td>` : ''}<td>${x.ultima ? `${esc(dataBR(x.ultima))} <small>(${esc(x.dias)} dias)</small>` : '<span class="sx-medio">sem visita</span>'}</td><td><small>${esc(x.situacao || '')}</small></td></tr>`))
      + (sv.ha_visitas === false ? '<p class="po-source">A contagem começa quando você registrar as visitas.</p>' : ''))
    + cartao(`Estudos bíblicos ${origem('local')}`, tabela(['Interessado', 'Série', '#Lição'], lista(est?.abertos).map((e) => `<tr><td>${esc(e.interessado)}</td><td>${esc(e.serie)}</td><td class="po-number">${esc(e.licao)}${e.total_licoes ? `/${esc(e.total_licoes)}` : ''}</td></tr>`), 'Nenhum estudo em andamento.'))
    + `<p class="notice">Para registrar uma visita: toque em <strong>✦ Assessor</strong> › "Pedir para fazer" (com confirmação) ou conte pelo WhatsApp.</p>`;
}

const SITUACAO_ANIV = { proposto: 'esperando você no WhatsApp', enviado: '✅ enviada', pulado: '⏭️ pulada', erro: '⚠️ não foi', escolher: 'escolher o contato no WhatsApp' };
async function aniversariosCompleto(ctx) {
  const hoje = await ctx.client.ler('/aniversarios/hoje').catch(() => null);
  const base = await aniversarios(ctx);
  if (!hoje) return base;
  const linhasHoje = [...lista(hoje.propostas).map((x) => [x, SITUACAO_ANIV[x.status] || x.status]), ...lista(hoje.sem_celular).map((x) => [x, 'sem celular: ligue']), ...lista(hoje.sem_whatsapp).map((x) => [x, 'sem WhatsApp: ligue'])]
    .filter(([x]) => !ctx.igreja || x.igreja === nomeIgreja(ctx, ctx.igreja))
    .map(([x, st]) => `<tr><td><strong>${esc(x.nome)}</strong></td><td>${esc(x.igreja)}</td><td class="po-number">${esc(x.idade ?? '')}</td><td><small>${esc(st)}</small></td></tr>`);
  const cartaoHoje = cartao(`🎂 Hoje (${esc(dataBR(hoje.data))})`, tabela(['Nome', 'Igreja', '#Idade', 'Felicitação'], linhasHoje, 'Ninguém faz aniversário hoje.') + '<p class="po-source">As felicitações saem pelo WhatsApp, só com o seu comando ("enviar 1 2"). O app não envia.</p>');
  return base.replace('<div class="sx-grade">', `${cartaoHoje}<div class="sx-grade">`);
}

async function boletins(ctx) {
  const b = ctx.estado.boletim || 'c1s1';
  let d;
  try { d = await ctx.client.ler(`/boletins/${b}`); } catch (e) { if (e?.code === 'sessao') throw e; d = null; }
  const cab = titulo('POWER BI', `Boletim ${ROTULO[b]}`, 'O resumo oficial do mês, com os pontos de cada igreja.', `<label class="panel-selector sx-seletor">Boletim<select data-sx-estado="boletim"><option value="c1s1" ${b === 'c1s1' ? 'selected' : ''}>C1S1 (7Mount)</option><option value="bim" ${b === 'bim' ? 'selected' : ''}>Integrados</option></select></label>`);
  if (!d) return cab + '<p class="notice">Sem leitura gravada deste boletim. Mande o print do Power BI no WhatsApp.</p>';
  const g = d.geral || {};
  return cab + `<div class="stats">${kpi('Distrito', g.pontos != null ? `${esc(g.pontos)}<small> pts</small>` : g.nivel != null ? `nível ${esc(g.nivel)}` : SEM, `${g.monte || ''}${g.variacao_mes != null ? ` (${g.variacao_mes > 0 ? '+' : ''}${g.variacao_mes} no mês)` : ''}`)}${kpi('Período', esc(mesCurto(d.periodo)), 'leitura do Power BI')}</div>`
    + cartao(`Igrejas ${origem('oficial')}`, tabela(['Igreja', '#Pontos', 'Monte', '#No mês'], lista(d.igrejas).map((i) => `<tr><td>${i.igreja_id ? `<a href="#/igreja/${Number(i.igreja_id)}">${esc(i.nome)}</a>` : esc(i.nome)}</td><td class="po-number">${esc(i.pontos ?? i.nivel ?? '—')}</td><td>${esc(i.monte || '')}</td><td class="po-number">${i.variacao_mes == null ? '—' : esc(`${i.variacao_mes > 0 ? '+' : ''}${i.variacao_mes}`)}</td></tr>`)))
    + cartao('Indicadores do distrito', tabela(['Indicador', '#Valor', '#Meta', '#Pontos'], lista(d.indicadores).map((i) => `<tr><td>${esc(i.nome)}</td><td class="po-number ${classe(i.valor)}">${esc(pct(i.valor))}</td><td class="po-number">${i.meta == null ? '—' : esc(pct(i.meta))}</td><td class="po-number">${esc(i.pontos ?? '')}${i.pontos_pela_formula ? ' <small>(fórmula)</small>' : ''}</td></tr>`)))
    + (lista(d.mais_pontos_a_ganhar).length ? cartao('🎯 Onde há mais pontos a ganhar', `<ul class="sx-lista">${d.mais_pontos_a_ganhar.map((x) => `<li>${esc(x.nome)}: ${esc(x.pontos)} pts${x.pela_formula ? ' <small>(calculado pela fórmula)</small>' : ''}</li>`).join('')}</ul>`) : '');
}

const STATUS_EXEC = { sucesso: '✅ deu certo', falha: '❌ falhou', em_andamento: '⏳ em andamento', pulado: '⏭️ pulou' };
async function automacoes(ctx) {
  const [au, cu, ia] = await Promise.all([ctx.client.ler('/automacoes'), ctx.client.ler('/custos').catch(() => null), ctx.client.ler('/ia/orcamento').catch(() => null)]);
  const usd = (v) => `US$ ${Number(v || 0).toFixed(2).replace('.', ',')}`;
  const NOMES = { openai: 'ChatGPT', local: 'IA local (Mac)', claude: 'Claude' };
  return titulo('SISTEMA', 'Automações e IA', 'O que roda sozinho, quanto a IA custou e quais motores estão ligados. Só consulta.')
    + cartao('O que roda sozinho', tabela(['Automação', 'Situação', 'Última execução', '#Falhas hoje'], lista(au.automacoes).map((a) => `<tr><td><strong>${esc(a.nome)}</strong><br><small>${esc(a.objetivo || '')} · ${esc(a.frequencia || '')}</small></td><td>${a.ativa ? '▶️ ativa' : `⏸️ pausada${a.motivo_pausa ? ` (${esc(a.motivo_pausa)})` : ''}`}</td><td>${a.ultima ? `${esc(STATUS_EXEC[a.ultima.status] || a.ultima.status)}<br><small>${esc(dataBR(a.ultima.inicio))} ${esc(String(a.ultima.inicio || '').slice(11, 16))}</small>` : '—'}</td><td class="po-number">${esc(a.falhas_hoje || '')}</td></tr>`))
      + `<p class="po-source">Pausar, retomar ou reexecutar: pelo WhatsApp ("pausar automação resumo").</p>`)
    + `<div class="sx-grade">`
    + (ia ? cartao('Motores do cérebro', `<ul class="sx-lista">${lista(ia.motores_configurados).map((m) => `<li><strong>${esc(NOMES[m] || m)}</strong> — ${lista(ia.motores_prontos).includes(m) ? '<span class="sx-bom">pronto</span>' : '<span class="sx-medio">desligado agora</span>'}${m === 'openai' ? ` · ${esc(ia.modelo_openai)} · teto ${ia.teto_openai_usd > 0 ? usd(ia.teto_openai_usd) : 'não definido (desligado)'}` : m === 'local' ? ` · ${esc(ia.modelo_local)} · custo zero` : ''}</li>`).join('')}</ul>
        <p class="po-source">Teto geral do mês: ${ia.teto_geral_usd ? usd(ia.teto_geral_usd) : 'sem teto'} · Gasto: ChatGPT ${usd(ia.gasto_mes_usd?.openai)} · Claude ${usd(ia.gasto_mes_usd?.claude)} · local ${usd(0)}.</p>`) : '')
    + (cu ? cartao('Custo da IA', `<div class="stats">${kpi('Hoje', esc(usd(cu.hoje?.custo_usd)), `${cu.hoje?.chamadas ?? 0} chamadas`)}${kpi('No mês', esc(usd(cu.mes?.custo_usd)), `${cu.mes?.chamadas ?? 0} chamadas · ${cu.mes?.minutos_audio ?? 0} min de áudio`)}</div>`
      + tabela(['Uso', 'Modelo', '#Chamadas', '#Custo'], lista(cu.por_tipo).map((t) => `<tr><td>${esc(t.operacao)}</td><td><small>${esc(t.modelo)}</small></td><td class="po-number">${esc(t.chamadas)}</td><td class="po-number">${esc(usd(t.custo_usd))}</td></tr>`))
      + `<p class="po-source">Registro do próprio Meu Assessor (preços de referência)${cu.registrando_desde ? `, desde ${esc(dataBR(cu.registrando_desde))}` : ''}. A fatura oficial fica no painel da OpenAI/Anthropic.</p>`) : '')
    + `</div>`;
}

// Painel de atenção: o que pede cuidado AGORA, cruzando alertas, indicadores abaixo da meta, sem visita e pautas.
async function atencao(ctx) {
  const [d, al, sv, ap] = await Promise.all([ctx.client.distrito(), ctx.client.ler('/alertas').catch(() => null), ctx.client.ler('/sem-visita').catch(() => null), ctx.client.ler('/aniversarios/hoje').catch(() => null)]);
  const igs = lista(d.igrejas);
  const pontos = igs.map((i) => {
    const motivos = [];
    if (i.dizimistas != null && i.dizimistas < 50) motivos.push(`dizimistas ${pct(i.dizimistas)} (meta 50%)`);
    if (i.presenca_es != null && i.presenca_es < 50) motivos.push(`presença ES ${pct(i.presenca_es)}`);
    if (i.membros && i.frequentes != null && i.frequentes / i.membros < 0.5) motivos.push(`só ${pctInt(i.frequentes, i.membros)} frequentes`);
    if (i.ci_total && i.ci_com_dados / i.ci_total < 0.5) motivos.push(`comissão intencional ${i.ci_com_dados}/${i.ci_total}`);
    const alertasIg = lista(al?.alertas).filter((a) => a.igreja === i.nome).length;
    if (alertasIg) motivos.push(`${alertasIg} alerta(s)`);
    return { i, motivos };
  }).sort((a, b) => b.motivos.length - a.motivos.length);
  const semDado = igs.filter((i) => i.dizimistas == null && i.presenca_es == null).map((i) => i.nome);
  const doDistrito = lista(al?.alertas).filter((a) => !a.igreja);
  const hojeN = ap ? lista(ap.propostas).length + lista(ap.sem_celular).length + lista(ap.sem_whatsapp).length : null;
  return titulo('PAINEL DE ATENÇÃO', 'O que pede cuidado agora', 'Cruza alertas, indicadores abaixo da meta, membros sem visita e as pautas da comissão. Cada item diz de onde veio.')
    + `<div class="stats">${kpi('Igrejas com pontos de atenção', esc(pontos.filter((p) => p.motivos.length).length), `de ${igs.length}`)}${kpi('Alertas ativos', al ? esc(lista(al.alertas).length) : SEM, 'calculados agora')}${kpi('Sem visita registrada', sv ? esc(lista(sv.pessoas).filter((x) => !x.ultima).length) : SEM, 'membros')}${kpi('Aniversários hoje', hojeN == null ? SEM : esc(hojeN), 'felicitações pelo WhatsApp')}</div>`
    + `<div class="sx-atencao">${pontos.map(({ i, motivos }) => `<a class="po-card sx-card sx-atencao-item ${motivos.length >= 3 ? 'sx-alta' : motivos.length ? 'sx-media' : 'sx-ok'}" href="#/igreja/${Number(i.id)}"><h3>${esc(i.nome)}</h3>${motivos.length ? `<ul class="sx-lista">${motivos.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : '<p class="sx-bom">Nada fora da meta.</p>'}<span class="po-source">Abrir a ficha →</span></a>`).join('')}</div>`
    + (doDistrito.length ? cartao('Alertas do distrito', `<ul class="sx-lista">${doDistrito.map((a) => `<li>${esc(String(a.texto || '').replace(/\*/g, ''))}</li>`).join('')}</ul>`) : '')
    + (semDado.length ? `<p class="notice">Sem indicadores do Power BI para: ${esc(semDado.join(', '))}. Essas igrejas podem precisar de atenção que o sistema ainda não enxerga.</p>` : '')
    + `<p class="po-source">${origem('oficial')} indicadores · ${origem('acms')} frequência · ${origem('local')} visitas. Metas: 50% (padrão do painel).</p>`;
}

Object.assign(SECOES, { escola, agenda, visitas, aniversarios: aniversariosCompleto, boletins, automacoes, atencao });
Object.assign(TITULOS, { escola: 'Escola Sabatina', agenda: 'Minha agenda', visitas: 'Visitas e acompanhamento', boletins: 'Boletins do Power BI', automacoes: 'Automações e IA', atencao: 'Painel de atenção' });
