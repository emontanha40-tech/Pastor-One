# Estúdio visual do Pastor One

## Abrir para criar

Na pasta Pastor-One:

```sh
npm run dev
```

Estúdio: `http://127.0.0.1:4180/studio/`.
Aplicativo sintético: `http://127.0.0.1:4180/demo/`.
Área de acesso preparada: `http://127.0.0.1:4180/conexao/`.

Vite observa HTML, CSS e módulos JS para atualização durante a edição. Usa apenas loopback,
porta fixa e raiz pública. Não lê arquivos `.env` (`envDir: false`), não usa proxy e mantém
`/api/` desconectado. Não deve ser exposto em rede pública. A CSP de desenvolvimento permite
nonce de estilos e websocket local de HMR; não é política para publicação ou produção.

O servidor antigo continua disponível com `npm run dev:static`, na porta 4179. Não pare
um processo do proprietário para liberar portas. O estúdio usa 4180 para coexistir com ele.
Se a porta estiver ocupada, o servidor interrompe sem escolher outra silenciosamente.

## Estrutura e fonte dos componentes

- `public/design-system/tokens.css`: cores semânticas, tipografia, espaços e medidas.
- `public/design-system/components.css`: classes `po-*` reutilizáveis e estados.
- `public/design-system/icons.svg`: subconjunto gerado do Lucide, servido localmente.
- `public/design-system/icons.js`: helper com nomes fechados para ícones.
- `public/studio/`: galeria visual, exemplos interativos sem persistência.
- `public/demo/`: experiência de demonstração que reutiliza tokens e ícones locais.
- `public/app/`: referência original preservada, fora do HMR. O estúdio bloqueia a rota
  para impedir registro de seu service worker no ambiente de criação.

Regenerar ícones após uma mudança aprovada do conjunto:

```sh
npm run icons:build
```

Lucide é ferramenta local de geração. O navegador consome o sprite, sem CDN ou pacote remoto.
A licença acompanha o arquivo gerado. Não é necessário React, Tailwind ou shadcn/ui.

## Contratos de design

O azul institucional é a base; dourado é destaque, não cor universal de texto. Use superfícies
claras para tabelas e formulários. Novos estilos usam `--po-*`; aliases legadas permanecem
para não reescrever todas as telas de uma vez. Layouts existentes têm adoção incremental.

Componentes iniciais: botão, badge, card, métrica, formulário, tabela rolável, gráfico SVG,
alerta, carregamento e estado vazio. Todo componente tem rótulo, foco e estados pertinentes.
Nenhum número sem fonte/período deve ser apresentado como dado real. Zero não é ausência.

Referências de viewport: 390 e 1440 px nos testes automatizados, conferência manual a 768 e
320 px. Tabelas podem rolar dentro de uma região rotulada; a página não deve transbordar.
Meta de acessibilidade: WCAG AA, incluindo texto, foco, teclado e movimento reduzido.
O teste de contraste das combinações essenciais não certifica a interface inteira.

## Testes e capturas

```sh
npm run test:api
npm run test:smoke
npm run test:ui
npm run test:visual
```

A suíte API usa respostas sintéticas, sem rede. Playwright usa Chromium headless local,
contextos descartáveis, idioma pt-BR, fuso America/Sao_Paulo e movimento reduzido.
O launcher passa um ambiente enumerado e um HOME isolado em `.cache/browser-home`, sem
credenciais ou perfil pessoal. As páginas de teste têm rede externa bloqueada e service
workers desativados. A suíte inicia e encerra seu próprio Vite; não reutiliza servidor alheio.

`test:smoke` seleciona carregamento, ausência de overflow, contraste e isolamento, sem
capturas ou cliques. `test:ui` executa os casos funcionais, incluindo formulários e visitas.
`test:visual` executa a suíte completa, incluindo comparação de imagens.

Os navegadores ficam em `.cache/ms-playwright`, não na instalação global do usuário.
Para reinstalar o navegador, com autorização de download:

```sh
npm run qa:install
```

A primeira geração de referências, ou atualização após mudança visual intencional, exige
inspeção e revisão. Com autorização específica para essa geração:

```sh
npm run test:visual:candidates
```

Os PNGs em `tests/visual/baselines/` são somente candidatos até revisão do proprietário.
Nunca atualizar imagens para esconder falhas. Regressões futuras devem ser comparadas no
mesmo sistema/navegador da referência. Artefatos transitórios ficam em `artifacts/`, ignorados.
Se uma captura não concluir, registrar a limitação: carregamento DOM não prova layout correto.

## Skills locais

Os cinco pacotes estão em `skills/`; as cópias para descoberta local estão em
`.agents/skills/`. Devem permanecer idênticas. Mudanças na pasta protegida dependem das
aprovações do ambiente; não usar cópia alternativa para contornar uma recusa.

- `pastor-one-design-system`: tokens e identidade visual.
- `pastor-one-ui-builder`: componentes e telas.
- `pastor-one-responsive`: comportamento por largura e navegação.
- `pastor-one-visual-qa`: testes, capturas e evidências.
- `pastor-one-release-preview`: preview local, sem autorização implícita para publicar.

