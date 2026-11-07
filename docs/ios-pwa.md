# Pastor One — preparação iOS e PWA

## Arquitetura preservada

Vite serve `public/` como MPA local, com API desconectada. A aplicação Executive
Blue é `public/demo/index.html`, com rotas hash em `demo.js`, estado sintético em
memória e estilos compartilhados. A área `conexao/` continua sem backend real.
O pacote Cloudflare usa lista fechada, não o build genérico de todo `public/`.
O Worker protege os ativos antes de ASSETS e autentica com Access ou com o modo
Google Auth.js explicitamente configurado. Nenhum fluxo de autenticação foi alterado.

## Preparação local entregue

- Manifest com ID estável `/demo/`, início `/demo/#/painel`, nome Pastor One,
  display standalone e escopo `/`, para permitir o retorno `/auth/callback/google`
  e a área `conexao/` na mesma origem. Escopo não concede permissões de acesso.
- Ícones PNG 192, 512, maskable 512 e Apple Touch 180, com marca existente P+1+cruz,
  fundo opaco Executive Blue e margem na zona segura do ícone maskable.
- Splash Apple portrait 1320×2868 e landscape 2868×1320 para viewport 440×956,
  DPR 3 (alvo iPhone 17 Pro Max). Não impõe orientação. Outros tamanhos usam a
  experiência padrão do sistema; imagens não garantem exibição em toda versão iOS.
- Metadados iOS em demo e conexao, viewport-fit=cover, cores existentes e zoom
  preservado. Safe area superior em standalone; laterais, rodapé e dialogs;
  dialogs roláveis com altura dinâmica e ações de toque de pelo menos 44 px.
- Campos de 16 px também em paisagem/telas baixas. Não usa detecção frágil de
  teclado: altura dinâmica e rolagem do dialog são a base. A redução do viewport
  nos testes aproxima espaço disponível; não simula o teclado real do iOS.

Não há service worker, Cache Storage ou novo armazenamento offline. A CSP mantém
`worker-src 'none'` e o Worker mantém `Cache-Control: no-store`. Dados sensíveis,
respostas autenticadas e tokens não são disponibilizados offline. Instalação na
Tela de Início no iOS não exige service worker. O app requer conexão e sessão
válida; não há promessa de abertura offline ou de persistência da demonstração.

O pacote passa a ter **25 arquivos**, em `dist/pastor-one-cloud-pwa/`. O pacote
anterior `dist/pastor-one-cloud/` foi preservado. A configuração Wrangler aponta
para o novo diretório, mantendo workers_dev e preview_urls false e sem routes.
O empacotador mantém a recusa de sobrescrever um pacote divergente; uma versão
gerada intermediária foi preservada como `dist/pastor-one-cloud-pwa-first-validation/`.
Manifesto SHA-256 atual: `artifacts/pwa/package-manifest.json`.

## Autenticação no iPhone: limites a homologar

O manifest usa `crossorigin=use-credentials`. Todos os recursos PWA continuam
privados no Worker, inclusive manifest e ícones. Não foi aberta exceção pública
para facilitar instalação. O sistema iOS pode buscar metadados/imagens sem os
cookies esperados: testar ícone, splash e instalação no ambiente HTTPS privado
antes de aprovar. Se falhar, revisar separadamente exposição apenas de branding
não sensível; não liberar HTML, JS, API ou dados anonimamente como solução.

Google OAuth permanece Authorization Code via Auth.js, PKCE/state/nonce e callback
HTTPS na mesma origem. Cookies HttpOnly/Secure/SameSite=Lax e expiração absoluta
de 15 minutos permanecem. Safari e app da Tela de Início podem ter armazenamento
e sessões separados: fazer login dentro de cada contexto, sem copiar tokens,
sem passar sessão na URL e sem assumir que login no Safari autentica a PWA.
Homologar ida e retorno Google dentro do app instalado e após expiração.

## Viabilidade Capacitor/Xcode

É viável reutilizar HTML/CSS/JS com Capacitor, mas não basta envolver o site numa
WKWebView: ela não deve executar login Google e não compartilha automaticamente
os cookies de uma sessão do navegador do sistema. O Worker/Auth.js roda no
servidor, não dentro do pacote nativo; sua sessão atual não autentica por si só
uma origem `capacitor://localhost`.

