# Beta privado integrado — preparação local, sem deploy

## Diagnóstico inicial

Raiz física e Git: `/Users/Windows/Documents/Meu assessor/Projetos/Pastor-One`.
Branch main, HEAD inicial `3642d41084eba202e5d42dadeb7b802f9de45442`, remoto origin
`https://github.com/emontanha40-tech/Pastor-One.git`. Sem fetch/push ou consulta
à conta. Foram preservadas as alterações já existentes em wrangler.json,
worker.test.mjs e docs/deploy-privado-final.md. Nenhum commit foi criado.

O frontend Executive Blue, os 25 ativos PWA, dependências fixadas e a API
desconectada foram preservados. Este relatório complementa e atualiza os
relatórios históricos; nomes antigos e vars vazias não descrevem mais o config local.

## Arquivos pendentes e justificativa

- `cloudflare/wrangler.json`: trabalho anterior preservado; nome pastor-one,
  keep_vars=true, sem vars vazias, URLs desativadas, rate limiter mantido.
- `tests/cloud/worker.test.mjs`: trabalho anterior preservado; contrato do config.
- `docs/deploy-privado-final.md`: preparação anterior preservada.
- `cloudflare/worker.mjs`: CSP permite form-action para a origem exata
  https://accounts.google.com SOMENTE na resposta GET /auth/signin bem-sucedida
  do modo Google. Todas as demais páginas mantêm form-action self. Não permite
  scripts, fetch, frames ou ativos externos. Corrige bloqueio reproduzido em browser.
- `tests/cloud/owner-auth.test.mjs`: confirma essa separação da política CSP.
- `tests/cloud/oauth-flow.test.mjs`: oito ciclos OAuth com provedor totalmente
  simulado, incluindo callback, PKCE, state, nonce, audiência, expiração e dono.
- `tests/visual/oauth-navigation.spec.mjs`: teste positivo e negativo da CSP no
  Chromium com dois servidores exclusivamente loopback. Mapeia a origem Google
  para provedor local para testar redirects sem acessar Google. Não é login real.
- `docs/beta-integrado-predeploy.md`: entrega consolidada, riscos e ações externas.

Nenhuma mudança em owner-auth.mjs, public/, package.json ou package-lock.json
nesta execução. Nenhum segredo operacional foi lido ou inserido.

## Workers Builds — campos exatos para futura aprovação

| Campo | Configuração |
|---|---|
| Worker | EXISTENTE pastor-one, na conta do proprietário |
| Git | emontanha40-tech/Pastor-One, branch main |
| Root directory | raiz do repositório, / |
| Wrangler config | cloudflare/wrangler.json, explícito no comando |
| Entrada | cloudflare/worker.mjs |
| Assets | dist/pastor-one-cloud-pwa, exatamente 25 arquivos |
| Wrangler | 4.158.0 local, lockfile |
| Auth.js | Core 0.41.3, empacotado no Worker, não nos ativos |
| Preview builds | desativados |
| Gatilhos | desconectados/restritos até homologação autorizada |

Build command:

```sh
npm ci --include=dev && node scripts/package-cloud.mjs && node --test tests/cloud/*.test.mjs tests/api.test.mjs
```

O comando exato passou numa cópia limpa isolada em `.cache/integrated-ci-rehearsal`,
sem tocar node_modules principal. Primeiro ensaio offline parou por tarball Vite
ausente no cache; o ensaio subsequente com registry npm oficial passou. Node local
26.13.0. Isso comprova execução macOS local, não execução Linux no Workers Builds.
Revalidar Node e instalação no build remoto antes de ativar promoção automática.

Deploy command FUTURO — NÃO EXECUTADO:

```sh
node node_modules/wrangler/bin/wrangler.js deploy --config cloudflare/wrangler.json
```

Workers Builds não honra automaticamente Custom Builds do JSON: configurar o build
explícito acima. O comando de deploy tem sintaxe/configuração local verificadas;
seu efeito remoto NÃO foi ensaiado, nem mesmo com dry-run. Selecionar Worker existente
e confirmar conta/nome antes: a CLI pode criar um Worker se o nome não existir na
conta selecionada. Não usar deploy como teste de existência nem adicionar --name
para desviar do config. Checkout limpo, sem cache antigo de dist/artifacts.
O pacote recusa sobrescrever arquivos divergentes. Não publicar public/ inteiro.

