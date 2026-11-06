# Pastor One

Interface visual do Meu Assessor, separada em uma pasta própria. Desenvolvimento local,
sem publicação, novo banco ou novo motor de IA.

## O que está disponível

- `public/index.html`: apresentação do produto.
- `public/demo/`: painel inicial do distrito, igrejas/membros, aniversários, visitas, agenda, indicadores e assessor demonstrativo. O menu completo permanece em `#/inicio`.
- `public/conexao/`: área de acesso preparada para a API autenticada; no preview mostra o serviço desconectado e não solicita credenciais.
- `public/app/`: os **sete arquivos originais** da interface existente, copiados integralmente de
  `meu-assessor/app/assessor/web/`. Login e integrações originais dependem da API `/api/v1`.
- `docs/origem-interface.json`: manifesto SHA-256 dos arquivos espelhados.

A demonstração usa apenas dados sintéticos em memória: criar compromissos, organizar visitas,
concluir itens e avançar projetos só altera a sessão do navegador. Recarregar apaga as alterações.
Não coloque dados reais nos formulários de demonstração. Nenhuma mensagem é enviada.

## Abrir localmente

Para criar e editar visualmente, na pasta **Pastor-One**:

```sh
npm run dev
```

Estúdio com atualização durante a edição: **http://127.0.0.1:4180/studio/**.
App demonstrativo: `http://127.0.0.1:4180/demo/`.
Detalhes, componentes, testes visuais e skills em `docs/estudio-visual.md`.

O preview estático anterior continua disponível, sem dependências de desenvolvimento:

```sh
node scripts/preview.mjs
```

Abra `http://127.0.0.1:4179/`; a demonstração fica em `/demo/`.
O servidor escuta apenas loopback e serve somente `public/`. `/api/` está desconectado.
Ele não inicia a aplicação Python, agendador, Docker ou bancos. Não fornece acesso por celular
fora deste computador. Encerre com Ctrl+C. Nenhuma dependência precisa ser instalada.

## Divisão das responsabilidades

| Meu Assessor | Pastor One |
|---|---|
| API, autenticação, autorização e auditoria | Site, telas e apresentação |
| Banco, importações e arquivos privados | Nenhuma cópia de dados reais |
| WhatsApp, IA, Google Agenda e automações | Consumo da mesma API, em integração futura |
| Regras de negócio e confirmação de ações | Exibição e preparação de propostas |

A interface atual continua intacta e servida em `/app/` pelo backend existente. A cópia desta
pasta **ainda não é a fonte operacional**: não foi alterada a montagem do backend nem o Dockerfile.
Não mantenha alterações divergentes nas duas cópias. A primeira integração deverá definir a
fonte canônica e o empacotamento, servindo front e API na mesma origem para preservar cookies
e controles atuais. Não introduzir CORS amplo nem guardar tokens no navegador.

## Antes de usar dados reais

1. Selecionar e preservar as alterações existentes com autorização própria; não houve commit nesta etapa.
2. Resolver pendências documentadas do Guardião e da seleção Git. O cadastro do Guardião do
   Meu Assessor não foi copiado para cá. Este diretório não foi inicializado como repositório.
3. Homologar interface e API com dados sintéticos e sessões reais de teste em ambiente descartável.
4. Confirmar autorização e finalidade para o tratamento dos dados existentes. Ser o único
   usuário não elimina os direitos dos membros e demais titulares.
5. Validar leitura autenticada no ambiente autorizado antes de habilitar qualquer escrita.
6. Aprovar regras de destinatário, confirmação, horários, frequência e auditoria para automações.

Não execute o Compose pastoral como ambiente de desenvolvimento. Não copie `.env`, credenciais,
`dados/`, uploads, backups ou `.git` para esta pasta. Publicação e ativação real são etapas separadas.

Veja `docs/implantacao-inicial.md` e `docs/regras-automacoes.md`.

## Cliente da API (preparação local)

A nova área `/conexao/` usa consultas fechadas e o login existente, sem novo banco ou
armazenamento de tokens no navegador. A integração real ainda não foi ativada. Detalhes em
`docs/integracao-api.md`. Validação sintética do cliente: `node --test tests/api.test.mjs`
(não inicia o Meu Assessor nem faz requisições de rede).