Plano futuro, sem implementação nesta etapa:
1. Escolher versão estável e plugins compatíveis. Capacitor 8 requer Node >=22 e
   Xcode >=26, macOS e Command Line Tools. Avaliar Swift Package Manager, assinatura,
   Bundle ID e distribuição privada. Revalidar requisitos no início da fase nativa.
2. Preparar saída web específica para Capacitor e ponto de entrada raiz, sem
   empacotar frontend interno, segredos ou o Worker como cliente. Não usar
   `server.url` como substituto de arquitetura de produção.
3. Usar SDK Google Sign-In iOS ou fluxo de sistema com ASWebAuthenticationSession
   e biblioteca consolidada compatível, Code+PKCE, state e nonce. Google proíbe
   autorização em WebView controlada pelo app. Manter client secret no servidor.
4. Projetar retorno via Universal Link verificado ou mecanismo aprovado pelo SDK,
   associado ao app e à transação. Não reutilizar callback web como retorno nativo
   sem desenho de segurança. Não transportar tokens persistentes em deep links.
5. Validar identidade no servidor e definir sessão nativa separada, revogação e
   isolamento futuro por usuário/tenant. Credenciais nativas, se necessárias,
   devem usar Keychain por integração consolidada; nunca localStorage ou config.
   Exige nova revisão de segurança antes de alterar a autenticação existente.

Não foram instalados Capacitor, plugins, Xcode ou dependências nativas, nem criados
projeto iOS, Bundle ID, associação de domínio ou recursos remotos.

## Validação e instalação futura

Testes locais:
- `node --test tests/cloud/*.test.mjs tests/api.test.mjs`
- QA Playwright de `tests/visual/pwa.spec.mjs` e `executive-blue.spec.mjs` nos
  projetos desktop/mobile, com Vite em loopback, sem serviços externos.
- `node scripts/package-cloud.mjs`: 25 arquivos e conferência SHA-256.
- `scripts/build-pwa-assets.mjs`: rasterização local reproduzível com o Chromium
  já existente no projeto, sem chamadas externas.

Não houve teste em Safari real, simulador Xcode ou WebKit nesta etapa. Chromium
não comprova safe areas físicas, teclado, splash, cookies ou retorno OAuth iOS.

Após autorização para configurar OAuth e publicar beta HTTPS protegido:
1. Abrir a URL definitiva no Safari, autenticar o proprietário e acessar `/demo/`.
2. Compartilhar → Adicionar à Tela de Início → Abrir como App (se exibido).
3. Abrir pelo ícone, autenticar novamente se solicitado e conferir nome, ícone,
   splash, retorno Google, expiração, logout e recusa de outra conta.
4. Conferir Painel, Agenda, Visitas e Mais, retrato/paisagem, Dynamic Island,
   indicador inferior, teclado, dialogs e zoom/texto ampliado.
5. Sem rede, confirmar ausência de dados privados acessíveis via cache e ausência
   de falsa sincronização. Revalidar depois de fechar e abrir o aplicativo.

Resultado desta execução: **40 testes Node e 12 testes Playwright passaram**;
`git diff --check` sem erros. PNGs de ícone e splash inspecionados visualmente.

## Arquivos desta etapa

Modificados:
- `cloudflare/package-files.mjs`
- `cloudflare/wrangler.json`
- `public/demo/index.html`
- `public/conexao/index.html`
- `scripts/package-cloud.mjs`
- `tests/cloud/owner-auth.test.mjs`
- `tests/cloud/worker.test.mjs`

Novos:
- `docs/ios-pwa.md`
- `scripts/build-pwa-assets.mjs`
- `tests/cloud/pwa.test.mjs`
- `tests/visual/pwa.spec.mjs`
- `public/pwa/manifest.webmanifest`
- `public/pwa/ios.css`
- `public/pwa/apple-touch-icon.png`
- `public/pwa/icon-192.png`
- `public/pwa/icon-512.png`
- `public/pwa/icon-maskable-512.png`
- `public/pwa/splash-1320x2868.png`
- `public/pwa/splash-2868x1320.png`

Preparação local, sem commit ou publicação. Não pronta para produção.

## Referências oficiais

- https://webkit.org/blog/17333/webkit-features-in-safari-26-0/
- https://developer.apple.com/videos/play/wwdc2023/10120/
- https://capacitorjs.com/docs/getting-started/environment-setup
- https://developer.apple.com/documentation/authenticationservices/aswebauthenticationsession
- https://developers.google.com/identity/protocols/oauth2/policies
