// Backend FALSO do ensaio: imita só as rotas /api/v1 do Meu Assessor com dados SINTÉTICOS.
// Também responde /webhook e uma rota fora da lista, para provar que o Caddy as bloqueia.
import http from 'node:http';

const COOKIE = 'pastorone_sessao=sessao-sintetica';
const hoje = new Date().toISOString().slice(0, 10);
const dados = {
  '/api/v1/eu': { usuario: 'dono-teste', demo: false, restrito_liberado: false },
  '/api/v1/distrito': { igrejas: [{ id: 1, nome: 'Igreja Sintética Norte', membros: 120, no_c1s1: true, c1s1_pontos: 71 },
    { id: 2, nome: 'Igreja Sintética Sul', membros: 80, no_c1s1: false }] },
  '/api/v1/igrejas': { igrejas: [{ id: 1, nome: 'Igreja Sintética Norte' }, { id: 2, nome: 'Igreja Sintética Sul' }] },
  '/api/v1/aniversarios/proximos': { hoje, aniversariantes: [{ nome: 'Pessoa Sintética', igreja: 'Igreja Sintética Norte', data: hoje, idade: 30 }] },
  '/api/v1/sem-visita': { pessoas: [{ nome: 'Membro Sintético', igreja: 'Igreja Sintética Sul', ultima: null }], ha_visitas: true },
  '/api/v1/visitas': { total: 3, por_igreja: [{ igreja: 'Igreja Sintética Norte', total: 3 }], visitas: [] },
  '/api/v1/agenda': { agenda: { dias: [{ data: hoje, eventos: [{ titulo: 'Culto sintético', inicio: `${hoje}T19:30:00-03:00`, fim: '', dia_inteiro: false, calendario: 'Igreja' }] }] } },
  '/api/v1/alertas': { alertas: [], tipos: [] },
  '/api/v1/fontes': { fontes: [] },
  '/api/v1/status': { ok: true },
};
const vistos = [];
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
        return enviar(200, { ok: true }, { 'Set-Cookie': `${COOKIE}; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=3600` });
      }
      enviar(401, { detail: 'não confere' });
    });
    return;
  }
  if (!(req.headers.cookie || '').includes(COOKIE)) return enviar(401, { detail: 'sem sessão' });
  if (req.method === 'POST' && url.pathname === '/api/v1/sair') return enviar(200, { ok: true }, { 'Set-Cookie': 'pastorone_sessao=; Path=/api; Max-Age=0' });
  if (req.method === 'POST' && url.pathname === '/api/v1/assistente') return enviar(200, { resposta: 'Resposta sintética do assessor.', disponivel: true });
  if (dados[url.pathname]) return enviar(200, dados[url.pathname]);
  enviar(404, { detail: 'não encontrado' });
}).listen(8000, '0.0.0.0', () => console.log('backend-falso pronto na porta 8000'));
