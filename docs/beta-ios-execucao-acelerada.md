# Execução acelerada — recuperação npm e validação integral

## Escopo e diagnóstico

Pastor-One, raiz física/Git confirmada, main, HEAD
`3b70ffe75bb25a995e037565fd5c2b19aa65f178`. Estado inicialmente limpo.
Não houve alteração de frontend, autenticação, config Wrangler, dependências
versionadas ou outros projetos. Apenas este relatório foi acrescentado.

O npm ci anterior falhou com ENOTFOUND e deixou node_modules incompleto
(Wrangler ausente). No sandbox, a consulta DNS ao registry falhou. Com autorização
específica de rede, o DNS retornou respostas. Python urllib encontrou falha da
cadeia CA do seu próprio ambiente; isso não demonstrou indisponibilidade do registry.
A instalação npm foi recuperada com TLS verificado usando certificados do sistema
via NODE_OPTIONS=--use-system-ca, registry oficial, HOME/cache dentro de .cache do
projeto e configs npm isoladas. Sem proxy declarado no ambiente inspecionado,
sem .npmrc local, sem leitura de configurações globais ou credenciais. Não foi
desabilitado TLS nem alterada rede/CA/proxy global.

`npm ci --include=dev` terminou com exit 0, 60 pacotes instalados pelo lockfile.
O npm alertou sobre scripts de instalação não aprovados de esbuild/fsevents/workerd.
Não foram aprovados scripts ou contornadas essas restrições. Build esbuild e
Wrangler types funcionaram com os binários instalados. Isso não é homologação
do runtime na borda; nenhum servidor Cloudflare real foi iniciado.

## Resultados desta execução

| Validação | Resultado |
|---|---|
| Instalação pelo lockfile | aprovada após autorização de rede |
| Node: auth/OAuth simulado/API/Worker/PWA/rate limiter | 49 aprovados |
| Playwright completo | 52 executados: 42 aprovados, 10 falhas visuais |
| Build Worker/Auth.js | aprovado, em memória, 275274 bytes |
| Pacote PWA | 25 arquivos, iguais às fontes, SHA-256 conferido |
| Wrangler 4.158.0 types | aprovado; ASSETS e AUTH_RATE_LIMITER: RateLimit |
| git diff --check e git fsck --no-reflogs | aprovados |

As dez falhas são os snapshots de studio/ministerio/painel/website/acesso em desktop
e mobile, em tests/visual/studio.spec.mjs. Imagens actual/expected/diff estão em
`artifacts/test-results/studio-visual-*/`. No painel mobile, a referência histórica
mostra Visão geral do distrito, sem a marca no cabeçalho e com barra inferior clara;
a captura atual mostra o Executive Blue aprovado, logo, Distrito Cornélio Procópio
e navegação marinho. Outras referências também diferem em marca, texto e fundo.
Não foram atualizadas baselines, aumentadas tolerâncias ou removidos testes.
A revisão visual das dez referências permanece pendente; não registrar suíte
integral como aprovada. As 42 verificações funcionais passaram, incluindo PWA,
formulários, overflow, toque, isolamento e CSP positiva/negativa com provedor local.

## OAuth, runtime e iPhone

Callback preservado: /auth/callback/google. Origem planejada:
`https://pastor-one.emontanha40.workers.dev`, callback correspondente nessa origem.
Compatível com a validação local, mas workers_dev=false impede seu uso agora.
Nenhuma consulta foi feita a essa URL. Cliente Google real e cadastro de callback
não foram lidos nem validados nesta execução.

Preservados e testados com fixtures sintéticas: proprietário exato/email_verified,
JWE 15 minutos, cookies HttpOnly/Secure/SameSite=Lax, CSRF/state/nonce/PKCE,
origem, expiração, revogação por AUTH_SESSION_VERSION, logout e CSP de login com
accounts.google.com somente como form-action. Logout não invalida cópia roubada
de sessão até expiração ou troca da versão. **Client Secret anteriormente exposto
deve ser revogado/rotacionado antes da homologação; não reutilizá-lo.**

Runtime obrigatório: AUTH_MODE, AUTH_ORIGIN, AUTH_OWNER_EMAIL,
AUTH_GOOGLE_CLIENT_ID, AUTH_SESSION_VERSION; AUTH_SECRET e
AUTH_GOOGLE_CLIENT_SECRET exclusivamente Secrets protegidos de runtime.
Nenhum valor real foi lido. keep_vars=true, sem vars vazias no JSON; rate limiter
73920461/20/60 preservado. Exclusividade do namespace na conta não comprovada.
Não confundir limite aproximado por localização com teto global exato.

