# Fase 2 — estrutura local de autenticação privada

## Diagnóstico e arquitetura

O Worker anterior verifica JWT do Cloudflare Access antes de servir a lista fechada
de 17 arquivos estáticos. Não há banco pastoral nem sincronização entre aparelhos.
O modo anterior foi preservado. A API Meu Assessor continua desconectada (503).

A alternativa preparada é Google OpenID Connect com **Auth.js Core 0.41.3**, fixado
no lockfile. A biblioteca executa OAuth, PKCE, state, nonce, validação do provedor,
CSRF e criptografia da sessão. O aplicativo não recebe a senha Google. Não exige
Cloudflare Zero Trust para autenticar. Não foram criadas contas ou credenciais.
O custo de hospedagem permanece sujeito às cotas do Workers; não há contratação
ou dependência de um serviço de autenticação pago nesta preparação.

Access permanece uma alternativa consolidada quando disponível. Um serviço de
identidade com banco e gestão de usuários acrescentaria recursos desnecessários
ao beta de um proprietário; sua avaliação pertence à futura fase multiusuário.

## Política implementada

- `AUTH_MODE=google-oidc` deve ser escolhido explicitamente; configuração ausente,
  modo desconhecido, origem diferente ou limitador indisponível bloqueiam acesso.
- Somente perfil Google com e-mail verificado, endereço igual ao proprietário
  configurado e identificador `sub` pode iniciar sessão.
- Sessão JWE criptografada, duração absoluta de 15 minutos. Nenhum token de acesso,
  refresh token ou ID token do Google é persistido na sessão.
- Cookies `__Host-`, sem Domain, Path=/, HttpOnly, Secure, SameSite=Lax.
  Sem localStorage de credenciais. Origem HTTPS exata e CSRF em operações POST.
- Rotas privadas e ativos são protegidos no Worker, antes do binding ASSETS.
  API, arquivos internos, estúdio e interface original não entram no pacote.
- Login/callback/logout exigem rate limiter real e IP fornecido pela Cloudflare;
  falhas recusam acesso. Chaves global e por hash de IP; nenhuma contagem em memória.
- Respostas sem cache, sem incorporação por terceiros e com CSP restritiva.
  Erros OAuth não registram perfis, cookies, códigos ou tokens.

O rate limiter nativo é aproximado e local ao ponto de presença: não representa
um teto global estrito. Antes de ativar, configurar o binding `AUTH_RATE_LIMITER`
com período de 60 segundos e limite inicial de 20 chamadas por chave, revisar
limites e testar comportamento. Nenhum binding remoto foi criado.

Sessões sem banco não têm revogação individual imediata: logout apaga o cookie
do navegador, mas uma cópia roubada vale até expirar. Alterar `AUTH_SESSION_VERSION`
revoga todas as sessões; rotacionar o segredo também. O bloqueio de conta Google
não revoga automaticamente uma sessão já emitida. Não usar este beta para dados
pastorais reais. A futura arquitetura deve autorizar dados por usuário/tenant no
servidor; a allowlist atual não substitui esse isolamento.

## Configuração futura — exige autorização

1. Aprovar esta revisão local; nenhum commit foi criado nesta fase.
2. Definir conta Google proprietária, origem HTTPS e aplicação OAuth Google,
   com callback exato `https://ORIGEM-AUTORIZADA/auth/callback/google`.
3. Preencher somente no ambiente autorizado `AUTH_MODE`, `AUTH_ORIGIN`,
   `AUTH_OWNER_EMAIL`, `AUTH_GOOGLE_CLIENT_ID`, `AUTH_SESSION_VERSION`.
   Criar `AUTH_SECRET` aleatório forte e `AUTH_GOOGLE_CLIENT_SECRET` como secrets
   do Worker, nunca em vars públicas, frontend ou Git. Nenhum segredo foi gerado.
4. Configurar o binding de rate limit e validar no runtime Workers, sem habilitar
   URLs antes de revisar a proteção. `workers_dev=false`, `preview_urls=false`
   e ausência de routes continuam preservados. Variáveis versionadas vazias.
5. Somente após autorização de publicação, homologar OAuth real e cookies no
   Safari do iPhone e no Mac: proprietário, outra conta, logout, retorno OAuth,
   expiração, limites, CSRF, redirects e CSP. Não relaxar CSP para resolver falhas
   sem revisão. Garantir que todo endereço alternativo também passe pelo Worker.

## Validação e limites

`node --test tests/cloud/owner-auth.test.mjs tests/cloud/worker.test.mjs tests/api.test.mjs`
executa testes com identidades e chaves sintéticas públicas, sem Google ou conta
Cloudflare. Cobrem autorização, expiração, falsificação, revogação por versão,
CSRF, logout, cookies, limites, origem e allowlist. Não homologam o fluxo real
Google, entrega de cookies no Safari nem binding de rate limit em produção.

`node scripts/package-cloud.mjs` confere os 17 arquivos com SHA-256. O frontend
Executive Blue não foi alterado. Os dados demonstrativos continuam locais e não
se tornam sincronizados por hospedar a interface.

Referências oficiais consultadas:
- [Auth.js Core](https://authjs.dev/reference/core)
- [Provedor Google](https://authjs.dev/getting-started/providers/google)
- [Estratégias de sessão](https://authjs.dev/concepts/session-strategies)
- [Rate limiting Workers](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)

Este é um ambiente privado de testes em preparação, não pronto para produção.
