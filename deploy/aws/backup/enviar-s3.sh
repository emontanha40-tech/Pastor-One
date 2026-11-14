#!/bin/sh
# Envia os backups cifrados para o S3 em São Paulo (FASE 4 — exige autorização e bucket criado).
# O bucket guarda versões e apaga sozinho depois de 30 dias (regra de ciclo de vida no próprio bucket).
# O servidor só pode GRAVAR no bucket (sem apagar, sem listar outros buckets) — permissão IAM mínima.
#   uso: BUCKET_BACKUP=<nome> sh enviar-s3.sh            simulação: SIMULADO=1 DESTINO_SIMULADO=/pasta sh enviar-s3.sh
set -eu
ORIGEM=${ORIGEM:-/var/backups/pastor-one}
for f in "$ORIGEM"/pastor-one-*.tar.age; do
  [ -f "$f" ] || { echo "Nenhum backup para enviar"; exit 0; }
  ( cd "$ORIGEM" && sha256sum -c "$(basename "$f").sha256" >/dev/null ) || { echo "SHA-256 não confere: $(basename "$f")" >&2; exit 1; }
  if [ "${SIMULADO:-0}" = 1 ]; then
    cp "$f" "$f.sha256" "${DESTINO_SIMULADO:?}/"
  else
    aws s3 cp "$f" "s3://${BUCKET_BACKUP:?}/diario/$(basename "$f")" --region sa-east-1 --sse AES256 --only-show-errors
    aws s3 cp "$f.sha256" "s3://${BUCKET_BACKUP}/diario/$(basename "$f").sha256" --region sa-east-1 --sse AES256 --only-show-errors
  fi
  mkdir -p "$ORIGEM/enviados"; mv "$f" "$f.sha256" "$ORIGEM/enviados/"
  echo "Enviado: $(basename "$f")"
done
# Mantém só os 7 últimos envios no disco do servidor (os 30 dias ficam no S3).
ls -1t "$ORIGEM"/enviados/pastor-one-*.tar.age 2>/dev/null | tail -n +8 | while read -r velho; do rm -f -- "$velho" "$velho.sha256"; done
