#!/bin/sh
# Túnel do Voice (FASE 3 em diante — só depois da virada). Faz o 127.0.0.1:8000 do Mac apontar para o backend
# na AWS por SSH com chave, sem abrir a porta 8000 na internet. O Voice não muda nada (continua em 127.0.0.1:8000).
# Recusa rodar se a porta 8000 do Mac ainda estiver em uso (ou seja, antes da virada o backend local segue intocado).
#   uso: SERVIDOR=<ip-fixo-da-lightsail> sh tunel-voice.sh
set -eu
: "${SERVIDOR:?informe SERVIDOR (IP fixo da Lightsail)}"
CHAVE=${CHAVE:-$HOME/.ssh/connect-projetos}
if lsof -nP -iTCP:8000 -sTCP:LISTEN >/dev/null 2>&1; then
  echo "A porta 8000 do Mac ainda está em uso (backend local). O túnel só é usado depois da virada." >&2
  exit 2
fi
exec ssh -N -i "$CHAVE" -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=yes \
  -o ExitOnForwardFailure=yes -o ServerAliveInterval=30 -o ServerAliveCountMax=3 \
  -L 127.0.0.1:8000:127.0.0.1:8000 "ubuntu@$SERVIDOR"
