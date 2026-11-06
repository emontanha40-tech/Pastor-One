# Agenda, visitas e acompanhamento — proposta para aprovação

Este documento organiza decisões futuras. Não ativa automações nem altera regras existentes.

| Ação | Preparação | Antes de executar em serviço real |
|---|---|---|
| Marcar visita | Propor pessoa, finalidade, data e duração | Identidade autorizada, disponibilidade e confirmação do pastor |
| Alterar agenda | Mostrar evento e mudança proposta | Revisão de conflitos e confirmação específica |
| Lembrar líder sobre projeto | Rascunho respeitoso com próximo passo | Destinatário comprovado, finalidade e texto aprovados |
| Repetir lembrete | Sugerir frequência e horário | Limite de tentativas, cancelamento e autorização da recorrência |
| Responder sobre dados restritos | Encaminhar para consulta autenticada | Acesso individual auditado; nunca enviar a grupo por padrão |

## Garantias necessárias

- Somente o proprietário ou ator autorizado confirma uma ação; pertencer a um grupo não basta.
- Vincular confirmação ao usuário, conversa, organização, ação e prazo; impedir reuso.
- Diferenciar rascunho, aprovado, enviado, falha e resultado incerto. Não marcar envio como
  concluído apenas porque uma tarefa foi consumida.
- Não repetir envio de resultado incerto sem verificar idempotência ou pedir revisão.
- Nenhuma cobrança baseada em doações individuais, aconselhamento ou dados de menores.
- Minimizar mensagem e destino. Não colocar dados pastorais em logs, Git ou provedores de IA.
- Oferecer pausa e cancelamento; registrar ator, autorização, ação e resultado técnico.
- Aprovar janela de envio, frequência máxima e tratamento de silêncio antes de ativar recorrência.

## Decisões pendentes do proprietário

1. Quais projetos e líderes poderão receber lembretes e por qual canal?
2. Todo envio será revisado ou haverá modelos e recorrências previamente aprovados?
3. Quais dias e horários são adequados, e qual o limite de repetição?
4. Como reconhecer um combinado concluído e suspender os próximos lembretes?

Até essas definições e a homologação, o sistema deve apenas preparar propostas.
