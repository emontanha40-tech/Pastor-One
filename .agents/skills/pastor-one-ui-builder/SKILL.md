---
name: pastor-one-ui-builder
description: "Construir telas do Pastor One reutilizando componentes locais e contratos da API, sem ativar serviços reais."
---

# pastor-one-ui-builder

Reutilize os tokens e componentes da galeria `/studio/`. Mantenha HTML semântico e módulos JS nativos.
Separe website, demonstração sintética (`public/demo/`) e conexão preparada (`public/conexao/`). Texto não confiável usa `textContent`; não interpolar dados sem escape em HTML.
O cliente `public/conexao/api.js` expõe endpoints fechados, cookies same-origin e erros seguros. Não criar proxy arbitrário, token em storage ou segundo banco.
Distinguir zero de ausência de dados; indicar fonte e período. Ações reais e integrações dependem de autorização específica. Preserve `public/app/`.
