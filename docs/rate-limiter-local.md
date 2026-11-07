# Rate limiter — preparação local

Binding local autorizado: `AUTH_RATE_LIMITER`, namespace string `73920461`,
limite 20 chamadas por chave por período de 60 segundos. Compatível com
`env.AUTH_RATE_LIMITER.limit({key})` e o retorno `{success}` usado no Worker.
O namespace não está duplicado nas configurações locais encontradas dentro do
Pastor-One. Outros projetos não foram acessados. **A exclusividade na conta
Cloudflare ainda não foi confirmada.** Não houve consulta ou alteração remota.
Se outro binding da conta usar o mesmo namespace e chave, pode compartilhar
contadores. Confirmar antes de publicar; a configuração local não reserva o ID.

As chaves compartilhada e por hash de IP contam etapas de login, callback e
logout, não logins completos. Os limites são aproximados e por localização
Cloudflare, não um teto global estrito. `Retry-After: 60` é compatível com o
período configurado. Sem binding funcional ou configuração OAuth completa,
o fluxo continua fechado. Nenhuma credencial foi criada ou alterada.

## GitHub e Workers Builds — revisão sem ativação

Não há workflow `.github` no repositório. A eventual integração do painel
Cloudflare com GitHub não foi consultada e não está homologada.

- Usar a raiz do repositório como diretório de build, pois o empacotador exige
  esse cwd. Instalar com lockfile (`npm ci`), incluindo dependências de
  desenvolvimento: Wrangler está fixado em 4.158.0. Não usar instalação global
  nem baixar outra versão implicitamente.
- Configuração está em `cloudflare/wrangler.json`, não na raiz. Uma futura
  publicação deve indicar explicitamente `--config cloudflare/wrangler.json`.
  Não usar autodetecção nem publicar `public/` ou `dist/` inteiros como Pages.
- Workers Builds documenta que não honra Custom Builds do Wrangler. Configurar
  explicitamente `node scripts/package-cloud.mjs` como build no painel; não
  depender apenas do campo `build.command` do JSON. Não há script npm `build`.
- Usar o diretório de ativos `dist/pastor-one-cloud-pwa` e o Worker existente,
  mantendo `run_worker_first: true`. O build recusa pacote/manifesto divergente:
  em CI usar checkout limpo e não restaurar `dist/` ou `artifacts/` antigos como
  cache. Não adicionar limpeza destrutiva para contornar a recusa.
- O nome do Worker remoto deve coincidir com `pastor-one-private-test`.
  Não ativar branches de preview ou trocar a configuração por uma gerada.
- Variáveis OAuth/Access versionadas estão vazias. Uma publicação automática
  pode aplicar esses valores vazios; revisar a origem efetiva das variáveis de
  runtime antes da ativação. Variáveis de build não substituem secrets de runtime.
  Não preencher segredos no JSON, GitHub ou frontend para contornar isso.
- `workers_dev=false`, `preview_urls=false` e ausência de routes permanecem.
  O beta não ganha URL acessível com esta alteração. Nenhum deploy foi executado.

## Verificação local

- `node --test tests/cloud/*.test.mjs tests/api.test.mjs`
- `node scripts/package-cloud.mjs`
- Wrangler local: `types .cache/rate-limiter-validation.d.ts --config cloudflare/wrangler.json --include-runtime=false`
- `git diff --check`

Os testes de autenticação usam bindings sintéticos. A geração de tipos valida a
configuração local, mas não comprova contagem real, reserva/exclusividade do
namespace nem funcionamento na borda Cloudflare. Homologação remota segue pendente.

Referências oficiais:
- https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/
- https://developers.cloudflare.com/workers/ci-cd/builds/configuration/
