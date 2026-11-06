---
name: pastor-one-visual-qa
description: "Validar o Pastor One com testes locais, screenshots e regressão visual Playwright, somente com dados sintéticos."
---

# pastor-one-visual-qa

Leia `docs/estudio-visual.md` para comandos. `tests/visual/` usa loopback 4180, contexto novo, rede externa bloqueada e service workers desativados.
Execute os testes pertinentes; `npm run test:api` não usa rede. A suíte visual falha se a porta já estiver ocupada, sem reutilizar ou matar processos alheios.
Baselines ausentes são candidatos, não aprovação. Use `npm run test:visual:candidates` somente quando a criação/revisão for autorizada. Inspecione as imagens; não sobrescreva para esconder regressões.
Resultados ficam em `artifacts/`; baselines sintéticos em `tests/visual/baselines/`. Nunca capturar sessão real ou dados pastorais. Teste automatizado não substitui auditoria de acessibilidade.
