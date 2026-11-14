#!/bin/sh
# Backup cifrado do Meu Assessor (bancos + volumes) — roda DENTRO do contêiner de backup (compose.backup.yml).
# Gera um único arquivo  pastor-one-<data>.tar.age  + .sha256 em /saida.
# Cifra com a CHAVE PÚBLICA (age): o servidor consegue fechar, mas NÃO consegue abrir o backup.
# A chave privada fica fora do servidor (Mac + cópia offline). Nenhuma senha em argumentos ou na tela.
set -eu
umask 077
BANCOS=${BANCOS:-"assessor evolution"}
CHAVE_PUBLICA=${CHAVE_PUBLICA:-/run/segredos/backup_age.pub}
[ -s "$CHAVE_PUBLICA" ] || { echo "Chave pública do backup ausente" >&2; exit 2; }
[ -n "${PGPASSFILE:-}" ] && [ -s "$PGPASSFILE" ] || { echo "Autenticação do banco ausente (PGPASSFILE)" >&2; exit 2; }
[ -d /saida ] && [ ! -L /saida ] || { echo "Destino /saida inválido" >&2; exit 2; }

# libpq exige o arquivo de senha com permissão 600: copia para a área temporária privada.
etapa=$(mktemp -d /tmp/backup.XXXXXXXX)
trap 'rm -rf -- "$etapa"' EXIT
cp "$PGPASSFILE" "$etapa/.pgpass"; chmod 600 "$etapa/.pgpass"; export PGPASSFILE="$etapa/.pgpass"
mkdir "$etapa/conjunto"

for banco in $BANCOS; do
  pg_dump -h "${PGHOST:-postgres}" -U "${PGUSER:-assessor}" -d "$banco" --format=custom --no-owner \
    --file="$etapa/conjunto/$banco.dump" || { echo "Falha no dump de $banco; nada publicado" >&2; exit 1; }
  pg_restore --list "$etapa/conjunto/$banco.dump" >/dev/null || { echo "Dump de $banco ilegível; nada publicado" >&2; exit 1; }
done
# Volumes montados só para leitura em /volumes/<nome> (WhatsApp, dados do app, credenciais).
for vol in /volumes/*; do
  [ -d "$vol" ] || continue
  tar -C "$vol" -cf "$etapa/conjunto/volume-$(basename "$vol").tar" .
done
( cd "$etapa/conjunto" && sha256sum -- * > CONTEUDO.sha256 )

nome="pastor-one-$(date -u +%Y%m%dT%H%M%SZ).tar.age"
tar -C "$etapa/conjunto" -cf - . | age -R "$CHAVE_PUBLICA" -o "$etapa/$nome"
( cd "$etapa" && sha256sum "$nome" > "$nome.sha256" )
mv "$etapa/$nome" "$etapa/$nome.sha256" /saida/
echo "Backup cifrado pronto: $nome ($(du -h "/saida/$nome" | cut -f1)). Bancos: $BANCOS."