## Contrato de runtime e secrets

| Nome | Tratamento |
|---|---|
| AUTH_MODE | variável de runtime, google-oidc |
| AUTH_ORIGIN | origem HTTPS exata, sem caminho/barra final |
| AUTH_OWNER_EMAIL | variável protegida por controle da conta; não registrar valor em Git |
| AUTH_GOOGLE_CLIENT_ID | cliente OAuth web cadastrado no ambiente autorizado |
| AUTH_SESSION_VERSION | versão não vazia para revogação de todas as sessões |
| AUTH_SECRET | Secret protegido, forte/aleatório; não em vars ou build |
| AUTH_GOOGLE_CLIENT_SECRET | Secret protegido; ROTACIONAR antes da homologação |
| AUTH_RATE_LIMITER | binding RateLimit; não variável textual |

keep_vars=true e ausência de vars no JSON evitam reintroduzir valores vazios.
A versão instalada do Wrangler preserva plain_text/json com keepVars e secrets
com keepSecrets no caminho normal de publicação; os mechanisms são distintos.
Isso não comprova o cadastro remoto. Não passar --secrets-file nem importar env
real para build. Variáveis de build não substituem runtime. keep_vars pode manter
variáveis antigas: conferir nomes/tipos no painel antes do deploy, sem imprimir valores.

Origem planejada compatível com a validação local:
`https://pastor-one.emontanha40.workers.dev`.
Callback: `https://pastor-one.emontanha40.workers.dev/auth/callback/google`.
O teste OAuth completo usa essa origem como URL sintética, sem conexão real.
**workers_dev=false impede usar essa URL agora**. Será necessária aprovação
separada para habilitá-la e alinhar a configuração versionada; não foi ativada.

**Bloqueio obrigatório:** o Client Secret anterior foi informado como exposto em
captura. Revogar/rotacionar no Google e substituir no Secret de runtime do Worker
antes de homologar. Não reutilizar o exposto, não pedir envio por chat e não testá-lo
como credencial definitiva. Nenhuma credencial foi manipulada nesta execução.

## Rate Limiter e autenticação

Namespace 73920461, 20 chamadas/chave/60s. Compatível com limit({key}) e success.
Chaves compartilhada e por hash de IP contam etapas de login/callback/logout;
limites aproximados por localização, não globais/exatos. A exclusividade na conta
não foi verificada. Conferir bindings de Workers da conta e ausência de namespace
compartilhado inadvertidamente antes da publicação. A configuração não reserva ID.

Preservados: dono com email_verified=true, callback /auth/callback/google, Auth.js,
PKCE/state/nonce, CSRF nos POSTs, origem exata, redirects pós-login locais,
JWE com limite absoluto de 15 minutos e cookies Host/HttpOnly/Secure/SameSite=Lax.
Sem config/limiter funcional, acesso fechado. API 503, allowlist de ativos e
no-store mantidos. Não há sistema paralelo de login nem cache offline.

Logout remove o cookie deste contexto. Uma cópia roubada pode sobreviver até
expiração: AUTH_SESSION_VERSION revoga todas as sessões, não há revogação individual
com banco. Google bloqueado/secret OAuth rotacionado não revoga automaticamente
sessão já emitida. Não autorizar dados pastorais reais neste beta demonstrativo.

## PWA e Safari

Manifest standalone, id /demo/, start_url /demo/#/painel, scope / para incluir
callback. O hash não é enviado ao servidor: sem sessão, /demo/ leva ao login;
após autenticar, /demo/ usa a rota padrão do painel. Ícones 192/512/maskable,
Apple Touch 180 e splash 1320x2868/2868x1320 preservados, assim como safe areas,
rodapé, inputs de 16px e dialogs roláveis. Não desabilita zoom.

Manifest e ícones continuam autenticados: o iOS pode buscá-los sem os cookies
esperados. Instalação/branding precisam de teste físico. Não abriu exceção pública.
Se necessário, revisar separadamente acesso apenas a metadados não sensíveis;
nunca liberar HTML, JS, API ou dados anonimamente para contornar a instalação.
Safari e PWA podem ter cookies separados. Login dentro da PWA precisa ser testado.
Sem service worker/Cache Storage novo; sem promessa de offline ou sincronização.
Capacitor permanece plano futuro, sem instalação de ferramentas nativas.

