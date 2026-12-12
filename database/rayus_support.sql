create table if not exists public.rayus_support_faq (
 id uuid primary key default gen_random_uuid(),
 category text not null check(char_length(category) between 1 and 80),
 question text not null check(char_length(question) between 1 and 220),
 answer text not null check(char_length(answer) between 1 and 5000),
 link text check(link is null or char_length(link)<=500),
 active boolean not null default true,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.rayus_support_questions (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 question text not null check(char_length(question) between 3 and 1500),
 created_at timestamptz not null default now(),
 resolved boolean not null default false
);
alter table public.rayus_support_faq enable row level security;
alter table public.rayus_support_questions enable row level security;
revoke all on public.rayus_support_faq,public.rayus_support_questions from public,anon,authenticated;
grant select,insert,update on public.rayus_support_faq,public.rayus_support_questions to service_role;
create index if not exists rayus_support_questions_recent on public.rayus_support_questions(resolved,created_at desc);
create index if not exists rayus_support_questions_user on public.rayus_support_questions(user_id);
notify pgrst,'reload schema';

insert into public.rayus_support_faq(category,question,answer,link) select v.category,v.question,v.answer,v.link from (values ('Primeiros passos','Como começo a utilizar a Rayus?','Entre na sua conta, abra Buscar clientes, informe a atividade e a região. Confira os resultados e salve os contatos que deseja acompanhar.','https://rayus.space/'),
('Busca de clientes','Como encontrar novos clientes?','Na aba Buscar clientes, informe o nicho e a região e inicie a busca. Revise os resultados antes de entrar em contato. A disponibilidade de dados varia conforme a região.','https://rayus.space/#search'),
('CRM e retornos','Como agendar um retorno?','Abra o CRM, selecione Nova tarefa ou o card de retorno associado ao lead. Informe dia e horário e salve. O lembrete visual aparece próximo do compromisso.','https://rayus.space/#crm'),
('CRM e retornos','Como transferir um lead?','No CRM, conecte um colega em Minha equipe por meio de um convite. Depois escolha Transferir lead no card real e confirme o destinatário.','https://rayus.space/#crm'),
('Campanhas','Como enviar e-mails?','Na aba Conectar ferramentas, verifique a disponibilidade da conexão Gmail. Em Minhas campanhas, prepare os contatos e a mensagem, respeitando os limites e as autorizações de envio.','https://rayus.space/#campaigns'),
('Automações','Como criar uma automação?','Abra Automações, escolha um modelo ou crie um fluxo em branco. Conecte as etapas, teste o atendimento e gere o link para seu cliente quando estiver pronto.','https://rayus.space/#flow'),
('Conexões','Como usar WhatsApp Business?','Em Conectar ferramentas, abra o WhatsApp Web e vincule seu dispositivo pelo aplicativo WhatsApp Business. Não há conexão com a API nem disparo automático por esse recurso.','https://rayus.space/#settings'),
('Conexões','Como conectar Instagram?','A integração oficial do Instagram está em preparação. Nenhuma conta será conectada antes da autorização oficial da Meta.','https://rayus.space/#settings'),
('Assinatura e pagamentos','Como resolver dúvidas sobre a assinatura?','Consulte a situação da sua assinatura na plataforma. Caso precise verificar uma cobrança, envie sua dúvida ao suporte. Não informe senhas, números completos de cartão ou códigos de segurança.',null),
('Problemas técnicos','O que fazer se a página não carregar?','Confira sua conexão e atualize a página. Se houver alerta de conflito de sincronização, preserve os dados locais e fale com o suporte antes de modificar os registros.',null)) as v(category,question,answer,link) where not exists(select 1 from public.rayus_support_faq f where f.question=v.question);
