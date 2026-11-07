# Pastor One Cloud — fase 1 local

Estado: preparação para **testes privados**, sem deploy ou recursos remotos criados.
Não há banco, sincronização, integração operacional ou garantia de produção.

## Estado confirmado antes de qualquer edição

- Raiz física: `/Users/Windows/Documents/Meu assessor/Projetos/Pastor-One`.
- Branch: `main`; sem remoto e índice vazio.
- Commit inicial: `7f72a3e3ff036d69e55e51c2cfa54da79a3d9e03`.
- As 16 entradas pendentes conferiram com o estado autorizado. Não houve divergência.

## Backup anterior à preparação Cloud

Pasta externa nova, sem sobrescrever o backup antigo:
`/Users/Windows/Documents/Meu assessor/Backups-Pastor-One/fase1-cloud-20261106-114809/`.

Arquivo: `Pastor-One-completo-20261106-114809.tar.gz`.
203 arquivos, 16.964.873 bytes, incluindo `.git`, código, documentação, testes,
backups anteriores e artefatos presentes no projeto.

SHA-256 do arquivo compactado:
`a8cb83ab546c70e82d93e8bc567bffb3460e51b9cd4205d0d790219eb82d9ea0`.

O conteúdo de cada arquivo compactado foi conferido contra o manifesto SHA-256 e a
origem, sem extração. O hash do arquivo compactado foi relido e validado. Manifesto,
hash e relatório ficam junto ao backup. Somente `node_modules/` e `.cache/` foram
excluídos, por serem regeneráveis. Nenhum outro projeto foi lido ou copiado.

Esse backup preserva o ponto anterior aos novos arquivos Cloud e ao commit de recuperação.
Ele não deve ser apresentado como backup de um banco pastoral ou do futuro ambiente remoto.

## Commit de recuperação aprovado

Criado após aprovação explícita da lista e autoria pelo proprietário:
`45e478447ecbe8360e6d944faec0d5d118bdffdd`.

Mensagem: `chore: preservar Executive Blue antes da preparação cloud`.
Autoria usada apenas no comando, sem alterar configurações: Eduardo Montanha.

Lista exata dos 16 arquivos incluídos:

```text
playwright.config.mjs
public/conexao/index.html
public/demo/demo.js
public/demo/index.html
public/design-system/icons.js
public/design-system/icons.svg
public/index.html
public/marca.svg
public/studio/index.html
scripts/build-icons.mjs
scripts/visual-qa.mjs
tests/visual/studio.spec.mjs
docs/executive-blue.md
public/demo/pastor-profile.js
public/design-system/executive-blue.css
tests/visual/executive-blue.spec.mjs
```

Revisão manual dos diffs e verificação de nomes, links simbólicos e padrões de
segredos/identificadores sem ocorrências pendentes. Isso não é certificação absoluta de
ausência de segredos. Conteúdo do índice conferido contra os hashes revisados antes
do commit. Nenhum outro arquivo foi preparado ou commitado.

A validação da revisão visual no Safari do iPhone foi confirmada pelo proprietário
na conversa. As observações históricas de pendência em `executive-blue.md` precedem
essa confirmação; ela não valida a futura hospedagem.

## Empacotamento seletivo

Lista única em `cloudflare/package-files.mjs`: 17 arquivos existentes, sem alterações
no seu conteúdo. Inclui `/demo/`, design system, marca, licença e `/conexao/`, que é a
tela preparada de serviço desconectado usada pelos módulos existentes.

Não inclui `public/index.html`, `/studio/`, `/app/`, ferramentas de desenvolvimento,
testes, Git, credenciais, backups ou dados privados. Não copiar `public/` inteiro.

Comandos exclusivamente locais, a partir da raiz física:

```sh
node scripts/package-cloud.mjs
node --test tests/cloud/worker.test.mjs
```

Saída: `dist/pastor-one-cloud/`, ignorada pelo Git. O manifesto é gerado fora do pacote,
em `artifacts/fase1-cloud/package-manifest.json`, também ignorado. A lista e todos os
bytes são conferidos por SHA-256. Links simbólicos são recusados. Se já existir pacote
diferente ou arquivo extra, o comando interrompe sem sobrescrever ou limpar. Nova
versão divergente exige planejar um novo destino ou substituição autorizada.

