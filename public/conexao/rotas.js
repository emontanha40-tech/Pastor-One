// Lista fechada das rotas do Meu Assessor (/api/v1) que o Pastor One pode usar — FONTE ÚNICA.
// Usada pelo cliente (api.js), pelo Vite (Mac), pelo Worker (Cloudflare) e conferida por teste contra o Caddyfile (AWS).
// Ficam de fora, de propósito: consultas com nome de pessoa na URL (membros/pessoa, fidelidade/pessoa por GET,
// escola-sabatina/pessoa), detalhes de visita, reclassificação e qualquer rota que altere dados fora de /comando.
export const API_GET_FONTE = '^/api/v1/(?:eu|igrejas|igrejas/\\d{1,6}|distrito|fontes|alertas'
  + '|aniversarios/(?:hoje|proximos|mes/\\d{1,2})|agenda|agenda/hoje|visitas|sem-visita|status'
  + '|membros|membros/contagem|lideres|estudos|relatorio-pastoral|catalogo|leituras|boletins/(?:c1s1|bim)|automacoes|custos|ia/orcamento'
  + '|indicadores/[a-z0-9_-]{1,40}(?:/historico)?|escola-sabatina|fidelidade|financas/(?:mes|ontem)'
  + '|nomeacoes/\\d{1,6}(?:/fidelidade)?|comissao-intencional/\\d{1,6}|planejamento/(?:itinerario|anp|departamentais)'
  + '|relatorios/(?:distrito|igreja/\\d{1,6}|nomeacoes/\\d{1,6}|comissao-intencional/\\d{1,6})\\.pdf)$';
export const API_GET = new RegExp(API_GET_FONTE);

// POST: entrar/sair/confirmar o código, PERGUNTAS (texto no corpo, nunca na URL), áudio para transcrever e os
// COMANDOS em dois passos (/comando só propõe; /comando/confirmar executa depois do toque do pastor).
export const API_POST = Object.freeze(['/api/v1/entrar', '/api/v1/sair', '/api/v1/confirmar', '/api/v1/assistente',
  '/api/v1/secretario', '/api/v1/planejador', '/api/v1/fidelidade/pessoa', '/api/v1/transcrever', '/api/v1/comando',
  '/api/v1/comando/confirmar']);
// Tamanho máximo do corpo do POST: 8 KB para texto; o áudio (base64 de até ~3 MB) tem limite próprio.
export const LIMITE_CORPO = 8192;
export const LIMITE_AUDIO = 4600000;
