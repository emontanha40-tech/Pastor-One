#!/bin/sh
# Verificação de saúde (FASE 4). Roda a cada 5 minutos (cron) — no servidor e/ou no Mac.
# Confere: HTTPS no ar, certificado válido por mais 14 dias, backend respondendo (/saude) e portão Google ativo.
# Só registra e, se configurado, avisa; nunca reinicia nada sozinho.
#   uso: DOMINIO_APP=app.<seu-domínio> sh verificar-saude.sh
set -u
D=${DOMINIO_APP:?informe DOMINIO_APP}
problemas=""
[ "$(curl -s -m 10 "https://$D/saude")" = ok ] || problemas="$problemas backend(/saude)"
codigo=$(curl -s -m 10 -o /dev/null -w '%{http_code}' "https://$D/pastor/")
[ "$codigo" = 302 ] || problemas="$problemas portão-google(/pastor/=$codigo)"
codigo=$(curl -s -m 10 -o /dev/null -w '%{http_code}' "https://$D/webhook")
[ "$codigo" = 302 ] || [ "$codigo" = 404 ] || problemas="$problemas bloqueio(/webhook=$codigo)"
echo | openssl s_client -servername "$D" -connect "$D:443" 2>/dev/null | openssl x509 -noout -checkend 1209600 >/dev/null \
  || problemas="$problemas certificado(<14 dias)"
agora=$(date '+%Y-%m-%d %H:%M')
if [ -z "$problemas" ]; then echo "$agora OK"; exit 0; fi
echo "$agora PROBLEMA:$problemas"
[ -n "${AVISO_COMANDO:-}" ] && sh -c "$AVISO_COMANDO" "Pastor One: $problemas" || true
exit 1
