#!/bin/sh
# Ensaio do backup cifrado + envio (simulado) + restauração, só com dados FICTÍCIOS e sem tocar no Meu Assessor.
# Uso (na pasta Pastor-One):  sh deploy/aws/backup/ensaio/rodar-ensaio-backup.sh
set -eu
cd "$(dirname "$0")/.."
C="docker compose -p pastor-one-ensaio-backup -f compose.backup.yml -f ensaio/compose.ensaio-backup.yml"
IMG=postgres:16-alpine
falhou() { echo "FALHOU — $1" >&2; exit 1; }
passou() { echo "PASSOU — $1"; }
limpar() { $C down -v --remove-orphans >/dev/null 2>&1 || true
  for v in evolution_instances assessor_dados assessor_credenciais; do docker volume rm -f "pastor-one-ensaio-backup_$v" >/dev/null 2>&1 || true; done
  rm -rf ensaio/segredos ensaio/saida ensaio/s3-simulado ensaio/restaurado; }
trap limpar EXIT
limpar
umask 077
mkdir -p ensaio/segredos ensaio/saida ensaio/s3-simulado ensaio/restaurado
senha=$(openssl rand -hex 20)
printf '%s' "$senha" > ensaio/segredos/senha
printf 'postgres:5432:*:assessor:%s\n' "$senha" > ensaio/segredos/pgpass
unset senha
chmod 644 ensaio/segredos/senha ensaio/segredos/pgpass   # pasta descartável; o script copia com 600 antes de usar

$C build -q backup
IMGB=$($C config --images | grep backup)
docker run --rm -v "$(pwd)/ensaio/segredos:/k" --entrypoint sh "$IMGB" -c 'age-keygen -o /k/backup_age.key 2>/dev/null && age-keygen -y /k/backup_age.key > /k/backup_age.pub'
[ -s ensaio/segredos/backup_age.pub ] || falhou "par de chaves"

# Banco e volumes fictícios.
$C up -d --wait postgres >/dev/null 2>&1
$C exec -T postgres psql -U assessor -d assessor -qc "CREATE TABLE membros(id serial primary key, nome text, igreja text);
  INSERT INTO membros(nome, igreja) SELECT 'Membro Sintético ' || g, 'Igreja Sintética ' || (g % 3) FROM generate_series(1,250) g;"
$C exec -T postgres psql -U assessor -d assessor -qc "CREATE DATABASE evolution;"
$C exec -T postgres psql -U assessor -d evolution -qc "CREATE TABLE mensagens(id serial, texto text); INSERT INTO mensagens(texto) SELECT 'msg ' || g FROM generate_series(1,40) g;"
for v in evolution_instances assessor_dados assessor_credenciais; do
  docker run --rm -v "pastor-one-ensaio-backup_$v:/v" $IMG sh -c "mkdir -p /v/sub && echo 'conteudo ficticio $v' > /v/sub/arquivo.txt && head -c 20000 /dev/urandom > /v/binario.bin"
done
docker run --rm -v pastor-one-ensaio-backup_assessor_credenciais:/v $IMG sh -c 'chmod 600 /v/binario.bin'

# 1) Backup.
$C run --rm backup | tail -1
arq=$(ls ensaio/saida/pastor-one-*.tar.age | head -1)
[ -f "$arq" ] && [ -f "$arq.sha256" ] && passou "backup cifrado gerado com SHA-256" || falhou "backup não gerado"
if grep -q "Membro Sintético" "$arq" || grep -q "conteudo ficticio" "$arq"; then falhou "backup legível sem chave"; else passou "conteúdo ilegível sem a chave privada"; fi
docker run --rm -v "$(pwd)/ensaio/segredos/backup_age.pub:/k.pub:ro" -v "$(pwd)/ensaio/saida:/s" --entrypoint sh "$IMGB" -c \
  "age -d -i /k.pub /s/$(basename "$arq") >/dev/null 2>&1" && falhou "a chave pública abriu o backup" || passou "a chave pública (a única no servidor) não abre o backup"

# 2) Envio simulado ao S3 (mesmo script; o destino é uma pasta).
docker run --rm -v "$(pwd)/enviar-s3.sh:/enviar-s3.sh:ro" -v "$(pwd)/ensaio/saida:/o" -v "$(pwd)/ensaio/s3-simulado:/d" $IMG \
  sh -c 'SIMULADO=1 ORIGEM=/o DESTINO_SIMULADO=/d sh /enviar-s3.sh' | tail -1
[ -f "ensaio/s3-simulado/$(basename "$arq")" ] && [ -f "ensaio/saida/enviados/$(basename "$arq")" ] && passou "envio (simulado) com conferência SHA-256" || falhou "envio simulado"
cp "ensaio/s3-simulado/$(basename "$arq")" "ensaio/s3-simulado/$(basename "$arq").sha256" ensaio/saida/

# 3) Restauração num banco NOVO, com a chave privada montada só agora.
$C run --rm --entrypoint restaurar-backup.sh \
  -v "$(pwd)/ensaio/segredos/backup_age.key:/run/segredos-restauracao/backup_age.key:ro" \
  -v "$(pwd)/ensaio/restaurado:/restaurado" backup "/saida/$(basename "$arq")" ensaio | tail -5
n1=$($C exec -T postgres psql -U assessor -d assessor_ensaio -Atc "select count(*), md5(string_agg(nome||igreja, ',' order by id)) from membros")
n0=$($C exec -T postgres psql -U assessor -d assessor -Atc "select count(*), md5(string_agg(nome||igreja, ',' order by id)) from membros")
[ "$n0" = "$n1" ] && passou "banco assessor restaurado idêntico ($(echo "$n1" | cut -d'|' -f1) linhas)" || falhou "banco assessor diferente"
m=$($C exec -T postgres psql -U assessor -d evolution_ensaio -Atc "select count(*) from mensagens")
[ "$m" = 40 ] && passou "banco evolution restaurado (40 linhas)" || falhou "banco evolution"
for v in evolution_instances assessor_dados assessor_credenciais; do
  o=$(docker run --rm -v "pastor-one-ensaio-backup_$v:/v:ro" $IMG sh -c 'cd /v && find . -type f | sort | xargs sha256sum')
  r=$(docker run --rm -v "$(pwd)/ensaio/restaurado/$v:/v:ro" $IMG sh -c 'cd /v && find . -type f | sort | xargs sha256sum')
  [ "$o" = "$r" ] && passou "volume $v restaurado idêntico" || falhou "volume $v diferente"
done
$C exec -T postgres psql -U assessor -d postgres -Atc "select datname from pg_database where datname in ('assessor','evolution')" | grep -c . | grep -q 2 && passou "bancos originais intactos (restauração só cria bancos novos)"
echo "ENSAIO DO BACKUP CONCLUÍDO"
