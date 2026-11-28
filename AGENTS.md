# Pastor One — desenvolvimento local

- Interface visual do Meu Assessor. Não criar outro banco, motor de IA ou regras pastorais divergentes.
- Não copiar `.env`, dados, credenciais, backups ou metadados Git do projeto vizinho.
- Preservar `public/app/`: é a interface original espelhada; sua origem está em `docs/origem-interface.json`.
- A demonstração em `public/demo/` usa dados sintéticos, sem persistência, integrações ou envios.
- Dados religiosos, de menores, aconselhamento e finanças exigem minimização e acesso autorizado.
- Serviços reais, mensagens, alterações de agenda e novas automações exigem aprovação específica.
- Não iniciar o Compose do Meu Assessor, migrações ou bancos para desenvolver a interface.
- Preview estático permitido somente em loopback. Não publicar, fazer commit, push ou inicializar Git sem autorização.
- O Guardião do Meu Assessor não está instalado neste diretório. Não reutilizar seu cadastro nem alegar proteção equivalente.
- Falar em português do Brasil. Preservar trabalho do proprietário.

<!-- ambiente-comum-agentes-20261115 -->
## Método comum e continuidade

- Ler `docs/METODO-AGENTES.md`, `docs/CONTEXTO-AGENTES.md` e `PROGRESSO.md` ao assumir uma missão.
- Preservar todas as regras específicas anteriores; esta inclusão não amplia permissões, acesso a dados ou escopo operacional.
- Interface do Meu Assessor. Preservar a separação existente e a API compartilhada. Não criar outro banco ou motor de IA. Não copiar dados, credenciais ou configurações do projeto vizinho. Confirmar branch atual; não assumir main. Seguir as instruções de preview e testes do próprio projeto.
<!-- /ambiente-comum-agentes-20261115 -->

<!-- direcao-produtos-20261115 -->
## Produtos e dados dos clientes

- Ler `docs/DIRECAO-PRODUTOS.md` antes de propor reaproveitamento de IA, WhatsApp, agenda ou integrações entre produtos.
- CRM é separado; reutilizar tecnologia não autoriza copiar dados ou credenciais do proprietário. Preservar a integração existente de WhatsApp, web e app.
- Comercialização e isolamento por cliente são requisitos a verificar, não capacidades garantidas por estas instruções.
<!-- /direcao-produtos-20261115 -->

<!-- roteiro-pdf-ambiente-v1 -->
## Continuidade do roteiro do PDF

- Usar `docs/ROTEIRO-PDF.md` para distinguir instruções instaladas de recuperação, backup, segurança, custos e homologação realmente comprovados.
- Consultar as evidências existentes e avançar uma pendência concreta por vez; não repetir diagnósticos genéricos nem reconstruir integrações que o proprietário já usa.
<!-- /roteiro-pdf-ambiente-v1 -->

<!-- rotina-terminal-agentes-v1 -->
# Rotina de trabalho — instruções comuns

- Responder em português do Brasil. Antes de agir, confirmar projeto, pasta e ambiente e ler o progresso e as regras específicas. Não misturar dados ou permissões de projetos diferentes.
- Trabalhar com Objetivo, Visto, Limite e Pronto quando. Planejar brevemente na mesma conversa e executar a missão autorizada até o resultado verificável. Não pedir reaprovação de leituras e tarefas rotineiras já autorizadas.
- Preservar arquivos, alterações e integrações existentes. Não apagar, limpar Git, trocar branch, migrar dados, enviar mensagens, publicar ou ativar custos fora do escopo. Guardião e demais proteções continuam obrigatórios. Não inventar comandos faltantes como novas pendências.
- Fazer uma tarefa por vez. Anotar ideias em IDEIAS.md sem iniciar novas frentes. Manter conversas separadas por projeto e preservar contexto de tarefas dependentes.
- Usar evidências do código e registros existentes. Não repetir diagnósticos ou testes já suficientes sem mudança, falha nova ou dúvida concreta. Rodar verificações adequadas quando a alteração exigir. Distinguir testes atuais, resultados anteriores e homologação humana.
- Ajustar o esforço ao tamanho da tarefa. Não carregar todo o repositório, gerar relatórios longos ou iniciar subagentes por rotina. Verificar modelo e custo no provedor; não prometer custo zero, velocidade, qualidade ou saldo sem evidência.
- Atualizar PROGRESSO.md no fechamento de uma etapa: objetivo, mudanças, verificações, limitações e próximo passo. Commit e push dependem da autorização e das regras locais. Revisão independente antes de produção ou mudanças relevantes.
- Trabalhar diretamente neste projeto, sem depender de outro chat para cada comando. Perguntar apenas por informação essencial ausente ou ação sensível fora do escopo. Uma regra carregada não comprova que foi obedecida; apresentar evidências ao concluir.

Consultar docs/METODO-AGENTES.md e docs/ROTEIRO-PDF.md quando necessário. Não tratar instruções instaladas como comprovação de backup, isolamento entre clientes, segurança ou produto pronto.
<!-- /rotina-terminal-agentes-v1 -->

<!-- constituicao-design-motion-v1 -->
## Constituição Padrão de Interface, Design & Motion (Obrigatória em Projetos Web/SaaS)

Aplicar como padrão permanente e obrigatório em 100% dos sites, landing pages, hotsites, linktrees e interfaces web/SaaS gerados pelos agentes, sem depender de pedido no briefing (especificação completa em `docs/CONSTITUICAO-DESIGN-MOTION.md`):

- **Glassmorphism:** cabeçalho fixo flutuante com `backdrop-filter: blur(16px) saturate(1.5)` (e `-webkit-`), estado compacto ao rolar e barra de progresso de scroll na cor primária.
- **Hero Cinematográfico (Stagger + Blur-to-Sharp):** entrada em cascata (`130ms`), transição de desfoque para nítido (`blur(14px)` → `blur(0)`) e parallax suave na mídia.
- **Scroll Cinematográfico (`IntersectionObserver`):** revelação progressiva (`[data-reveal]`) com `opacity`, `translateY` e `scale` sutil; hero visível sem depender de rolagem.
- **Micro-interações Táteis & Glow:** curva padrão obrigatória `cubic-bezier(0.16, 1, 0.3, 1)`, elevação/glow em CTAs e cards reativos ao ponteiro, foco visível por teclado e FAQ/drawer fluidos.
- **Contraste WCAG AA & Responsividade:** contraste mínimo WCAG AA (4.5:1 texto normal / 3:1 texto grande e controles), tipografia fluida com `clamp()` e zero overflow horizontal no mobile (ex.: `390px`).
- **Fail-safe & Honestidade:** sem JS, com `?static=true` ou `prefers-reduced-motion: reduce`, 100% do conteúdo fica visível sem bloqueios; nunca simular envio, integração ou pagamento real sem backend conectado.
<!-- /constituicao-design-motion-v1 -->
