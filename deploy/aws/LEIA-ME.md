# Pastor One na AWS (Lightsail, São Paulo) — pacote da Fase 1

Preparado e ensaiado **só no Mac, com dados fictícios** (14/11/2026). Nada foi criado na AWS, nada foi publicado,
nenhum DNS foi alterado e nenhum serviço do Meu Assessor (backend, banco, WhatsApp) foi parado ou modificado.
Plano aprovado: `~/.claude/plans/elegant-squishing-melody.md`.

## O que tem aqui
| Arquivo | Para quê | Fase de uso |
|---|---|---|
| `Caddyfile` | HTTPS automático (Let's Encrypt), cabeçalhos de segurança, lista fechada da API, CSRF, bloqueios | 2 |
| `compose.gateway.yml` | Caddy + portão Google (oauth2-proxy 7.15.6), sem root, só leitura, rede interna até o backend | 2 |
| `gateway.env.exemplo` | Modelo das variáveis (sem segredos) | 2 |
| `empacotar.mjs` | Copia para `dist/site` só os 27 arquivos da lista fechada do app + manifesto SHA-256 | 2 |
| `ensaio/` | Ensaio completo no Docker do Mac: Google falso, backend falso, teste automático | 1 |
| `backup/` | Backup diário cifrado (age, chave pública), envio ao S3, restauração em banco novo + ensaio | 4 |
| `voice/tunel-voice.sh` | Túnel SSH para o Voice usar o backend da AWS (recusa rodar antes da virada) | 3 |
| `monitor/verificar-saude.sh` | HTTPS, certificado, backend e portão a cada 5 min (só avisa) | 4 |

## Como funciona o acesso
```
iPhone/navegador ─HTTPS─► Caddy :443 ─┬─ /oauth2/*  → portão Google (só o e-mail do dono)
                                      ├─ /saude     → "ok" (sem detalhes)
                                      ├─ /api/v1/*  → backend v3 (portão Google + senha e código do Meu Assessor)
                                      └─ app        → /pastor/ (portão Google)    · todo o resto → 404
```
Duas camadas: Google do dono **e** a conta do Meu Assessor (senha + código de 6 dígitos, bloqueio após 5 erros).

## Rodar os ensaios (Mac, dados fictícios, portas 18443 e 18900, não mexe na 4180 nem no Meu Assessor)
```
cd "/Users/Windows/Documents/Meu assessor/Projetos/Pastor-One"
sh deploy/aws/ensaio/rodar-ensaio.sh
sh deploy/aws/backup/ensaio/rodar-ensaio-backup.sh
```

## Custos previstos (confirmar no preço oficial de sa-east-1 antes de contratar)
| Item | Mensal (estimado) |
|---|---|
| Lightsail 4 GB RAM / 2 vCPU (IP fixo grátis quando anexado) | ≈ US$ 24 |
| Snapshots automáticos da Lightsail | ≈ US$ 1–4 |
| S3 São Paulo (≈ 30 backups cifrados, versões) | < US$ 1 |
| Let's Encrypt, Caddy, oauth2-proxy, login Google | grátis |
| Domínio | já existe |
| **Total** | **≈ US$ 26–29/mês** (opção 2 GB ≈ US$ 12, apertada: só o WhatsApp usa ~1 GB) |

Fase 1: **US$ 0** (tudo local).

## Sequência (cada fase exige autorização específica)
- **Fase 0 (leitura):** renovar o acesso do perfil de auditoria só leitura e ler a Connect-Projetos.
- **Fase 2 (servidor SEM dados reais):** instância/IP/firewall (80, 443; 22 só com chave), DNS `app.<domínio>`,
  cliente OAuth do Google com retorno `https://app.<domínio>/oauth2/callback`, pilha com banco sintético, teste no iPhone.
- **Fase 3 (virada, janela marcada):** backup verificado → restaurar → parar escritores do Mac → ligar app + WhatsApp
  (pode pedir QR) → `APP_COOKIE_SEGURO=true` → túnel do Voice → comparar números WhatsApp × app × Voice.
- **Fase 4 (operação):** bucket S3 com versões e 30 dias, cron do backup e do envio, snapshots, alarmes, ensaio de volta.
- **Volta (rollback):** até a fase 3, desligar o servidor. Depois: parar o servidor, restaurar o dump no Mac, religar os
  contêineres do Mac (guardados intactos) e voltar o DNS.
