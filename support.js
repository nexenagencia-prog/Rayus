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
 root.classList.add('rh-chat');root.onclick=e=>{if(e.target.closest('a[href^="https"]')&&!inline)root.closest('dialog')?.close()};
 let busy=false,lastTopic=null,lastSector=null,epoch=0;
 const top=el('header',null,'rh-head'),heading=el('div',null,'rh-heading');heading.append(el('div','Suporte Rayus','rh-title'),el('small','Assistente de navegação','rh-subtitle'));top.append(el('span','R','rh-brand'),heading);
 if(!inline){const close=btn('×',()=>root.closest('dialog')?.close(),'rh-close');close.setAttribute('aria-label','Fechar suporte');top.append(close)}
 const transcript=el('div',null,'rh-thread');transcript.setAttribute('role','log');transcript.setAttribute('aria-live','polite');
 const form=el('form',null,'rh-compose'),input=el('textarea');input.placeholder='O que você quer fazer na Rayus?';input.setAttribute('aria-label','Escreva sua dúvida');input.maxLength=1500;input.rows=2;input.required=true;const send=el('button','↑','rh-send');send.type='submit';send.setAttribute('aria-label','Enviar pergunta');form.append(input,send);
 const privacy=el('small','Não envie senhas, dados de pagamento ou informações de clientes.','rh-privacy');
 const footer=el('div',null,'rh-foot');footer.append(link('Central de ajuda ↗','/ajuda.html'),link('Falar com suporte','mailto:contato@rayus.space'));
 root.replaceChildren(top,transcript,form,privacy,footer);
 const scroll=()=>{transcript.scrollTop=transcript.scrollHeight;if(inline&&transcript.getBoundingClientRect().bottom>innerHeight)transcript.lastElementChild?.scrollIntoView({block:'nearest',behavior:'auto'})};
 function appendBubble(text,who='bot'){const x=el('div',null,'rh-message rh-'+who);x.append(el('div',text,'rh-bubble'));transcript.append(x);scroll();return x}
 const lock=value=>{busy=value;send.disabled=value;transcript.querySelectorAll('button').forEach(b=>b.disabled=value)};
 function choose(label,fn,cls='rh-option'){return btn(label,()=>{if(!busy)fn()},cls)}
 function group(items){const g=el('div',null,'rh-options rh-branches');g.append(...items);transcript.append(g);scroll();return g}
 function clearOptions(){transcript.querySelectorAll('.rh-branches').forEach(x=>x.remove())}
 function reply(text,after){const seq=++epoch;lock(true);const dots=el('div',null,'rh-typing');dots.setAttribute('aria-label','Preparando resposta');dots.append(el('i'),el('i'),el('i'));transcript.append(dots);scroll();setTimeout(()=>{if(seq!==epoch||!dots.isConnected)return;dots.remove();appendBubble(text);lock(false);after?.();scroll()},Math.min(850,380+text.length/8))}
 const guides=[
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
 function home(){
  epoch++;busy=false;send.disabled=false;lastTopic=null;lastSector=null;transcript.replaceChildren();
  const context=current();
  appendBubble(context?'Precisa de ajuda nesta tela? Posso mostrar como começar ou tirar outra dúvida.':'O que você quer fazer na Rayus?');
  const suggestions=[...new Set([context, ...guides].filter(Boolean))].slice(0,3);
  group([...suggestions.map(g=>choose(g[1],()=>{clearOptions();appendBubble(g[1],'user');explain(g)})),
   choose('Outros assuntos',()=>{clearOptions();group([...new Set(faq.map(x=>x.category))].map(c=>choose(c,()=>category(c))))})]);
 }
 function category(c){clearOptions();appendBubble(c,'user');reply('O que você precisa saber sobre '+c.toLowerCase()+'?',()=>group([...faq.filter(q=>q.category===c).map(q=>choose(q.question,()=>answer(q))),choose('Voltar ao início',home,'rh-muted')]))}
 function next(q,original){if(q?.link&&safe(q.link))transcript.append(link('Abrir recurso ↗',safe(q.link)));group([choose('Resolveu minha dúvida',()=>{clearOptions();reply('Ótimo! Pode escrever outra pergunta quando precisar.',()=>group([choose('Voltar ao início',home,'rh-muted')]))}),choose('Ainda preciso de ajuda',()=>{clearOptions();reply('Me conte o que faltou ou envie a dúvida à equipe.',()=>group([choose('Registrar dúvida para a equipe',()=>register(original||q?.question||'')),choose('Voltar ao início',home,'rh-muted')]))})])}
 function answer(q){clearOptions();appendBubble(q.question,'user');lastTopic=q;reply(q.answer,()=>next(q,q.question))}
 function register(question){if(!question){input.focus();return}clearOptions();lock(true);void req({action:'question',question}).then(()=>{lock(false);reply('Sua dúvida foi registrada para a equipe. Você também pode entrar em contato por e-mail.',()=>group([choose('Voltar ao início',home,'rh-muted')]))}).catch(()=>{lock(false);reply('Não consegui registrar sua dúvida. Entre na sua conta ou fale com o suporte pelo e-mail abaixo.',()=>group([choose('Voltar ao início',home,'rh-muted')]))})}
 function free(raw){const n=tokens(raw);clearOptions();appendBubble(raw,'user');
 if(/^(oi|ola|bom dia|boa tarde|boa noite|tudo bem)[ !?]*$/.test(n)){reply('Olá! Me diga o que você vende ou qual recurso da Rayus quer usar.',()=>group([...new Set(faq.map(x=>x.category))].map(c=>choose(c,()=>category(c)))));return}
 const guide=guides.find(g=>g[2].test(n))||(/^(como funciona|como comeco|por onde comeco|como usar|para que serve)( isso| aqui| essa tela)?$/.test(n)&&current());
 const precise=topicFor(raw);
 if(precise&&(/\b(erro|falha|nao consigo|nao funciona|senha|pagamento|transferir|cancelar|excluir|reembolso|desconectar)\b/.test(n)||tokens(precise.question)===n)){lastTopic=precise;reply(precise.answer,()=>next(precise,raw));return}
 if(guide){explain(guide);return}
 let sector=sectors.find(s=>s[0].split('|').some(k=>has(n,k)));const q=topicFor(raw);
 if(sector)lastSector=sector;else if(lastSector&&(/\b(e|nesse caso|e se|como|isso|tambem)\b/.test(n)))sector=lastSector;
 if(sector&&(!q||['local-search','local-start','local-flow'].includes(q.id))){const flow=q?.id==='local-flow'||/\b(automacao|fluxo|atendimento|perguntas)\b/.test(n);const txt='Para um '+sector[1]+', '+(flow?'você pode organizar a conversa assim:\n\n'+sector[3]+'\n\nAbra Automações, escolha um modelo, conecte as respostas e teste antes de compartilhar.':'comece por identificar quem pode comprar ou contratar seu serviço.\n\n'+sector[2]+'\n\nAbra Buscar clientes, informe o segmento e a região, revise os resultados e salve os contatos relevantes no CRM.');reply(txt,()=>next({link:flow?'/#flow':'/#search'},raw));return}
 if(q){lastTopic=q;reply(q.answer,()=>next(q,raw));return}
 if(lastTopic&&/^(como|e como|onde|qual|e onde|e isso|nao entendi)( |$)/.test(n)){reply('Você quer saber mais sobre '+lastTopic.question.replace(/\?$/,'').toLowerCase()+'? Diga qual etapa está causando dificuldade.',()=>group([choose('Ver passos novamente',()=>answer(lastTopic)),choose('Registrar dúvida para a equipe',()=>register(raw))]));return}
 reply('Ainda não encontrei uma resposta específica para essa pergunta. Você quer descobrir quem pode comprar seu produto, criar uma automação, resolver uma questão do CRM ou falar com a equipe? Se puder, diga o que você vende e o que quer fazer.',()=>group([choose('Buscar clientes',()=>category('Busca de clientes')),choose('Automações',()=>category('Automações')),choose('CRM',()=>category('CRM e retornos')),choose('Registrar dúvida para a equipe',()=>register(raw))]));
 }
 form.onsubmit=e=>{e.preventDefault();const raw=input.value.trim();if(busy||raw.length<2)return;input.value='';free(raw);input.focus()};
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
 const launcher=btn('Suporte',()=>{if(!dialog.open){mount(dialog);dialog.showModal()}},'rh-launch');launcher.setAttribute('aria-haspopup','dialog');
 const dialog=el('dialog',null,'rh-dialog');dialog.setAttribute('aria-label','Central de ajuda');document.body.append(dialog);shell.append(launcher);
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