Não há download ou instalação nesse processo; usa apenas módulos nativos do Node.
Não foi adicionado script de deploy nem automação ao conectar Git.

## Publicação privada preparada, ainda desativada

- `cloudflare/wrangler.json`: Workers Static Assets com binding `ASSETS` e
  `run_worker_first: true` em todas as requisições. Sem fallback que sirva o app para
  caminhos arbitrários; URLs `workers.dev` e de preview desativadas; nenhuma rota pública.
- Sem conta Cloudflare, domínio, namespace, banco, token ou credencial cadastrado no código.
- `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD` e `ACCESS_OWNER_EMAIL` estão vazios. A aplicação
  retorna 503 nessa condição. Não há identidade de teste liberada no runtime.
- `cloudflare/access-policy.plan.json` é um **plano legível**, não um payload da API
  Cloudflare e não instala uma política. Requer confirmação da identidade do proprietário,
  sessão de uma hora, negação padrão e ausência de regras de bypass.
- `cloudflare/worker.mjs`: exige o JWT assinado do Access; confere RS256, emissor,
  audience, expiração, início de validade e e-mail do dono antes de consultar ativos.
  Não confia apenas em cabeçalho com e-mail. Busca somente certificados públicos do
  domínio Cloudflare Access configurado. Falhas de verificação fecham o acesso.
- O Access deverá proteger o Worker inteiro, inclusive domínios, arquivos e endereços
  alternativos. A validação JWT é defesa adicional, não substitui essa configuração.
- Não se usa `ctx.access` para autorizar: a documentação descreve limitações desse
  contexto com o roteador de Static Assets.
- Respostas recebem CSP de arquivos estáticos, `no-store`, proteção contra iframe e
  MIME sniffing. Não se leva a CSP de HMR/nonces de desenvolvimento para a nuvem.
- `/api/` continua em 503, sem proxy; operações fora de GET/HEAD são recusadas.
- Somente arquivos da lista fechada podem ser servidos. `/` retorna para `/demo/`.
  Links antigos para a raiz retornarão ao aplicativo; não será publicado um site
  institucional. Revisar a expectativa do link “Sobre o Pastor One” antes da ativação.
- `.dev.vars*` e `.wrangler/` passam a ser ignorados pelo Git.

## Validações e limitações

- Empacotamento executado: 17 arquivos e SHA-256 conferidos.
- Dez testes de pacote e gateway aprovados, sem rede, sockets, tokens reais ou serviços.
  Testes usam chaves efêmeras e identidades explicitamente sintéticas.
- Sintaxe do Worker e verificação de whitespace do Git aprovadas.
- Fontes da interface preservadas byte a byte no pacote; nenhuma mudança funcional.
- Nenhum servidor local foi iniciado ou exposto nesta fase.
- Wrangler não instalado/executado: a configuração ainda precisa de validação com versão
  fixada da ferramenta. Os testes locais não comprovam execução no runtime Cloudflare.
- JWT depende da disponibilidade dos certificados públicos do Access; falhas negam acesso.
  Cada verificação atualmente consulta os certificados, o que precisa ser medido na nuvem.
- Limites/custos de Workers e Access precisam ser conferidos na conta escolhida antes
  da ativação. Não existe orçamento ilimitado nem compromisso de disponibilidade absoluta.
- Os dados seguem em memória do navegador. Hospedagem não cria persistência ou
  sincronização entre MacBook e iPhone. Nenhum dado pastoral real foi acrescentado.

## Próximas autorizações

1. Revisar e aprovar separadamente o commit dos novos arquivos Cloud (fora do commit
   de recuperação já aprovado). Criar novo backup se for necessário incluir essa fase.
2. Autorizar instalação local de versão fixada do Wrangler e validação do pacote/config,
   sem acesso remoto; não executar `npx` que baixe ferramentas implicitamente.
3. Confirmar conta e identidade do proprietário, orçamento e política Access.
4. Autorizar criação de recursos remotos privados, mantendo rotas desativadas.
5. Autorizar separadamente o deploy e a ativação do endereço HTTPS, após configurar
   Access e conferir todas as URLs. Não conectar automaticamente deploys à branch main.