Manifest, ícones, splash, standalone, /demo/#/painel, safe areas e CSS preservados.
O hash não chega ao servidor: /demo/ sem sessão leva ao login. API desconectada;
sem service worker/novo cache offline ou sincronização. Manifest/ícones exigem
sessão, portanto o carregamento pelo instalador iOS ainda pode precisar de revisão.
Safari e app instalado podem ter cookies distintos. Não houve teste em Safari,
iPhone físico ou Google real. Capacitor continua apenas proposta futura.

## Workers Builds com Disable builds — procedimento posterior único

Não há conector Cloudflare disponível. A tentativa de inventário de navegador
retornou host de acesso indisponível. Nenhuma conta remota foi consultada e não
é possível afirmar como o painel autenticado apresenta os campos desativados.

1. Operador autorizado seleciona o Worker EXISTENTE pastor-one na conta correta.
   Não criar outro Worker, não clicar Enable/Retry/Deploy, não fazer push.
2. Conferir Disable builds ativo, preview builds desativados e ausência de jobs
   já em andamento/enfileirados. Manter esses estados durante toda a edição.
3. Settings > Builds > Build configuration > Edit: se habilitado, preencher os
   campos abaixo, salvar somente configuração e conferir o estado desativado.
   A documentação diz que configurações salvas valem para o próximo build; não
   garante disponibilidade do editor com Disable builds em toda integração.
4. Se Edit estiver bloqueado, NÃO reativar temporariamente. Sob autorização
   específica, consultar a configuração existente pela API GET
   `/accounts/{account_id}/builds/workers/{worker_tag}`, sem imprimir secrets ou
   environment_variables. Identificar Worker tag e modelo da integração atual.
5. A API documenta PATCH nesse mesmo endpoint com apenas os campos a mudar.
   Payload pretendido, não executado:

```json
{
  "production_settings": {
    "root_directory": "/",
    "build_command": "npm ci --include=dev && node scripts/package-cloud.mjs && node --test tests/cloud/*.test.mjs tests/api.test.mjs",
    "deploy_command": "node node_modules/wrangler/bin/wrangler.js deploy --config cloudflare/wrangler.json"
  }
}
```

6. Executar PATCH somente após confirmar no modelo efetivo da conta que omitir
   os controles mantém Disable builds, sem reconectar/criar trigger. A documentação
   pública consultada não comprova essa garantia para a integração do proprietário;
   sem confirmação, manter a edição pendente, não inventar campo enabled=false.
7. Conferir read-back dos três campos, Worker tag, branch main e builds ainda
   desativados, sem disparar build de teste. Credenciais somente pelo canal seguro
   da conta, nunca por chat, shell com token literal, frontend ou relatório.

Campos: Worker pastor-one, Git emontanha40-tech/Pastor-One, main, root /,
config cloudflare/wrangler.json, entrada cloudflare/worker.mjs, ativos
dist/pastor-one-cloud-pwa. Workers Builds não honra automaticamente Custom Builds:
manter empacotamento explícito no comando. Não publicar public/ inteiro.
Previews e versões upload também criam recursos remotos; não usar como fallback
supostamente local. Não alterar conta ou gatilhos nesta preparação.

## Bloqueios finais e sequência de homologação

1. Revisar referências visuais antigas, sem aceitar automaticamente novas imagens.
2. Rotacionar obrigatoriamente o Client Secret exposto e atualizar Secret protegido.
3. Confirmar Worker/conta, runtime, exclusividade do namespace e comandos remotos,
   mantendo builds desativados. Não houve comprovação de configuração remota.
4. Após revisão, autorizar separadamente commit/push, deploy fechado e, depois,
   habilitação da URL planejada com configuração coerente. URLs continuam false.
5. Testar anônimo/outra conta/proprietário, retorno Google, limites reais e CSP.
6. No iPhone: instalar pela Tela de Início, autenticar dentro da PWA, conferir ícone,
   splash, teclado, safe areas, orientação, expiração e logout. Não usar dados reais.

Rollback e fechamento de emergência: seguir docs/beta-integrado-predeploy.md,
parar gatilhos/jobs e desabilitar todos os endereços associados antes de selecionar
versão comprovadamente fechada. Nenhum rollback remoto foi executado.

Referências oficiais:
- https://developers.cloudflare.com/workers/ci-cd/builds/configuration/
- https://developers.cloudflare.com/workers/ci-cd/builds/api-reference/
