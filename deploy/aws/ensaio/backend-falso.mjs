// Backend FALSO do ensaio: imita só as rotas /api/v1 do Meu Assessor com dados SINTÉTICOS.
// Também responde /webhook e uma rota fora da lista, para provar que o Caddy as bloqueia.
import http from 'node:http';

const COOKIE = 'pastorone_sessao=sessao-sintetica';
const hoje = new Date().toISOString().slice(0, 10);
const dados = {
  '/api/v1/eu': { usuario: 'dono-teste', demo: false, restrito_liberado: false },
  '/api/v1/distrito': { igrejas: [{ id: 1, nome: 'Igreja Sintética Norte', membros: 120, frequentes: 90, no_c1s1: true, c1s1_pontos: 71,
      dizimistas: 55.5, comunhao: 40, presenca_es: 62, dizimo_regulares: 60, dizimo_total: 100, ci_com_dados: 7, ci_total: 10 },
    { id: 2, nome: 'Igreja Sintética Sul', membros: 80, frequentes: 40, no_c1s1: false, dizimistas: 28, comunhao: null, presenca_es: null,
      dizimo_regulares: null, dizimo_total: null, ci_com_dados: 3, ci_total: 10 }],
    cadastro: { membros: 200 }, c1s1_geral: { pontos: 68, monte: 'Monte Sintético' }, bim_geral: null,
    referencias: { acms: `${hoje}`, powerbi: [{ boletim: 'c1s1', periodo: '2026-10', atualizado: `${hoje}` }] } },
  // ---- seções ligadas (15/11/2026): tudo SINTÉTICO, só para o ensaio conferir telas, totais e origens ----
  '/api/v1/escola-sabatina': { tipo: 'distrito_powerbi', periodo: '2026-10', distrito: { presenca: 58, participacao: 41 },
    igrejas: [{ nome: 'Igreja Sintética Norte', presenca: 62, participacao: 45 }], com_lista: [] },
  '/api/v1/aniversarios/hoje': { data: hoje, propostas: [{ nome: 'Pessoa Sintética', igreja: 'Igreja Sintética Norte', idade: 30, status: 'proposto' }], sem_celular: [], sem_whatsapp: [], pendentes: 1 },
  '/api/v1/boletins/c1s1': { boletim: 'c1s1', periodo: '2026-10', geral: { pontos: 68, monte: 'Monte Sintético', variacao_mes: 3 },
    indicadores: [{ codigo: 'dizimistas', nome: 'Dizimistas', valor: 47.3, meta: 50, pontos: 6 }], mais_pontos_a_ganhar: [{ nome: 'Pequenos grupos', pontos: 8 }],
    igrejas: [{ nome: 'Igreja Sintética Norte', igreja_id: 1, pontos: 71, monte: 'Monte Sintético', variacao_mes: 2 }] },
  '/api/v1/automacoes': { max_tentativas: 3, automacoes: [{ nome: 'Resumo da manhã', objetivo: 'agenda e alertas', frequencia: 'todo dia 6h', ativa: true, ultima: { status: 'sucesso', inicio: `${hoje}T06:00:00` }, falhas_hoje: 0 }] },
  '/api/v1/custos': { hoje: { custo_usd: 0.05, chamadas: 3 }, mes: { custo_usd: 1.82, chamadas: 38, minutos_audio: 12 }, por_tipo: [{ operacao: 'cerebro', modelo: 'claude-opus-5-5', chamadas: 38, custo_usd: 1.82 }], registrando_desde: '2026-10-01' },
  '/api/v1/ia/orcamento': { motores_configurados: ['openai', 'local'], motores_prontos: ['local'], modelo_openai: 'gpt-6.1-sol', modelo_local: 'qwen3:8b',
    teto_geral_usd: 25, teto_openai_usd: 0, gasto_mes_usd: { total: 1.82, openai: 0, claude: 1.82, local: 0 }, chave_openai: true, chave_claude: true },
  '/api/v1/igrejas/1': { igreja: { id: 1, nome: 'Igreja Sintética Norte' }, cadastro: { membros: 120, novas_geracoes: 30, batizados_12m: 4,
      classes: { frequentes: 90, nao_frequentes: 20, a_resgatar: 10 } }, c1s1: { geral: { pontos: 71, monte: 'Monte Sintético', variacao_mes: 2 },
      mais_pontos_a_ganhar: [{ nome: 'Pequenos grupos', pontos: 8 }] }, bim: { geral: null },
    indicadores: [{ nome: 'Dizimistas', fontes: [{ boletim: 'c1s1', valor: 55.5, pessoas: 66 }] }],
    escola_sabatina: { matriculados: 70, vieram: 60, todos_sabados: 30, com_licao: 25, discipulando: 12, periodo: '2026-10' },
    acompanhamento: { visitas_mes: 3, estudos_ativos: 2, sem_visita_90d: 15 } },
  '/api/v1/lideres': { pessoas: [{ nome: 'Líder Sintético', cargo: 'Ancião', igreja: 'Igreja Sintética Norte' }],
    por_departamento: [{ departamento: 'Anciãos', pessoas: [{ nome: 'Líder Sintético', cargo: 'Ancião', igreja: 'Igreja Sintética Norte' }] }], avisos: [] },
  '/api/v1/nomeacoes/1': { igreja: { id: 1, nome: 'Igreja Sintética Norte', tipo: 'igreja' }, preenchidos: 18, total: 25, vagos: ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
    atencao: { acumulo: [{ nome: 'Pessoa Acumula', cargos: [1, 2, 3, 4] }], nao_frequentes: [] },
    manual: [{ tema: 'Mandato', texto: 'Os oficiais são eleitos por um ou dois anos.', paginas: [99] }],
    secoes: [{ secao: 'Oficiais', departamentos: [{ departamento: 'Secretaria', cargos: [{ cargo: 'Secretário', vago: true, ocupantes: [] }] }] }],
    fora_do_acms: 'cargos de grupos pequenos', fonte: 'cadastro do ACMS (sintético)' },
  '/api/v1/comissao-intencional/1': { igreja: { id: 1, nome: 'Igreja Sintética Norte' }, mes_nome: 'novembro', todas: false, com_dados: 7, total: 10,
    faltam: ['Missão: pessoas em classes bíblicas', 'Missão: interessados', 'Discipulado: duplas missionárias'],
    agenda: [{ mes: 11, mes_nome: 'novembro', pautas: ['Missão'] }],
    pautas: [{ codigo: 'missao', titulo: 'Missão', verbo: 'avaliar', proposta: 'avaliar o plano missionário', itens: [{ rotulo: 'Batismos no ano', tem: true, valor: 4, fonte: 'ACMS' },
      { rotulo: 'Interessados', tem: false, fonte: 'comissão' }], analise: ['4 batismos em 12 meses.'], campos_comissao: ['Decisões'] }],
    fonte: 'ACMS, Minha ES, Power BI (sintéticos)' },
  '/api/v1/planejamento/itinerario': { ano: 2026, anos: [2026], hoje, igreja: null, sem_fonte: '', fontes: [{ pdf: 'itinerario-sintetico.pdf', versao: 1 }],
    eventos: [{ inicio: `${hoje.slice(0, 7)}-20`, fim: `${hoje.slice(0, 7)}-20`, titulo: 'Culto na Norte', local: '', igreja: 'Igreja Sintética Norte' }],
    por_igreja: [{ igreja: 'Igreja Sintética Norte', atendimentos: 6, ultimo: '2026-10-10', proximo: `${hoje.slice(0, 7)}-20` }, { igreja: 'Igreja Sintética Sul', atendimentos: 0, ultimo: null, proximo: null }] },
  // calendário anual da ANP sintético: um evento daqui a 3 dias e outro em andamento (testa o telão de campanhas)
  '/api/v1/planejamento/anp': { ano: 2026, anos: [2026], hoje, igreja: null, sem_fonte: '', fontes: [{ pdf: 'anp-sintetica.pdf', versao: 1 }],
    eventos: [{ inicio: new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10), fim: new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10), titulo: 'Semana de Oração Sintética', local: 'Igreja Sintética Norte', departamento: 'Ministério Pessoal' },
      { inicio: new Date(Date.now() - 864e5).toISOString().slice(0, 10), fim: new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10), titulo: 'Campanha Jovem Sintética', local: '', departamento: 'Jovens' }] },
  '/api/v1/catalogo': { boletins: [{ codigo: 'c1s1', indicadores: [{ codigo: 'dizimistas', nome: 'Dizimistas' }] }] },
  '/api/v1/indicadores/dizimistas': { nome: 'Dizimistas', fontes: [{ boletim: 'c1s1', valor: 47.3, por_igreja: [{ igreja: 'Igreja Sintética Norte', valor: 55.5 }, { igreja: 'Igreja Sintética Sul', valor: 28 }] }] },
  '/api/v1/indicadores/dizimistas/historico': { series: [{ boletim: 'c1s1', pontos: [{ periodo: '2026-09', valor: 45 }, { periodo: '2026-10', valor: 47.3 }] }] },
  '/api/v1/leituras': { periodo: '2026-11', boletins: [{ codigo: 'c1s1', nome: 'C1S1', dia_esperado: 10, ja_lido: true }] },
  '/api/v1/membros/contagem': { total: 200, descricao: 'distrito', por_classificacao: [{ classificacao: '1. Frequente', total: 130 }, { classificacao: '2. Não frequente', total: 70 }] },
  '/api/v1/membros': { por_igreja: true, pessoas: [{ nome: 'Membro Sintético A', igreja: 'Igreja Sintética Norte' }, { nome: 'Membro Sintético B', igreja: 'Igreja Sintética Sul' }] },
  '/api/v1/estudos': { em_andamento: 2, total: 3, encerrados: { concluido: 1, batismo: 0 }, abertos: [{ interessado: 'Interessado Sintético', serie: 'Série X', licao: 3, total_licoes: 20 }] },
  '/api/v1/relatorio-pastoral': { inicio: `${hoje.slice(0, 7)}-01`, fim: hoje, visitas: { total: 3, por_tipo: [{ tipo: 'visita', total: 3 }], por_igreja: [{ igreja: 'Igreja Sintética Norte', total: 3 }] },
    estudos: { em_andamento: 2, comecaram: 1, concluidos: 0, para_batismo: 0 } },
  // como o backend real: lista simples [{id, nome}]
  '/api/v1/igrejas': [{ id: 1, nome: 'Igreja Sintética Norte' }, { id: 2, nome: 'Igreja Sintética Sul' }],
  '/api/v1/aniversarios/proximos': { hoje, aniversariantes: [{ nome: 'Pessoa Sintética', igreja: 'Igreja Sintética Norte', data: hoje, idade: 30 }] },
  '/api/v1/sem-visita': { pessoas: [{ nome: 'Membro Sintético', igreja: 'Igreja Sintética Sul', ultima: null }], ha_visitas: true },
  '/api/v1/visitas': { total: 3, por_igreja: [{ igreja: 'Igreja Sintética Norte', total: 3 }], visitas: [] },
  '/api/v1/agenda': { agenda: { dias: [{ data: hoje, eventos: [{ titulo: 'Culto sintético', inicio: `${hoje}T19:30:00-03:00`, fim: '', dia_inteiro: false, calendario: 'Igreja' }] }] } },
  '/api/v1/alertas': { alertas: [], tipos: [] },
  '/api/v1/fontes': { fontes: [] },
  '/api/v1/status': { ok: true },
};
const vistos = [];
let liberado = false;
let comandoPendente = '';
const comandosExecutados = [];   // o teste confere que nada roda antes do Confirmar   // código 🔒 confirmado nesta execução
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  // Registro para o teste conferir que o cabeçalho de identidade do portão NÃO chega ao backend.
  vistos.push({ caminho: url.pathname, email: req.headers['x-auth-request-email'] || null });
  const enviar = (status, corpo, extra = {}) => { res.writeHead(status, { 'Content-Type': 'application/json', ...extra }); res.end(JSON.stringify(corpo)); };
  if (url.pathname === '/health') return enviar(200, { status: 'ok', detalhe: 'interno-nao-expor' });
  if (url.pathname === '/__vistos') return enviar(200, vistos);
  if (url.pathname === '/webhook' || url.pathname === '/api/v1/admin-secreto') return enviar(200, { vazou: true });
  if (req.method === 'POST' && url.pathname === '/api/v1/entrar') {
    let b = ''; req.on('data', (c) => { b += c; });
    req.on('end', () => {
      let d = {}; try { d = JSON.parse(b || '{}'); } catch { /* corpo inválido */ }
      if (d.usuario === 'dono-teste' && d.senha === 'senha-teste' && d.codigo === '123456') {
        liberado = false;   // cada login começa com a área 🔒 fechada
        return enviar(200, { ok: true }, { 'Set-Cookie': `${COOKIE}; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=3600` });
      }
      enviar(401, { detail: 'não confere' });
    });
    return;
  }
  if (!(req.headers.cookie || '').includes(COOKIE)) return enviar(401, { detail: 'sem sessão' });
  if (req.method === 'POST' && url.pathname === '/api/v1/sair') return enviar(200, { ok: true }, { 'Set-Cookie': 'pastorone_sessao=; Path=/api; Max-Age=0' });
  if (req.method === 'POST' && url.pathname === '/api/v1/assistente') return enviar(200, { resposta: 'Resposta sintética do assessor.', disponivel: true });
  // Área 🔒: 403 até confirmar o código sintético 654321 (como o backend real).
  const RESTRITOS = { '/api/v1/fidelidade': { periodo: '2026-10', distrito: { total: 100, regulares: 60, recorrentes: 40, sazonais: 20, pontuais: 10, nenhum: 30 },
      igrejas: [{ nome: 'Igreja Sintética Norte', total: 100, regulares: 60, recorrentes: 40, sazonais: 20, pontuais: 10, nenhum: 30 }] },
    '/api/v1/financas/mes': { ganhos: 1000, gastos: 400, saldo: 600, ate: hoje, maiores_gastos: [{ categoria: 'combustível', valor: 250 }] },
    '/api/v1/financas/ontem': { ontem: hoje, dia: null } };
  if (RESTRITOS[url.pathname]) return liberado ? enviar(200, RESTRITOS[url.pathname]) : enviar(403, { detail: { precisa_confirmar: true } });
  const corpo = () => new Promise((ok) => { let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => { try { ok(JSON.parse(b || '{}')); } catch { ok({}); } }); });
  if (req.method === 'POST' && url.pathname === '/api/v1/confirmar') return corpo().then((d) => { if (d.codigo === '654321') { liberado = true; enviar(200, { ok: true }); } else enviar(401, { detail: 'código não confere' }); });
  if (req.method === 'POST' && url.pathname === '/api/v1/secretario') return corpo().then((d) => enviar(200, { resposta: `Resposta sintética do secretário: ${String(d.pergunta).slice(0, 40)}`, paginas: [99], trechos: [{ pagina: 99, capitulo: 'Cap. sintético', texto: 'Trecho sintético' }] }));
  if (req.method === 'POST' && url.pathname === '/api/v1/transcrever') return corpo().then((d) => enviar(d.audio && d.audio.length > 100 ? 200 : 422, { texto: 'quantos membros tem a Igreja Sintética Norte' }));
  if (req.method === 'POST' && url.pathname === '/api/v1/comando') return corpo().then((d) => { comandoPendente = String(d.texto || ''); enviar(200, { token: 'token-sintetico-123', texto: comandoPendente, aviso: 'Nada foi feito ainda.' }); });
  if (req.method === 'POST' && url.pathname === '/api/v1/comando/confirmar') return corpo().then((d) => {
    if (d.token !== 'token-sintetico-123' || !comandoPendente) return enviar(409, { detail: 'expirou' });
    const feito = d.resposta === 'sim'; comandosExecutados.push(feito ? comandoPendente : `(cancelado) ${comandoPendente}`); comandoPendente = '';
    enviar(200, { resposta: feito ? 'Anotei a visita (sintética).' : 'Beleza, não fiz nada.', feito, precisa_confirmar: false }); });
  if (url.pathname === '/__comandos') return enviar(200, comandosExecutados);
  if (req.method === 'POST' && url.pathname === '/api/v1/planejador') return corpo().then((d) => enviar(200, { resposta: `Proposta sintética: ${String(d.pergunta).slice(0, 80)}`, disponivel: true }));
  if (url.pathname === '/api/v1/relatorios/nomeacoes/1.pdf') { res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment; filename="relacao-oficiais-sintetica.pdf"' }); return res.end('%PDF-1.4 sintetico'); }
  if (url.pathname.startsWith('/api/v1/aniversarios/mes/')) return enviar(200, { aniversariantes: [{ nome: 'Pessoa Sintética', igreja: 'Igreja Sintética Norte', data: hoje, idade: 30 }] });
  if (dados[url.pathname]) return enviar(200, dados[url.pathname]);
  enviar(404, { detail: 'não encontrado' });
}).listen(8000, '0.0.0.0', () => console.log('backend-falso pronto na porta 8000'));
