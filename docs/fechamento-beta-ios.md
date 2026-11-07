# Fechamento local do beta iOS

## Resultado das dez comparações

As vinte imagens (referência antiga e captura atual de cada comparação) foram
inspecionadas individualmente. A identidade anterior era marinho escuro, logo
horizontal, sidebar e barras claras. A atual é o Executive Blue aprovado, com
gradiente harmonizado, símbolo acima do nome e navegação em Mais.

| Comparação | Classificação e tratamento |
|---|---|
| studio desktop | Identidade intencional/referência antiga; regressão real: Pastor/One separados por flex-column. Agrupado wordmark em uma linha. |
| studio mobile | Identidade intencional/referência antiga; mesma marca corrigida. Problema de viewport: full-page chegava a 437px em viewport 390 pela largura intrínseca da tabela. Coluna minmax(0,1fr), tabela continua rolável. |
| ministerio desktop | Referência antiga: sidebar removida, destinos em Mais, cartões claros, header e rodapé marinho. Sem regressão de conteúdo/navegação encontrada. |
| ministerio mobile | Referência antiga: lista simples substituída pela grade Executive Blue e atalhos existentes. Sem cortes de conteúdo encontrados. |
| painel desktop | Referência antiga: título/distrito, logo, cores, atalhos e navegação inferior aprovados. Sem regressão encontrada. |
| painel mobile | Referência antiga: mesmas mudanças aprovadas, cartão com próximo encontro. Barra fixa no meio da captura full-page corresponde ao fundo do viewport original, não ao meio da tela física; navegação testada separadamente. |
| website desktop | Identidade intencional/referência antiga; efeito colateral real: texto de parceria no footer herdava orientação da logo e quebrava linha desnecessariamente. Restaurado fluxo horizontal com wrap. |
| website mobile | Identidade intencional/referência antiga; footer corrigido, sem impor nowrap que provocaria overflow. Sem corte de texto encontrado. |
| acesso desktop | Referência antiga + captura de renderização incompleta: cartão parecia sem texto. DOM confirmou cor escura, opacidade 1 e visibilidade; screenshot final após aria-busy=false mostra texto. Espera explícita adicionada ao teste, sem alterar autenticação ou mascarar cor. |
| acesso mobile | Referência antiga: logo acima do nome, gradiente e cartões com cantos atuais; conteúdo de API desconectada preservado. Sem regressão encontrada. |

Somente as dez referências antigas foram atualizadas, depois das correções. Não
houve mudança de tolerância, ocultação de elementos, remoção de teste ou alteração
do design para reproduzir imagens antigas. Originais preservados em
`artifacts/beta-ios-visual-review/previous-baselines/`. Pacote/manifesto anteriores
também preservados nessa pasta, sem sobrescrever artefatos divergentes.

## Arquivos para revisão do commit

- `public/design-system/executive-blue.css`: wordmark, footer e largura intrínseca.
- `public/studio/index.html`: agrupa Pastor One sob o símbolo no estúdio local.
- `tests/visual/studio.spec.mjs`: espera estado final da tela de acesso.
- `tests/visual/visual-review.spec.mjs`: guarda contra quebra de marca, overflow
  em 320/390/1440, largura PNG e texto do acesso invisível.
- Dez PNGs em `tests/visual/baselines/{desktop,mobile}/`:
  studio.png, ministerio.png, painel.png, website.png e acesso.png.
- `docs/beta-ios-execucao-acelerada.md`: relatório anterior preservado, com o
  resultado histórico das dez falhas, agora resolvidas nesta revisão.
- `docs/fechamento-beta-ios.md`: este relatório único de fechamento.

## Validação e estado

HEAD inicial confirmado `3b70ffe75bb25a995e037565fd5c2b19aa65f178`, branch main,
remoto emontanha40-tech/Pastor-One. Nenhum commit/push/fetch/deploy/merge nesta etapa.
Não foram acessados outros projetos, credenciais ou dados reais.

49 testes Node aprovados (OAuth simulado, segurança, API, Worker, PWA, rate limiter).
56 testes visuais/funcionais finais aprovados contra as referências novas
SEM --update-snapshots, incluindo as dez comparações antes falhas. Build estático:
25 arquivos, iguais às fontes, SHA-256 conferido. Wrangler 4.158.0 types aceitou
config e binding. git diff --check e integridade Git validados antes da preparação
do índice. Este conjunto fica preparado para revisão/commit; commit não autorizado
automaticamente, push condicionado à revisão e aos gatilhos remotos desativados.

Cloudflare inalterado: Worker pastor-one, keep_vars=true, sem vars vazias,
AUTH_RATE_LIMITER=73920461, 20/60; workers_dev=false, preview_urls=false, sem routes.
Auth.js Core 0.41.3, Google OIDC, callback /auth/callback/google, sessões JWE de
15 minutos, cookies seguros e CSP corrigida preservados. API desconectada.
Website e estúdio seguem fora do pacote publicável. Não foi adicionado cache offline.

## Checklist curto para primeiro beta privado

1. **Antes do push:** confirmar conta/Worker EXISTENTE pastor-one e builds/preview
   desativados, sem jobs pendentes. Revisar e autorizar commit deste conjunto e
   depois push de main para origin. Nenhuma dessas ações foi executada.
2. **Credenciais:** rotacionar obrigatoriamente o Client Secret Google exposto;
   cadastrar o novo somente como Secret de runtime. Conferir AUTH_SECRET como
   Secret, nunca em Git/chat/build. Confirmar variáveis AUTH_MODE, AUTH_ORIGIN,
   AUTH_OWNER_EMAIL, AUTH_GOOGLE_CLIENT_ID e AUTH_SESSION_VERSION. Confirmar
   exclusividade do namespace 73920461 na conta; não é limite global estrito.
3. **Workers Builds:** root /, branch main, config cloudflare/wrangler.json.
   Build command:

```sh
npm ci --include=dev && node scripts/package-cloud.mjs && node --test tests/cloud/*.test.mjs tests/api.test.mjs
```

   Deploy command FUTURO, somente com aprovação específica:

```sh
node node_modules/wrangler/bin/wrangler.js deploy --config cloudflare/wrangler.json
```

   Manter Disable builds ativo ao editar; se o editor estiver bloqueado, não
   habilitar temporariamente. Seguir procedimento de consulta/PATCH autorizado em
   docs/beta-ios-execucao-acelerada.md; estado remoto não foi conferido nesta sessão.
4. **Publicação controlada:** autorizar deploy fechado e, separadamente, ativação
   da origem planejada https://pastor-one.emontanha40.workers.dev, com configuração
   versionada coerente. Registrar callback exato dessa origem + /auth/callback/google.
   Hoje a URL continua desativada. Guardar versão fechada para rollback e seguir
   docs/beta-integrado-predeploy.md em caso de falha de autenticação.
5. **Homologação:** proprietário entra; anônimo/outra conta recusados; expiração,
   logout, retorno Google, CSP e rate limit reais conferidos. No Safari do iPhone,
   abrir /demo/, Compartilhar > Adicionar à Tela de Início, abrir pelo ícone e
   autenticar dentro da PWA. Conferir standalone, ícone, splash, teclado, safe
   areas, orientação e encerramento/reabertura. Não presumir cookies compartilhados.

Bloqueios externos: rotação do segredo, namespace/conta/runtime, comandos e gatilhos
remotos, publicação e URL autorizadas, OAuth/Safari/iPhone reais. Manifest/ícones
continuam privados e seu carregamento pelo instalador precisa ser homologado.
Sem persistência/sincronização pastoral. Prontidão local não significa produção
homologada nem aplicativo já instalado no iPhone.
