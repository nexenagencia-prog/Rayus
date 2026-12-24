(function(){
'use strict';
const base='/api/workspace?support=1',defaults=window.RAYUS_HELP_DEFAULTS||[],sectors=window.RAYUS_HELP_SECTORS||[];
const el=(tag,txt,cls)=>{const x=document.createElement(tag);if(txt!=null)x.textContent=txt;if(cls)x.className=cls;return x};
const btn=(txt,fn,cls)=>{const x=el('button',txt,cls);x.type='button';x.onclick=fn;return x};
const link=(txt,href)=>{const x=el('a',txt,'rh-link');x.href=href;return x};
const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const safe=v=>{try{const u=new URL(v,location.origin);return (u.protocol==='https:'&&(!u.username&&!u.password))?u.href:''}catch{return ''}};
async function req(body,admin=false){const r=await fetch(base+(admin?'&admin=1':''),{credentials:'same-origin',cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(10000)});const d=await r.json();if(!r.ok)throw Error(d.error||'Não foi possível concluir.');return d}
let faq=defaults.slice(),loaded=false;async function load(){if(loaded)return;try{const d=await req();if(Array.isArray(d.faq)){const local=new Map(defaults.map(q=>[norm(q.question),q]));faq=[...defaults];for(const q of d.faq){const i=faq.findIndex(x=>norm(x.question)===norm(q.question));if(i<0)faq.push(q);else if(!local.has(norm(q.question))||!q.id?.startsWith('base-')){const original=faq[i];if(q.answer.length>=original.answer.length)faq[i]={...original,...q,keywords:original.keywords}}}loaded=true}}catch{}}

const tokens=v=>norm(v).replace(/[^a-z0-9]+/g,' ').trim();
const has=(q,k)=>(' '+q+' ').includes(' '+tokens(k)+' ');
const topicFor=(q)=>{const n=tokens(q);let best=null,score=0;for(const row of faq){let v=tokens(row.question)===n?100:0;for(const k of (row.keywords||'').split('|').filter(Boolean))if(has(n,k))v+=k.includes(' ')?5:3;const words=tokens(row.question).split(' ').filter(w=>w.length>4&&!['como','quero','posso','sobre','fazer','utilizar'].includes(w));for(const w of words)if(has(n,w))v+=1;if(v>score){score=v;best=row}}return score>=3?best:null};
function mount(root,inline=false){
 root.classList.add('rh-chat');root.onclick=e=>{if(e.target.closest('a')&&!inline)root.closest('dialog')?.close()};
 let busy=false,lastTopic=null,lastSector=null,epoch=0;
 const top=el('header',null,'rh-head');top.setAttribute('aria-label','Suporte Rayus');
 if(!inline){const close=btn('×',()=>root.closest('dialog')?.close(),'rh-close');close.setAttribute('aria-label','Fechar suporte');top.append(close)}
 const transcript=el('div',null,'rh-thread');transcript.setAttribute('role','log');transcript.setAttribute('aria-live','polite');
 const form=el('form',null,'rh-compose'),input=el('textarea');input.placeholder='Escreva sua dúvida';input.setAttribute('aria-label','Escreva sua dúvida');input.maxLength=1500;input.rows=1;input.oninput=()=>{input.style.height='36px';input.style.height=Math.min(input.scrollHeight,100)+'px'};input.required=true;const send=el('button','↑','rh-send');send.type='submit';send.setAttribute('aria-label','Enviar pergunta');const more=btn('+',()=>{if(!busy)topics()},'rh-more');more.setAttribute('aria-label','Outros assuntos e contato');form.append(more,input,send);
 const privacy=el('small','Não envie senhas, dados de pagamento ou informações de clientes.','rh-privacy');
 const footer=el('div',null,'rh-foot');footer.append(link('Central de ajuda ↗','/ajuda.html'),link('Falar com suporte','mailto:contato@rayus.space'));
 root.replaceChildren(top,transcript,form,privacy,footer);
 const scroll=()=>{transcript.scrollTop=transcript.scrollHeight;if(inline&&transcript.getBoundingClientRect().bottom>innerHeight)transcript.lastElementChild?.scrollIntoView({block:'nearest',behavior:'auto'})};
 function appendBubble(text,who='bot'){const x=el('div',null,'rh-message rh-'+who);x.append(el('div',text,'rh-bubble'));transcript.append(x);scroll();return x}
 const lock=value=>{busy=value;send.disabled=value;transcript.querySelectorAll('button').forEach(b=>b.disabled=value)};
 function choose(label,fn,cls='rh-option'){return btn(label,()=>{if(!busy)fn()},cls)}
 function group(items){const g=el('div',null,'rh-options rh-branches');g.append(...items);transcript.append(g);scroll();return g}
 function clearOptions(){transcript.querySelectorAll('.rh-branches, a.rh-link').forEach(x=>x.remove())}
 function reply(text,after){const seq=++epoch;lock(true);const dots=el('div',null,'rh-typing');dots.setAttribute('aria-label','Preparando resposta');dots.append(el('i'),el('i'),el('i'));transcript.append(dots);scroll();setTimeout(()=>{if(seq!==epoch||!dots.isConnected)return;dots.remove();appendBubble(text);lock(false);after?.();scroll();const messages=transcript.querySelectorAll('.rh-bot');messages[messages.length-1]?.scrollIntoView({block:'nearest'})},Math.min(850,380+text.length/8))}
 const guides=[
 ['workspace','Organizar tarefas',/workspace|tarefa|kanban/,'Abra Workspace e escolha a coluna em que a tarefa deve começar. Use Nova tarefa e escreva um título que indique a próxima ação. Depois de salvar, arraste o cartão para a próxima coluna quando o trabalho avançar.'],
  ['expert','Preparar uma abordagem',/agente|expert|direct|instagram/,'No Agente Expert, escolha Instagram ou e-mail. Descreva o público, a cidade e a oferta. Por exemplo, “Encontre clínicas em Canoas para oferecer fotografia”. Revise cada mensagem antes de enviar.'],
  ['campaigns','Criar uma campanha',/campanha|disparo|enviar email/,'Escolha o canal no topo de Minhas campanhas. No e-mail, conecte o Gmail e crie a campanha. Adicione os contatos autorizados e revise a mensagem. No WhatsApp, abra cada conversa individualmente.'],
  ['settings','Conectar o Gmail',/gmail|conectar ferramenta/,'Em Conectar ferramentas, procure Gmail e selecione a conta que vai enviar os e-mails. Se a conexão falhar, confira se a janela de autorização abriu e se você escolheu a conta certa.'],
  ['crm','Agendar um retorno',/retorno|follow up|lembrete/,'No CRM, abra o contato e defina o dia e a hora do retorno. Para remarcar, toque na data ou no horário no cartão de retorno agendado.'],
  ['my-account','Calcular quantas vendas faltam',/meta mensal|ticket|simulador|quantas vendas/,'Em Minha conta, abra Editar metas e confira a parcela e o número de parcelas. Arraste a barra para simular a receita mensal. A Rayus desconta as vendas registradas e arredonda para cima o número de vendas que faltam.'],
  ['flow','Personalizar uma automação',/automac|fluxo/,'Edite a pergunta e a mensagem de abertura no modelo de venda de serviços. Toque em Continuar no editor para ajustar as respostas. Confira a prévia antes de criar o link do cliente.'],
  ['search','Melhorar uma busca',/sem resultado|nao encontrou|nao encontra|nenhum resultado|nao apareceu/,'Tente um segmento por vez, como “dentista”. Selecione a cidade sugerida e aumente o raio. Para pesquisar o estado inteiro, use a UF no campo de localização.']
 ];
 const current=()=>guides.find(([id])=>location.hash.split('/')[0]==='#'+id);
 function explain([id,question,,answer]){
  lastSector=null;lastTopic={id,question,answer,link:'/#'+id};
  reply(answer,()=>next(lastTopic,question));
 }
 let step=0;
 const paths=[
 'M10 4Q11 13 20 14Q11 15 10 24Q9 15 0 14Q9 13 10 4M19 0Q19 5 24 5Q19 5 19 10Q19 5 14 5',
 'M8 6V5Q8 2 11 2H13Q16 2 16 5V6H19Q23 6 23 10V18Q23 21 19 21H5Q1 21 1 18V10Q1 6 5 6ZM10 6H14V4H10Z',
 'M3 18Q6 14 6 10Q6 4 12 4Q18 4 18 10Q18 14 21 18ZM9 19H15Q12 25 9 19M0 9Q0 4 5 2L6 4Q3 5 2 10ZM24 9Q24 4 19 2L18 4Q21 5 22 10Z',
 'M5 2H19Q21 2 21 5V20Q21 23 18 23H6Q3 23 3 20V5Q3 2 5 2ZM6 12L11 17L18 9L16.5 7.5L11 14L7.5 10.5Z'
 ];
 function icon(i){
  const box=el('span',null,'rh-symbol');
  box.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path fill-rule="evenodd" d="'+paths[i]+'"/></svg>';
  return box;
 }
 function chat(){transcript.querySelector('.rh-welcome')?.remove();privacy.hidden=footer.hidden=false}
 function topics(){
  chat();clearOptions();
  group([...new Set(faq.map(q=>q.category))].map(c=>choose(c,()=>category(c))).concat(choose('Voltar ao início',home)));
  transcript.scrollTop=transcript.lastElementChild.offsetTop-transcript.offsetTop;
 }
 function home(){
  epoch++;lock(false);lastTopic=lastSector=null;step=0;transcript.replaceChildren();
  privacy.hidden=footer.hidden=true;
  const panel=el('div',null,'rh-welcome'),title=el('h2','Olá! Como posso');
  title.append(el('span','ajudar você?'));
  panel.append(icon(0),title,el('div','Escolha um assunto','rh-caption'));
  const cards=[
   ['Buscar clientes','Encontre empresas por região.',()=>free('Como encontrar novos clientes?')],
   ['Agendar um retorno','Defina um lembrete no CRM.',()=>free('Como agendar um retorno?')],
   ['Outros assuntos','Explore os recursos da Rayus.',topics]
  ];
  cards.forEach(([name,desc,action],i)=>{
   const button=choose('',()=>{chat();action()},'rh-card'),label=el('span',name);
   label.append(el('small',desc));button.append(icon(i+1),label);panel.append(button);
  });
  transcript.append(panel);transcript.scrollTop=0;
 }
 function steps(q){
  const a=q?.answer||'';
  return a.split(/^1[.)] /.test(a)?/\n(?=\d+[.)] )/:/(?<=\.) (?=[A-ZÀ-Ú])/).filter(Boolean);
 }
 function walk(i){
  const q=lastTopic,list=steps(q);
  clearOptions();step=Math.max(0,Math.min(i,list.length-1));
  reply('Etapa '+(step+1)+' de '+list.length+'\n'+list[step].replace(/^\d+[.)]\s*/,''),()=>{
   if(step===list.length-1){next(q,q.question);return}
   group([choose('Próxima etapa',()=>walk(step+1)),...(step?[choose('Etapa anterior',()=>walk(step-1))]:[]),
    choose('Travei aqui',()=>{clearOptions();reply('O que aparece na sua tela nesta etapa? Descreva o botão que não encontrou ou a mensagem de erro, sem dados pessoais.',()=>next(q,q.question+' — etapa '+(step+1)))})]);
  });
 }
 function category(c){lastTopic=lastSector=null;clearOptions();appendBubble(c,'user');reply('O que você precisa saber sobre '+c.toLowerCase()+'?',()=>group([...faq.filter(q=>q.category===c).map(q=>choose(q.question,()=>answer(q))),choose('Voltar ao início',home,'rh-muted')]))}
 function next(q,original){step=0;if(q?.link&&safe(q.link))transcript.append(link('Abrir recurso ↗',safe(q.link)));group([...(q===lastTopic&&steps(q).length>1?[choose('Ver uma etapa por vez',()=>walk(0))]:[]),choose('Resolveu minha dúvida',()=>{clearOptions();reply('Ótimo! Pode escrever outra pergunta quando precisar.',()=>group([choose('Voltar ao início',home,'rh-muted')]))}),choose('Ainda preciso de ajuda',()=>{clearOptions();reply('Me conte o que faltou ou envie a dúvida à equipe.',()=>group([choose('Registrar dúvida para a equipe',()=>register(original||q?.question||'')),choose('Voltar ao início',home,'rh-muted')]))})])}
 function answer(q){clearOptions();appendBubble(q.question,'user');lastTopic=q;reply(q.answer,()=>next(q,q.question))}
 function register(question){if(!question){input.focus();return}clearOptions();lock(true);void req({action:'question',question}).then(()=>{lock(false);reply('Sua dúvida foi registrada para a equipe. Você também pode entrar em contato por e-mail.',()=>group([choose('Voltar ao início',home,'rh-muted')]))}).catch(()=>{lock(false);reply('Não consegui registrar sua dúvida. Entre na sua conta ou fale com o suporte pelo e-mail abaixo.',()=>group([choose('Voltar ao início',home,'rh-muted')]))})}
 function free(raw){const n=tokens(raw);chat();clearOptions();appendBubble(raw,'user');
 if(lastTopic&&steps(lastTopic).length>1){
  const numbered=n.match(/^(?:nao entendi |voltar para )?(?:a |o )?(?:etapa|passo) (\d+)$/);
  if(numbered&&+numbered[1]>0&&+numbered[1]<=steps(lastTopic).length){walk(+numbered[1]-1);return}
  if(/^(e agora|proxim[oa]( etapa| passo)?|ja fiz|feito|continuar|avancei|deu certo)$/.test(n)){walk(step+1);return}
  if(/^(voltar|anterior|etapa anterior)$/.test(n)){walk(step-1);return}
  if(/^(nao entendi|como assim|passo a passo|me guia|onde clico|como faco)$/.test(n)){walk(step);return}
 }
 if(/^(estou perdida|to perdida|estou perdido|to perdido|nao sei (por onde comecar|o que fazer)|por onde comeco|me ajuda|como comecar)$/.test(n)){
  reply('Qual é o seu objetivo agora? Posso acompanhar você em cada etapa.',()=>group([choose('Encontrar clientes',()=>free('Como encontrar novos clientes?')),choose('Agendar um retorno',()=>free('Agendar um retorno')),choose('Organizar tarefas',()=>free('Organizar tarefas')),choose('Outros assuntos',topics)]));return
 }
 if(/^(oi|ola|bom dia|boa tarde|boa noite|tudo bem)[ !?]*$/.test(n)){reply('Olá! Me diga o que você vende ou qual recurso da Rayus quer usar.',()=>group([...new Set(faq.map(x=>x.category))].map(c=>choose(c,()=>category(c)))));return}
 const guide=guides.find(g=>g[2].test(n))||(/^(como funciona|como comeco|por onde comeco|como usar|para que serve)( isso| aqui| essa tela)?$/.test(n)&&current());
 const precise=topicFor(raw);
 if(/^(como encontrar novos clientes|buscar clientes|como buscar clientes)$/.test(n)){
  const q=faq.find(x=>tokens(x.question)==='como encontrar novos clientes');
  if(q){lastTopic=q;reply(q.answer,()=>next(q,raw));return}
 }
 if(guide&&/sem resultado|nenhum resultado|nao encontrou/.test(n)){explain(guide);return}
 if(precise&&(/\b(erro|falha|nao consigo|nao funciona|senha|pagamento|transferir|cancelar|excluir|reembolso|desconectar)\b/.test(n)||tokens(precise.question)===n)){lastTopic=precise;reply(precise.answer,()=>next(precise,raw));return}
 if(guide){explain(guide);return}
 let sector=sectors.find(s=>s[0].split('|').some(k=>has(n,k)));const q=topicFor(raw);
 if(sector)lastSector=sector;else if(lastSector&&(/\b(e|nesse caso|e se|como|isso|tambem)\b/.test(n)))sector=lastSector;
 if(sector&&(!q||['local-search','local-start','local-flow'].includes(q.id))){const flow=q?.id==='local-flow'||/\b(automacao|fluxo|atendimento|perguntas)\b/.test(n);const txt='Para um '+sector[1]+', '+(flow?'você pode organizar a conversa assim:\n\n'+sector[3]+'\n\nAbra Automações, escolha um modelo, conecte as respostas e teste antes de compartilhar.':'comece por identificar quem pode comprar ou contratar seu serviço.\n\n'+sector[2]+'\n\nAbra Buscar clientes, informe o segmento e a região, revise os resultados e salve os contatos relevantes no CRM.');lastTopic={question:raw,answer:txt,link:flow?'/#flow':'/#search'};reply(txt,()=>next(lastTopic,raw));return}
 if(q){lastTopic=q;reply(q.answer,()=>next(q,raw));return}
 if(lastTopic&&/^(como|e como|onde|qual|e onde|e isso|nao entendi)( |$)/.test(n)){reply('Você quer saber mais sobre '+lastTopic.question.replace(/\?$/,'').toLowerCase()+'? Diga qual etapa está causando dificuldade.',()=>group([choose('Ver passos novamente',()=>answer(lastTopic)),choose('Registrar dúvida para a equipe',()=>register(raw))]));return}
 reply('Ainda não encontrei uma resposta específica para essa pergunta. Você quer descobrir quem pode comprar seu produto, criar uma automação, resolver uma questão do CRM ou falar com a equipe? Se puder, diga o que você vende e o que quer fazer.',()=>group([choose('Buscar clientes',()=>category('Busca de clientes')),choose('Automações',()=>category('Automações')),choose('CRM',()=>category('CRM e retornos')),choose('Registrar dúvida para a equipe',()=>register(raw))]));
 }
 form.onsubmit=e=>{e.preventDefault();const raw=input.value.trim();if(busy||!raw)return;input.value='';input.style.height='36px';free(raw);input.focus()};
 input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!busy)form.requestSubmit()}});
 home();void load();
}
async function admin(root){let data;try{data=await req(null,true)}catch{return}root.hidden=false;
 function render(){root.replaceChildren(el('h2','Gerenciar central de ajuda'),el('p','Cadastre respostas públicas. As dúvidas recebidas ficam restritas à administração.'));
 const form=el('form',null,'rh-admin-form'),fields={};for(const [k,label,tag,max] of [['category','Categoria','input',80],['question','Pergunta','input',220],['answer','Resposta','textarea',5000],['link','Link HTTPS (opcional)','input',500]]){const l=el('label',label),x=el(tag);x.maxLength=max;x.required=k!=='link';l.append(x);form.append(l);fields[k]=x}
 let editing=null;const active=el('input');active.type='checkbox';active.checked=true;const l=el('label','Publicar resposta');l.prepend(active);const status=el('p');status.setAttribute('role','status');const submit=el('button','Salvar resposta');form.append(l,submit,btn('Limpar',()=>{editing=null;form.reset();active.checked=true;submit.textContent='Salvar resposta'},'rh-muted'),status);
 form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{await req({action:'save',id:editing,...Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value])),active:active.checked});data=await req(null,true);loaded=false;render()}catch(err){status.textContent=err.message;submit.disabled=false}};
 root.append(form,el('h3','Respostas cadastradas'));
 for(const q of data.faq){const row=el('div',null,'rh-admin-row');row.append(el('strong',q.question),el('small',q.active?'Publicada':'Oculta'),btn('Editar',()=>{editing=q.id;for(const k in fields)fields[k].value=q[k]||'';active.checked=q.active;submit.textContent='Salvar alterações';form.scrollIntoView({block:'start'});fields.category.focus()}));root.append(row)}
 root.append(el('h3','Dúvidas recebidas'));if(!data.questions.length)root.append(el('p','Nenhuma dúvida pendente.'));
 for(const q of data.questions){const row=el('div',null,'rh-admin-row');row.append(el('p',q.question),el('small',new Date(q.created_at).toLocaleString('pt-BR')),btn('Criar resposta',()=>{editing=null;form.reset();fields.question.value=q.question.slice(0,220);fields.category.focus();form.scrollIntoView({block:'start'})}),btn('Marcar resolvida',async()=>{try{await req({action:'resolve',id:q.id});data=await req(null,true);render()}catch(err){status.textContent=err.message}}));root.append(row)}
 }render()}
 function boot(){const main=document.getElementById('rayusHelpRoot');if(main){mount(main,true);const a=document.getElementById('rayusHelpAdmin');if(a)void admin(a);return}
 const shell=document.querySelector('.shell');if(!shell)return;
 const launcher=btn('Suporte',()=>{if(!dialog.open){if(!dialog.childElementCount)mount(dialog);dialog.showModal()}},'rh-launch');launcher.setAttribute('aria-haspopup','dialog');
 const dialog=el('dialog',null,'rh-dialog');dialog.setAttribute('aria-label','Central de ajuda');document.body.append(dialog);shell.append(launcher);
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
