# Pastor One moderno com dados reais no Mac e no iPhone — plano mínimo (14/11/2026)

Somente leitura: nada foi publicado, religado ou alterado em produção.

## 1. O que foi desligado em 14/11
Só a demonstração **local** `pastorone-demo` (contêineres `pastorone-demo-app_demo-1` e `pastorone-demo-postgres-1`, porta
127.0.0.1:8001, banco `pastorone_demo`, cópia antiga `~/Documents/meu-assessor`). Ela não é usada pelo site da Cloudflare
(o Worker não alcança o Mac). Volume preservado. Volta: `docker start pastorone-demo-postgres-1 pastorone-demo-app_demo-1`.

## 2. Frontend moderno na Cloudflare
`https://pastor-one.emontanha40.workers.dev` está NO AR e protegido: `/`, `/demo/` e `/api/v1/eu` respondem **401** sem login
(conferido só pelo código de status). Nada foi alterado lá.

## 3. Login por e-mail já implementado (`cloudflare/worker.mjs`, `cloudflare/owner-auth.mjs`)
- `AUTH_MODE=google-oidc`: Auth.js + Google; aceita só `AUTH_OWNER_EMAIL` com e-mail verificado; cookies `__Host-pastor-one.*`
  (HttpOnly, Secure, SameSite=Lax), sessão de 15 min, limite de 20 tentativas/60 s.
- Alternativa `cloudflare-access`: valida o JWT do Access (RS256, `aud`, e-mail do dono).
- O Worker só serve telas (GET/HEAD) e responde **503 "API desconectada"** para `/api/*`.

## 4. Telas com dados fictícios
Todas as 8 do visual novo (`public/demo/demo.js`, dados fixos no arquivo, sem rede): painel, início, igrejas, agenda, visitas,
projetos, assessor, integrações. A área `/conexao/` já tem o cliente real (`api.js`, 13/13 testes): `/eu`, `/igrejas`,
`/distrito`, `/fontes`, `/entrar`, `/sair`.

## 5. Como ligar o moderno ao backend v3 (sem mudar o backend)
O backend só aceita a **mesma origem**: cookie `HttpOnly`, `SameSite=Strict`, `path=/api`; sem CORS. Logo:
- O **Worker vira o portão**: depois do login Google do dono, encaminha `/api/v1/*` ao backend; devolve o `Set-Cookie` do
  backend (fica no domínio do Worker). O navegador só fala com o Worker — mesma origem, sem CORS.
- Lista FECHADA de rotas encaminhadas (só leitura + login): `GET` de `/eu`, `/igrejas`, `/igrejas/{id}`, `/distrito`, `/fontes`,
  `/alertas`, `/aniversarios/*`, `/agenda`, `/agenda/hoje`, `/visitas`, `/sem-visita`, `/indicadores/*`, `/status`;
  `POST` só de `/entrar`, `/sair`, `/confirmar`, `/assistente`. Nunca `/webhook`, Evolution, banco ou outras portas.
- Duas camadas, como hoje: e-mail do dono (Google) no Worker **e** senha + código de 6 dígitos do Meu Assessor (sessão de
  até 12 h, 2 h ociosa). Dado restrito segue pedindo o código.
- Telas: o `demo.js` ganha um **modo real** que troca as constantes pelas respostas da API usando o `api.js` existente
  (sem mudar o visual): painel ← `/distrito` + `/alertas` + `/aniversarios/proximos` + `/agenda/hoje`; igrejas ← `/igrejas`;
  agenda ← `/agenda`; visitas ← `/visitas` + `/sem-visita`; assessor ← `/assistente`; integrações ← `/status`.
  Projetos não tem rota no backend: fica oculto no modo real. Ações de escrita da demo (novo evento, agendar visita) ficam
  desligadas no modo real (a API é só leitura).

## 6. Caminho seguro até o iPhone
**Cloudflare Tunnel** (`cloudflared` no Mac, conexão só de saída; nenhuma porta aberta no roteador):
- regra de entrada só para `^/api/v1/` → `http://127.0.0.1:8000`; todo o resto → 404 (sem /webhook, sem Evolution 8080, sem banco);
- o endereço do túnel fica atrás do **Cloudflare Access com token de serviço**; só o Worker tem o token (segredo do Worker);
- o iPhone usa o mesmo `workers.dev` (PWA já pronta) — o celular nunca fala com o túnel diretamente.
Exige um **domínio na Cloudflare** para o endereço do túnel (o `workers.dev` não aceita). Limite: funciona com o Mac ligado e o
Docker no ar (24 h só com a etapa Lightsail).

## 7. Isolamento e acesso exclusivo do dono
Portão por e-mail único (`AUTH_OWNER_EMAIL`) + login do Meu Assessor; o backend continua sendo a única autorização dos dados.
Multiusuário NÃO é liberado (não há isolamento por cliente). `Cache-Control: no-store` em tudo; observabilidade do Worker
desligada (não registra respostas).

