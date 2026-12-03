# Roadmap

- [x] Restringir o CRM (/enterprise) ao proprietário e aos administradores globais do site, inclusive no banco, nas funções do servidor e nas ferramentas da IA
- [x] Conectar a visão executiva do CRM às contas, assinaturas e pendências Pix reais do ambiente live, sem dados fictícios
- [x] Validar no navegador o bloqueio de usuário comum, o acesso de administrador, a criação/remoção de registro e a leitura dos dados reais do CRM; dados e permissões temporários removidos

- [x] Configurar e validar checkout Pix Full Black com QR Code e Copia e Cola para a chave (21) 97928-8752 em todos os planos e confirmação com liberação de 2.000 créditos em /admin (28 testes passaram; dados temporários removidos)
- [ ] Conectar Stripe integrada e cobrança real com Pix/QR Code e cartões — aguarda desconexão do provedor atual pelo usuário; ferramenta de ativação Stripe integrada indisponível nesta sessão
- [ ] Confirmar pagamento real e liberação de créditos — verificação de identidade e aprovação pendentes; nenhuma assinatura live registrada
- [x] Revalidar painel com dados do serviço real, bloqueio de visitante/usuário comum e acesso administrativo temporário; 23 testes passaram, desktop/mobile sem erros, nenhuma assinatura live registrada; acesso temporário removido

- [x] Criar painel administrativo Full Black em /admin com usuários, planos, papéis, assinaturas e indicadores por ambiente; leituras verificam proprietário/administrador no servidor
- [x] Testar visitante redirecionado ao login, usuário comum bloqueado, administrador autorizado, paginação, atualização e visualização no celular; remover dados temporários

- [x] Trocar a cor verde de destaque do checkout para preto em todos os planos, em teste e real; configuração confirmada pelo provedor e quatro checkouts verificados no celular (o fundo do checkout externo permanece cinza-escuro)
- [x] Habilitar os 16 meios de pagamento disponíveis em teste e real; quatro preços confirmados no checkout com Pix e Cartão no Brasil (Alipay indisponível; exibição depende de país, moeda, dispositivo e recorrência)
- [ ] Confirmar transações de todos os meios de pagamento — cobrança real depende de verificação pessoal e aprovação; Stripe aguarda desconexão do provedor atual

- [x] Colocar a tela de login antes de entrar no Protocolo Bruce Wayne (mantendo o visual e funcionalidades do app)
- [x] Garantir fluxo completo de login (e-mail/senha, cadastro, recuperação de senha, Google e Lovable) e logout seguro
- [x] Testar todas as funcionalidades de ponta a ponta autenticado (Bruce IA, Estudos, Rotina, Configurações, nuvem, mobile e desktop)
- [x] Publicar o app após verificação completa e varredura de segurança limpa
- [x] Ativar pagamentos integrados, cadastrar planos BRUCE PRO (R$ 100/mês) e BRUCE ENTERPRISE e criar tabela de assinaturas
- [x] Implementar tela de limite de créditos / planos BRUCE, checkout integrado, webhook de assinatura, portal do cliente e verificação no servidor
- [x] Verificar build, testes automatizados e fluxo completo no preview (mobile e desktop)
- [x] Revisar fluxo de checkout BRUCE PRO e portal Gerenciar Assinatura (com validação ponta a ponta possível no ambiente)
- [x] Criar infraestrutura de banco de dados, isolamento multiempresa, RBAC por módulo e auditoria do BRUCE ENTERPRISE
- [x] Implementar APIs protegidas do BRUCE ENTERPRISE e integração controlada com o BRUCE AI Core mantendo o BRUCE APP intacto
- [x] Construir interface independente Full Black do BRUCE ENTERPRISE (/enterprise) com todos os módulos (Comercial, Empresarial, Financeiro, Administrativo, Inteligência)
- [x] Executar testes automatizados, verificação de segurança e validação ponta a ponta no navegador (usuário bloqueado + proprietário + IA integrada)
- [x] Liberar créditos ilimitados na IA para acesso proprietário (servidor e interface)
- [x] Exibir créditos no My Workspace com botão "Faça upgrade" quando o saldo zerar
- [x] Remover aviso visual de modo de teste e adicionar funções gerais na área de pagamentos (status, histórico de faturas, forma de pagamento, cancelar/reativar renovação)
- [x] Reorganizar o front-end da tela de login mantendo o visual Full Black
- [x] Criar landing page pública completa Full Black combinando com o design do app em `/` (deslogado)
- [x] Criar rota dedicada `/login` com front-end organizado e retorno para a landing page
- [x] Criar página pública dedicada de Política de Reembolso (`/reembolso`) e linkar as 3 políticas públicas no rodapé para aprovação do checkout real
- [x] Verificar build, testes automatizados e fluxo completo (landing page, login, planos, políticas) em mobile e desktop
- [x] Disponibilizar visualização direta da landing page em `/inicio` (inclusive para contas já logadas) além de `/` para visitantes deslogados
- [x] Ativar opção de pagamento via Pix (com QR Code e Copia e Cola) em Reais (BRL) no checkout dos planos (teste e real), pré-preencher Brasil (BR) e sincronizar liberação imediata de créditos no webhook e pós-checkout
- [x] Validar abertura do checkout em Reais exibindo Pix (QR Code) + Cartão e confirmar liberação imediata de 2.000 créditos no app e na IA
- [ ] Migrar para Stripe integrada — troca autorizada; aguarda desconexão do provedor atual pelo usuário em Pagamentos
- [ ] Incluir nome completo legal nos Termos e Privacidade — aguarda nome confirmado pelo usuário
- [ ] Concluir verificação de identidade — formulário e documentos precisam ser enviados pessoalmente pelo usuário em Pagamentos
- [ ] Confirmar compra real BRUCE PRO e créditos — aguarda Stripe ativa, aprovação e pagamento feito pelo usuário
- [x] Criar e testar painel privado de assinaturas (assinante, plano e próximo pagamento), separação real/teste, atualização e paginação; 20 testes passaram e dados temporários foram removidos
- [x] Preparar atualização para publicação após testes e revisão básica de segurança; publicação solicitada nesta entrega, Stripe e cobrança real seguem bloqueadas conforme itens acima
- [x] Deixar a landing somente com assinaturas, chave Pix/celular e provas sociais reais; única diferença do proprietário é o botão CRM

- [x] Remover o bloco de escolha de plano/periodicidade, nome do pagador e "Gerar QR Code Pix" da tela de planos, substituindo por formulário de avaliação com estrelas e comentário salvo por usuário; botão CRM segue exclusivo de proprietários

- [x] Mostrar a nota com estrelas ao lado das provas sociais na página inicial e na tela de planos (média com uma casa decimal, estrela e quantidade de avaliações), calculada das avaliações reais salvas