## Testes e limites da evidência

- 49 testes Node: autenticação, OAuth simulado (oito), API, Worker, rate limiter,
  PWA e correspondência entre pacote e fontes. Testes positivos e negativos.
- Build completo em cópia isolada: npm ci + empacotamento + 49 testes, exit 0.
- Build Worker/Auth.js em memória: sem saída pública ou deploy.
- Empacotamento de 25 arquivos com manifesto SHA-256 conferido.
- Wrangler 4.158.0 types: config aceito; AUTH_RATE_LIMITER: RateLimit.
- CSP com browser real: provedor autorizado permitido e não autorizado bloqueado,
  ambos simulados em loopback. Teste anterior revelou bloqueio form-action self;
  a correção foi delimitada apenas à página de login.
- Suíte funcional Playwright completa (sem comparações de snapshots históricos):
  42 testes aprovados, desktop/mobile, formulários, navegação, isolamento, PWA e CSP.
- git diff --check e git fsck --no-reflogs aprovados. HEAD e histórico preservados.

Não homologados: Cloudflare real/contadores/conta, Google real com secret novo,
cookies e retorno standalone, teclado físico e instalação Safari/iPhone. Testes
unitários e Chromium não substituem esses testes. Não houve consulta à URL planejada.

## Ações remotas agrupadas — exigem autorização separada

1. Confirmar conta e Worker EXISTENTE pastor-one, integração Git e commit remoto.
2. Desligar gatilhos de main antes de push/deploy: no Worker, Settings > Builds >
   Git repository > Disconnect. Revisar jobs enfileirados, previews e outros hooks.
   versions upload também cria recurso remoto; não usar como operação local.
3. Rotacionar o Client Secret exposto no Google; revogar o anterior. Atualizar
   Secret runtime por painel seguro. Conferir nomes/tipos e origem/callback, sem
   copiar segredos para Git, chat, logs ou env de build. Verificar tela de consentimento
   e acesso da conta proprietária ao cliente OAuth.
4. Confirmar namespace na conta, cadastrar/validar contrato de runtime e revisar
   todos os endereços/rotas já existentes no painel. Nenhuma URL nova agora.
5. Submeter alterações locais à revisão; commit e push somente autorizados.
6. Autorizar deploy fechado ao Worker existente; guardar ID da versão/deployment.
7. Autorizar separadamente habilitação da URL planejada com config coerente.
8. Executar homologação Mac/iPhone abaixo. Só então considerar automação de deploy.

## Homologação real e rollback

No Mac e Safari iPhone: anônimo e outro e-mail recusados; proprietário entra;
PKCE/state/nonce/CSRF e CSP sem erro; callback exato; rate limiter efetivo.
Instalar pela Tela de Início em /demo/, conferir ícone/splash/standalone, autenticar
novamente se necessário, navegar Painel/Agenda/Visitas/Mais, retrato/paisagem,
teclado/zoom/safe areas, expiração 15 minutos, logout e fechamento/reabertura.
Testar sessão adulterada/ausente sem acessar dados reais. Offline não deve servir
dados privados persistidos nem alegar sincronização.

Em falha de autenticação: interromper imediatamente gatilhos/jobs; operador
autorizado desabilita workers.dev, previews e quaisquer routes/domínios associados
no painel e confirma recusa em todos os endereços. Não depender só de rollback
de código para remover endereços. Registrar IDs antes da mudança; selecionar
última versão comprovadamente fechada no painel. Se não existir, manter URL
desativada até correção. Não voltar a versão sem autenticação.

Comando futuro de rollback (não executado), somente para versão revisada:

```sh
node node_modules/wrangler/bin/wrangler.js rollback VERSION_ID --config cloudflare/wrangler.json
```

Rollback de código não reverte automaticamente Google OAuth, domínios, dados ou
comprometimento de secrets; revisar configuração e revogar sessões por versão
quando necessário. Não reescrever Git nem desfazer histórico para fazer rollback.

Referências oficiais:
- https://developers.cloudflare.com/workers/wrangler/configuration/
- https://developers.cloudflare.com/workers/ci-cd/builds/
- https://developers.cloudflare.com/workers/ci-cd/builds/configuration/
- https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/
