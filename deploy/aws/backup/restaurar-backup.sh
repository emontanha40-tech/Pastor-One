#!/bin/sh
# Restaura um backup cifrado num banco NOVO (nunca sobrescreve o banco em uso).
# Roda dentro do contêiner de backup, com a CHAVE PRIVADA montada só durante a restauração.
#   uso: restaurar-backup.sh <arquivo.tar.age> <sufixo>     → cria bancos "<banco>_<sufixo>" e /restaurado/<volume>
set -eu
umask 077
arquivo=$1; sufixo=$2
CHAVE_PRIVADA=${CHAVE_PRIVADA:-/run/segredos-restauracao/backup_age.key}
case "$sufixo" in *[!a-z0-9_]*|"") echo "Sufixo inválido (use a-z, 0-9, _)" >&2; exit 2;; esac
[ -s "$CHAVE_PRIVADA" ] || { echo "Chave privada de restauração ausente" >&2; exit 2; }
( cd "$(dirname "$arquivo")" && sha256sum -c "$(basename "$arquivo").sha256" ) || { echo "Arquivo corrompido (SHA-256)" >&2; exit 1; }

etapa=$(mktemp -d /tmp/restaura.XXXXXXXX)
trap 'rm -rf -- "$etapa"' EXIT
cp "$PGPASSFILE" "$etapa/.pgpass"; chmod 600 "$etapa/.pgpass"; export PGPASSFILE="$etapa/.pgpass"
age -d -i "$CHAVE_PRIVADA" "$arquivo" | tar -C "$etapa" -xf -
( cd "$etapa" && sha256sum -c CONTEUDO.sha256 >/dev/null ) || { echo "Conteúdo não confere" >&2; exit 1; }

for dump in "$etapa"/*.dump; do
  banco=$(basename "$dump" .dump); novo="${banco}_${sufixo}"
  psql -h "${PGHOST:-postgres}" -U "${PGUSER:-assessor}" -d postgres -v ON_ERROR_STOP=1 -qc "CREATE DATABASE \"$novo\""
  pg_restore -h "${PGHOST:-postgres}" -U "${PGUSER:-assessor}" -d "$novo" --no-owner --exit-on-error "$dump"
  echo "Banco restaurado: $novo"
done
for t in "$etapa"/volume-*.tar; do
  [ -f "$t" ] || continue
  nome=$(basename "$t" .tar); nome=${nome#volume-}
  mkdir -p "/restaurado/$nome"; tar -C "/restaurado/$nome" -xf "$t"
  echo "Volume restaurado: /restaurado/$nome"
done