A descoberta pelo cliente pode exigir reabrir a sessão do workspace. Arquivos presentes e
validados não comprovam que o cliente já carregou as skills. Nenhuma configuração global foi alterada.

## Segurança e operação

Não houve inicialização Git. O projeto ainda precisa de autorização própria antes de criar
repositório, stage, commit ou push. Dependências estão fixadas em `package.json` e
`package-lock.json`; instalação usou `--ignore-scripts`, sem credenciais npm ou pacotes globais.
Isso não substitui auditoria atual de dependências e revisão antes de publicação.

Não adicionar dados pastorais, screenshots reais, exportações de membros, credenciais ou
tokens aos exemplos, skills e capturas. Figma pode receber especificação e exemplos
sintéticos após conexão autorizada; não foi conectado nesta etapa. Storybook e frameworks
de componentes continuam decisões futuras, sem migração automática.

## Resultado da preparação inicial (histórico)

- Ferramentas locais fixadas: Vite 8.3.6, Playwright 1.65.0 e Lucide 1.69.0.
- Onze ícones locais gerados e licença preservada. Nenhum CDN em tempo de execução.
- Cinco skills passaram no validador de estrutura; pacotes e cópias locais são idênticos.
- Treze testes sintéticos de API aprovados. Análises de sintaxe aprovadas.
- Sete hashes da cópia original preservados, conferidos somente com o manifesto local.
- Em testes Chromium concluíram: carregamento do estúdio em desktop/mobile, carregamento
  do website desktop, tela de serviço desconectado, isolamento e contraste dos tokens.
- A suíte completa **não foi homologada**. Capturas travaram após o carregamento; testes
  de clique ficaram aguardando estabilidade; o smoke do aplicativo também atingiu timeout.
  As tentativas foram interrompidas. Não há baseline visual aprovada nem evidência suficiente
  para atribuir todos esses timeouts exclusivamente ao ambiente ou à aplicação.
- Não foram usados cliques forçados, alteração de baseline para ocultar falhas ou rede real
  para obter aprovação. A pendência deve ser investigada antes de declarar o QA visual pronto.
- O servidor de QA residual foi identificado pelo comando/diretório e encerrado; a configuração
  recebeu encaminhamento de sinais e desligamento gracioso. O preview antigo foi preservado.
- Nenhum acesso ao código dos projetos vizinhos, dados reais, credenciais, banco ou WhatsApp.

## Fase visual 2 — painel e homologação técnica

O timeout foi isolado por comparação entre o diagnóstico direto e o runner com o mesmo
ambiente mínimo. Retirar `--disable-gpu` da configuração experimental do Chromium fez a
suíte voltar a concluir; nenhum timeout, autenticação ou regra de isolamento foi afrouxado.
O filtro recebeu nome acessível explícito. O sprite de ícones foi mantido como URL local
externa: o Vite embutia o SVG em data URL, incompatível com os símbolos referenciados por use.

A rota existente `/demo/#/painel` agora é a entrada padrão da demonstração. Reutiliza tokens,
cards, botões, tabelas e ícones locais; apresenta distrito, igrejas/membros, aniversários,
visitas, agenda, indicadores e acesso ao assessor sem integração real. O menu anterior
continua em `/demo/#/inicio`. Todos os nomes e números são sintéticos.

Validação final: `node scripts/visual-qa.mjs test` — **32 aprovados, zero falhas, exit 0,
6,1 s**, incluindo screenshots sem atualização das referências, interações, filtro, navegação,
isolamento e larguras 320/768/390/1440 px. As oito imagens-base geradas são referências
candidatas: aprovação estética final permanece com o proprietário.

Capturas completas e do viewport estão em `artifacts/screenshots/painel-desktop*.png` e
`painel-mobile*.png`. Revisão visual das duas capturas de viewport concluída; ícones presentes,
sem sobreposição ou overflow de página identificado. URL local confirmada por HTTP 200:
`http://127.0.0.1:4179/demo/#/painel`. O servidor antigo foi preservado; o servidor de QA encerra
após a suíte. Os sete hashes de `public/app/` permanecem idênticos ao manifesto local.

Não houve instalação adicional, inicialização de Git, commit, publicação, acesso aos projetos
vizinhos ou alteração de segurança/autenticação. Este resultado não homologa operação com
serviços ou dados reais.

### Refinamento executivo

Camada compartilhada `public/design-system/executive.css` aplicada ao painel/menu,
website, acesso e estúdio. Preserva azul institucional e dourado, com superfícies
mais discretas, tipografia consistente e navegação responsiva. Dados seguem sintéticos.
Referências anteriores preservadas em `artifacts/referencias-anteriores/`.

Validação: `node scripts/visual-qa.mjs test` — **36 aprovados, zero falhas,
exit 0, 7,5 s**, sem atualização de referências nessa execução. Inclui acesso,
screenshots desktop/mobile, interações, isolamento e larguras 320/768 px.
Capturas candidatas em `artifacts/screenshots/`; aprovação estética pelo proprietário
permanece pendente. Painel, website e acesso confirmados com HTTP 200 na porta 4179.
