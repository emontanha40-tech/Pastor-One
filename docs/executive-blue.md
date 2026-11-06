# Executive Blue — implementação e validação

## Ponto de recuperação

Baseline local: `7f72a3e3ff036d69e55e51c2cfa54da79a3d9e03`, branch `main`, sem remoto.
As mudanças Executive Blue não foram commitadas. O backup externo foi realizado antes do baseline.

## Alterações

- Camada visual `public/design-system/executive-blue.css`: marinho, azul luminoso,
  superfícies brancas e dourado fosco. Mantém as folhas anteriores como base.
- Marca vetorial local com P, cruz e número 1; símbolo acima do nome nas áreas de marca.
- Ícone de lista no menu Mais, gerado do Lucide local; licença preservada.
- Cabeçalho mobile, navegação inferior com safe-area, alvos de toque e formulários
  com texto de 16 px para reduzir zoom automático no Safari.
- Atalhos para as rotas existentes de visitas, agenda, membros e projetos.
- Website, acesso e estúdio usam a mesma camada; `public/app/` permanece preservado.
- Sem mudanças na autenticação, cliente API, armazenamento ou integrações.
  A demonstração continua sintética e desconectada.

## Evidências locais

- 13 testes da API aprovados; sintaxe do JS válida.
- 34 testes de interface aprovados no Chromium, incluindo cinco rotas nas larguras
  320, 390, 440, 768 e 1440 px, navegação, formulários, contraste dos tokens e isolamento.
- Capturas revisadas em `artifacts/executive-blue/`; referências antigas não atualizadas.
- Sete hashes de `public/app/` conferidos com `docs/origem-interface.json`.
- Preview informado pelo proprietário: HTML, marca e CSS atualizados confirmados por HTTP.
  O Vite transforma CSS em módulos para HMR; a consulta CSS direta confere byte a byte.

Para executar sem ocupar a porta 4180 do preview existente:

```sh
PASTOR_ONE_QA_PORT=4181 node scripts/visual-qa.mjs functional
```

O QA continua restrito a loopback, com contexto de navegador isolado e rede externa
bloqueada. A porta alternativa é fechada em configuração (4180 ou 4181).

## Conferência no Safari e pendência obrigatória

O proprietário abriu o endereço no Safari do iPhone e relatou diferença excessiva entre os
azuis. Após as duas capturas de referência enviadas pelo proprietário, cabeçalho, cartão,
barra inferior e frente passaram a compartilhar o mesmo degradê azul petróleo:
`#19475d → #22586e → #2a667c`. A nova harmonização ainda precisa ser conferida no aparelho.

A largura de 440 px é um teste de layout, não comprova funcionamento em um iPhone real.
O Espelhamento do iPhone bloqueou acesso com o aviso “Mac sem Senha”. Nenhuma configuração
do sistema foi alterada. A validação no Safari do aparelho permanece pendente de evidência
ou confirmação do proprietário: recarregar a demonstração, conferir marca, cores, rolagem,
barra inferior, Agenda, Visitas, Mais e abertura/cancelamento do formulário.

O redesign não deve ser considerado homologado enquanto essa pendência não for resolvida.

## Navegação inferior e apresentação institucional

- Sidebar e acionador removidos do HTML e do JavaScript da demonstração. A navegação
  inferior funciona em mobile e desktop. Mais reúne os antigos destinos, incluindo
  igrejas e membros, projetos, assessor e conexões; mantém destaque ativo nas rotas filhas.
- Cabeçalho: MEU MINISTÉRIO / Distrito Cornélio Procópio / Pastor One, tudo em um só lugar.
  A data foi retirada desse cabeçalho; datas dos compromissos continuam preservadas.
- `public/demo/pastor-profile.js` contém apenas a configuração sintética de apresentação
  e a função que deriva o título de `district.name`, com fallback para cadastro ausente.
  A renderização não contém o nome do distrito; integrar o cadastro autenticado é etapa futura.
- Transições de entrada das telas (260 ms), abertura de diálogos e feedback de toque;
  luz ambiental de baixa opacidade em ciclo de 28 s, sem capturar interação.
  Movimento reduzido desliga as animações. Não foram adicionados serviços ou dependências.
- Testes cobrem ausência de sidebar, destinos de Mais, estado ativo, título vindo do perfil,
  fallback e preferência de movimento. Capturas anteriores não foram sobrescritas como baselines.
- Validação desta revisão no Safari do iPhone solicitada ao proprietário; pendente.
