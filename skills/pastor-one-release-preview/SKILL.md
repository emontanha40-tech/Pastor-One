---
name: pastor-one-release-preview
description: "Preparar e conferir o preview local Pastor One para revisão, sem publicação, commit ou ativação de dados reais."
---

# pastor-one-release-preview

Use `npm run dev` para Vite em 127.0.0.1:4180 e `npm run dev:static` para o servidor antigo em 4179. Preserve terminais e processos do proprietário.
Confira `/studio/`, `/demo/` e `/conexao/`. API real deve continuar desconectada. O estúdio bloqueia a cópia original `/app/`; ela só é preservada e não participa do HMR.
Registre resultados e limitações. Compare `public/app/` ao manifesto local, sem acessar o projeto vizinho.
Não inicializar Git, publicar, fazer commit/push ou mudar permissões sem autorização própria. O Guardião do Meu Assessor não protege este diretório.
