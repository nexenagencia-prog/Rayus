# Rayus — integração Instagram (fase inicial, não publicada)

Local: Conectar ferramentas > Instagram. Separado do editor geral de Automações.
Escopo inicial: conta profissional (Business/Creator), conexão via Instagram Login, caixa de entrada Direct, resposta manual, regras de comentários/Direct, opções rápidas e links comerciais, encaminhamento humano. Publicação e métricas em fase posterior.

## Implementação
- A base de regras neste branch é pura, sem chamadas externas ou IA. Aceita comentário ou Direct, texto exato normalizado ou qualquer mensagem, filtro por publicação e escopo obrigatório da conta. Ignora mensagens próprias, eventos vencidos, opt-out e pausa. Testes unitários em tests/instagram-rules.test.js.
- Próximo: OAuth state de uso único vinculado à sessão, callback HTTPS, token de acesso criptografado no servidor e revogação. A interface não deve afirmar conexão até autorização e verificação reais.
- Webhook HTTPS: validar desafio e assinatura HMAC do corpo bruto; resolver conta vinculada, deduplicar eventos de modo transacional, persistir fila e aplicar limites. Uma resposta privada inicial por comentário, dentro de sete dias (excluir Live nesta fase); continuar somente após interação válida do destinatário, janela padrão de 24 horas. Sem disparos frios. Aplicar limites da Meta e mecanismos de pausa/opt-out, sem reenvio em resultado ambíguo.
- Usar somente permissões instagram_business_basic, instagram_business_manage_messages, instagram_business_manage_comments na primeira fase. Botões de compra e respostas rápidas devem usar formatos suportados pela API.
- Caixa de entrada, configurações de regras e dados separados por usuário/conta; não transferir consentimento automaticamente ao CRM. Evitar duplicidade de mensagens, links inseguros e vazamento de tokens.
- Regras locais: não contratar ManyChat nem IA. Custos de infraestrutura e eventuais serviços opcionais não são garantidos como zero.

## Pré-requisitos para conexão real
Criar/configurar aplicativo Meta em https://developers.facebook.com/apps/, adicionar produto Instagram, configurar URL de callback e webhook quando implementados, usuários de teste, política de privacidade e exclusão de dados. Fornecer credenciais apenas em variáveis protegidas no Vercel; não em Git, logs ou chat. Definir IG_APP_ID, IG_APP_SECRET, IG_WEBHOOK_VERIFY_TOKEN, IG_TOKEN_ENCRYPTION_KEY e versão de API suportada. A revisão/Advanced Access da Meta é necessária para atender contas externas ao ambiente de testes.
Documentação: https://developers.facebook.com/documentation/business-messaging/instagram-messaging/ e https://developers.facebook.com/docs/instagram/platform/instagram-api/changelog/
Não publicar nem ativar envios antes de OAuth, webhooks, isolamento, idempotência e teste real com conta de desenvolvimento aprovados.
