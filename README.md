# RAYUS

Inteligência comercial autônoma, multissetorial. Da oportunidade ao fechamento.

## Executar

Aplicação estática sem dependências de build. Sirva a raiz por HTTP (por exemplo, `python -m http.server 8000`) e abra `http://localhost:8000`. Pode ser hospedada como site estático. Nenhum deploy foi realizado neste commit.

## Disponível no piloto

- Dashboard com métricas da base local, sem faturamento fictício.
- Cadastro e edição de ofertas independentes (produto ou serviço), descrição, público-alvo, preço, preço mínimo, condições, portfólio por links e argumentos.
- Filtros de prospecção por oferta, nicho, cidade, raio e quantidade; registro de parâmetros e histórico. Não consulta um provedor real.
- CRM com cadastro, edição, importação JSON, fonte e evidência de autorização. Importações entram como pendentes, sem consentimento presumido.
- Campanhas em rascunho com seleção de contatos autorizados, mensagem inicial e visualização do contexto da oferta.
- Configuração de personalidade e regras do agente.
- Exportação JSON e persistência local no navegador. Não há autenticação, armazenamento remoto, sincronização entre dispositivos, upload de arquivos ou envio de mensagens.

A referência Codexa foi usada como direção de componentes modulares, indicadores operacionais e transições. As fontes Manrope e DM Mono, paleta escura com verde e animações CSS são escolhas desta implementação; não são uma cópia verificada do template.

## Arquitetura de produção proposta

1. Backend autenticado e banco relacional com isolamento por workspace. Entidades: workspaces, membros, ofertas, itens de portfólio, contatos, consentimentos, buscas, campanhas, destinatários, conversas, mensagens, propostas, pagamentos e eventos de auditoria. Armazenar arquivos privados com controle de acesso e links temporários.
2. Adaptador server-side para provedor de dados empresariais licenciado para busca e armazenamento previstos. Validar origem, deduplicação, geolocalização e limites. Qualificar por relevância comercial verificável, sem inferir atributos sensíveis.
3. Integração oficial WhatsApp Business: templates aprovados quando necessários, webhook autenticado, controle de opt-in por canal e escopo, opt-out, idempotência, fila com limites e registro de entregas. Jamais iniciar campanhas somente porque um número é público. Desabilitar destinatários quando revogarem consentimento.
4. Agente de IA no servidor com contexto restrito à oferta da campanha, identificação como assistente virtual, ferramentas limitadas, validação determinística de preços e condições, encaminhamento humano para exceções, proteção contra injeção de prompt e registro de decisões. Não inventar portfólio nem compromissos.
5. Propostas versionadas, contratos e checkout; reconhecer vendas e receita somente após confirmação verificável do provedor de pagamentos.
6. Métricas reais de funil, custos, entregas, resposta, conversão, opt-out e receita. Limites de orçamento e pausa imediata das campanhas.
7. Testes de integração e segurança, políticas de privacidade, retenção e exclusão de contatos, conformidade LGPD, monitoramento e revisão de custos.

Credenciais devem existir exclusivamente no servidor/gerenciador de segredos. Não adicionar chaves, tokens ou listas reais de clientes a este repositório público.

## Teste manual do piloto

1. Cadastrar duas ofertas com preços e portfólios diferentes.
2. Recarregar o navegador e verificar persistência.
3. Registrar um contato de teste pendente e outro fictício autorizado (somente dados de teste).
4. Criar uma campanha: apenas o contato autorizado deve aparecer como elegível.
5. Visualizar campanha e confirmar o contexto da oferta correta.
6. Revogar autorização e verificar a contagem atual de elegíveis.
7. Salvar uma busca e verificar que não aparecem resultados inventados.
8. Exportar o JSON e conferir os dados.

Não usar dados pessoais reais no piloto local. O projeto ainda não é um sistema comercial pronto para produção.
