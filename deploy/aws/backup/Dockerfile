# Imagem do backup: mesmas ferramentas do Postgres 16 em uso + age (cifra por chave pública).
FROM postgres:16-alpine
RUN apk add --no-cache age
COPY backup-cifrado.sh restaurar-backup.sh /usr/local/bin/
RUN chmod 755 /usr/local/bin/backup-cifrado.sh /usr/local/bin/restaurar-backup.sh
# Roda como root só para LER os volumes (montados somente leitura); sem outras permissões (ver compose.backup.yml).
ENTRYPOINT ["/usr/local/bin/backup-cifrado.sh"]
