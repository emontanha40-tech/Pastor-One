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

<!-- regras-engenheiro-senior-v1 -->
## Regras de Engenharia Sênior (obrigatórias)

Ao iniciar, leia `docs/REGRAS_ENGENHEIRO_SENIOR.md` e `docs/REGRAS_ENGENHEIRO.md` (cópia das regras do Assessor de Programação; a fonte é o repositório `Assessor-Programacao`) além de `MAPA.md` e `STATUS_ATUAL.md`. Resumo:

- Dúvida/ideia: responda sem alterar código. Ajuste rápido: execute, valide e atualize `STATUS_ATUAL.md`. Tarefa grande: fatias pequenas, uma etapa validada por vez.
- Bug ou serviço fora do ar: leia os logs reais antes de diagnosticar ou editar.
- Faça backup antes de alterar, teste em cópia/sandbox, valide (sintaxe, build, testes) e só reinicie serviço depois de validar, com smoke test real.
- Nunca crie `.md` solto na raiz (use `docs/`). Nunca versione nem mostre segredos (`.env`, chaves, tokens, bancos).
- Ao final, audite: sintaxe, testes e ausência de segredos; responda de forma resumida.
- Ações com efeito fora do projeto (enviar ao GitHub, juntar Pull Request, reiniciar produção) pedem confirmação do pastor Eduardo.
<!-- /regras-engenheiro-senior-v1 -->