## 8. Mudanças necessárias, riscos, custos e volta
| Onde | Mudança | Risco | Volta |
|---|---|---|---|
| Mac | instalar `cloudflared` (programa novo) como serviço de usuário | processo novo com saída para a internet | parar e remover o serviço |
| Cloudflare | criar Tunnel + app Access + token de serviço; segredos no Worker | configuração errada exporia o backend | apagar a rota/túnel; Access nega por padrão |
| Worker | encaminhar a lista fechada de `/api/v1` e devolver cookies; permitir POST só nas 4 rotas | bug de encaminhamento | voltar à versão anterior no painel (rollback de versão) |
| Front (`demo.js`) | modo real com o `api.js` | tela quebrada | modo demo continua por chave |
| Backend v3 | **nenhuma** (opcional depois: `APP_COOKIE_SEGURO=true`) | — | — |
- **Dados em trânsito pela Cloudflare** (operadora): dados de membros passam pela Cloudflare (TLS); não ficam guardados
  (no-store, sem logs). Decisão LGPD do dono.
- **Custos:** Workers, Tunnel e Access (até 50 usuários) no plano gratuito; domínio ~US$ 10/ano se ainda não houver.

## Ordem proposta (cada passo com autorização própria)
1. Modo real do `demo.js` testado localmente contra o backend (Mac, `npm run dev` + backend local), sem publicar.
2. Worker com encaminhamento testado com backend falso (testes `node --test`).
3. Túnel + Access (precisa do domínio) → publicar o Worker → teste no Mac e no iPhone.

---

# WEB-APP-02 (14/11/2026) — feito localmente e o que falta para publicar

## Feito (local, reversível, sem publicar)
- **Demo e real separados:** `/demo/` nunca chama a API; `/pastor/` (mesmo visual, `data-modo="real"`) mostra login do Meu
  Assessor e dados reais; com o backend fora do ar diz "Indisponível agora" (nunca dados fictícios).
- **PWA:** `manifest.webmanifest` agora `id=/pastor/`, `start_url=/pastor/#/painel` (o app instalado é o real); ícones e splash
  inalterados e testados; `/pastor/index.html` passa nas checagens de iPhone (zoom, apple-touch-icon, splash).
- **Worker:** repasse da API **desligado por padrão** (`proxyApi`); liga só com `API_ORIGIN` (https do túnel, nunca workers.dev),
  `API_CLIENT_ID` e `API_CLIENT_SECRET` (token de serviço do Access). Depois do portão Google do dono; lista fechada de leituras +
  `entrar/sair/confirmar/assistente`; POST exige mesma origem (CSRF) e JSON; `entrar` com limite de tentativas; só o cookie
  `pastorone_sessao` vai ao backend e volta `Secure; Path=/api; HttpOnly; SameSite=Strict`; backend fora/redirecionando = 503 sem
  detalhes. `/` vai para `/pastor/` só quando o repasse está configurado.
- Pacote local `dist/pastor-one-cloud-pwa` regerado (27 arquivos, SHA-256 conferido). Pacotes anteriores guardados ao lado.

## Login do dono
Duas camadas, sem conta nova nem perda de histórico: (1) **Google do dono** no Worker (Auth.js, só `AUTH_OWNER_EMAIL`, e-mail
verificado, cookies `__Host-`, CSRF/PKCE/state do Auth.js, limite de tentativas) — **já ativo** no site publicado;
(2) **a mesma conta do Meu Assessor** (senha + código de 6 dígitos; sessão 12 h, 2 h ociosa). Um login "só por e-mail" (sem a
camada 2) exigiria o backend confiar no Worker — mudança de segurança de produção, fora desta autorização.
Recuperação: `docker exec -it meu-assessor-app-1 python -m assessor.api.usuario verificar-recuperacao` (só lê).
Atenção PWA: a sessão Google do Worker dura **15 min** (pede o Google de novo); ampliar é decisão de segurança do dono.

## Configuração mínima da Cloudflare (precisa de autorização específica)
1. **Domínio** na Cloudflare (o túnel não aceita workers.dev). Se não houver: Cloudflare Registrar, ~US$ 10/ano (.com).
2. **Tunnel** `pastor-one-api` + `cloudflared` no Mac (serviço de usuário). Regras: `api.<domínio>` caminho `^/api/v1/` →
   `http://127.0.0.1:8000`; qualquer outro → 404.
3. **Access** em `api.<domínio>`: política *Service Auth* só com o token de serviço `pastor-one-worker` (sem login humano).
4. **Worker** `pastor-one`: segredos `API_ORIGIN=https://api.<domínio>`, `API_CLIENT_ID`, `API_CLIENT_SECRET`; publicar esta versão.
5. Teste: Mac → iPhone (Safari → Compartilhar → Adicionar à Tela de Início).
Custos: Workers, Tunnel e Access (até 50 usuários) no plano gratuito; só o domínio, se não existir.
Rollback: apagar os 3 segredos do Worker (repasse volta a 503 sozinho) e/ou parar o `cloudflared`; versão anterior do Worker no painel.
NÃO VERIFICADO: como o Worker é publicado hoje (Workers Builds pelo Git ou `wrangler deploy`), contas e domínios existentes.
