# Separação inicial — Meu Assessor e Pastor One

## Entrega local

A pasta Pastor-One estava vazia. Recebeu somente código estático, documentação e um servidor
de preview sem dependências. A interface original foi copiada por uma lista fechada de sete
arquivos; o manifesto registra seus hashes. Nenhum arquivo do Meu Assessor foi modificado.

O novo site e o painel demonstrativo não acessam a API nem usam dados existentes do distrito.
O app original foi preservado em `public/app/`, sem substituir o original em operação.
Não houve criação de conta, importação, migração, conexão ou envio de mensagem.

## Etapas seguintes, sujeitas a aprovação

1. Conferir com o proprietário a organização visual e os fluxos de agenda, visitas e projetos.
2. Definir a fonte canônica da interface: empacotar Pastor-One no backend mantendo a mesma
   origem e `/app/`, preservando compatibilidade e sem duplicar regras ou banco.
3. Planejar integração somente leitura com a API autenticada. Não adicionar endpoints públicos
   para substituir login. Tratar expiração, 401/403, reconfirmação e ausência de dados.
4. Validar os dados existentes com procedimento autorizado: fonte, período, identidade do dono,
   escopo e finalidade. Não importar exportações institucionais automaticamente.
5. Implementar escrita somente após vincular confirmação ao ator, conversa e ação. Homologar
   criação de compromisso e falhas/repetição em ambiente descartável antes de Google/WhatsApp reais.
6. Implementar projetos e lembretes com modelo de autorização e processamento durável aprovado.

## Preservação e ponto de recuperação

A fonte do Meu Assessor permanece no mesmo lugar, sem remoção ou movimentação. Não é necessário
commit para visualizar a demonstração. Antes de substituir a interface operacional ou aplicar
mudanças no backend, recomenda-se um commit seletivo dos arquivos aprovados, com consentimento
explícito e revisão final do índice. O Guardião atual não autoriza comandos de escrita Git.

O manifesto e a cópia de sete arquivos não constituem backup do banco. Banco, credenciais e
recuperação operacional exigem plano separado, com cópia protegida e restauração comprovada.

## Limites

A demonstração não é uma nova autenticação, prova de isolamento multi-tenant, sistema de
mensageria ou homologação de dados reais. Os controles do servidor estático são locais; não
substituem segurança da plataforma, governança de dados ou autorização institucional.
