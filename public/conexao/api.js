// Cliente fechado da API existente. Nunca armazena tokens, senhas ou respostas.
const routes = Object.freeze({ sessao: '/eu', igrejas: '/igrejas', distrito: '/distrito', fontes: '/fontes' });
const messages = Object.freeze({
  sessao: 'Entre novamente para continuar.',
  negado: 'O acesso foi recusado. A configuração de acesso precisa de revisão.',
  indisponivel: 'O Meu Assessor não está disponível neste endereço.',
  rede: 'Não foi possível conectar. Tente novamente.',
  resposta: 'O serviço retornou uma resposta incompatível.',
  entrada: 'Confira os campos de acesso.',
  falha: 'Não foi possível concluir a solicitação.',
});
export class ApiError extends Error {
  constructor(code) { super(messages[code] || messages.falha); this.name = 'ApiError'; this.code = code; }
}
export function createAssessorClient(fetcher = globalThis.fetch, timeoutMs = 10000) {
  async function request(path, body) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetcher(`/api/v1${path}`, {
        method: body === undefined ? 'GET' : 'POST',
        credentials: 'same-origin', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer',
        headers: body === undefined ? { Accept: 'application/json' } : { Accept: 'application/json', 'Content-Type': 'application/json' },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: controller.signal,
      });
      // Não refletir corpos de erro: podem conter informações internas ou pessoais.
      if (response.status === 401) throw new ApiError('sessao');
      if (response.status === 403) throw new ApiError('negado');
      if (response.status === 503) throw new ApiError('indisponivel');
      if (!response.ok) throw new ApiError('falha');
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
  return Object.freeze(client);
}

