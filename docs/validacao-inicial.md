# Validação da entrega inicial

## Verificações concluídas

- Guardião do Meu Assessor: diagnóstico em desenvolvimento aprovado, branch
  `dev/python-3.14.10`, contexto correto e hook instalado.
- Sete arquivos de `public/app/` comparados byte a byte com os originais e com o manifesto
  SHA-256. Não foram movidos, substituídos ou editados os arquivos de origem.
- `node --check public/demo/demo.js` e `node --check scripts/preview.mjs`: aprovados.
- Destino sem `.git`, `.env`, diretórios de dados ou credenciais e sem links simbólicos.
- Preview estático em loopback, porta 4179, iniciado após aprovação específica de acesso
  à porta local. Não iniciou FastAPI, scheduler, WhatsApp, Docker ou banco.
- HTTP: `/`, `/demo/`, `/demo/demo.js`, `/demo/styles.css` e `/app/index.html` retornaram 200.
- HTTP: `/api/v1/eu` retornou 503, conforme o isolamento; não houve conexão com API real.
- HTTP: `/docs/origem-interface.json` retornou 404: documentação fora da raiz pública.

## Limitações

A ferramenta de navegador desta sessão estava indisponível. Não houve inspeção visual,
teste de interação em navegador ou homologação de responsividade e acessibilidade.
A análise de sintaxe e as respostas HTTP não substituem essas verificações.

A demonstração utiliza modelos fixos e dados sintéticos. Não houve teste da aplicação,
autenticação real, integração com calendários, instalação no celular ou envio de mensagens.
Não houve publicação, commit ou push.

## Conferência manual pendente

1. Abrir `/demo/` em computador e celular simulado, conferindo legibilidade e navegação.
2. Criar compromisso fictício, concluir um item e filtrar a agenda por igreja de exemplo.
3. Organizar uma visita e verificar sua presença na agenda demonstrativa.
4. Avançar um projeto e preparar um lembrete; conferir que aparece como rascunho não enviado.
5. Navegar com teclado, abrir/cancelar o diálogo e conferir o foco.
6. Recarregar e confirmar que a sessão sintética foi reiniciada.

Use somente informações fictícias nessa conferência.
