# Preparação da integração autenticada

## Implementado no frontend

`public/conexao/` é uma nova área de acesso, separada da demonstração e da cópia original.
Usa `api.js`, um cliente de endpoints fechados da API existente em `/api/v1`:

| Método do cliente | Endpoint | Efeito esperado |
|---|---|---|
| `sessao` | GET `/eu` | Valida a sessão; backend atual atualiza último uso |
| `igrejas` | GET `/igrejas` | Consulta de igrejas autorizadas |
| `distrito` | GET `/distrito` | Consulta do resumo do distrito |
| `fontes` | GET `/fontes` | Consulta de referências |
| `entrar` | POST `/entrar` | Autentica com senha e TOTP, cria sessão |
| `sair` | POST `/sair` | Encerra sessão |

Não é uma API de escrita pastoral. Login, saída e validação de sessão têm efeitos de
autenticação no backend; não devem ser confundidos com consultas sem qualquer efeito.

O cliente usa somente mesma origem, cookies da sessão, `no-store`, timeout e recusa de
redirecionamento. Não mantém tokens, senhas ou respostas em storage. Erros retornam textos
fixos sem refletir o corpo recebido. O frontend não substitui autorização no servidor.

O formulário de login só aparece após 401 do endpoint de identidade. No preview, 503 mostra
indisponibilidade e acesso à demonstração, sem campos de credenciais. A tela conectada
carrega consultas sob demanda e distingue zero de dado ausente. A saída retira dados da tela;
falha de conexão não é apresentada como revogação confirmada.

## O que continua desligado

O preview mantém `/api/` desconectado. Não há proxy, CORS amplo, porta adicional de backend,
conexão com Google/WhatsApp ou leitura de dados existentes. A cópia em `public/app/` permanece
intacta. O backend do Meu Assessor não foi alterado ou iniciado.

## Validação local

`node --test tests/api.test.mjs` usa exclusivamente respostas sintéticas de fetch, sem rede,
banco ou aplicação Python. Verifica caminhos fechados, transporte, erros, timeout, JSON,
entrada de login e encerramento. Não homologa o login no backend nem o comportamento visual.

## Próxima integração, com aprovação própria

1. Preservar a seleção aprovada de código com um ponto de recuperação autorizado.
2. Definir empacotamento de `public/conexao/` e ativos locais na mesma origem do backend,
   preservando CSP, cookies em `/api` e autenticação. Não substituir a interface original
   antes de homologar os fluxos completos e planejar reversão.
3. Homologar com backend descartável e dados sintéticos: login/TOTP, 401/403, usuário
   desativado, saída, recuperação de conexão, ausência de dados e proteção contra cache.
4. Aprovar separadamente consulta aos dados reais e qualquer efeito em serviços reais.

Não existe aqui liberação de múltiplos usuários ou prova de isolamento multi-tenant.

## Evidência desta etapa

- Node v26.13.0: 13 testes sintéticos do cliente aprovados, zero falhas; sem rede.
- Sintaxe do módulo da tela validada com `node --check`.
- Sete arquivos originais continuam idênticos ao Meu Assessor; referências HTML locais válidas.
- HTTP local: `/conexao/` e `/conexao/api.js` retornaram 200; `/api/v1/eu` permaneceu em 503.
- Diagnóstico protegido do Meu Assessor aprovado em desenvolvimento, na branch
  `dev/python-3.14.10`, com hook instalado.
- A inspeção em navegador e os fluxos completos com backend não foram homologados.
- Nenhum arquivo do Meu Assessor foi alterado nesta etapa; sem commit ou publicação.
