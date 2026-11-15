// Cliente fechado da API existente. Nunca armazena tokens, senhas ou respostas.
// Só LEITURA (mesmas rotas que a interface original e o WhatsApp usam). Nada de escrita além do login/saída.
// Toda rota passa pela lista fechada de rotas.js (a mesma do Vite, do Worker e do Caddy) ANTES de qualquer requisição.
import { API_GET, API_POST } from './rotas.js';
// Rotas 🔒: o 403 delas significa "confirme o código de 6 dígitos". Reconhecidas pelo caminho, sem ler o corpo do erro.
const RESTRITAS = /^\/(?:fidelidade(?:\/pessoa)?|financas\/(?:mes|ontem)|nomeacoes\/\d+\/fidelidade|relatorios\/(?:distrito|igreja\/\d+)\.pdf)$/;
const routes = Object.freeze({ sessao: '/eu', igrejas: '/igrejas', distrito: '/distrito', fontes: '/fontes',
  alertas: '/alertas', aniversarios: '/aniversarios/proximos?dias=7', semVisita: '/sem-visita', visitas: '/visitas', status: '/status' });
const isoDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const messages = Object.freeze({
  sessao: 'Entre novamente para continuar.',
  negado: 'O acesso foi recusado. A configuração de acesso precisa de revisão.',
  indisponivel: 'O Meu Assessor não está disponível neste endereço.',
  rede: 'Não foi possível conectar. Tente novamente.',
  resposta: 'O serviço retornou uma resposta incompatível.',
  entrada: 'Confira os campos de acesso.',
  restrito: 'Dado restrito: confirme o código de 6 dígitos para ver.',
  codigo: 'Código não confere.',
  ausente: 'Esta consulta ainda não está disponível no Meu Assessor em uso.',
  falha: 'Não foi possível concluir a solicitação.',
});
export class ApiError extends Error {
  constructor(code) { super(messages[code] || messages.falha); this.name = 'ApiError'; this.code = code; }
}
export function createAssessorClient(fetcher = globalThis.fetch, timeoutMs = 10000) {
  async function request(path, body, { pdf = false, confirmacao = false, tempo = timeoutMs } = {}) {
    const caminho = `/api/v1${path.split('?')[0]}`;
    if (body === undefined ? !API_GET.test(caminho) : !API_POST.includes(caminho)) throw new ApiError('entrada');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), tempo);
    try {
      const response = await fetcher(`/api/v1${path}`, {
        method: body === undefined ? 'GET' : 'POST',
        credentials: 'same-origin', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer',
        headers: body === undefined ? { Accept: pdf ? 'application/pdf' : 'application/json' } : { Accept: 'application/json', 'Content-Type': 'application/json' },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: controller.signal,
      });
      // Não refletir corpos de erro: podem conter informações internas ou pessoais.
      if (response.status === 401) throw new ApiError(confirmacao ? 'codigo' : 'sessao');
      if (response.status === 403) throw new ApiError(RESTRITAS.test(path.split('?')[0]) ? 'restrito' : 'negado');
      if (response.status === 404 && path !== '/eu') throw new ApiError('ausente');
      if (response.status === 503) throw new ApiError('indisponivel');
      if (!response.ok) throw new ApiError('falha');
      if (pdf) {
        if (!/^application\/pdf(?:\s*;|$)/i.test(response.headers.get('content-type') || '')) throw new ApiError('resposta');
        const nome = (response.headers.get('content-disposition') || '').match(/filename="([A-Za-z0-9._-]{1,120})"/)?.[1] || 'relatorio.pdf';
        return { blob: await response.blob(), nome };
      }
      if (!/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type') || '')) throw new ApiError('resposta');
      let result;
      try { result = await response.json(); } catch { throw new ApiError('resposta'); }
      if (!result || typeof result !== 'object') throw new ApiError('resposta');
      return result;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError('rede');
    } finally { clearTimeout(timer); }
  }
  const client = {};
  for (const [name, path] of Object.entries(routes)) client[name] = () => request(path);
  client.entrar = (usuario, senha, codigo) => {
    if (typeof usuario !== 'string' || !usuario.trim() || typeof senha !== 'string' || !senha || typeof codigo !== 'string' || !/^\d{6}$/.test(codigo)) {
      return Promise.reject(new ApiError('entrada'));
    }
    return request('/entrar', { usuario: usuario.trim(), senha, codigo });
  };
  client.sair = () => request('/sair', {});
  // Agenda de um período (datas ISO validadas; nada vindo da tela entra cru na URL).
  client.agenda = (inicio, fim) => (isoDate(inicio) && isoDate(fim)
    ? request(`/agenda?inicio=${inicio}&fim=${fim}`) : Promise.reject(new ApiError('entrada')));
  // Pergunta ao MESMO coordenador do WhatsApp, perfil somente leitura (backend: POST /assistente).
  client.assistente = (pergunta) => (typeof pergunta === 'string' && pergunta.trim().length >= 2
    ? request('/assistente', { pergunta: pergunta.trim().slice(0, 2000), canal: 'app' }) : Promise.reject(new ApiError('entrada')));
  // Consulta de leitura qualquer DA LISTA FECHADA, com parâmetros simples (texto curto ou número). Nada de nome de
  // pessoa na URL: essas consultas vão por POST (ver rotas.js).
  const consulta = (path, params = {}) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v === undefined || v === null || v === '') continue;
      if (!/^[a-z_]{1,20}$/.test(k) || !/^[A-Za-z0-9_-]{1,20}$/.test(String(v))) return null;
      q.set(k, String(v));
    }
    return typeof path === 'string' && /^\/[a-z0-9/_.-]{1,80}$/.test(path) ? `${path}${q.size ? `?${q}` : ''}` : null;
  };
  client.ler = (path, params) => { const p = consulta(path, params); return p ? request(p) : Promise.reject(new ApiError('entrada')); };
  client.pdf = (path, params) => { const p = consulta(path, params); return p && p.split('?')[0].endsWith('.pdf') ? request(p, undefined, { pdf: true }) : Promise.reject(new ApiError('entrada')); };
  // Código de 6 dígitos para liberar os dados 🔒 por alguns minutos. Código errado NÃO derruba a sessão.
  client.confirmar = (codigo) => (typeof codigo === 'string' && /^\d{6}$/.test(codigo)
    ? request('/confirmar', { codigo }, { confirmacao: true }) : Promise.reject(new ApiError('entrada')));
  // Perguntas aos agentes que já existem no Meu Assessor (texto no corpo; não alteram dados).
  const texto = (v, max) => (typeof v === 'string' && v.trim().length >= 3 ? v.trim().slice(0, max) : null);
  client.secretario = (pergunta) => { const p = texto(pergunta, 1000); return p ? request('/secretario', { pergunta: p }) : Promise.reject(new ApiError('entrada')); };
  client.planejador = (pergunta, historico = []) => {
    const p = texto(pergunta, 2000);
    if (!p) return Promise.reject(new ApiError('entrada'));
    // Cabe no limite de 8 KB dos portões: só as 4 últimas falas, cada uma curta.
    const h = (Array.isArray(historico) ? historico : []).slice(-4)
      .map(([quem, fala]) => [quem === 'pastor' ? 'pastor' : 'assessor', String(fala || '').slice(0, 700)]);
    return request('/planejador', { pergunta: p, historico: h });
  };
  // Áudio gravado no app → texto (Whisper do Meu Assessor). O áudio não é guardado; o texto volta para conferir.
  client.transcrever = (audio, formato) => (typeof audio === 'string' && audio.length > 100 && audio.length <= 4600000
    && ['webm', 'mp4', 'm4a', 'ogg', 'wav'].includes(formato) ? request('/transcrever', { audio, formato }, { tempo: 60000 })
    : Promise.reject(new ApiError('entrada')));
  // Comando em dois passos: propor (nada é feito) e confirmar com o token de uso único.
  client.comando = (t) => { const p = texto(t, 1000); return p ? request('/comando', { texto: p }) : Promise.reject(new ApiError('entrada')); };
  client.confirmarComando = (token, resposta = 'sim') => (typeof token === 'string' && /^[A-Za-z0-9_-]{10,64}$/.test(token)
    && ['sim', 'nao'].includes(resposta) ? request('/comando/confirmar', { token, resposta }, { tempo: 60000 })
    : Promise.reject(new ApiError('entrada')));
  client.fidelidadePessoa = (nome, tipo) => {
    const n = typeof nome === 'string' && nome.trim().length >= 2 ? nome.trim().slice(0, 120) : null;
    return n ? request('/fidelidade/pessoa', { nome: n, ...(tipo === 'dizimo' || tipo === 'oferta' ? { tipo } : {}) }) : Promise.reject(new ApiError('entrada'));
  };
  return Object.freeze(client);
}

