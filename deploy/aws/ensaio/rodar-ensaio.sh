#!/bin/sh
# Ensaio completo da porta de entrada no Docker do Mac, só com dados fictícios.
# Sobe: Caddy (HTTPS local) + oauth2-proxy + Google falso + backend falso; roda o teste; derruba tudo.
# Não usa nem para nenhum contêiner do Meu Assessor. Portas: 127.0.0.1:18443 e 127.0.0.1:18900.
# Uso (na pasta Pastor-One):  sh deploy/aws/ensaio/rodar-ensaio.sh        (MANTER=1 deixa no ar no fim)
set -eu
cd "$(dirname "$0")/.."
PROJETO=pastor-one-ensaio
COMPOSE="docker compose -p $PROJETO -f compose.gateway.yml -f ensaio/compose.ensaio.yml"   # caminhos relativos (a pasta tem espaço)
export DOMINIO_APP=localhost:18443 ACME_EMAIL=internal GOOGLE_CLIENT_ID=ensaio-cliente

# Segredos descartáveis do ensaio (gerados aqui, nunca mostrados, apagados no fim).
umask 077
mkdir -p ensaio/segredos-ensaio
openssl rand -hex 16 > ensaio/segredos-ensaio/cookie_secret          # 32 caracteres
openssl rand -hex 24 > ensaio/segredos-ensaio/google_client_secret
printf '%s\n' dono@exemplo.invalid > ensaio/segredos-ensaio/emails-autorizados.txt
chmod 644 ensaio/segredos-ensaio/*   # o contêiner do portão roda sem root e precisa ler (pasta descartável)

node empacotar.mjs
$COMPOSE config --quiet
$COMPOSE up -d --wait --wait-timeout 90 2>&1 | tail -n 3 || { $COMPOSE logs --tail 40; exit 1; }

limpar() {
  if [ "${MANTER:-0}" != 1 ]; then $COMPOSE down -v --remove-orphans >/dev/null 2>&1; rm -rf ensaio/segredos-ensaio; fi
}
trap limpar EXIT

# Espera o HTTPS responder.
i=0; until curl -sk -o /dev/null https://localhost:18443/saude; do i=$((i+1)); [ $i -lt 30 ] || { $COMPOSE logs --tail 40; exit 1; }; sleep 1; done

(cd ../.. && node --test --test-concurrency=1 deploy/aws/ensaio/ensaio.e2e.mjs deploy/aws/ensaio/iphone.e2e.mjs deploy/aws/ensaio/secoes.e2e.mjs)