6. Validar usuário anônimo, identidade diferente, sessão expirada e arquivos diretos;
   conferir MacBook e Safari no iPhone em redes distintas, inclusive com o Mac desligado.
7. Conferir todas as rotas, formulários sintéticos, CSP, atualização, rollback e retorno
   seguro quando o Access estiver indisponível. Só então aceitar o teste privado remoto.

## Fontes técnicas consultadas

- [Workers Static Assets e roteamento](https://developers.cloudflare.com/workers/wrangler/configuration/)
- [Cloudflare Access e limitações do contexto](https://developers.cloudflare.com/workers/configuration/cloudflare-access/)
- [Validação de JWT do Access](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/)

Preparação local não equivale a implantação, privacidade remota comprovada ou produção.

## Atualização local — auditoria para GitHub e beta privado

Verificação em 06/11/2026, exclusivamente no Pastor-One:

- `main` em `07ee0e1f8f6139294c94a2c4120c84837f2c2766`, preservando os dois commits
  anteriores, sem remoto e sem alterações no índice. Nenhum novo commit nesta auditoria.
- Instalação local pendente de commit: Wrangler `4.158.0`, versão exata em package.json
  e lockfile v3. Node `26.13.0` e npm `11.20.0`. As entradas anteriores do lockfile foram
  preservadas; novas dependências usam o registro oficial npm e hashes de integridade.
- Correção pequena: `build.cwd` passou de `..` para `.`, pois a versão instalada do
  Wrangler interpreta esse diretório em relação ao processo iniciado na raiz. O caminho
  anterior fazia o build procurar o script acima do Pastor-One. O empacotador continua
  exigindo execução na raiz física; não executar o Wrangler a partir de outro diretório.
- `wrangler types` e `wrangler types --check`, sem tipos de runtime, executados com
  configuração explícita, HOME de ferramentas isolado e telemetria desativada. O build
  local concluiu e os tipos foram conferidos. Não foi usado comando de deploy, nem
  mesmo em dry-run; não houve login, recurso remoto ou servidor iniciado.
- 23 testes aprovados (dez de Cloud e 13 da API). Pacote de 17 arquivos novamente
  conferido por SHA-256. `git diff --check` e `git fsck --full` sem erros.
- Revisados 77 arquivos rastreados e 75 blobs textuais do histórico; dez blobs binários
  correspondem às referências visuais já revisadas como sintéticas. Sem caminhos
  sensíveis ou links rastreados e sem ocorrências dos padrões de chaves, tokens,
  credenciais em URL e CPF verificados. Não é garantia absoluta de ausência de segredos.
- `.env`, `.dev.vars`, caches, dependências, `.wrangler`, dist, artefatos e backups
  continuam excluídos. Nenhum `.env` ou `.dev.vars` foi aberto.
- A conexão GitHub identificou `emontanha40-tech`; a consulta direta ao repositório
  `emontanha40-tech/pastor-one` retornou 404 e a busca de nome na conta não retornou
  resultados. Isso não comprova inexistência de repositório privado fora das permissões
  da conexão. Não foi criado repositório nem configurado remoto.

Pendências para revisão antes de qualquer envio: package.json, package-lock.json,
cloudflare/wrangler.json, tests/cloud/worker.test.mjs e este relatório. O teste da
configuração agora exige explicitamente o diretório de build corrigido.

Próxima sequência controlada: aprovar os arquivos e um commit local; confirmar a
disponibilidade/permissões do nome GitHub; autorizar, se necessário, criar o repositório
**privado e vazio**, sem README/licença/commit automático; aprovar separadamente o
remoto e o primeiro push. Nenhum workflow de deploy automático deve ser ativado.

Somente depois: confirmar conta/identidade Cloudflare, configurar a política real
Access sem liberar URLs, validar o runtime e autorizar o deploy e ativação HTTPS em
etapa própria. A restrição atual é do preview de um proprietário; não implementa
autorização multiusuário nem isolamento de dados pastorais. Não ampliar a lista de
usuários sem homologar a autorização no backend e o isolamento por proprietário/organização.
