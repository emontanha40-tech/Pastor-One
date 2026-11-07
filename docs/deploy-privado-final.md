# Preparação final do deploy privado — sem publicação

## Configuração local corrigida

O nome no Wrangler agora é `pastor-one`, conforme o Worker existente informado
pelo proprietário. Não foi criado ou consultado Worker remoto. Antes de qualquer
publicação, confirmar no painel a conta, o Worker existente e a integração Git.
Nome sozinho não prova identidade da conta e a CLI pode criar Worker se o nome
não existir na conta selecionada. Não executar o deploy para testar essa existência.

`keep_vars: true` preserva variáveis cadastradas no painel quando ausentes do
arquivo. O bloco `vars` vazio de AUTH/Access foi removido: manter entradas vazias
explícitas poderia sobrescrever os valores do painel mesmo com keep_vars.
O painel passa a ser a fonte das variáveis de runtime. Nenhum valor foi lido.
Isso também mantém variáveis antigas: conferir seus nomes e sua necessidade no
painel, sem exclusão automática. As descrições de variáveis vazias e nome antigo
nos relatórios históricos foram substituídas por esta configuração.

`AUTH_SECRET` e `AUTH_GOOGLE_CLIENT_SECRET` não pertencem a vars, frontend, arquivo
de secrets versionado ou variáveis de build. Devem existir exclusivamente como
Secrets protegidos de runtime no Worker. keep_vars trata variáveis comuns; não
é o mecanismo de proteção dos secrets. O deploy normal mantém secrets existentes;
não usar flags de importação/substituição de secrets nesta etapa. Nenhum valor ou
cadastro remoto foi inspecionado ou alterado. Confirmar apenas nomes/tipo no painel
antes de autorizar publicação. Não alegar que estejam cadastrados sem essa conferência.

Autenticação Google e Worker não foram alterados. Permanecem fechados sem
configuração completa. A API continua desconectada. Binding AUTH_RATE_LIMITER
preservado: namespace `73920461`, limite 20 por chave/60s. **Exclusividade do
namespace na conta não verificada**, com risco de compartilhamento de contadores.
Os limites são aproximados por localização Cloudflare, não globais estritos.

workers_dev e preview_urls continuam false. Não há routes ou domínio declarado.
Isto não remove nem comprova ausência de todos os endereços já cadastrados no
painel: revisar os triggers/domínios remotos antes de publicar, sem alterá-los
durante esta preparação. O beta permanece sem URL autorizada para teste no iPhone.

## Workers Builds — configuração futura

Selecionar o Worker EXISTENTE `pastor-one` na conta correta, Settings > Builds,
e sua integração com `emontanha40-tech/pastor-one`. Não iniciar o fluxo de criação
de um novo Worker. Confirmar que o nome exibido e o campo name do Wrangler são
iguais. Confirmar acesso ao commit aprovado no remoto antes de disparar build.

- Root directory: raiz do repositório (`/`). Não usar `cloudflare/` como cwd.
- Branch: main. Preview builds desativados.
- Dependências: lockfile, incluindo devDependencies; Wrangler local 4.158.0.
- Build command:

```sh
npm ci --include=dev && node scripts/package-cloud.mjs && node --test tests/cloud/*.test.mjs tests/api.test.mjs
```

- Deploy command, somente após nova autorização e conferência do Worker existente:

```sh
node node_modules/wrangler/bin/wrangler.js deploy --config cloudflare/wrangler.json
```

O config explícito evita autodetecção. Workers Builds não honra automaticamente
Custom Builds do Wrangler; o empacotamento está explícito no build acima. Não há
script npm build. O pacote fechado contém 25 arquivos de `dist/pastor-one-cloud-pwa`,
com SHA-256; não publicar public/ inteiro. O Worker é empacotado separadamente com
Auth.js Core 0.41.3. ASSETS.run_worker_first continua true para proteger os ativos.
Usar checkout limpo; não restaurar dist/artifacts de builds anteriores como cache.

## Checklist de runtime (sem valores de secrets)

- AUTH_MODE: google-oidc.
- AUTH_ORIGIN: origem HTTPS exata, sem caminho/barra final.
- AUTH_OWNER_EMAIL: proprietário autorizado; e-mail Google precisa estar verificado.
- AUTH_GOOGLE_CLIENT_ID: cliente OAuth web.
- AUTH_SESSION_VERSION: versão não vazia para revogação das sessões.
- AUTH_SECRET: tipo Secret, forte e aleatório, nunca no Git.
- AUTH_GOOGLE_CLIENT_SECRET: tipo Secret, nunca no Git.
- AUTH_RATE_LIMITER: binding, não variável textual; confirmar namespace na conta.
- Callback Google: AUTH_ORIGIN + /auth/callback/google.

Variáveis de build não substituem runtime. Valores Access antigos preservados
não devem ser tomados como escolha automática de Google: confirmar AUTH_MODE.

## Desativar gatilhos durante a homologação (procedimento, não executado)

Para interromper builds e deploys automáticos: Worker existente > Settings >
Builds > Git repository > Disconnect, conforme a interface disponível. Fazer
isso somente após autorização de mudança remota. Revisar/cancelar builds já
enfileirados e verificar se existem outros workflows/hooks com poder de deploy;
não há workflow .github no repositório local nesta revisão.

Trocar deploy por `wrangler versions upload` impede promoção automática, mas ainda
cria versão remota; não equivale a desligar os gatilhos e também exige autorização.
Manter preview builds desativados independentemente de preview_urls=false.

Após eventual publicação autorizada: validar proprietário, conta diferente,
anônimo, sessão expirada, logout, retorno Google/CSP e rate limiter real. No iPhone,
validar instalação e autenticação dentro da PWA; Safari/PWA podem ter cookies
separados. Manifest/ícones continuam privados e o carregamento pelo sistema iOS
não está homologado. Nenhuma promessa de persistência/sincronização pastoral.

Referências oficiais:
- https://developers.cloudflare.com/workers/wrangler/configuration/#source-of-truth
- https://developers.cloudflare.com/workers/configuration/secrets/
- https://developers.cloudflare.com/workers/ci-cd/builds/
- https://developers.cloudflare.com/workers/ci-cd/builds/configuration/
