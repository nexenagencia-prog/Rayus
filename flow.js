'use strict';
(()=>{
const root=document.getElementById('flow-root'),params=new URLSearchParams(location.search),editor=params.get('editor')==='1',publicId=params.get('id')||'';
const $=s=>document.querySelector(s),uid=()=>crypto.randomUUID(),types={message:'Mensagem',question:'Pergunta',input:'Resposta aberta',image:'Fotografia',video:'Vídeo',capture:'Captura de contato',payment:'Pagamento',link:'Link externo',end:'Encerramento'},icons={message:'✦',question:'?',image:'▧',video:'▷',capture:'◎',payment:'$',link:'↗',end:'✓'};
const h=(tag,attrs={},...children)=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs)){if(v===null||v===undefined)continue;if(k==='class')e.className=v;else if(k.startsWith('on')&&typeof v==='function')e.addEventListener(k.slice(2),v);else if(k==='value')e.value=v;else if(k==='text')e.textContent=v;else e.setAttribute(k,String(v))}for(const c of children.flat(Infinity)){if(c===null||c===undefined)continue;e.append(c instanceof Node?c:document.createTextNode(String(c)))}return e};
const button=(text,fn,cls='secondary')=>h('button',{type:'button',class:cls,onclick:fn},text);
const label=(text,field)=>h('label',{},text,field);
const input=(v,fn,attrs={})=>{const el=h('input',attrs);el.value=v||'';el.addEventListener('input',()=>fn(el.value));return el};
const textarea=(v,fn)=>{const el=h('textarea',{maxlength:6000,rows:4});el.value=v||'';el.addEventListener('input',()=>fn(el.value));return el};
const select=(v,options,fn)=>{const el=h('select',{},options.map(([value,text])=>h('option',{value},text)));el.value=v||'';el.addEventListener('change',()=>fn(el.value));return el};
const copy=async value=>{try{await navigator.clipboard.writeText(value);return true}catch{window.prompt('Copie o link:',value);return false}};
const url=(value,image=false)=>{if(image&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]{1,350000}$/.test(value||''))return value;try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}};
function videoPlayer(media,title){const embed=yt(media);if(embed)return h('iframe',{src:embed,title:title||'Vídeo',allow:'fullscreen; encrypted-media; picture-in-picture',allowfullscreen:'',referrerpolicy:'strict-origin-when-cross-origin',loading:'lazy',style:'width:100%;aspect-ratio:16/9;border:0'});if(/\.(mp4|webm|ogg)(?:[?#]|$)/i.test(media))return h('video',{src:media,controls:'',playsinline:'',preload:'metadata',style:'width:100%;aspect-ratio:16/9'});return h('a',{href:media,target:'_blank',rel:'noopener noreferrer',class:'cta'},'Assistir vídeo')}
function yt(v){try{const u=new URL(v);let id='';if(u.hostname==='youtu.be')id=u.pathname.slice(1).split('/')[0];if(['youtube.com','www.youtube.com','m.youtube.com'].includes(u.hostname))id=u.searchParams.get('v')||u.pathname.split('/')[2]||'';return /^[A-Za-z0-9_-]{11}$/.test(id)?'https://www.youtube-nocookie.com/embed/'+id:''}catch{return ''}}
async function api(action,id='',data){const query=new URLSearchParams({action,...(id?{id}:{})});const r=await fetch('/api/flow?'+query,{method:data===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(18000),...(data===undefined?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})});const x=await r.json().catch(()=>({}));if(!r.ok)throw Error(x.error||'Não foi possível concluir.');return x}
let draft=null,record={id:'',revision:0,active:false},selected='',dirty=false,busy=false,zoom=1,canvas=null,stage=null,edges=null,panel=null,notice=null,toolbar=null,linkRow=null;
const node=(type,title,text,x,y)=>({id:uid(),type,title,text,url:'',buttons:type==='end'?[]:[{label:'Continuar',target:''}],x,y});
const connect=(n,items)=>{n.buttons=items.map(([label,target])=>({label,target:target.id}))};
const questionIdeas=[
 ['site-status','Sites · diagnóstico','Qual é a situação do seu site hoje?','Quero entender seu momento para apresentar a solução mais adequada.',['Já tenho um site','Ainda não tenho site']],
 ['site-goal','Sites · objetivo','O que você gostaria que seu site resolvesse?','Qual resultado faria mais diferença para o seu negócio?',['Atrair novos clientes','Melhorar a autoridade','Converter mais contatos']],
 ['site-block','Sites · objeção','O que mais dificulta investir em um novo site agora?','Assim consigo apresentar opções que façam sentido para você.',['Investimento','Tempo para implementar','Não sei qual solução escolher']],
 ['site-time','Sites · prazo','Quando você gostaria de colocar seu novo site no ar?','Isso ajuda a definir a melhor estratégia de lançamento.',['Ainda neste mês','Nos próximos 60 dias','Estou avaliando']],
 ['service-goal','Serviços · necessidade','Qual resultado você deseja alcançar?','Conte em qual etapa você está para direcionarmos a proposta.',['Resolver uma necessidade imediata','Melhorar meus resultados','Conhecer possibilidades']],
 ['photo','Fotografia · finalidade','Qual tipo de fotografia você precisa?','Assim podemos indicar a cobertura ou produção mais adequada.',['Evento','Retrato profissional','Produtos ou marca']],
 ['health','Estética e saúde · interesse','Qual atendimento você gostaria de conhecer?','Escolha uma opção para receber informações sobre os serviços, sem substituir uma avaliação profissional.',['Conhecer tratamentos','Agendar avaliação','Tirar dúvidas']],
 ['speaker','Palestras · público','Qual é o perfil do público do seu evento?','Isso ajuda a direcionar o tema e a abordagem da apresentação.',['Equipe comercial','Lideranças','Público geral']],
 ['marketing','Marketing · objetivo','Qual é sua prioridade comercial neste momento?','Vamos identificar o foco antes de recomendar uma estratégia.',['Gerar leads','Aumentar conversões','Fortalecer a marca']],
 ['decision','Comercial · próximo passo','Qual próximo passo faz mais sentido para você?','Você pode explorar as opções ou conversar com nossa equipe.',['Receber proposta','Ver exemplos','Falar com alguém']]
];

const RAYUS_START_CHECKOUT='https://rayus.space/purchase.html?plan=start';
const RAYUS_START_WHATSAPP='https://wa.me/5551985402367?text='+encodeURIComponent('Olá! Conheci a Rayus e gostaria de conversar sobre o plano Start.');
function startDemoFlow(){
 const e=node('capture','Qual é o seu nome e WhatsApp?','Olá! Vamos conhecer um pouco do seu negócio para apresentar a Rayus.',40,180);
 const a=node('input','Qual é o seu nicho de atuação?','Por exemplo: fotografia, estética, advocacia, criação de sites, consultoria ou outro serviço.',400,180);
 const b=node('question','Quantos potenciais clientes você gostaria de prospectar?','Pense na sua meta de novos contatos por mês.',760,180);
 const c=node('question','Qual é o valor médio do seu serviço ou produto?','Assim você consegue avaliar o potencial de uma nova oportunidade comercial.',1120,180);
 const d=node('question','Qual é seu maior desafio para conquistar clientes?','Vamos entender o que mais faz diferença para o seu negócio.',1480,180);
 const q=node('question','Quer contratar o Rayus Start agora?','Encontre potenciais clientes por nicho e região e organize sua prospecção. Se preferir, converse diretamente com nossa equipe.',1840,180);
 const p=node('link','Contratar Rayus Start','Acesse o checkout oficial e confira as condições de contratação.',2200,40);
 p.url=RAYUS_START_CHECKOUT;
 const w=node('link','Falar com alguém','Converse diretamente com nossa equipe pelo WhatsApp.',2200,420);
 w.url=RAYUS_START_WHATSAPP;
 const f=node('end','Obrigado pelo interesse!','Você pode voltar e escolher outra opção quando quiser. A contratação depende da confirmação do pagamento.',2560,180);
 connect(e,[['Começar',a]]);
 connect(a,[['Continuar',b]]);
 connect(b,[['Até 50 contatos',c],['De 51 a 200 contatos',c],['De 201 a 500 contatos',c],['Mais de 500 contatos',c]]);
 connect(c,[['Até R$ 500',d],['De R$ 501 a R$ 2.000',d],['De R$ 2.001 a R$ 5.000',d],['Acima de R$ 5.000',d]]);
 const benefits=[
 node('message','Crie novas oportunidades além das indicações','Use a busca por nicho e região para identificar empresas que podem ter interesse no seu serviço, sem depender apenas da sua rede atual.',1840,40),
 node('message','Encontre empresas com mais direcionamento','Defina o perfil e a localização do cliente que deseja prospectar e priorize os meios de contato disponíveis.',1840,440),
 node('message','Construa uma rotina comercial','Organize a abordagem, teste mensagens e acompanhe as respostas. A conversão depende da oferta, do público e do atendimento.',1840,840),
 node('message','Organize a prospecção em um só lugar','Centralize contatos e campanhas para acompanhar os próximos passos de cada oportunidade.',1840,1240)];
 connect(d,[['Dependo muito de indicações',benefits[0]],['Não sei onde encontrar clientes',benefits[1]],['Quero aumentar minhas vendas',benefits[2]],['Quero organizar minha prospecção',benefits[3]]]);
 for(const benefit of benefits)connect(benefit,[['Conhecer o plano Start',q]]);
 q.x=2200;q.y=440;p.x=w.x=2560;f.x=2920;
 connect(q,[['Contratar o plano Start',p],['Falar com alguém',w]]);
 connect(p,[['Finalizar atendimento',f]]);
 connect(w,[['Finalizar atendimento',f]]);
 return {name:'Rayus Start — Qualificação e contratação',brand:'Rayus',color:'#00d9c0',logo:'https://rayus.space/favicon.svg',start:e.id,nodes:[e,a,b,c,d,...benefits,q,p,w,f]};
}

function salesTemplate(kind){
 const defs={
 service:{name:'Venda de sites',nodes:[
 ['a','question','Seu site está trazendo oportunidades?','Quero entender seu momento antes de sugerir uma solução.',[['Já tenho site','b'],['Ainda não tenho','c']]],
 ['b','question','O que está limitando os resultados?','Vamos identificar o que precisa ser corrigido.',[['Poucos contatos','d'],['Visual desatualizado','e'],['Difícil de atualizar','f']]],
 ['c','question','Qual é o objetivo do seu primeiro site?','O projeto deve atender à sua estratégia comercial.',[['Gerar contatos','d'],['Transmitir autoridade','e'],['Mostrar serviços e produtos','f']]],
 ['d','message','Transforme visitas em conversas','Uma página com mensagem clara, chamadas para ação e contato direto pode reduzir barreiras para novos clientes.',[['Ver próximos passos','g']]],
 ['e','message','Sua presença digital precisa transmitir confiança','Design, portfólio e prova social podem ajudar o visitante a entender o valor do seu negócio.',[['Ver próximos passos','g']]],
 ['f','message','Tenha uma presença digital mais funcional','Estruture suas informações, serviços e canais de atendimento de acordo com sua rotina.',[['Ver próximos passos','g']]],
 ['g','question','O que você precisa avaliar antes de decidir?','Escolha o que mais pesa na contratação.',[['Investimento','h'],['Prazo','i'],['Portfólio e qualidade','j'],['Quero uma proposta','k']]],
 ['h','message','Investimento alinhado ao escopo','Podemos definir prioridades e apresentar uma proposta compatível com o seu projeto, sem prometer valores antes do diagnóstico.',[['Solicitar proposta','k']]],
 ['i','question','Quando deseja publicar o site?','O prazo depende do escopo e dos materiais disponíveis.',[['Neste mês','k'],['Nos próximos 60 dias','k'],['Ainda estou avaliando','k']]],
 ['j','message','Conheça a proposta visual','Peça exemplos de projetos e avalie como a solução pode ser adaptada à sua marca.',[['Solicitar exemplos','k']]],
 ['k','capture','Vamos desenhar sua proposta?','Informe seu contato para receber uma orientação personalizada e sem compromisso.',[['Enviar solicitação','z']]],
 ['z','end','Solicitação recebida','Obrigado! A equipe poderá conversar com você sobre seu projeto.',[]]]},
 offer:{name:'Venda de serviços',nodes:[
 ['a','question','O que você precisa resolver hoje?','Vamos descobrir qual solução faz mais sentido para você.',[['Tenho uma necessidade urgente','b'],['Quero melhorar meus resultados','c'],['Estou comparando opções','d']]],
 ['b','question','Qual é a sua urgência?','Isso ajuda a organizar o atendimento.',[['Ainda esta semana','e'],['Neste mês','e']]],
 ['c','input','Qual resultado você quer alcançar?','Descreva sua meta em poucas palavras.',[['Continuar','e']]],
 ['d','question','O que você mais valoriza ao contratar?','Queremos orientar sua decisão.',[['Qualidade','e'],['Investimento','f'],['Prazo','e']]],
 ['e','question','Como prefere avançar?','Podemos preparar uma proposta ou esclarecer dúvidas.',[['Receber orçamento','g'],['Entender como funciona','h']]],
 ['f','message','Vamos definir um escopo adequado','O investimento depende da necessidade e do formato escolhido. Solicite uma proposta para avaliar as condições.',[['Pedir orçamento','g']]],
 ['h','message','Atendimento orientado ao seu objetivo','A equipe pode explicar as etapas, responsabilidades e condições antes de você contratar.',[['Conversar com a equipe','g']]],
 ['g','capture','Receba atendimento personalizado','Informe seu contato e a equipe poderá retornar sobre sua solicitação.',[['Enviar','z']]],
 ['z','end','Obrigado pelo interesse','Sua solicitação foi registrada.',[]]]},
 booking:{name:'Agendamento',nodes:[
 ['a','question','Como podemos atender você?','Vamos organizar sua solicitação de horário.',[['Primeiro atendimento','b'],['Já sou cliente','c'],['Quero tirar dúvidas','d']]],
 ['b','input','Qual serviço você gostaria de agendar?','Escreva o nome do serviço ou descreva sua necessidade.',[['Continuar','e']]],
 ['c','question','Qual é o motivo do retorno?','Selecione a alternativa que corresponde ao atendimento.',[['Continuidade','e'],['Novo atendimento','b'],['Reagendamento','e']]],
 ['d','message','Podemos esclarecer suas dúvidas','A equipe pode orientar sobre serviços, valores e disponibilidade antes da confirmação.',[['Solicitar retorno','g'],['Escolher horário','e']]],
 ['e','question','Qual período é melhor para você?','Escolha sua preferência; a disponibilidade será confirmada pela equipe.',[['Manhã','f'],['Tarde','f'],['Noite','f']]],
 ['f','input','Qual dia ou data você prefere?','Informe a data desejada e, se possível, uma alternativa.',[['Continuar','g']]],
 ['g','capture','Para confirmar seu atendimento','Deixe seu nome e contato para a equipe retornar com a disponibilidade.',[['Solicitar horário','z']]],
 ['z','end','Solicitação enviada','Seu horário ainda não está confirmado. Aguarde o retorno da equipe.',[]]]}
 };
 const spec=defs[kind],byKey=new Map(spec.nodes.map(([key,type,title,text],i)=>[key,node(type,title,text,40+(i%4)*360,40+Math.floor(i/4)*430)]));
 for(const [key,type,title,text,links] of spec.nodes)connect(byKey.get(key),links.map(([label,to])=>[label,byKey.get(to)]));
 return {name:spec.name,brand:'Minha empresa',color:'#3455d7',logo:'',start:byKey.get('a').id,nodes:[...byKey.values()]};
}

function template(kind){
 if(kind==='rayus-start')return startDemoFlow();
 if(['service','offer','booking'].includes(kind))return salesTemplate(kind);
 const blank=kind==='blank',service=kind==='service',booking=kind==='booking';
 if(service){
 const a=node('question','Qual é a situação do seu site hoje?','Quero entender seu momento para apresentar a solução mais adequada ao seu negócio.',40,210);
 const b=node('question','O que mais precisa melhorar no seu site atual?','Vamos identificar o que está impedindo seu site de gerar mais resultados.',340,40);
 const c=node('question','O que você espera do seu primeiro site?','Um site pode fortalecer sua autoridade, gerar contatos e preparar o visitante para comprar.',340,350);
 const d=node('message','Um site que trabalha a favor do seu negócio','Nossa proposta é construir uma experiência digital personalizada, com navegação intuitiva, conteúdo estratégico e caminhos claros para o atendimento.',640,80);
 const g=node('question','Qual é sua maior preocupação neste momento?','Quero apresentar uma solução compatível com o que você precisa.',940,80);
 const v=node('message','Vamos encontrar o melhor formato','Podemos conversar sobre escopo, investimento, prazo e exemplos de projetos antes de você decidir.',1240,40);
 const e=node('capture','Receba uma proposta personalizada','Deixe seu contato para conversarmos sobre seu projeto, sem compromisso.',1540,40);
 const f=node('end','Obrigado pelo interesse!','Recebemos sua solicitação. Nossa equipe poderá entrar em contato sobre seu projeto.',1840,40);
 connect(a,[['Já tenho um site',b],['Ainda não tenho site',c]]);
 connect(b,[['Atrair mais clientes',d],['Modernizar o design',d],['Melhorar as conversões',d]]);
 connect(c,[['Construir autoridade',d],['Gerar contatos',d],['Apresentar meus serviços',d]]);
 connect(d,[['Conhecer as possibilidades',g],['Solicitar proposta',e]]);
 connect(g,[['Investimento',v],['Prazo de entrega',v],['Quero ver exemplos',v]]);
 connect(v,[['Conversar sobre meu projeto',e],['Voltar',g]]);
 connect(e,[['Finalizar',f],['Voltar',v]]);
 return {name:'Venda de sites',brand:'Minha empresa',color:'#3455d7',logo:'',start:a.id,nodes:[a,b,c,d,g,v,e,f]};
 }
 const a=node('question',blank?'Boas-vindas':service?'Você já possui um site?':booking?'Como podemos ajudar?':'O que você procura?',blank?'Olá! Como podemos ajudar?':service?'Escolha a opção que melhor representa o seu negócio.':booking?'Escolha o tipo de atendimento.':'Escolha o que deseja conhecer.',40,160);
 const b=node('message',service?'Redesign de site':booking?'Agendar atendimento':'Apresentação','Personalize aqui a apresentação, os diferenciais e as condições.',340,40);
 const c=node('message',service?'Seu primeiro site':booking?'Solicitar informações':'Orçamento personalizado','Explique a solução para este perfil de cliente.',340,280);
 const d=node('question','Próximo passo','Deseja receber uma proposta ou conhecer mais?',640,160);
 const e=node('capture','Vamos conversar','Deixe seu nome e contato para receber atendimento.',940,40);
 const f=node('end','Obrigado!','Recebemos sua solicitação. Até breve!',1240,40);
 if(blank){a.title='Olá! Seja bem-vindo';a.text='Personalize esta mensagem de boas-vindas e escolha as respostas abaixo.';a.x=40;a.y=180;b.x=400;b.y=40;c.x=400;c.y=430;b.title='Conhecer soluções';c.title='Solicitar orçamento';connect(a,[['Conhecer soluções',b],['Solicitar orçamento',c]]);connect(b,[['Finalizar',f]]);connect(c,[['Finalizar',f]]);f.x=760;f.y=180;return {name:'Nova automação',brand:'Minha empresa',color:'#3455d7',logo:'',start:a.id,nodes:[a,b,c,f]}}
 connect(a,[[service?'Sim':booking?'Agendar':'Conhecer serviços',b],[service?'Ainda não':booking?'Tirar dúvidas':'Pedir orçamento',c]]);connect(b,[['Continuar',d],['Voltar',a]]);connect(c,[['Continuar',d],['Voltar',a]]);connect(d,[['Quero conversar',e],['Voltar ao início',a]]);connect(e,[['Finalizar',f],['Voltar',d]]);
 return {name:service?'Venda de sites':booking?'Agendamento':'Venda de serviços',brand:'Minha empresa',color:'#3455d7',logo:'',start:a.id,nodes:[a,b,c,d,e,f]};
}
function message(t,error=false){if(notice){const el=notice;el.textContent=t;el.classList.toggle('error',error);if(el.classList.contains('flow-transient-notice')){clearTimeout(el.flowTimer);el.flowTimer=setTimeout(()=>{el.textContent='';el.classList.remove('error')},error?10000:5000)}}else root.append(h('p',{class:'notice'+(error?' error':'')},t))}

let assistTimer=0,assistLast=0,assistSeen=new Set();
function flowWide(on){if(window.parent!==window)window.parent.postMessage({type:'rayus:flow-wide',active:!!on},location.origin)}
function flowMain(){return home()}
const flowNorm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
function assistIssue(n){
 if(!n||!draft)return null;
 const generic=v=>!String(v||'').trim()||/^(nova opcao|nova pergunta|pergunta|continuar|resposta|mensagem)$/.test(flowNorm(v));
 if(n.type==='question'&&(!n.text.trim()||generic(n.title)))return {key:'question',msg:'Sua pergunta pode ficar mais clara.'};
 if(n.type==='question'&&(!n.buttons.length||n.buttons.some(b=>generic(b.label))))return {key:'answers',msg:'Quer oferecer respostas mais úteis ao cliente?'};
 if(n.type!=='end'&&n.buttons.some(b=>!draft.nodes.some(x=>x.id===b.target)))return {key:'connection',msg:'Há uma resposta sem próxima etapa.'};
 if(n.type==='message'&&!n.text.trim())return {key:'message',msg:'Esta mensagem ainda está vazia.'};
 if(n.type==='image'&&!url(n.url,true))return {key:'image',msg:'Este card ainda não tem fotografia.'};
 return null;
}
function scheduleAssist(){
 clearTimeout(assistTimer);if(!draft||!editor)return;
 assistTimer=setTimeout(()=>{if(!draft||busy||document.querySelector('dialog[open]')||Date.now()-assistLast<30000)return;const n=draft.nodes.find(x=>x.id===selected),issue=assistIssue(n);if(!issue||assistSeen.has(n.id+':'+issue.key))return;assistSeen.add(n.id+':'+issue.key);assistLast=Date.now();showAssist(n,issue)},2200);
}
function showAssist(n,issue){
 const wrap=root.querySelector('.flow-single-toolbar');if(!wrap)return;
 wrap.querySelector('.flow-assist-prompt')?.remove();
 const prompt=h('aside',{class:'flow-assist-prompt',role:'status'},h('div',{class:'flow-assist-top'},h('span',{class:'flow-assist-dot'},'✦'),h('strong',{},'Assistente Rayus')),h('p',{},issue.msg+' Quer ajuda nesta etapa?'),h('div',{class:'row'},button('Sim',()=>{prompt.remove();assistDialog(n.id)},''),button('Não',()=>prompt.remove())));
 wrap.append(prompt);setTimeout(()=>prompt.remove(),20000);
}
function assistIdeas(n){
 const prev=draft.nodes.filter(v=>v.buttons.some(b=>b.target===n.id)),context=flowNorm([draft.name,draft.brand,n.title,n.text,...prev.flatMap(v=>[v.title,v.text,...v.buttons.filter(b=>b.target===n.id).map(b=>b.label)])].join(' '));
 const topics=[[/\b(site|landing|pagina|web design)\b/,'site'],[/\b(foto|fotografia|fotografo|ensaio)\b/,'photo'],[/\b(marketing|trafego|leads|social media)\b/,'marketing'],[/\b(estetica|clinica|tratamento)\b/,'health'],[/\b(palestra|evento corporativo)\b/,'speaker']];
 const topic=topics.find(([re])=>re.test(context))?.[1];
 let ideas=questionIdeas.filter(q=>q[0]===topic||q[0].startsWith((topic||'none')+'-'));
 const intent=flowNorm(n.title+' '+n.text+' '+prev.flatMap(v=>v.buttons.filter(b=>b.target===n.id).map(b=>b.label)).join(' '));
 if(/orcamento|proposta|investimento|preco|valor/.test(intent))ideas.unshift(['budget','Orçamento','O que você precisa incluir na sua proposta?','Escolha a opção que melhor descreve sua necessidade.',['Quero uma proposta personalizada','Quero conhecer as opções','Prefiro falar com alguém']]);
 if(/agendar|agenda|horario/.test(intent))ideas.unshift(['schedule','Agendamento','Qual período funciona melhor para você?','Selecione sua preferência para continuarmos.',['Manhã','Tarde','Prefiro combinar um horário']]);
 if(/prazo|urgencia|quando/.test(intent))ideas.unshift(['timing','Prazo','Quando pretende começar?','Assim conseguimos orientar o próximo passo.',['O quanto antes','Nas próximas semanas','Estou pesquisando']]);
 return [...ideas,...questionIdeas.filter(q=>['service-goal','decision'].includes(q[0]))].filter((q,i,all)=>all.findIndex(v=>v[0]===q[0])===i).slice(0,5);
}
function assistDialog(id=selected){
 const n=draft?.nodes.find(x=>x.id===id);if(!n)return;
 let d=$('#flow-assist-dialog');if(!d){d=h('dialog',{id:'flow-assist-dialog','aria-labelledby':'flow-assist-title'});document.body.append(d)}
 const issue=assistIssue(n),content=h('div',{class:'stack flow-assist-content'},h('div',{class:'row spread'},h('h2',{id:'flow-assist-title'},'Assistente Rayus'),button('Fechar',()=>d.close())),h('p',{},'Sugestões para '+(n.title||types[n.type])+'. Você escolhe o que aplicar.'));
 const apply=(fn)=>{if(!draft?.nodes.includes(n))return;fn();d.close();change();choose(n.id);message('Sugestão aplicada. Revise antes de publicar.')};
 if(n.type==='question'){
 const suggestions=assistIdeas(n);
 for(const q of suggestions){const actions=h('div',{class:'row'},button('Usar pergunta',()=>apply(()=>{n.title=q[2];n.text=q[3]})),button('Sugerir respostas',()=>apply(()=>{const existing=new Set(n.buttons.map(b=>flowNorm(b.label)));const generic=n.buttons.filter(b=>!b.target&&/^(|continuar|nova opcao|resposta)$/.test(flowNorm(b.label)));for(const v of q[4]){if(existing.has(flowNorm(v)))continue;const slot=generic.shift();if(slot){slot.label=v;existing.add(flowNorm(v))}else if(n.buttons.length<12){n.buttons.push({label:v,target:''});existing.add(flowNorm(v))}}})));content.append(h('section',{class:'flow-suggestion'},h('strong',{},q[2]),h('p',{},q[3]),h('small',{},q[4].join(' · ')),actions))}
 }
 if(n.type==='message'&&!n.text.trim())content.append(h('section',{class:'flow-suggestion'},h('strong',{},'Mensagem de apresentação'),h('p',{},'Conte como sua solução funciona, quais benefícios oferece e o que o cliente deve fazer a seguir.'),button('Inserir estrutura',()=>apply(()=>{n.text='Conheça nossa solução. Vamos entender sua necessidade e apresentar as opções disponíveis. Escolha como deseja continuar.'}))));
 if(n.type!=='end')for(const b of n.buttons.filter(b=>!draft.nodes.some(x=>x.id===b.target))){
 const choices=[['','Selecione a próxima etapa'],...draft.nodes.filter(x=>x.id!==n.id).map(x=>[x.id,x.title||types[x.type]])];const pick=select('',choices,()=>{});
 content.append(h('section',{class:'flow-suggestion'},h('strong',{},'Conectar: '+(b.label||'Resposta')),h('small',{},'Defina o que o cliente verá depois de escolher esta opção.'),pick,button('Conectar etapa existente',()=>{if(pick.value)apply(()=>b.target=pick.value);else pick.focus()}),button('Criar próxima etapa',()=>{if(draft.nodes.length>=300){message('Limite de etapas atingido.',true);return}const v=node('question','Qual o próximo passo?','Como podemos ajudar você a continuar?',Math.min(40000,n.x+400),n.y);while(draft.nodes.some(x=>Math.abs(x.x-v.x)<320&&Math.abs(x.y-v.y)<420)&&v.y<39000)v.y+=440;v.buttons=[{label:'Receber mais informações',target:''},{label:'Falar com a equipe',target:''}];draft.nodes.push(v);b.target=v.id;d.close();change();choose(v.id);focusMapNode(v,40,40)})));
 }
 if(n.type==='image'&&!url(n.url,true))content.append(h('section',{class:'flow-suggestion'},h('strong',{},'Adicionar uma fotografia'),h('small',{},'Use uma foto do produto, serviço ou portfólio.'),button('Voltar ao card',()=>{d.close();choose(n.id);focusMapNode(n,40,40)})));
 if(content.children.length===2)content.append(h('p',{},issue?.msg||'Nenhum ajuste estrutural identificado nesta etapa. Você pode revisar o texto e testar a conversa.'));
 d.replaceChildren(content);d.showModal();
}

function change(){dirty=true;scheduleAssist();}
let quickDirty=false;
function clearEditor(){clearTimeout(assistTimer);assistSeen.clear();flowWide(false);draft=null;selected='';dirty=false;notice=null}
function sampleBuilder(sample,meta,onSaved){
 let first=sample.nodes.find(n=>n.id===sample.start);
 installEditorStyles();
 let current=first;
 const fields=h('div',{class:'rxSampleFields'}),map=h('div',{class:'rxSampleMap canvas',tabindex:0,'aria-label':'Mapa mental da automação'}),graph=h('div',{class:'rxSampleGraph'}),summary=h('small',{class:'rxSampleSummary'}),feedback=h('small',{class:'rxQuickFeedback',role:'status'});
 const nameField=input(sample.name,v=>{sample.name=v;modified()},{maxlength:120,placeholder:'Nome do mapa'});
 const save=button('Salvar mapa',()=>saveQuick('save'),'');
 const publish=button('Criar link',()=>shareQuick('general'),'rxQuickPublish');
 const instagram=button('Instagram',()=>shareQuick('instagram'),'secondary rxQuickShare');
 const external=button('Link externo',()=>shareQuick('external'),'secondary rxQuickShare');
 instagram.title='Gerar link de atendimento para a bio e os stories do Instagram';external.title='Gerar link de atendimento para sites e outros canais';
 const advanced=button('Editor avançado',()=>{if(busy)return;if(!validName())return;const modifiedDraft=quickDirty||!meta.id;quickDirty=false;enterFlowEditor();record={...meta};draft=sample;selected=current.id;dirty=modifiedDraft;zoom=1;build();const n=draft.nodes.find(n=>n.id===selected);if(n)focusMapNode(n,40,40)},'secondary');
 const mapSave=button('Salvar mapa',()=>saveQuick('save'),'secondary rxMapSave');
 const editorToggle=button('Ocultar editor',()=>toggleQuickEditor(),'secondary rxQuickEditorToggle');
 const focusToggle=button('⛶',()=>toggleQuickFocus(),'secondary rxQuickFocusToggle');
 focusToggle.title='Ampliar mapa';focusToggle.setAttribute('aria-label','Ampliar mapa');focusToggle.setAttribute('aria-pressed','false');
 const mapHeader=h('div',{class:'rxSampleMapHead'},h('div',{class:'rxMapTitle'},h('h3',{},'Mapa mental'),summary),h('div',{class:'rxMapViewActions'},editorToggle,focusToggle),h('div',{class:'rxSampleMapActions'},mapSave,publish,instagram,external));
 map.append(graph);
 const zoomIndicator=h('output',{class:'rxZoomIndicator','aria-label':'Zoom atual'},'100%');
 const panToggle=button('✥',()=>toggleQuickPan(),'secondary rxQuickPan');
 panToggle.title='Mover mapa';panToggle.setAttribute('aria-label','Mover mapa');panToggle.setAttribute('aria-pressed','false');
 const rail=h('div',{class:'flow-map-rail rxQuickRail','aria-label':'Controles do mapa'},button('+',()=>setQuickZoom(quickZoom*1.25)),button('−',()=>setQuickZoom(quickZoom/1.25)),button('⌗',fitQuick),panToggle,button('↔',()=>organizeQuick()),zoomIndicator);
 ['Aumentar zoom','Diminuir zoom','Enquadrar todos os cards','Mover mapa','Organizar cards'].forEach((label,i)=>{const b=rail.children[i];b.title=label;b.setAttribute('aria-label',label)});
 const section=h('section',{class:'rxSample rxSampleFull'},h('aside',{class:'rxSampleEditor'},h('h2',{},'Personalize a mensagem'),label('Nome do mapa',nameField),fields,h('div',{class:'rxQuickActions'},save,advanced)),h('section',{class:'rxSampleMapPanel editor flow-premium'},mapHeader,map,rail,feedback));
 let editorHidden=matchMedia('(max-width:700px), (max-width:1000px) and (orientation:portrait)').matches,quickFocus=false,editorBeforeFocus=editorHidden;
 function updateQuickLayout(){
  section.classList.toggle('rxEditorHidden',editorHidden);
  section.classList.toggle('rxMapFocus',quickFocus);
  section.closest('.flow-always-workspace')?.classList.toggle('rxFocusView',quickFocus);
  editorToggle.textContent=editorHidden?'Editar':'Ocultar editor';
  editorToggle.setAttribute('aria-expanded',String(!editorHidden));
  editorToggle.setAttribute('aria-label',editorHidden?'Mostrar editor de mensagens':'Ocultar editor de mensagens');
  focusToggle.textContent=quickFocus?'↙':'⛶';focusToggle.setAttribute('aria-pressed',String(quickFocus));
  focusToggle.title=quickFocus?'Restaurar mapa e lista':'Ampliar mapa';focusToggle.setAttribute('aria-label',focusToggle.title);
 }
 function toggleQuickEditor(){
  if(quickFocus){quickFocus=false;editorHidden=false}else editorHidden=!editorHidden;
  updateQuickLayout();
 }
 function toggleQuickFocus(){
  if(quickFocus){quickFocus=false;editorHidden=editorBeforeFocus}else{editorBeforeFocus=editorHidden;quickFocus=true;editorHidden=true}
  updateQuickLayout();
 }
 updateQuickLayout();
 function shareQuick(channel){
  if(busy)return;
  if(meta.active&&!quickDirty){showClientLink(meta.id,channel);return}
  void saveQuick('publish',channel);
 }
 function modified(){quickDirty=true;feedback.textContent='Alterações não salvas.'}
 function validName(){
  const reveal=()=>{if(editorHidden||quickFocus){quickFocus=false;editorHidden=false;updateQuickLayout()}};
  if(!sample.name.trim()){reveal();nameField.focus();feedback.textContent='Informe o nome do mapa.';return false}
  if(!first.title.trim()){reveal();chooseStep(first);fields.querySelector('input')?.focus();feedback.textContent='Preencha a primeira mensagem.';return false}return true;
 }
 async function saveQuick(action,channel='general'){
  if(busy||!validName())return;
  busy=true;feedback.textContent=action==='publish'?'Publicando…':'Salvando…';
  // Block edits while the revision-checked write is in progress.
  const controls=[...section.querySelectorAll('button,input,textarea,select')].filter(el=>!el.disabled);controls.forEach(el=>el.disabled=true);
  try{
   const snapshot=JSON.stringify(sample),result=await api(action,meta.id,{draft:JSON.parse(snapshot),revision:meta.revision});
   if(!section.isConnected)return;
   meta={id:result.id,revision:result.revision,active:result.active};quickDirty=JSON.stringify(sample)!==snapshot;onSaved(meta,sample);feedback.textContent=action==='publish'?'Link publicado.':'Mapa salvo.';
   if(action==='publish')showClientLink(meta.id,channel);
  }catch(e){if(section.isConnected)feedback.textContent=e.message||'Não foi possível salvar.'}finally{controls.forEach(el=>el.disabled=false);busy=false}
 }
 function chooseStep(n,focus=false){first=sample.nodes.find(v=>v.id===sample.start)||sample.nodes[0];current=n;drawFields();drawMap(focus)}
 function addBranch(source,opt){
  if(sample.nodes.length>=300)return;
  const next=node('question','Nova pergunta','',Math.min(40000,source.x+360),source.y);
  while(sample.nodes.some(n=>Math.abs(n.x-next.x)<320&&Math.abs(n.y-next.y)<420)&&next.y<39000)next.y+=440;
  next.buttons=[];sample.nodes.push(next);opt.target=next.id;modified();return next;
 }
 function drawFields(){
  const titles=current===first?'Pergunta inicial':'Título da etapa';
  const title=input(current.title,v=>{current.title=v;modified();drawMap()},{maxlength:120,placeholder:'Digite sua pergunta'});
  const messageField=textarea(current.text,v=>{current.text=v;modified();drawMap()});
  messageField.rows=3;messageField.placeholder='Escreva a mensagem';
  const choiceList=h('div',{class:'rxSampleChoices'});
  for(const [i,b] of current.buttons.entries()){
   const target=()=>sample.nodes.find(n=>n.id===b.target);
   const options=[['','Sem conexão'],...sample.nodes.filter(n=>n.id!==current.id).map(n=>[n.id,n.title||types[n.type]])];
   if(b.target===current.id)options.push([current.id,current.title||types[current.type]]);
   const targetSelect=select(b.target,options,v=>{b.target=v;modified();drawFields();drawMap()});
   const next=button(target()?'Editar próxima etapa':'Criar próxima etapa',()=>{const n=target()||addBranch(current,b);if(n)chooseStep(n,true)},'secondary');
   const remove=current.type==='input'?null:button('×',()=>{current.buttons.splice(i,1);modified();drawFields();drawMap()},'secondary rxSampleRemove');
   if(remove){remove.title='Remover botão';remove.setAttribute('aria-label','Remover botão '+(i+1))}
   choiceList.append(h('div',{class:'rxSampleChoice'},h('div',{class:'rxSampleChoiceHead'},h('small',{},'Botão '+(i+1)),remove),label('Resposta',input(b.label,v=>{b.label=v;modified();drawMap()},{maxlength:100,placeholder:'Texto do botão'})),label('Destino',targetSelect),next));
  }
  const add=current.type==='end'||current.type==='input'?null:button('+ Adicionar botão e resposta',()=>{
   if(current.buttons.length>=12||sample.nodes.length>=300)return;
   const opt={label:'Nova opção',target:''};current.buttons.push(opt);addBranch(current,opt);drawFields();drawMap();
   fields.querySelector('.rxSampleChoice:last-child input')?.focus();
  },'secondary');
  if(add)add.disabled=current.buttons.length>=12||sample.nodes.length>=300;
  fields.replaceChildren(h('div',{class:'rxSampleStepHead'},h('small',{},current===first?'Etapa inicial':types[current.type]),current!==first?button('Voltar ao início',()=>chooseStep(first,true),'secondary'):null),label(titles,title),label('Mensagem',messageField),choiceList);if(add)fields.append(add);
 }
 let quickStage=null,quickEdges=null,quickCards=new Map(),quickZoom=1,quickX=0,quickY=0,initialLayout=!meta.id,quickPanMode=false,quickPinching=false,activeInteraction=null;
 const clampZoom=z=>Math.max(.1,Math.min(3,z));
 function applyQuickTransform(){
  if(quickStage)quickStage.style.transform='translate('+quickX+'px,'+quickY+'px) scale('+quickZoom+')';
  zoomIndicator.textContent=Math.round(quickZoom*100)+'%';
 }
 function toggleQuickPan(){
  quickPanMode=!quickPanMode;map.classList.toggle('flow-pan-mode',quickPanMode);panToggle.setAttribute('aria-pressed',String(quickPanMode));
 }
 function cancelInteraction(){if(activeInteraction){const cancel=activeInteraction;activeInteraction=null;cancel()}}
 const cardResize=new ResizeObserver(()=>{if(!busy)drawQuickEdges()});
 function syncFields(n){
  if(n!==current)return;
  const title=fields.querySelector(':scope > label input'),text=fields.querySelector(':scope > label textarea');
  if(title&&title.value!==n.title)title.value=n.title;
  if(text&&text.value!==n.text)text.value=n.text;
  fields.querySelectorAll('.rxSampleChoice input').forEach((field,i)=>{if(n.buttons[i]&&field.value!==n.buttons[i].label)field.value=n.buttons[i].label});
 }
 function activeCard(n){
  if(current!==n){current=n;drawFields()}
  for(const [id,card] of quickCards)card.classList.toggle('selected',id===n.id);
  drawQuickEdges();
 }
 function drawQuickEdges(){
  if(!quickStage?.isConnected||!quickEdges?.isConnected)return;
  const width=Math.max(960,...sample.nodes.map(n=>n.x+(quickCards.get(n.id)?.offsetWidth||280)+80));
  const height=Math.max(570,...sample.nodes.map(n=>n.y+(quickCards.get(n.id)?.offsetHeight||240)+80));
  quickStage.style.width=width+'px';quickStage.style.height=height+'px';applyQuickTransform();
  quickEdges.setAttribute('width',width);quickEdges.setAttribute('height',height);quickEdges.replaceChildren();
  const base=quickStage.getBoundingClientRect();
  let links=0;
  for(const n of sample.nodes){
   const source=quickCards.get(n.id);if(!source)continue;
   n.buttons.forEach((opt,i)=>{
    const dest=quickCards.get(opt.target),port=source.querySelectorAll('.flow-port')[i];if(!dest||!port)return;links++;
    const a=port.getBoundingClientRect(),b=dest.getBoundingClientRect(),x=(a.left+a.width/2-base.left)/quickZoom,y=(a.top+a.height/2-base.top)/quickZoom,X=(b.left-base.left)/quickZoom,Y=(b.top+b.height/2-base.top)/quickZoom,c=Math.max(36,Math.hypot(X-x,Y-y)*.36),active=n.id===current?.id||opt.target===current?.id;
    const path=n.id===opt.target?'M '+x+' '+y+' C '+(x+60)+' '+(y+80)+' '+(X-60)+' '+(Y+80)+' '+X+' '+Y:'M '+x+' '+y+' C '+(x+c)+' '+y+' '+(X-c)+' '+Y+' '+X+' '+Y;
    if(active)quickEdges.append(svgPart('path',{d:path,fill:'none',stroke:'#a7a1e8','stroke-width':5,opacity:.14,class:'premium-edge-glow'}));
    quickEdges.append(svgPart('path',{d:path,fill:'none',stroke:active?'#a7a1e8':'#50535a','stroke-width':active?1.8:1.2,class:active?'premium-edge-active':'premium-edge'}),svgPart('circle',{cx:X,cy:Y,r:3.2,fill:active?'#86d5c8':'#50535a'}));
   });
  }
  summary.textContent=sample.nodes.length+(sample.nodes.length===1?' etapa':' etapas')+' · '+links+(links===1?' conexão':' conexões');
 }
 function organizeQuick(mark=true){
  const byId=new Map(sample.nodes.map(n=>[n.id,n])),depth=new Map([[sample.start,0]]),queue=[byId.get(sample.start)];
  if(!queue[0])return;
  for(let i=0;i<queue.length;i++)for(const b of queue[i].buttons){const n=byId.get(b.target);if(n&&!depth.has(n.id)){depth.set(n.id,depth.get(queue[i].id)+1);queue.push(n)}}
  const last=Math.max(...depth.values())+1,ys=new Map();
  for(const n of sample.nodes){const level=depth.get(n.id)??last;const y=ys.get(level)||40;n.x=Math.min(40000,40+level*360);n.y=Math.min(40000,y);ys.set(level,y+(quickCards.get(n.id)?.offsetHeight||300)+55);const card=quickCards.get(n.id);if(card){card.style.left=n.x+'px';card.style.top=n.y+'px'}}
  if(mark)modified();drawQuickEdges();
 }
 function focusQuick(n){
  if(!n)return;quickX=24-n.x*quickZoom;quickY=24-n.y*quickZoom;applyQuickTransform();
 }
 function setQuickZoom(z,anchorX,anchorY){
  const r=map.getBoundingClientRect(),ax=anchorX===undefined?r.width/2:anchorX-r.left,ay=anchorY===undefined?r.height/2:anchorY-r.top;
  const gx=(ax-quickX)/quickZoom,gy=(ay-quickY)/quickZoom;quickZoom=clampZoom(z);
  quickX=ax-gx*quickZoom;quickY=ay-gy*quickZoom;applyQuickTransform();
 }
 function fitQuick(){
  if(!sample.nodes.length)return;
  const minX=Math.min(...sample.nodes.map(n=>n.x)),minY=Math.min(...sample.nodes.map(n=>n.y)),maxX=Math.max(...sample.nodes.map(n=>n.x+(quickCards.get(n.id)?.offsetWidth||280))),maxY=Math.max(...sample.nodes.map(n=>n.y+(quickCards.get(n.id)?.offsetHeight||300)));
  const w=Math.max(1,maxX-minX),height=Math.max(1,maxY-minY);
  quickZoom=clampZoom(Math.min(1,Math.max(1,map.clientWidth-48)/w,Math.max(1,map.clientHeight-48)/height));
  quickX=(map.clientWidth-w*quickZoom)/2-minX*quickZoom;quickY=(map.clientHeight-height*quickZoom)/2-minY*quickZoom;applyQuickTransform();
 }
 function quickWire(port,n,opt){
  port.addEventListener('click',e=>{if(e.detail===0&&!busy){const d=port.closest('.ux-choice')?.querySelector('details');if(d)d.open=true}});
  port.addEventListener('pointerdown',e=>{
   if(busy||quickPinching||quickPanMode||e.button!==0)return;e.preventDefault();e.stopPropagation();cancelInteraction();port.setPointerCapture(e.pointerId);
   const origin=port.getBoundingClientRect(),startX=e.clientX,startY=e.clientY;let moved=false;
   const line=svgPart('path',{fill:'none',stroke:'#a7a1e8','stroke-width':2,'stroke-dasharray':'5 4'});quickEdges.append(line);
   const cleanup=()=>{port.removeEventListener('pointermove',move);port.removeEventListener('pointerup',end);port.removeEventListener('pointercancel',cancel);port.removeEventListener('lostpointercapture',cancel);line.remove();if(activeInteraction===cancel)activeInteraction=null};
   const cancel=()=>cleanup();
   const move=ev=>{if(quickPinching||ev.pointerId!==e.pointerId)return;if(Math.abs(ev.clientX-startX)+Math.abs(ev.clientY-startY)>4)moved=true;const base=quickStage.getBoundingClientRect(),x=(origin.left+origin.width/2-base.left)/quickZoom,y=(origin.top+origin.height/2-base.top)/quickZoom,X=(ev.clientX-base.left)/quickZoom,Y=(ev.clientY-base.top)/quickZoom;line.setAttribute('d','M '+x+' '+y+' C '+(x+50)+' '+y+' '+(X-50)+' '+Y+' '+X+' '+Y)};
   const end=ev=>{cleanup();if(quickPinching)return;const target=document.elementFromPoint(ev.clientX,ev.clientY)?.closest('.rxSampleGraph [data-node]');if(moved&&target&&target.dataset.node!==n.id){opt.target=target.dataset.node;modified();drawFields();drawMap()}else if(!moved){const details=port.closest('.ux-choice')?.querySelector('details');if(details)details.open=true}};
   activeInteraction=cancel;port.addEventListener('pointermove',move);port.addEventListener('pointerup',end);port.addEventListener('pointercancel',cancel);port.addEventListener('lostpointercapture',cancel);
  });
 }
 function quickDrag(card,n){
  const head=card.querySelector('.node-head');head.addEventListener('pointerdown',e=>{
   if(busy||quickPinching||quickPanMode||e.button!==0||e.target.closest('details,button'))return;e.preventDefault();e.stopPropagation();cancelInteraction();activeCard(n);head.setPointerCapture(e.pointerId);
   const sx=e.clientX,sy=e.clientY,x=n.x,y=n.y;let moved=false;
   const cleanup=()=>{head.removeEventListener('pointermove',move);head.removeEventListener('pointerup',end);head.removeEventListener('pointercancel',cancel);head.removeEventListener('lostpointercapture',cancel);card.classList.remove('flow-dragging');if(activeInteraction===cancel)activeInteraction=null};
   const cancel=()=>{cleanup();if(moved){n.x=x;n.y=y;card.style.left=x+'px';card.style.top=y+'px';drawQuickEdges()}};
   const move=ev=>{if(quickPinching||ev.pointerId!==e.pointerId)return;const dx=(ev.clientX-sx)/quickZoom,dy=(ev.clientY-sy)/quickZoom;if(Math.abs(ev.clientX-sx)+Math.abs(ev.clientY-sy)>4)moved=true;if(!moved)return;card.classList.add('flow-dragging');n.x=Math.round(Math.max(0,Math.min(40000,x+dx)));n.y=Math.round(Math.max(0,Math.min(40000,y+dy)));card.style.left=n.x+'px';card.style.top=n.y+'px';drawQuickEdges()};
   const end=()=>{cleanup();if(moved)modified()};
   activeInteraction=cancel;head.addEventListener('pointermove',move);head.addEventListener('pointerup',end);head.addEventListener('pointercancel',cancel);head.addEventListener('lostpointercapture',cancel);
  });
 }
 function bindQuickGestures(){
  const fingers=new Map();let gesture=null,pan=null;
  const pair=()=>{const [a,b]=[...fingers.values()];return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}};
  const capture=id=>{try{map.setPointerCapture(id)}catch{}};
  const beginPinch=()=>{const p=pair(),r=map.getBoundingClientRect();gesture={z:quickZoom,d:p.d,gx:(p.x-r.left-quickX)/quickZoom,gy:(p.y-r.top-quickY)/quickZoom}};
  const panning=on=>map.classList.toggle('rxPanning',on);
  map.addEventListener('pointerdown',e=>{
   if(e.pointerType==='touch'){
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(fingers.size>=2){if(fingers.size===2){quickPinching=true;cancelInteraction();pan=null;beginPinch()}for(const id of fingers.keys())capture(id);panning(true);e.preventDefault();e.stopPropagation();return}
   }
   if((e.button===0&&(quickPanMode||!e.target.closest('.node')))||e.button===1){
    pan={id:e.pointerId,x:e.clientX,y:e.clientY,left:quickX,top:quickY};capture(e.pointerId);panning(true);e.preventDefault();e.stopPropagation();
   }
  },true);
  map.addEventListener('pointermove',e=>{
   if(fingers.has(e.pointerId))fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(gesture&&fingers.size>=2){
    const p=pair(),r=map.getBoundingClientRect();quickZoom=clampZoom(gesture.z*p.d/gesture.d);quickX=p.x-r.left-gesture.gx*quickZoom;quickY=p.y-r.top-gesture.gy*quickZoom;applyQuickTransform();e.preventDefault();e.stopPropagation();return;
   }
   if(pan?.id===e.pointerId){quickX=pan.left+e.clientX-pan.x;quickY=pan.top+e.clientY-pan.y;applyQuickTransform();e.preventDefault();e.stopPropagation()}
  },true);
  const end=e=>{
   const was=quickPinching,wasPan=pan?.id===e.pointerId;fingers.delete(e.pointerId);
   if(wasPan)pan=null;
   if(was&&fingers.size>=2)beginPinch();
   else if(was&&fingers.size===1){gesture=null;const [id,p]=[...fingers.entries()][0];pan={id,x:p.x,y:p.y,left:quickX,top:quickY};capture(id)}
   else if(!fingers.size){gesture=null;quickPinching=false}
   if(!pan&&!quickPinching)panning(false);
   if(was||wasPan)e.stopPropagation();
  };
  map.addEventListener('pointerup',end,true);map.addEventListener('pointercancel',end,true);
  map.addEventListener('lostpointercapture',e=>{if(e.target===map&&(fingers.has(e.pointerId)||pan?.id===e.pointerId))end(e)},true);
  map.addEventListener('wheel',e=>{
   if(e.target.closest('textarea,select')&&!e.ctrlKey&&!e.metaKey)return;
   e.preventDefault();if(e.ctrlKey||e.metaKey)setQuickZoom(quickZoom*Math.exp(-e.deltaY*.003),e.clientX,e.clientY);
   else{quickX-=e.shiftKey?e.deltaY:e.deltaX;quickY-=e.shiftKey?0:e.deltaY;applyQuickTransform()}
  },{passive:false});
  map.addEventListener('keydown',e=>{
   if(e.target!==map)return;const delta={ArrowLeft:[40,0],ArrowRight:[-40,0],ArrowUp:[0,40],ArrowDown:[0,-40]}[e.key];
   if(delta){e.preventDefault();quickX+=delta[0];quickY+=delta[1];applyQuickTransform()}
   else if(e.key==='+'||e.key==='='){e.preventDefault();setQuickZoom(quickZoom*1.25)}
   else if(e.key==='-'){e.preventDefault();setQuickZoom(quickZoom/1.25)}
   else if(e.key==='0'){e.preventDefault();fitQuick()}
  });
 }
 function quickSuggest(n){
  if(busy)return;let d=$('#rx-quick-suggest');if(!d){d=h('dialog',{id:'rx-quick-suggest','aria-labelledby':'rx-quick-suggest-title'});document.body.append(d)}
  const choices=h('div',{class:'stack'},...questionIdeas.map(q=>button(q[1],()=>{if(n.text&&!confirm('Substituir o texto? As conexões serão preservadas.'))return;n.title=q[2];n.text=q[3];if(!n.buttons.length)n.buttons=q[4].map(label=>({label,target:''}));modified();d.close();chooseStep(n)},'secondary')));
  d.replaceChildren(h('div',{class:'stack'},h('div',{class:'row spread'},h('h2',{id:'rx-quick-suggest-title'},'Sugestões de perguntas'),button('Fechar',()=>d.close())),choices));d.showModal();
 }
 function drawMap(focus=false){
  first=sample.nodes.find(n=>n.id===sample.start)||sample.nodes[0];if(!sample.nodes.includes(current))current=first;
  cancelInteraction();
  cardResize.disconnect();quickStage=h('div',{class:'stage rxSampleStage'});quickEdges=svgPart('svg',{class:'edges rxSampleLinks','aria-hidden':'true'});quickStage.append(quickEdges);quickCards=new Map();
  for(const n of sample.nodes){
   const card=premiumNode(n,{flow:sample,selected:()=>current.id,activate:activeCard,
    changed:v=>{first=sample.nodes.find(x=>x.id===sample.start)||sample.nodes[0];modified();syncFields(v)},
    choose:(id,focusNode=false)=>{const v=sample.nodes.find(x=>x.id===id);if(v)chooseStep(v,focusNode)},
    branch:addBranch,suggest:quickSuggest,refresh:()=>{drawFields();drawMap()},edges:drawQuickEdges,wire:quickWire,message:text=>{feedback.textContent=text}
   });
   card.classList.add('rxSampleNode');card.setAttribute('aria-label',n.title||types[n.type]);quickCards.set(n.id,card);quickStage.append(card);quickDrag(card,n);cardResize.observe(card);
  }
  graph.replaceChildren(quickStage);const thisStage=quickStage;
  requestAnimationFrame(()=>{
   if(!thisStage.isConnected||thisStage!==quickStage)return;
   if(initialLayout){initialLayout=false;organizeQuick(false)}else drawQuickEdges();
   if(focus)focusQuick(current);else applyQuickTransform();
  });
 }
 bindQuickGestures();drawFields();drawMap();
 let lastWidth=0,lastHeight=0;
 requestAnimationFrame(()=>{if(!section.isConnected)return;quickZoom=map.clientWidth<460?.78:map.clientWidth<650?.9:1;focusQuick(current);lastWidth=map.clientWidth;lastHeight=map.clientHeight});
 const resize=new ResizeObserver(()=>{
  const w=map.clientWidth,h=map.clientHeight;
  if(lastWidth&&lastHeight&&!quickPinching){quickX+=(w-lastWidth)/2;quickY+=(h-lastHeight)/2;applyQuickTransform()}
  lastWidth=w;lastHeight=h;
 });resize.observe(map);
 const removed=new MutationObserver(()=>{if(!section.isConnected){cancelInteraction();resize.disconnect();cardResize.disconnect();removed.disconnect()}});
 removed.observe(root,{childList:true,subtree:true});
 return section;
}

async function home(){
 if(busy)return;if((dirty||quickDirty)&&!confirm('Descartar as alterações ainda não salvas?'))return;clearEditor();quickDirty=false;if(editor&&history.state?.rayusFlowEditor)history.back();
 let saved=[],activeId='';
 const list=h('div',{class:'rxSavedStrip','aria-label':'Mapas mentais salvos'}),slot=h('div',{class:'rxBuilderSlot'});
 const savedCount=h('span',{class:'rxSavedCount'},'0');
 const savedSummary=h('summary',{class:'rxSavedSummary'},'Mapas salvos',savedCount,h('span',{class:'rxSavedChevron','aria-hidden':'true'},'⌄'));
 const savedMenu=h('details',{class:'rxSavedMenu'},savedSummary,h('div',{class:'rxSavedPopup'},list));
 const shortcuts=h('div',{class:'rxSavedShortcuts','aria-label':'Atalhos dos mapas salvos'});
 const templates=[['','Usar modelo'],['blank','Fluxo em branco'],['rayus-start','Rayus Start'],['service','Venda de sites'],['offer','Venda de serviços'],['booking','Agendamento']];
 const picker=select('',templates,v=>{if(v)mountQuick(template(v),null,true);picker.value=''});picker.setAttribute('aria-label','Usar modelo');
 const page=h('div',{class:'page flow-compact-home flow-bento-home flow-always-workspace'},
 h('header',{class:'flow-bento-head rxCompactDock'},h('div',{class:'rxHomeTitle'},h('h1',{},'Automações'),button('+ Nova automação',()=>mountQuick(template('blank'),null,true),'rxNewFlow'),savedMenu),shortcuts,h('div',{class:'row rxHomeTools'},picker,button('Acessos e respostas',()=>showVisits()),h('a',{class:'flow-demo-link',href:'/flow.html?demo=start',target:'_blank',rel:'noopener noreferrer'},'Ver demonstração ↗'))),slot);
 notice=h('p',{class:'notice flow-transient-notice',role:'status'});page.append(notice);root.replaceChildren(page);flowWide(true);
 page.addEventListener('pointerdown',e=>{if(savedMenu.open&&!savedMenu.contains(e.target))savedMenu.open=false},true);
 page.addEventListener('keydown',e=>{if(e.key==='Escape'&&savedMenu.open){e.preventDefault();savedMenu.open=false;savedSummary.focus()}});
 const canReplace=()=>!busy&&(!quickDirty||confirm('Descartar as alterações ainda não salvas?'));
 function refreshList(){
  list.replaceChildren();shortcuts.replaceChildren();savedCount.textContent=String(saved.length);
  for(const f of saved.slice(0,2)){
   const open=button('',()=>loadSaved(f.id),'secondary rxSavedTab');open.setAttribute('aria-label','Abrir mapa '+f.name);open.setAttribute('aria-pressed',String(f.id===activeId));open.title=f.name;
   open.append(h('span',{class:'rxSavedTabDot','aria-hidden':'true','data-published':String(!!f.active)}),h('span',{class:'rxSavedTabName'},f.name));
   shortcuts.append(open);
  }
  if(!saved.length){list.append(h('p',{class:'rxSavedEmpty'},'Seus mapas salvos aparecerão aqui.'));return}
  for(const f of saved){
   const edit=button('',()=>loadSaved(f.id),'rxSavedOpen');edit.setAttribute('aria-label','Editar mapa '+f.name);edit.setAttribute('aria-pressed',String(f.id===activeId));
   edit.append(h('strong',{title:f.name},f.name),h('span',{class:'rxSavedMeta'},h('small',{},f.blocks+' etapas'),h('small',{class:'status'+(f.active?' on':'')},f.active?'Publicado':'Rascunho')));
   const actions=h('div',{class:'rxSavedActions'});
   if(f.active)actions.append(button('Divulgar',()=>showClientLink(f.id)),button('Copiar link',async()=>{if(await copy(publicLink(f.id)))message('Link copiado.')}),h('a',{href:publicLink(f.id),target:'_blank',rel:'noopener noreferrer'},'Ver atendimento'));
   else actions.append(button('Criar link',()=>loadSaved(f.id,true)));
   list.append(h('article',{class:'rxSavedCard'},edit,actions));
  }
 }
 function updated(meta,sample){
  const f={id:meta.id,name:sample.name,blocks:sample.nodes.length,active:!!meta.active,revision:meta.revision};
  const index=saved.findIndex(x=>x.id===meta.id);
  if(index>=0)saved[index]=f;else saved.unshift(f);
  activeId=meta.id;refreshList();
 }
 function mountQuick(sample,meta=null,isNew=false,confirmed=false){
  if(!confirmed&&!canReplace())return;
  if(!sample?.nodes?.some(n=>n.id===sample.start))return;
  quickDirty=isNew;activeId=meta?.id||'';
  const built=sampleBuilder(sample,meta||{id:'',revision:0,active:false},updated);
  savedMenu.open=false;page.classList.remove('rxFocusView');slot.replaceChildren(built);refreshList();return built;
 }
 async function loadSaved(id,publish=false){
  if(!canReplace())return;
  busy=true;message('Carregando mapa…');
  try{
   const f=await api('get',id);if(!page.isConnected)return;
   const built=mountQuick(f.draft,{id:f.id,revision:f.revision,active:f.active},false,true);
   message('');
   if(publish&&built){busy=false;built.querySelector('.rxQuickPublish')?.click()}
  }catch(e){message(e.message,true)}finally{busy=false}
 }
 mountQuick(template('offer'),null,false,true);
 list.setAttribute('aria-busy','true');list.replaceChildren(h('p',{class:'rxSavedEmpty'},'Carregando mapas…'));
 try{
  let data=null;try{if(window.parent!==window&&typeof window.parent.RayusTakeWarmFlowList==='function')data=await window.parent.RayusTakeWarmFlowList()}catch{}if(!data)data=await api('list');
  if(!page.isConnected)return;
  // Preserve a newly saved map if the initial list request finishes after a save.
  const local=new Map(saved.map(f=>[f.id,f]));saved=[...saved,...data.flows.filter(f=>!local.has(f.id))];refreshList();
 }catch(e){if(page.isConnected){list.replaceChildren(h('p',{class:'rxSavedEmpty'},e.message),button('Tentar novamente',home))}}
 finally{list.removeAttribute('aria-busy')}
}

async function showVisits(flowKey=''){
 let d=$('#flow-visits-dialog');if(!d){d=h('dialog',{id:'flow-visits-dialog','aria-labelledby':'flow-visits-title'});document.body.append(d)}
 if(!$('#flow-visits-style'))document.head.append(h('style',{id:'flow-visits-style'},'#flow-visits-dialog{width:min(900px,96vw);max-height:90dvh;overflow:auto;background:#17191a;color:#f1f1f2;padding:18px;border:1px solid #343839;border-radius:12px}#flow-visits-dialog::backdrop{background:#0009}#flow-visits-dialog .visit-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:7px;margin:12px 0}#flow-visits-dialog .visit-metrics button{background:#202425;color:#f1f1f2;text-align:left;border:1px solid #343839;padding:10px;font-size:12px}#flow-visits-dialog .visit-metrics button[aria-pressed=true]{border-color:#00d9c0;color:#00d9c0}#flow-visits-dialog .visit-metrics strong{display:block;font-size:22px}#flow-visits-dialog .visit-row{border:1px solid #343839;background:#1d2021;border-radius:8px;padding:12px;margin:7px 0;overflow-wrap:anywhere}#flow-visits-dialog summary{cursor:pointer}#flow-visits-dialog .visit-answers{display:grid;gap:7px;margin-top:12px}#flow-visits-dialog .visit-answers p{font-size:13px;color:#e9edeb}#flow-visits-dialog small{color:#a2a7a5}#flow-visits-dialog a{color:#00d9c0}'));
 const head=h('div',{class:'row spread'},h('h2',{id:'flow-visits-title'},'Links abertos e respostas'),button('Fechar',()=>d.close()));
 const status=h('p',{class:'notice',role:'status'},'Carregando acessos…'),metrics=h('div',{class:'visit-metrics'}),list=h('div');
 d.replaceChildren(head,h('p',{style:'font-size:12px;color:#a2a7a5;margin-top:8px'},'Últimas 250 sessões registradas nos últimos 90 dias. Cada sessão é um acesso, não necessariamente uma pessoa única. Concluir atendimento não significa pagar.'),metrics,status,list);if(!d.open)d.showModal();
 try{
 const r=await api('visits',flowKey);if(!d.open)return;
 const rows=Array.isArray(r.entries)?r.entries:[];let filter='all';
 const items=[['all','Links abertos',rows.length],['unfinished','Não finalizados',rows.filter(x=>!x.finished_at).length],['finished','Finalizados',rows.filter(x=>x.finished_at).length],['contacts','Dados enviados',rows.filter(x=>x.contact_at).length],['checkout','Checkout aberto',rows.filter(x=>x.checkout_at).length]];
 const fmt=v=>v?new Date(v).toLocaleString('pt-BR'):'—';
 function renderVisits(){
 metrics.replaceChildren(...items.map(([id,name,count])=>h('button',{type:'button','aria-pressed':String(id===filter),onclick:()=>{filter=id;renderVisits()}},h('small',{},name),h('strong',{},count))));
 const shown=rows.filter(v=>filter==='all'||filter==='unfinished'&&!v.finished_at||filter==='finished'&&v.finished_at||filter==='contacts'&&v.contact_at||filter==='checkout'&&v.checkout_at);
 list.replaceChildren(...shown.map(v=>{const details=h('details',{class:'visit-row'},h('summary',{},h('strong',{},v.contact_name||'Visitante sem identificação'),' · ',v.finished_at?'Finalizado':'Não finalizado',v.checkout_at?' · Checkout aberto':'',h('small',{style:'display:block;margin-top:4px'},v.flow_name+' · '+fmt(v.opened_at))));
 const contact=h('div',{class:'visit-answers'},v.contact_email?h('p',{},'E-mail: '+v.contact_email):null,h('p',{},'WhatsApp: '+(v.contact_phone||'Não informado')),h('small',{},v.contact_at?(v.contact_allowed?'Autorizou contato comercial':'Não autorizou contato comercial'):'Nenhum formulário enviado'),h('small',{},'Última atividade: '+fmt(v.updated_at)));
 if(v.contact_allowed&&v.contact_phone){const digits=v.contact_phone.replace(/\D/g,'');if(digits.length>=10&&digits.length<=15)contact.append(h('a',{href:'https://wa.me/'+(digits.length===10||digits.length===11?'55'+digits:digits),target:'_blank',rel:'noopener noreferrer'},'Abrir WhatsApp'))}
 if(v.contact_allowed&&v.contact_email)contact.append(h('a',{href:'mailto:'+encodeURIComponent(v.contact_email)},'Enviar e-mail'));
 details.append(contact,h('div',{class:'visit-answers'},h('strong',{},'Respostas'),...(Array.isArray(v.answers)&&v.answers.length?v.answers.map(a=>h('div',{},h('small',{},a.question),h('p',{},a.answer))):[h('small',{},'Nenhuma resposta registrada.')])));return details}));
 if(!shown.length)list.append(h('p',{class:'muted',style:'padding:12px'},'Nenhum acesso neste filtro.'));
 status.textContent=shown.length+' sessão(ões) neste filtro.';
 }
 renderVisits();
 }catch(e){status.textContent=e.message||'Não foi possível carregar os acessos.';}
}

function enterFlowEditor(){if(editor&&!history.state?.rayusFlowEditor)history.pushState({rayusFlowEditor:true},'',location.href)}
window.addEventListener('popstate',()=>{if(!editor)return;if(draft&&!history.state?.rayusFlowEditor){if(busy){enterFlowEditor();return}if(dirty&&!confirm('Descartar as alterações ainda não salvas?')){enterFlowEditor();return}dirty=false;home()}});
function create(kind,preset,stepId){if(busy)return;enterFlowEditor();record={id:'',revision:0,active:false};draft=preset||template(kind);selected=draft.nodes.some(n=>n.id===stepId)?stepId:draft.start;dirty=true;zoom=1;build();layout();const n=draft.nodes.find(n=>n.id===selected);if(n&&stepId)focusMapNode(n,40,40)}
async function open(id){if(busy)return;busy=true;try{const f=await api('get',id);record={id:f.id,revision:f.revision,active:f.active};draft=f.draft;selected=draft.start;dirty=false;zoom=1;enterFlowEditor();build()}catch(e){message(e.message,true)}finally{busy=false}}
function publicLink(id=record.id){return location.origin+'/flow.html?id='+encodeURIComponent(id)}
function markBusy(flag){busy=flag;toolbar?.querySelectorAll('button').forEach(b=>b.disabled=flag)}
async function persist(action){
 if(busy)return;markBusy(true);const snapshot=JSON.stringify(draft);try{const result=await api(action,record.id,{draft:JSON.parse(snapshot),revision:record.revision});record=result;dirty=action==='unpublish'?dirty:JSON.stringify(draft)!==snapshot;renderLink();message(action==='publish'?'Automação publicada. Seu link está pronto.':action==='unpublish'?'Link desativado.':'Automação salva.');}catch(e){message(e.message,true)}finally{markBusy(false)}
}

function saveNamed(asCopy){
 if(busy||!draft)return;let d=$('#flow-save-dialog');if(!d){d=h('dialog',{id:'flow-save-dialog'});document.body.append(d)}
 const copyExisting=asCopy&&!!record.id,field=h('input',{maxlength:120,required:'',placeholder:'Nome da automação',value:copyExisting?draft.name+' — cópia':draft.name}),feedback=h('small',{role:'status'}),submit=h('button',{type:'submit'},'Salvar'),cancel=button('Cancelar',()=>d.close());
 const form=h('form',{},h('h2',{},copyExisting?'Salvar como nova automação':'Salvar automação'),label('Nome da automação',field),copyExisting?h('small',{},'A automação original e seu link serão preservados. A cópia começa como rascunho.'):null,feedback,h('div',{class:'row'},submit,cancel));
 d.replaceChildren(form);d.showModal();field.focus();field.select();
 form.addEventListener('submit',async e=>{e.preventDefault();const name=field.value.trim();if(!name||busy)return;markBusy(true);submit.disabled=true;cancel.disabled=true;field.disabled=true;feedback.textContent='Salvando…';const before=JSON.stringify(draft),snapshot=JSON.parse(before);snapshot.name=name;
 try{const result=await api('save',copyExisting?'':record.id,{draft:snapshot,revision:copyExisting?0:record.revision});const changed=JSON.stringify(draft)!==before;draft.name=name;record=result;dirty=changed;renderLink();const heading=$('#flow-editor-name');if(heading)heading.textContent=name;d.close();message(copyExisting?'Cópia salva: '+name:'Automação salva: '+name);}catch(err){feedback.textContent=err.message||'Não foi possível salvar.';}finally{markBusy(false);submit.disabled=false;cancel.disabled=false;field.disabled=false;}});
 d.addEventListener('cancel',e=>{if(busy)e.preventDefault()},{once:true});
}


async function createClientLink(){
 if(busy||!draft)return;
 if(!record.active||dirty){markBusy(true);const snapshot=JSON.stringify(draft);try{record=await api('publish',record.id,{draft:JSON.parse(snapshot),revision:record.revision});dirty=JSON.stringify(draft)!==snapshot;renderLink();message('Link de atendimento criado. Divulgue pelo WhatsApp, e-mail, redes sociais ou anúncios.');}catch(err){message(err.message||'Não foi possível criar o link.',true);return}finally{markBusy(false)}}
 showClientLink();
}
function showClientLink(id=record.id,channel='general'){
 if(typeof id!=='string')id=record.id;
 if(!id)return;
 let d=$('#flow-share-dialog');if(!d){d=h('dialog',{id:'flow-share-dialog','aria-labelledby':'flow-share-title'});document.body.append(d)}
 const href=publicLink(id),feedback=h('small',{role:'status','aria-live':'polite'}),field=h('input',{readonly:'','aria-label':'Link público do atendimento',value:href,onfocus:()=>field.select()});
 const copyLink=async text=>{if(await copy(href))feedback.textContent=text};
 const channelCopy=channel==='instagram'?'Link copiado. Adicione-o à bio ou aos stories do Instagram.':channel==='external'?'Link copiado. Cole no seu site, botão, anúncio ou outro canal.':'Link copiado. Cole onde deseja divulgar.';
 const copyBtn=button(channel==='instagram'?'Copiar link para Instagram':channel==='external'?'Copiar link externo':'Copiar link',()=>copyLink(channelCopy),'');
 const heading=channel==='instagram'?'Link para Instagram':channel==='external'?'Link externo de automação':'Seu agente está pronto';
 const description=channel==='instagram'?'Copie o link público e adicione-o à bio ou aos stories do Instagram. O atendimento acontece na Rayus, não no Direct.':channel==='external'?'Use o link público em seu site, botões, anúncios ou outros canais. O visitante seguirá as perguntas e respostas deste mapa.':'Envie este link. Quando o cliente clicar, ele seguirá automaticamente o caminho de perguntas e respostas que você criou, sem precisar instalar nada.';
 const send=h('a',{href:'https://wa.me/?text='+encodeURIComponent('Olá! Acesse nosso atendimento por aqui: '+href),target:'_blank',rel:'noopener noreferrer',class:'cta'},'Enviar pelo WhatsApp');
 const emailLink=h('a',{href:'mailto:?subject='+encodeURIComponent('Conheça nosso atendimento')+'&body='+encodeURIComponent('Olá! Acesse nosso atendimento por aqui: '+href),class:'cta'},'Enviar por e-mail');
 const openLink=h('a',{href,target:'_blank',rel:'noopener noreferrer',class:'cta'},'Testar link como cliente');
 const section=(title,desc,action)=>h('div',{style:'display:grid;gap:7px;padding:12px 0;border-top:1px solid #353941'},h('strong',{},title),h('small',{},desc),action);
 d.replaceChildren(h('div',{class:'stack',style:'padding:16px;gap:12px'},h('div',{class:'row spread'},h('h2',{id:'flow-share-title'},heading),button('Fechar',()=>d.close())),h('p',{},description),label('Link do atendimento',field),copyBtn,send,h('details',{class:'flow-share-more'},h('summary',{},'Outras formas de divulgar'),h('p',{},'Use o mesmo link como destino de anúncios, na bio ou nos stories.'),emailLink,button('Copiar link para anúncios e redes sociais',()=>copyLink('Link copiado. Cole no destino do anúncio ou nas redes sociais.'))),h('div',{class:'row',style:'flex-wrap:wrap'},openLink,button('Ver acessos e respostas',()=>{d.close();showVisits(id)})),feedback));if(!d.open)d.showModal();
}

function renderLink(){
 linkRow.replaceChildren();
 if(record.active)linkRow.append(button('Compartilhar link',()=>showClientLink()),button('Copiar link',async()=>{await copy(publicLink());message('Link disponível para compartilhar.')}),h('a',{href:publicLink(),target:'_blank',rel:'noopener noreferrer'},'Abrir como cliente'),button('Despublicar',()=>{if(confirm('Desativar o atendimento público?'))persist('unpublish')},'danger'));
}
function showFlowGuide(wrap){if(sessionStorage.getItem('rayus-flow-guide-v2'))return;const steps=['Clique em + Adicionar card para criar uma pergunta, mensagem ou fotografia.','Escreva as respostas. Arraste o ponto de cada resposta até o próximo card ou clique em Conectar resposta.','Clique em Testar e depois Criar link. Envie o link ao seu cliente.'];let i=0;const guide=h('aside',{class:'flow-coach'},h('strong',{},'Como montar sua automação'),h('p',{},steps[0]));const close=()=>{sessionStorage.setItem('rayus-flow-guide-v2','1');guide.remove()};const next=button('Próximo',()=>{if(++i>=steps.length){close();return}guide.querySelector('p').textContent=steps[i];next.textContent=i===steps.length-1?'Entendi':'Próximo'});guide.append(h('div',{class:'row'},next,button('Fechar',close)));wrap.append(guide)}
function installEditorStyles(){
 if(!$('#flow-compact-style'))document.head.append(h('style',{id:'flow-compact-style'}, "\n#flow-root > .editor{grid-template-rows:auto auto auto auto auto minmax(0,1fr);height:100dvh;min-height:0}\n#flow-root > .editor .workspace{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr);min-height:0;overflow:hidden}\n#flow-root > .editor .canvas{height:100%;max-height:none;min-height:0;touch-action:none;overscroll-behavior:contain;cursor:grab}\n#flow-root > .editor .canvas:active{cursor:grabbing}\n#flow-root > .editor .flow-top-palette{display:flex;gap:6px;align-items:center;overflow-x:auto;padding:4px 14px 7px;scrollbar-width:thin}\n#flow-root > .editor .flow-top-palette button{flex:none;white-space:nowrap;padding:6px 10px;min-height:30px;font-size:11px;background:#222725;border:1px solid #3c4540;color:#e0e8e3}\n#flow-root .editor .node{width:280px}\n#flow-root .editor .node-head{gap:4px;align-items:center}\n#flow-root .editor .flow-node-menu{position:relative;margin-left:auto;cursor:default}\n#flow-root .editor .flow-node-menu summary{list-style:none;cursor:pointer;padding:2px 7px;border-radius:5px;background:#303734;color:#e7ece9}\n#flow-root .editor .flow-node-menu summary::-webkit-details-marker{display:none}\n#flow-root .editor .flow-node-menu[open]{z-index:20}\n#flow-root .editor .flow-node-menu .flow-menu-items{position:absolute;top:100%;right:0;min-width:155px;display:grid;gap:4px;padding:6px;background:#232927;border:1px solid #47554d;border-radius:7px;box-shadow:0 8px 18px #0008}\n#flow-root .editor .node:has(.flow-node-menu[open]){z-index:10}\n#flow-root > .editor .flow-menu-items button{padding:5px 8px;text-align:left;font-size:11px}\n#flow-root .editor .flow-choice-row{grid-template-columns:minmax(0,1fr) 24px 24px 24px}\n#flow-root .editor .flow-choice-row .flow-remove{color:#e9aaa4;background:transparent;border-color:#60413f}\n#flow-root .editor .flow-choice-row .flow-next{color:#b6e4c9}\n#flow-root .editor .node-body :is(input,textarea,select){cursor:text;touch-action:manipulation}\n#flow-root .editor .node-body select{cursor:pointer;font-size:11px}\n#flow-root .editor .node .flow-card-note{font-size:10px;line-height:1.4}\n#flow-settings{width:min(440px,94vw);max-height:85dvh;overflow:auto;background:#1a1e1c;color:#f0f4f1;border:1px solid #45554b;border-radius:12px;padding:18px}\n#flow-settings::backdrop{background:#0009}\n#flow-settings h2{margin-bottom:12px}\n#flow-preview .flow-test-history{display:grid;gap:8px;border-bottom:1px solid #3a4540;padding-bottom:12px}\n#flow-preview .flow-test-history .flow-test-bot{white-space:pre-wrap;max-width:92%;justify-self:start;background:#2a3330;border-radius:9px;padding:9px 12px;color:#e9efec}\n#flow-preview .flow-test-history .flow-test-user{white-space:pre-wrap;max-width:85%;justify-self:end;background:#345849;border-radius:9px;padding:7px 12px;color:#eff9f2}\n#flow-preview .flow-test-warning{font-size:11px;color:#f3b6a5;padding:7px;border:1px solid #654c43;border-radius:6px}\n#flow-preview .chat-body>h2,#flow-preview .chat-body>p{white-space:pre-wrap}\n@media(max-width:720px){#flow-root > .editor{height:100dvh;grid-template-rows:auto auto auto auto auto minmax(0,1fr)}#flow-root > .editor .workspace{grid-template-columns:1fr;grid-template-rows:minmax(0,1fr)}#flow-root > .editor .canvas{min-height:0;height:100%;max-height:none}#flow-root > .editor .flow-top-palette{padding-inline:8px}#flow-root > .editor .toolbar{padding:7px 8px}#flow-root > .editor > .spread{padding-inline:8px}}\n"));

 if(!$('#flow-pan-style'))document.head.append(h('style',{id:'flow-pan-style'},"\n#flow-root > .editor{gap:2px;grid-template-rows:auto auto auto auto minmax(0,1fr)}\n#flow-root > .editor .toolbar{padding:5px 10px;gap:5px}\n#flow-root > .editor .toolbar .row{gap:5px}\n#flow-root > .editor .toolbar h1{font-size:15px;line-height:1.15;max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n#flow-root > .editor .toolbar .eyebrow{display:none}\n#flow-root > .editor .toolbar button{padding:5px 8px;min-height:30px;font-size:11px}\n#flow-root > .editor>.notice{margin:0;padding:0 10px;line-height:1.3;font-size:10px;min-height:0}\n#flow-root > .editor .public-link{padding:0 10px;margin:0;gap:5px;min-height:0}\n#flow-root > .editor .public-link .status{font-size:10px}\n#flow-root > .editor .public-link input{padding:3px 6px;min-height:24px}\n#flow-root > .editor .public-link button{padding:3px 7px;min-height:25px;font-size:10px}\n#flow-root > .editor .flow-controls{display:flex;align-items:center;gap:4px;min-width:0;padding:0 7px 3px;flex-wrap:wrap}\n#flow-root > .editor .flow-top-palette{flex:1 1 390px;gap:3px;padding:0;min-width:0}\n#flow-root > .editor .flow-top-palette button{padding:4px 7px;min-height:27px;font-size:10px}\n#flow-root > .editor .flow-controls>.spread{margin:0;padding:0;gap:2px;flex:none}\n#flow-root > .editor .flow-controls>.spread>small{display:none}\n#flow-root > .editor .canvas-tools{padding:0;gap:2px;background:transparent;border:0}\n#flow-root > .editor .canvas-tools button{padding:4px 6px;min-height:27px;font-size:10px}\n#flow-root > .editor .canvas{overflow:hidden;touch-action:none}\n#flow-root > .editor .flow-pan-mode,#flow-root > .editor .flow-pan-mode *{cursor:grab!important}\n#flow-root > .editor .flow-pan-mode:active,#flow-root > .editor .flow-pan-mode:active *{cursor:grabbing!important}\n#flow-root > .editor .flow-pan-toggle[aria-pressed=true]{border-color:#6ba98a;color:#9be7bd;background:#203c2c}\n#flow-save-dialog{width:min(380px,92vw);background:#1a1e1c;color:#f0f4f1;border:1px solid #45554b;border-radius:10px;padding:16px}\n#flow-save-dialog::backdrop{background:#0009}\n#flow-save-dialog form{display:grid;gap:8px}\n#flow-save-dialog label{margin:0}\n"));
 if(!$('#flow-magnetic-style'))document.head.append(h('style',{id:'flow-magnetic-style'},"\n#flow-root .editor .node.flow-snap-target{outline:2px solid #82e5ae;outline-offset:5px;box-shadow:0 0 0 7px #82e5ae15}\n#flow-root .editor .node.flow-dragging{z-index:30;cursor:grabbing}\n#flow-root .editor .node.flow-snap-target[data-snap-side=left]{border-left:3px solid #82e5ae}\n#flow-root .editor .node.flow-snap-target[data-snap-side=right]{border-right:3px solid #82e5ae}\n#flow-root .editor .node.flow-snap-target[data-snap-side=top]{border-top:3px solid #82e5ae}\n#flow-root .editor .node.flow-snap-target[data-snap-side=bottom]{border-bottom:3px solid #82e5ae}\n#flow-root > .editor .flow-snap-label{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);z-index:50;pointer-events:none;max-width:90%;width:max-content;padding:6px 10px;border-radius:7px;background:#203a2b;border:1px solid #73c694;color:#e1f7e8;font-size:12px;box-shadow:0 5px 18px #0005}\n#flow-root > .editor .flow-snap-label[hidden]{display:none!important}\n#flow-root .editor .flow-choice-row{grid-template-columns:minmax(0,1fr) 22px 22px 22px 22px;gap:3px}\n#flow-root .editor .flow-choice-row button{width:22px}\n"));
 if(!$('#flow-connect-style'))document.head.append(h('style',{id:'flow-connect-style'},"\n#flow-connect-dialog{width:min(410px,92vw);max-height:85dvh;overflow:auto;padding:17px;background:#1b201e;color:#edf1ee;border:1px solid #46544b;border-radius:12px}\n#flow-connect-dialog::backdrop{background:#0009}\n#flow-connect-dialog h2{font-size:17px;margin:0 0 8px}\n#flow-connect-dialog p{font-size:12px;color:#c3cec7;line-height:1.5;margin:6px 0}\n#flow-connect-dialog .connection-options{display:grid;gap:7px;margin-top:14px}\n#flow-connect-dialog .connection-options button{white-space:normal;text-align:left;padding:9px 12px;min-height:38px;font-size:12px}\n#flow-connect-dialog .connection-options .replace-link{border:1px solid #779e87;background:#2b4536;color:#e0f4e7}\n#flow-connect-dialog .connection-options small{display:block;font-size:10px;color:#b9c7be;margin-top:3px;font-weight:400}\n"));
 if(!$('#flow-share-style'))document.head.append(h('style',{id:'flow-share-style'},"#flow-share-dialog{width:min(440px,92vw);padding:20px;background:#1a1e1c;color:#eff4f0;border:1px solid #45554b;border-radius:12px}#flow-share-dialog::backdrop{background:#0009}#flow-share-dialog input{width:100%;margin:10px 0}#flow-share-dialog .cta{text-align:center;display:block;padding:10px;border:1px solid #53685b;border-radius:7px;color:#e5efe9;text-decoration:none}#flow-share-dialog p{font-size:13px;line-height:1.5}"));
}
function build(){
 installEditorStyles();
 root.replaceChildren();const wrap=h('div',{class:'editor flow-single-toolbar flow-premium'});flowWide(true);assistSeen.clear();assistLast=0;
 const menu=(title,...actions)=>h('details',{class:'flow-simple-menu'},h('summary',{},title),h('div',{class:'flow-simple-menu-body'},...actions));
 const palette=menu('+ Adicionar card');palette.classList.add('flow-add-menu');const list=palette.querySelector('.flow-simple-menu-body');for(const [type,name] of Object.entries(types)){const b=button(name,()=>{palette.open=false;add(type,true)});b.dataset.flowType=type;list.append(b)}
 notice=h('small',{class:'notice flow-transient-notice',role:'status','aria-live':'polite'});linkRow=h('div',{class:'flow-link-actions'});
 const help=button('Como funciona',()=>{let d=$('#flow-help-dialog');if(!d){d=h('dialog',{id:'flow-help-dialog','aria-labelledby':'flow-help-title'});document.body.append(d)}d.replaceChildren(h('div',{class:'stack',style:'padding:20px;gap:12px'},h('div',{class:'row spread'},h('h2',{id:'flow-help-title'},'Como funciona'),button('Fechar',()=>d.close())),h('p',{},'Cada card é uma etapa do atendimento. Escreva a pergunta ou mensagem, escolha para qual etapa cada resposta leva e teste o caminho.'),h('p',{},'Quando estiver pronto, clique em Criar link. Copie e envie ao cliente pelo WhatsApp, ou use o link nos anúncios. A conversa começa quando ele abrir o link.')));d.showModal()});
 const more=menu('⋯',help,button('Menu principal',flowMain),button('Ajuda nesta etapa',()=>assistDialog()),button('Salvar como',()=>saveNamed(true)),button('Configurações',flowSettings),button('Acessos e respostas',()=>showVisits(record.id||'demo-start')),h('div',{class:'flow-menu-divider'},'Mapa'),button('Diminuir zoom',()=>setZoom(zoom-.15)),button('Zoom 100%',()=>setZoom(1)),button('Aumentar zoom',()=>setZoom(zoom+.15)),button('Mover mapa',toggleMapPan,'secondary flow-pan-toggle'),button('Enquadrar etapas',fitMap),button('Organizar etapas',layout),linkRow);
 more.querySelector('summary').setAttribute('aria-label','Mais opções');more.classList.add('flow-more-menu');
 const controls=h('div',{class:'row flow-main-actions'},palette,button('Salvar',()=>record.id?persist('save'):saveNamed(false)),button('Testar',preview),button('Criar link',createClientLink,''),more);
 toolbar=h('div',{class:'toolbar'},h('div',{class:'row flow-editor-identity'},button('← Voltar',home),h('div',{class:'flow-editor-title'},h('h1',{id:'flow-editor-name'},draft.name||'Rayus Flow'))),controls);
 for(const d of [palette,more]){d.addEventListener('toggle',()=>{if(d.open){for(const other of [palette,more])if(other!==d)other.open=false}});d.addEventListener('click',e=>{if(e.target.closest('button,a'))d.open=false})}
 canvas=h('div',{class:'canvas',tabindex:'0','aria-label':'Mapa de automação'});panel=null;mapX=0;mapY=0;mapPanMode=false;const navTools=h('div',{class:'flow-map-rail','aria-label':'Controles do mapa'},button('+',()=>setZoom(zoom+.15)),button('−',()=>setZoom(zoom-.15)),button('⌗',fitMap),button('↔',layout));['Aumentar zoom','Diminuir zoom','Enquadrar todos os cards','Organizar cards'].forEach((t,i)=>{navTools.children[i].title=t;navTools.children[i].setAttribute('aria-label',t)});wrap.append(toolbar,h('div',{class:'workspace'},canvas,navTools),notice);root.append(wrap);renderLink();draw();bindMapGestures();scheduleAssist();showFlowGuide(wrap);requestAnimationFrame(()=>{if(!wrap.isConnected||!draft)return;const n=draft.nodes.find(x=>x.id===draft.start);zoom=canvas.clientWidth<450?.60:canvas.clientWidth<650?.72:.9;if(n)focusMapNode(n,20,24)});
}
let pinching=false,mapGestureEpoch=0,mapX=0,mapY=0,mapPanMode=false;
function applyMapTransform(){if(stage)stage.style.transform='translate('+mapX+'px,'+mapY+'px) scale('+zoom+')';}
function setZoom(v,anchorX,anchorY){if(!canvas||!stage)return;const r=canvas.getBoundingClientRect(),ax=anchorX===undefined?r.width/2:anchorX-r.left,ay=anchorY===undefined?r.height/2:anchorY-r.top,gx=(ax-mapX)/zoom,gy=(ay-mapY)/zoom;zoom=Math.max(.2,Math.min(2.5,v));mapX=ax-gx*zoom;mapY=ay-gy*zoom;applyMapTransform();}
function focusMapNode(n,ax=canvas.clientWidth/3,ay=80){mapX=ax-n.x*zoom;mapY=ay-n.y*zoom;applyMapTransform()}
function fitMap(){if(!canvas||!stage||!draft.nodes.length)return;const minX=Math.min(...draft.nodes.map(n=>n.x)),minY=Math.min(...draft.nodes.map(n=>n.y)),maxX=Math.max(...draft.nodes.map(n=>n.x+(stage.querySelector('[data-node="'+n.id+'"]')?.offsetWidth||280))),maxY=Math.max(...draft.nodes.map(n=>n.y+(stage.querySelector('[data-node="'+n.id+'"]')?.offsetHeight||250)));const w=Math.max(1,maxX-minX),height=Math.max(1,maxY-minY);zoom=Math.max(.2,Math.min(2.5,(canvas.clientWidth-48)/w,(canvas.clientHeight-48)/height));mapX=(canvas.clientWidth-w*zoom)/2-minX*zoom;mapY=(canvas.clientHeight-height*zoom)/2-minY*zoom;applyMapTransform()}
function toggleMapPan(){mapPanMode=!mapPanMode;canvas.classList.toggle('flow-pan-mode',mapPanMode);const b=root.querySelector('.flow-pan-toggle');b?.setAttribute('aria-pressed',String(mapPanMode));if(b)b.textContent=mapPanMode?'Mover: ativo':'Mover mapa';}
function bindMapGestures(){
 const fingers=new Map();let gesture=null,pan=null;pinching=false;
 const pair=()=>{const [a,b]=[...fingers.values()];return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}};
 const grab=id=>{try{canvas.setPointerCapture(id)}catch{}};
 const beginPinch=()=>{const p=pair(),r=canvas.getBoundingClientRect();gesture={z:zoom,d:p.d,gx:(p.x-r.left-mapX)/zoom,gy:(p.y-r.top-mapY)/zoom}};
 canvas.addEventListener('pointerdown',e=>{
  if(e.pointerType==='touch'){fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(fingers.size===2){pinching=true;mapGestureEpoch++;pan=null;beginPinch();for(const id of fingers.keys())grab(id);e.preventDefault();e.stopPropagation();return}if(fingers.size>2){grab(e.pointerId);e.preventDefault();e.stopPropagation();return}}
  if(((e.button===0&&(mapPanMode||!e.target.closest('.node')))||e.button===1)&&fingers.size<2){pan={id:e.pointerId,x:e.clientX,y:e.clientY,left:mapX,top:mapY};grab(e.pointerId);e.preventDefault();e.stopPropagation();}
 },true);
 canvas.addEventListener('pointermove',e=>{if(fingers.has(e.pointerId))fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(gesture&&fingers.size>=2){const p=pair(),r=canvas.getBoundingClientRect();zoom=Math.max(.2,Math.min(2.5,gesture.z*p.d/gesture.d));mapX=p.x-r.left-gesture.gx*zoom;mapY=p.y-r.top-gesture.gy*zoom;applyMapTransform();e.preventDefault();e.stopPropagation();return}if(pan?.id===e.pointerId){mapX=pan.left+e.clientX-pan.x;mapY=pan.top+e.clientY-pan.y;applyMapTransform();e.preventDefault();e.stopPropagation()}},true);
 const end=e=>{const was=pinching,wasPan=pan?.id===e.pointerId;fingers.delete(e.pointerId);if(wasPan)pan=null;if(was&&fingers.size>=2)beginPinch();else if(was&&fingers.size===1){gesture=null;const [id,p]=[...fingers.entries()][0];pan={id,x:p.x,y:p.y,left:mapX,top:mapY}}else if(!fingers.size){gesture=null;pinching=false}if(was||wasPan)e.stopPropagation();};
 canvas.addEventListener('pointerup',end,true);canvas.addEventListener('pointercancel',end,true);
 canvas.addEventListener('wheel',e=>{if(e.target.closest('textarea,select')&&!e.ctrlKey&&!e.metaKey)return;e.preventDefault();if(e.ctrlKey||e.metaKey)setZoom(zoom*Math.exp(-e.deltaY*.003),e.clientX,e.clientY);else{mapX-=e.shiftKey?e.deltaY:e.deltaX;mapY-=e.shiftKey?0:e.deltaY;applyMapTransform()}},{passive:false});
 canvas.addEventListener('keydown',e=>{if(e.target!==canvas)return;const delta={ArrowLeft:[40,0],ArrowRight:[-40,0],ArrowUp:[0,40],ArrowDown:[0,-40]}[e.key];if(delta){e.preventDefault();mapX+=delta[0];mapY+=delta[1];applyMapTransform()}});
}
function flowSettings(){let d=$('#flow-settings');if(!d){d=h('dialog',{id:'flow-settings'});document.body.append(d)}d.replaceChildren(h('div',{class:'row spread'},h('h2',{},'Identidade do atendimento'),button('Fechar',()=>d.close())),label('Nome do fluxo',input(draft.name,v=>{draft.name=v;change()},{maxlength:120})),label('Nome da marca',input(draft.brand,v=>{draft.brand=v;change()},{maxlength:120})),label('Cor dos botões',input(draft.color,v=>{draft.color=v;change()},{type:'color'})),label('Link HTTPS do logo',input(draft.logo.startsWith('data:')?'':draft.logo,v=>{draft.logo=v;change()},{type:'url'})),label('Ou carregar logo',imageUpload(v=>draft.logo=v)));if(!d.open)d.showModal()}

function premiumNode(n,ctx){
 const flow=ctx.flow;
 const menu=h('details',{class:'flow-node-menu'},h('summary',{'aria-label':'Opções do cartão'},'⋯'),h('div',{class:'flow-menu-items'},
 button('Sugestões para este card',()=>ctx.suggest(n)),button('Definir início',()=>{flow.start=n.id;ctx.changed(n);ctx.choose(n.id)}),
 button('Duplicar',()=>{if(flow.nodes.length>=300)return;const v={...JSON.parse(JSON.stringify(n)),id:uid(),x:n.x+340,y:n.y+80};flow.nodes.push(v);ctx.changed(n);ctx.choose(v.id)}),
 button('Excluir cartão',()=>{if(flow.nodes.length===1||!confirm('Excluir este cartão e suas conexões?'))return;flow.nodes=flow.nodes.filter(v=>v.id!==n.id);for(const v of flow.nodes)for(const b of v.buttons)if(b.target===n.id)b.target='';if(flow.start===n.id)flow.start=flow.nodes[0].id;ctx.changed(n);ctx.choose(flow.start)},'danger')));
 const head=h('div',{class:'node-head'},h('span',{class:'premium-node-title'},types[n.type]),h('span',{class:'premium-start'},n.id===flow.start?'INÍCIO':''),menu);
 const activate=()=>ctx.activate(n);
 const title=textarea(n.title,v=>{n.title=v;ctx.changed(n)});title.maxLength=120;title.rows=2;title.className='node-title-field';title.placeholder='Título da etapa';title.setAttribute('aria-label','Título da etapa');
 const copy=textarea(n.text,v=>{n.text=v;ctx.changed(n)});copy.placeholder='Escreva a mensagem ou pergunta…';copy.setAttribute('aria-label','Mensagem da etapa');
 const choices=h('div',{class:'node-choices'});
 for(const opt of n.buttons){
  const field=input(opt.label,v=>{opt.label=v;ctx.changed(n)},{maxlength:100,placeholder:'Resposta','aria-label':'Texto da resposta'});
  const port=button(opt.target?'●':'○',()=>{},'flow-port');port.title='Arraste esta resposta até o próximo card ou toque para escolher a etapa';port.setAttribute('aria-label','Arrastar conexão desta resposta');
  const unlink=button('×',()=>{opt.target='';ctx.changed(n);ctx.refresh()},'flow-unlink');unlink.title='Desvincular destino';unlink.disabled=!opt.target;
  const remove=button('−',()=>{n.buttons.splice(n.buttons.indexOf(opt),1);ctx.changed(n);ctx.choose(n.id)},'flow-remove');remove.title='Excluir esta resposta';remove.setAttribute('aria-label','Excluir resposta');
 const next=button('+',()=>{const dest=flow.nodes.find(v=>v.id===opt.target)||ctx.branch(n,opt);if(dest)ctx.choose(dest.id,true)},'flow-next');next.title=opt.target?'Ir ao cartão conectado':'Criar pergunta conectada';next.setAttribute('aria-label',next.title);
 const destOptions=[['','Sem conexão'],...flow.nodes.filter(v=>v.id!==n.id).map(v=>[v.id,v.title||types[v.type]])];if(opt.target===n.id)destOptions.push([n.id,n.title||types[n.type]]);
  const dest=select(opt.target,destOptions,v=>{opt.target=v;ctx.changed(n);ctx.refresh()});dest.setAttribute('aria-label','Próxima etapa desta resposta');
  const row=h('div',{class:'flow-choice-row clean-choice-row'},field,port);next.textContent=opt.target?'Ir para etapa':'Criar próxima etapa';remove.textContent='Excluir resposta';const target=flow.nodes.find(x=>x.id===opt.target);const advanced=h('details',{class:'flow-answer-options premium-destination'},h('summary',{title:target?.title||'Sem conexão'},target?'↳ '+(target.title||types[target.type]):'+ Conectar resposta'),label('Próxima etapa',dest),h('div',{class:'row'},next,n.type==='input'?null:remove));advanced.addEventListener('toggle',()=>ctx.edges());choices.append(h('div',{class:'ux-choice'},row,advanced));ctx.wire(port,n,opt);
 }
 const extra=n.type==='end'||n.type==='input'?null:button('+ Resposta',()=>{if(n.buttons.length>=12)return;n.buttons.push({label:'Nova opção',target:''});ctx.changed(n);ctx.choose(n.id)},'flow-add-choice');
 const media=['image','video','payment','link'].includes(n.type)?h('div',{},label(n.type==='image'?'Link da fotografia':n.type==='video'?'Link do vídeo':n.type==='payment'?'Link HTTPS do seu checkout':'Link HTTPS',input(n.url.startsWith('data:')?'':n.url,v=>{n.url=v;ctx.changed(n)},{type:'url',placeholder:'https://...'})),n.type==='image'?imageUpload(v=>n.url=v,()=>{ctx.changed(n);ctx.refresh()},ctx.message):null,n.type==='video'?h('div',{class:'stack'},h('small',{},'Cole um link público HTTPS do YouTube ou um arquivo MP4, WebM ou Ogg hospedado. O vídeo aparece no atendimento.'),button('Atualizar prévia',()=>{if(!url(n.url)){ctx.message('Informe um link HTTPS válido.',true);return}ctx.choose(n.id)})):null,n.url.startsWith('data:')?h('small',{},'Imagem carregada'):null):null;
 const ideas=n.type==='question'?select('',[['','Sugestões de perguntas'],...questionIdeas.map(q=>[q[0],q[1]])],v=>{const q=questionIdeas.find(x=>x[0]===v);if(!q)return;if((n.text||n.title!==types[n.type])&&!confirm('Substituir pergunta e descrição? As respostas conectadas serão mantidas.'))return;n.title=q[2];n.text=q[3];if(!n.buttons.some(b=>b.target))n.buttons=q[4].map(label=>({label,target:''}));ctx.changed(n);ctx.choose(n.id)}):null;
 const photo=n.type==='image'?url(n.url,true):'';const photoPreview=n.type==='image'?h('div',{class:'premium-photo'},photo?h('img',{src:photo,alt:n.title||'Fotografia da etapa',referrerpolicy:'no-referrer',onload:()=>{ctx.edges()}}):h('div',{class:'premium-photo-empty'},h('span',{},'▧'),h('small',{},'Adicione sua fotografia'))):null;
 const mediaPanel=media?h('details',{class:'flow-answer-options premium-media',open:n.type==='video'?'':null},h('summary',{},n.type==='image'?'Alterar fotografia':n.type==='video'?'Adicionar ou alterar vídeo':'Configurar mídia ou link'),media):null;
 const videoPreview=n.type==='video'?h('div',{class:'premium-photo'},url(n.url)?videoPlayer(url(n.url),n.title):h('div',{class:'premium-photo-empty'},h('span',{},'▷'),h('small',{},'Adicione o link do vídeo'))):null;
 const body=h('div',{class:'node-body',onfocusin:activate,onclick:activate},photoPreview,videoPreview,h('div',{class:'premium-copy'},title,copy),mediaPanel,n.type==='capture'?h('small',{class:'flow-card-note'},'Captura nome e contato para o CRM.'):null,n.buttons.length?h('small',{class:'premium-choice-label'},n.type==='question'?'Respostas':'Próxima ação'):null,choices,extra);
 const card=h('article',{class:'node'+(n.id===ctx.selected()?' selected':'')+(n.id===flow.start?' flow-start':''),style:'left:'+n.x+'px;top:'+n.y+'px;', 'data-node':n.id,'data-flow-type':n.type},head,body);card.querySelectorAll('details').forEach(el=>el.addEventListener('toggle',()=>ctx.edges()));return card;
}
function draw(){
 const w=Math.max(960,...draft.nodes.map(n=>n.x+420)),ht=Math.max(570,...draft.nodes.map(n=>n.y+360+n.buttons.length*40));
 const sizer=h('div',{style:'position:absolute;inset:0;overflow:hidden;'});
 stage=h('div',{class:'stage',style:'width:'+w+'px;height:'+ht+'px;transform:translate('+mapX+'px,'+mapY+'px) scale('+zoom+');'});
 edges=document.createElementNS('http://www.w3.org/2000/svg','svg');edges.setAttribute('class','edges');edges.setAttribute('width',w);edges.setAttribute('height',ht);stage.append(edges);
 for(const n of draft.nodes){
 const card=premiumNode(n,{
  flow:draft,selected:()=>selected,suggest:v=>assistDialog(v.id),changed:()=>change(),message,
  choose:(id,focus=false)=>{choose(id);if(focus){const dest=draft.nodes.find(v=>v.id===id);if(dest)focusMapNode(dest,40,40)}},
  activate:v=>{if(selected===v.id)return;selected=v.id;stage.querySelectorAll('.node').forEach(el=>el.classList.toggle('selected',el.dataset.node===v.id));inspect();drawEdges();scheduleAssist()},
  refresh:()=>{draw();inspect()},edges:()=>{if(stage?.isConnected)drawEdges()},wire,
  branch:(source,opt)=>{if(draft.nodes.length>=300)return;const v=node('question','Nova pergunta','',Math.min(40000,source.x+360),source.y);while(draft.nodes.some(a=>Math.abs(a.x-v.x)<300&&Math.abs(a.y-v.y)<Math.max(350,300+a.buttons.length*40))&&v.y<39000)v.y+=360;opt.target=v.id;draft.nodes.push(v);change();return v}
 });stage.append(card);drag(card.querySelector('.node-head'),card,n);
 }
 sizer.append(stage);canvas.replaceChildren(sizer);canvas.scrollLeft=0;canvas.scrollTop=0;drawEdges();
}
function cardFor(n){return stage.querySelector('[data-node="'+n.id+'"]')}
function cardBox(n){const el=cardFor(n);return {x:n.x,y:n.y,w:el?.offsetWidth||280,h:el?.offsetHeight||250}}
const opposite={left:'right',right:'left',top:'bottom',bottom:'top'};
const direction={left:[-1,0],right:[1,0],top:[0,-1],bottom:[0,1]};
function sideBetween(a,b){const dx=(b.x+b.w/2)-(a.x+a.w/2),dy=(b.y+b.h/2)-(a.y+a.h/2);return Math.abs(dx)/Math.max(1,(a.w+b.w)/2)>=Math.abs(dy)/Math.max(1,(a.h+b.h)/2)?(dx>=0?'right':'left'):(dy>=0?'bottom':'top')}
function sidePoint(b,side,y){return side==='left'?[b.x,y??b.y+b.h/2]:side==='right'?[b.x+b.w,y??b.y+b.h/2]:side==='top'?[b.x+b.w/2,b.y]:[b.x+b.w/2,b.y+b.h]}
function edgeGeometry(source,target,idx,forcedSide){
 const a=cardBox(source),b=cardBox(target),el=cardFor(source),port=el?.querySelectorAll('.flow-port')[idx],pr=port?.getBoundingClientRect(),er=el?.getBoundingClientRect(),dest=forcedSide?opposite[forcedSide]:opposite[sideBetween(a,b)];
 const p=pr&&er?[a.x+(pr.left-er.left+pr.width/2)/zoom,a.y+(pr.top-er.top+pr.height/2)/zoom]:sidePoint(a,'right'),q=sidePoint(b,dest),u=direction.right,v=direction[dest],bend=Math.max(36,Math.hypot(q[0]-p[0],q[1]-p[1])*.36);
 return {d:'M '+p.join(' ')+' C '+(p[0]+u[0]*bend)+' '+(p[1]+u[1]*bend)+' '+(q[0]+v[0]*bend)+' '+(q[1]+v[1]*bend)+' '+q.join(' '),p,q};
}
function svgPart(tag,attrs){const p=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))p.setAttribute(k,v);return p}
function drawEdges(){
 edges.replaceChildren();const defs=svgPart('defs',{});for(const [id,color] of [['arrow','#8298d4'],['snap-arrow','#82e5ae']]){const marker=svgPart('marker',{id,markerWidth:8,markerHeight:8,refX:7,refY:4,orient:'auto'});marker.append(svgPart('path',{d:'M0 0 L8 4 L0 8Z',fill:color}));defs.append(marker)}edges.append(defs);
 const map=new Map(draft.nodes.map(n=>[n.id,n]));for(const n of draft.nodes)for(let i=0;i<n.buttons.length;i++){const t=map.get(n.buttons[i].target);if(!t)continue;const a=cardBox(n),g=edgeGeometry(n,t,i),d=n.id===t.id?'M '+g.p.join(' ')+' C '+(a.x+a.w+75)+' '+(a.y+a.h+45)+' '+(a.x-75)+' '+(a.y+a.h+45)+' '+a.x+' '+(a.y+a.h/2):g.d;const active=n.id===selected||t.id===selected,color=active?'#a7a1e8':(n.type==='capture'?'#55ac95':n.type==='payment'?'#bd9c65':'#50535a');if(active){const gid='flow-edge-'+n.id+'-'+i,gradient=svgPart('linearGradient',{id:gid,gradientUnits:'userSpaceOnUse',x1:g.p[0],y1:g.p[1],x2:g.q[0]===g.p[0]?g.q[0]+1:g.q[0],y2:g.q[1]});gradient.append(svgPart('stop',{offset:'0%', 'stop-color':'#afa0e8'}),svgPart('stop',{offset:'100%','stop-color':'#62c4c9'}));defs.append(gradient);edges.append(svgPart('path',{d,fill:'none',stroke:'url(#'+gid+')','stroke-width':5,opacity:.14,class:'premium-edge-glow'}));}edges.append(svgPart('path',{d,fill:'none',stroke:active?'url(#flow-edge-'+n.id+'-'+i+')':color,'stroke-width':active?1.8:1.2,class:active?'premium-edge-active':'premium-edge'}));if(n.id!==t.id){edges.append(svgPart('circle',{cx:g.p[0],cy:g.p[1],r:3.2,fill:color}));edges.append(svgPart('circle',{cx:g.q[0],cy:g.q[1],r:3.2,fill:active?'#86d5c8':color}))}}
}
function reaches(from,id){const map=new Map(draft.nodes.map(n=>[n.id,n])),todo=[from.id],seen=new Set();while(todo.length){const k=todo.pop();if(k===id)return true;if(seen.has(k))continue;seen.add(k);for(const b of map.get(k)?.buttons||[])if(b.target)todo.push(b.target)}return false}
function magneticLink(moving,other,side){
 const forward=side==='right'||side==='bottom';let source=forward?other:moving,target=forward?moving:other;
 // A connection that already exists always wins over geometric direction.
 if(other.buttons.some(b=>b.target===moving.id)){source=other;target=moving}else if(moving.buttons.some(b=>b.target===other.id)){source=moving;target=other}
 const idx=source.buttons.findIndex(b=>b.target===target.id);if(idx>=0)return {source,target,idx,existing:true,label:source.buttons[idx].label||'Continuar'};
 if(source.type==='end'||target.id===draft.start||reaches(target,source.id))return null;
 const free=source.buttons.findIndex(b=>!b.target);if(free>=0)return {source,target,idx:free,existing:false,label:source.buttons[free].label||'Continuar'};
 if(source.buttons.length<12)return {source,target,idx:source.buttons.length,existing:false,create:true,label:'Continuar para '+(target.title||types[target.type]).slice(0,75)};
 return null;
}
function magneticCandidate(n){
 const a=cardBox(n),threshold=Math.min(140,Math.max(35,54/zoom)),gap=44;let best=null;
 for(const other of draft.nodes){if(other.id===n.id)continue;const b=cardBox(other);
  const verticalOverlap=Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y),horizontalOverlap=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x);
  const sides=[['right',a.x-(b.x+b.w),verticalOverlap,b.x+b.w+gap,b.y+(b.h-a.h)/2],['left',b.x-(a.x+a.w),verticalOverlap,b.x-a.w-gap,b.y+(b.h-a.h)/2],['bottom',a.y-(b.y+b.h),horizontalOverlap,b.x+(b.w-a.w)/2,b.y+b.h+gap],['top',b.y-(a.y+a.h),horizontalOverlap,b.x+(b.w-a.w)/2,b.y-a.h-gap]];
  for(const [side,d,overlap,x,y] of sides){if(d< -18||d>threshold||overlap<Math.min(35,(side==='left'||side==='right'?Math.min(a.h,b.h):Math.min(a.w,b.w))*.3)||x<0||y<0||x>40000||y>40000)continue;
   if(draft.nodes.some(v=>v.id!==n.id&&v.id!==other.id&&(()=>{const t=cardBox(v);return x<t.x+t.w+8&&x+a.w+8>t.x&&y<t.y+t.h+8&&y+a.h+8>t.y})()))continue;
   const link=magneticLink(n,other,side);if(!link)continue;const score=Math.abs(d-gap*.35)+Math.hypot(x-a.x,y-a.y)*.18;if(!best||score<best.score)best={other,side,x:Math.round(x),y:Math.round(y),score,...link};
  }
 }
 return best;
}
function clearMagnet(){stage?.querySelectorAll('.flow-snap-target').forEach(el=>{el.classList.remove('flow-snap-target');el.removeAttribute('data-snap-side')});canvas?.querySelector('.flow-snap-label')?.remove();edges?.querySelectorAll('.flow-snap-preview').forEach(el=>el.remove())}
function showMagnet(n,m){clearMagnet();if(!m)return;const t=cardFor(m.other);t?.classList.add('flow-snap-target');t?.setAttribute('data-snap-side',m.side);
 const a=cardBox(n);edges.append(svgPart('rect',{class:'flow-snap-preview',x:m.x,y:m.y,width:a.w,height:a.h,rx:9,fill:'#82e5ae0d',stroke:'#82e5ae','stroke-width':2,'stroke-dasharray':'7 5'}));
 const oldX=n.x,oldY=n.y;n.x=m.x;n.y=m.y;const side=m.source===m.other?m.side:opposite[m.side],g=edgeGeometry(m.source,m.target,m.idx,side);n.x=oldX;n.y=oldY;
 edges.append(svgPart('path',{class:'flow-snap-preview',d:g.d,fill:'none',stroke:'#82e5ae','stroke-width':2.5,'stroke-dasharray':'7 5','marker-end':'url(#snap-arrow)'}));
 const text=(m.existing?'Manter conexão':m.create?'Criar conexão':'Conectar resposta')+': '+m.label+' → '+(m.target.title||types[m.target.type]);
 canvas.append(h('div',{class:'flow-snap-label',role:'status'},text));
}

function wire(port,n,opt){
 port.addEventListener('pointerdown',e=>{
  if(e.button!==0||pinching)return;e.preventDefault();e.stopPropagation();port.setPointerCapture(e.pointerId);const epoch=mapGestureEpoch;
  const ns='http://www.w3.org/2000/svg',p=document.createElementNS(ns,'path');p.setAttribute('fill','none');p.setAttribute('stroke','#8ee7b6');p.setAttribute('stroke-width','2');p.setAttribute('stroke-dasharray','5 4');edges.append(p);
  let moved=false;const sx=e.clientX,sy=e.clientY;
  const move=ev=>{if(pinching||epoch!==mapGestureEpoch)return;if(Math.abs(ev.clientX-sx)+Math.abs(ev.clientY-sy)>4)moved=true;const box=stage.getBoundingClientRect(),x=(sx-box.left)/zoom,y=(sy-box.top)/zoom,tx=(ev.clientX-box.left)/zoom,ty=(ev.clientY-box.top)/zoom;p.setAttribute('d','M '+x+' '+y+' C '+(x+60)+' '+y+' '+(tx-60)+' '+ty+' '+tx+' '+ty);stage.querySelectorAll('.flow-drop').forEach(a=>a.classList.remove('flow-drop'));const card=document.elementFromPoint(ev.clientX,ev.clientY)?.closest('[data-node]');if(card&&card.dataset.node!==n.id)card.classList.add('flow-drop')};
  const end=ev=>{port.removeEventListener('pointermove',move);port.removeEventListener('pointerup',end);port.removeEventListener('pointercancel',end);p.remove();stage.querySelectorAll('.flow-drop').forEach(a=>a.classList.remove('flow-drop'));if(ev.type==='pointercancel'||epoch!==mapGestureEpoch)return;const dest=document.elementFromPoint(ev.clientX,ev.clientY)?.closest('[data-node]');if(moved&&dest&&dest.dataset.node!==n.id){opt.target=dest.dataset.node;change();draw();inspect();message('Conexão atualizada.')}else if(!moved){const detail=port.closest('.ux-choice')?.querySelector('details');if(detail)detail.open=true;message('Escolha a próxima etapa ou arraste o ponto desta resposta até outro card.');}};
  port.addEventListener('pointermove',move);port.addEventListener('pointerup',end);port.addEventListener('pointercancel',end);
 });
}


// A connection is a response target, not the card's coordinates. Never erase response text.
function incidentLinks(n,keep){
 const result=[];for(const source of draft.nodes)for(let i=0;i<source.buttons.length;i++){const b=source.buttons[i];if(!b.target||(source.id!==n.id&&b.target!==n.id))continue;if(keep&&source.id===keep.source.id&&i===keep.idx&&b.target===keep.target.id)continue;result.push({source,b,index:i})}return result;
}
function applyDockConnection(n,link,replace=false){
 if(replace){for(const edge of incidentLinks(n,link))edge.b.target=''}
 if(!link.existing){if(link.create)link.source.buttons.push({label:link.label,target:link.target.id});else if(link.source.buttons[link.idx])link.source.buttons[link.idx].target=link.target.id}
 change();choose(n.id);message(replace?'Nova conexão aplicada. As outras conexões do cartão foram desvinculadas.':'Cartões conectados. As demais conexões foram preservadas.');
}
function chooseDockConnection(n,link){
 const others=incidentLinks(n,link);if(!others.length){if(!link.existing)applyDockConnection(n,link,false);return}
 let d=$('#flow-connect-dialog');if(!d){d=h('dialog',{id:'flow-connect-dialog','aria-labelledby':'flow-connect-title'});document.body.append(d)}
 const title=h('h2',{id:'flow-connect-title'},'Como conectar este cartão?');
 const from=link.source.title||types[link.source.type],to=link.target.title||types[link.target.type];
 const pick=(name,detail,fn,cls='secondary')=>h('button',{type:'button',class:cls,onclick:()=>{d.close();fn()}},name,h('small',{},detail));
 d.replaceChildren(title,h('p',{},from+' → '+to),h('p',{},'Este cartão tem '+others.length+(others.length===1?' outra conexão.':' outras conexões.')),h('div',{class:'connection-options'},
 pick('Somente esta conexão','Desvincular as outras entradas e saídas deste cartão, sem apagar textos ou outros cartões.',()=>applyDockConnection(n,link,true),'replace-link'),
 pick('Manter todas as conexões','Conectar ao novo cartão e preservar os caminhos anteriores.',()=>applyDockConnection(n,link,false)),
 pick('Apenas mover','Manter a nova posição sem alterar nenhuma conexão.',()=>message('Cartão reposicionado. Conexões mantidas.'))
 ),h('p',{},'Ao desvincular, revise os caminhos no teste de fluxo antes de publicar.'));
 d.showModal();
}
function drag(handle,card,n){
 handle.addEventListener('pointerdown',e=>{
  if(e.button!==0||pinching||e.target.closest('details,button'))return;e.preventDefault();handle.setPointerCapture(e.pointerId);const epoch=mapGestureEpoch,sx=e.clientX,sy=e.clientY,x=n.x,y=n.y;let moved=false,candidate=null;
  const cleanup=()=>{handle.removeEventListener('pointermove',move);handle.removeEventListener('pointerup',end);handle.removeEventListener('pointercancel',end);handle.removeEventListener('lostpointercapture',lost);card.classList.remove('flow-dragging');clearMagnet()};
  const move=ev=>{if(pinching||epoch!==mapGestureEpoch)return;const dx=(ev.clientX-sx)/zoom,dy=(ev.clientY-sy)/zoom;if(Math.abs(ev.clientX-sx)+Math.abs(ev.clientY-sy)>4)moved=true;if(!moved)return;card.classList.add('flow-dragging');n.x=Math.round(Math.max(0,Math.min(40000,x+dx)));n.y=Math.round(Math.max(0,Math.min(40000,y+dy)));card.style.left=n.x+'px';card.style.top=n.y+'px';drawEdges();candidate=magneticCandidate(n);showMagnet(n,candidate)};
  const end=ev=>{cleanup();if(ev.type==='pointercancel'||epoch!==mapGestureEpoch){n.x=x;n.y=y;card.style.left=x+'px';card.style.top=y+'px';drawEdges();return}let link=null;if(moved&&candidate){n.x=candidate.x;n.y=candidate.y;link=magneticLink(n,candidate.other,candidate.side)}if(moved)change();choose(n.id);if(link)chooseDockConnection(n,link)};
  const lost=()=>{cleanup();if(epoch!==mapGestureEpoch){n.x=x;n.y=y;card.style.left=x+'px';card.style.top=y+'px';drawEdges();}else if(moved){change();choose(n.id)}};
  handle.addEventListener('pointermove',move);handle.addEventListener('pointerup',end);handle.addEventListener('pointercancel',end);handle.addEventListener('lostpointercapture',lost);
 })
}
function choose(id){selected=id;draw();inspect();scheduleAssist()}
function add(type,sequential=false){
 if(draft.nodes.length>=300){message('Limite técnico de 300 blocos por fluxo.',true);return}
 const previous=draft.nodes.find(x=>x.id===selected),n=node(type,types[type],'',Math.max(20,Math.round(-mapX/zoom)+40),Math.max(20,Math.round(-mapY/zoom)+40));
 let hint='';
 if(previous){
  n.x=Math.min(40000,previous.x+360);n.y=Math.min(40000,previous.y);
  while(draft.nodes.some(v=>Math.abs(v.x-n.x)<290&&Math.abs(v.y-n.y)<Math.max(320,220+v.buttons.length*35))&&n.y<39000)n.y+=340;
  const empty=previous.buttons.find(b=>!b.target);
  if(empty)empty.target=n.id;
  else if(sequential&&previous.type!=='end'&&type!=='end'&&previous.buttons.length===1&&previous.buttons[0].target){
   const next=previous.buttons[0].target;previous.buttons[0].target=n.id;n.buttons[0].target=next;
  }else if(sequential&&previous.type!=='end'&&previous.buttons.length<12){
   previous.buttons.push({label:'Continuar para '+types[type].toLowerCase(),target:n.id});
   hint='Nova opção conectada. Os caminhos existentes foram preservados.';
  }else if(sequential){message('Selecione uma etapa com espaço para uma nova conexão.',true);return;}
 }
 draft.nodes.push(n);selected=n.id;change();draw();inspect();focusMapNode(n);if(hint)message(hint);
}
function layout(){
 const levels=new Map([[draft.start,0]]),q=[draft.start],byId=new Map(draft.nodes.map(n=>[n.id,n]));
 while(q.length){const id=q.shift(),n=byId.get(id);if(!n)continue;for(const b of n.buttons)if(b.target&&byId.has(b.target)&&!levels.has(b.target)){levels.set(b.target,levels.get(id)+1);q.push(b.target)}}
 const max=Math.max(0,...levels.values()),columns=new Map();for(const n of draft.nodes){const level=levels.has(n.id)?levels.get(n.id):max+1;if(!columns.has(level))columns.set(level,[]);columns.get(level).push(n)}
 for(const [level,nodes] of columns){let y=40;for(const n of nodes){const height=stage?.querySelector('[data-node="'+n.id+'"]')?.offsetHeight||220+n.buttons.length*35;n.x=Math.min(40000,40+level*360);n.y=Math.min(40000,y);y+=height+52}}
 change();draw();
}
function imageUpload(done,after=()=>{change();draw();inspect()},report=message){const file=h('input',{type:'file',accept:'image/jpeg,image/png,image/webp'});file.addEventListener('change',async()=>{try{const f=file.files[0];if(!f)return;if(f.size>12000000||!['image/jpeg','image/png','image/webp'].includes(f.type))throw Error('Use JPG, PNG ou WebP até 12 MB.');const bitmap=await createImageBitmap(f),c=document.createElement('canvas'),scale=Math.min(1,900/Math.max(bitmap.width,bitmap.height));c.width=Math.max(1,Math.round(bitmap.width*scale));c.height=Math.max(1,Math.round(bitmap.height*scale));const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(bitmap,0,0,c.width,c.height);bitmap.close();let result=c.toDataURL('image/jpeg',.76);if(result.length>340000)result=c.toDataURL('image/jpeg',.45);if(result.length>340000)throw Error('Imagem muito grande. Use um link HTTPS.');done(result);after()}catch(e){report(e.message,true)}});return file}
function inspect(){}
function preview(){const d=$('#flow-preview');customer($('#preview-body'),JSON.parse(JSON.stringify(draft)),true);if(!d.open)d.showModal()}
$('#preview-close').addEventListener('click',()=>$('#flow-preview').close());
function customer(host,flow,test=false){
 if(!$('#rayus-quick-flow-style'))document.head.append(h('style',{id:'rayus-quick-flow-style'},'#flow-root .rayus-customer .chat-body a.flow-contact-link,#flow-preview .rayus-customer .chat-body a.flow-contact-link{background:#1d2021;color:#f3f4f0;border:1px solid #343839}#flow-root .rayus-customer .chat-body a.flow-contact-link:hover{border-color:var(--brand);background:#232827}'));
 if(!$('#rayus-customer-style'))document.head.append(h('style',{id:'rayus-customer-style'},"\n#flow-root>.customer.rayus-customer,#flow-preview .customer.rayus-customer{--customer-bg:#101112;--customer-panel:#17191a;--customer-line:#2b2e2e;--customer-ink:#f3f4f0;--customer-muted:#a2a7a5;min-height:100dvh;padding:clamp(18px,5vw,54px) 16px;background:radial-gradient(ellipse at 50% 0%,color-mix(in srgb,var(--brand) 8%,transparent),transparent 55%),var(--customer-bg);color:var(--customer-ink);color-scheme:dark;font-family:Geist,Inter,-apple-system,BlinkMacSystemFont,\"Segoe UI\",Arial,sans-serif;place-items:center}\n#flow-preview .customer.rayus-customer{min-height:0;padding:12px;background:var(--customer-bg)}\n.rayus-customer .chat,.rayus-customer.preview .chat,#flow-preview .rayus-customer .chat{width:min(100%,490px);background:var(--customer-panel);border:1px solid var(--customer-line);border-radius:16px;box-shadow:0 12px 45px #0003;overflow:hidden}\n#flow-root .rayus-customer .chat-head,#flow-preview .rayus-customer .chat-head{display:flex;align-items:center;gap:12px;background:#141517;color:var(--customer-ink);padding:20px 24px;border-bottom:1px solid var(--customer-line)}\n.rayus-customer .chat-head img{width:40px;height:40px;object-fit:contain;border-radius:8px;background:#101112;border:1px solid #303435}\n.rayus-customer .chat-head>div{flex:1;min-width:0}\n#flow-root .rayus-customer .chat-head strong,#flow-preview .rayus-customer .chat-head strong{font-size:16px;font-weight:600;letter-spacing:-.025em}\n#flow-root .rayus-customer .chat-head small,#flow-preview .rayus-customer .chat-head small{color:var(--customer-muted);font-size:12px}\n.rayus-customer .flow-online{display:inline-block;width:7px;height:7px;margin-right:6px;border-radius:50%;background:var(--brand);vertical-align:1px}\n.rayus-customer .flow-stage-label{display:flex;align-items:center;gap:8px;color:var(--customer-muted);font-size:10px;letter-spacing:.09em;text-transform:uppercase}\n.rayus-customer .flow-stage-label:before{content:\"\";height:1px;width:20px;background:var(--brand)}\n#flow-root .rayus-customer .chat-body,#flow-preview .rayus-customer .chat-body{padding:clamp(22px,5vw,32px);gap:16px}\n#flow-root .rayus-customer .chat-body h2,#flow-preview .rayus-customer .chat-body h2{color:var(--customer-ink);font-size:clamp(25px,5vw,31px);line-height:1.17;font-weight:500;letter-spacing:-.045em;white-space:pre-wrap;outline:none}\n#flow-root .rayus-customer .chat-body p,#flow-preview .rayus-customer .chat-body p{color:#b6bbb8;font-size:14px;line-height:1.65;white-space:pre-wrap}\n#flow-root .rayus-customer .chat-body small,#flow-preview .rayus-customer .chat-body small{color:var(--customer-muted);line-height:1.5}\n.rayus-customer .flow-customer-choices{gap:9px;margin-top:6px}\n#flow-root .rayus-customer .chat-body button.flow-choice,#flow-preview .rayus-customer .chat-body button.flow-choice{display:flex;align-items:center;justify-content:space-between;gap:14px;min-height:52px;padding:13px 15px;background:#1d2021;color:var(--customer-ink);border:1px solid #343839;border-radius:8px;text-align:left;font-size:14px;font-weight:500;box-shadow:none;transition:background .16s,border-color .16s}\n.rayus-customer .flow-choice:after{content:\"\";width:7px;height:7px;flex:none;border-top:1.5px solid var(--brand);border-right:1.5px solid var(--brand);transform:rotate(45deg);margin-right:3px}\n#flow-root .rayus-customer .chat-body button.flow-choice:hover,#flow-preview .rayus-customer .chat-body button.flow-choice:hover{background:color-mix(in srgb,var(--brand) 8%,#1d2021);border-color:var(--brand);color:var(--customer-ink);filter:none}\n#flow-root .rayus-customer .chat-body a.cta,#flow-root .rayus-customer .chat-body button[type=submit],#flow-preview .rayus-customer .chat-body a.cta,#flow-preview .rayus-customer .chat-body button[type=submit]{background:var(--brand);color:var(--brand-ink);border:1px solid var(--brand);padding:14px 16px;min-height:50px;border-radius:8px;font-size:14px;font-weight:600;box-shadow:none}\n#flow-root .rayus-customer .chat-body button.back,#flow-preview .rayus-customer .chat-body button.back{background:transparent;border:0;color:var(--customer-muted);font-size:12px;font-weight:500;padding:8px 0;text-align:left;min-height:36px;box-shadow:none}\n#flow-root .rayus-customer .chat-body input,#flow-preview .rayus-customer .chat-body input{background:#101112;color:var(--customer-ink);border:1px solid #323436;accent-color:var(--brand);min-height:44px;font-size:16px}\n#flow-root .rayus-customer .chat-body input[type=checkbox],#flow-preview .rayus-customer .chat-body input[type=checkbox]{min-height:0}\n#flow-root .rayus-customer .chat-body label,#flow-preview .rayus-customer .chat-body label{color:var(--customer-ink)}\n.rayus-customer :is(button,a,input):focus-visible{outline:2px solid var(--brand);outline-offset:3px}\n#flow-root .rayus-customer .chat-body .notice,#flow-preview .rayus-customer .chat-body .notice{color:#f5b2ab;font-size:12px;min-height:0}\n.rayus-customer .notice:empty{display:none}\n#flow-root .rayus-customer .chat-foot,#flow-preview .rayus-customer .chat-foot{background:#141517;border-top:1px solid var(--customer-line);padding:16px 20px;color:var(--customer-muted);font-size:11px;line-height:1.5}\n#flow-root .rayus-customer .chat-foot a,#flow-preview .rayus-customer .chat-foot a{color:#c2c8c5}\n.rayus-customer .flow-powered{letter-spacing:.025em;font-weight:600;color:#e3e6e4}\n.rayus-customer .chat-body :is(img,video,iframe){background:#101112;border:1px solid var(--customer-line);border-radius:8px}\n.rayus-customer .flow-step-content{animation:rayus-step-in .18s ease-out}\n@keyframes rayus-step-in{from{opacity:.6;transform:translateY(4px)}to{opacity:1;transform:none}}\n@media(prefers-reduced-motion:reduce){.rayus-customer *{animation:none!important;transition:none!important}}\n@media(max-width:480px){#flow-root>.customer.rayus-customer{padding:16px 12px;align-items:start}.rayus-customer .chat{margin-top:8px}#flow-root .rayus-customer .chat-head{padding:18px 20px}}\n"));
 const brand=/^#[0-9a-f]{6}$/i.test(flow.color)?flow.color:'#00d9c0',rgb=brand.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4),luminance=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2],brandInk=luminance>.179?'#071715':'#ffffff';
 const map=new Map(flow.nodes.map(n=>[n.id,n])),history=[],transcript=[],submission=uid(),captured=new Set(),responses=new Map();let current=flow.start,steps=0;
 const quickStart=map.get(flow.start)?.type==='capture'&&flow.nodes.some(v=>v.type==='link'&&v.url===RAYUS_START_CHECKOUT);
 const tracking=!test&&(!!publicId||params.get('demo')==='start'),trackKey=publicId||'demo-start';let seq=0,queue=Promise.resolve(),finished=false,checkoutRecorded=false;
 function track(event,contact){if(!tracking)return Promise.resolve(true);const payload={submission,seq:++seq,event,answers:[...responses.values()].slice(-30),...(contact?{contact}: {})};const run=async()=>{const r=await fetch('/api/flow?action=visit&id='+encodeURIComponent(trackKey),{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),keepalive:true,cache:'no-store'});if(!r.ok)throw Error('Não foi possível registrar as informações. Tente novamente.');return true};const pending=queue.catch(()=>{}).then(run);queue=pending;return pending;}
 if(tracking)track('open').catch(()=>{});
 function go(id,answer){if(!map.has(id)){showError('Esta resposta ainda não está conectada a um cartão.');return}const n=map.get(current);if(test)transcript.push({title:n.title,text:n.text,answer});if(tracking&&answer&&n.type!=='capture')responses.set(n.id,{node:n.id,question:n.title||types[n.type],answer:String(answer).slice(0,180)});history.push(current);current=id;steps++;if(tracking)track('progress').catch(()=>{});drawCustomer()}
 function showError(msg){host.querySelector('.notice')?.replaceChildren(msg)}
 function drawCustomer(){
 const n=map.get(current);if(tracking&&n?.type==='end'&&!finished){finished=true;track('finish').catch(()=>{finished=false})}host.replaceChildren();const shell=h('div',{class:'customer rayus-customer'+(test?' preview':''),style:'--brand:'+brand+';--brand-ink:'+brandInk});const logo=url(flow.logo,true),head=h('header',{class:'chat-head'},logo?h('img',{src:logo,alt:'',referrerpolicy:'no-referrer'}):null,h('div',{},h('strong',{},flow.brand||flow.name),h('small',{},h('span',{class:'flow-online','aria-hidden':'true'}),'Atendimento online'+(test?' · prévia':''))));
 const body=h('section',{class:'chat-body flow-step-content'});const status=h('p',{class:'notice',role:'status'});const foot=h('footer',{class:'chat-foot'},h('span',{class:'flow-powered'},'Powered by RAYUS'),' · ',h('a',{href:'/privacidade.html',target:'_blank',rel:'noopener noreferrer'},'Privacidade'),h('div',{},'Nunca informe senhas ou dados de cartão neste atendimento.'),tracking?h('div',{},'Este atendimento registra acessos e respostas para acompanhamento. Seus contatos são enviados somente ao preencher e enviar o formulário.'):null);
 shell.append(h('article',{class:'chat'},head,body,foot));host.append(shell);if(!n){body.append(h('h2',{},'Atendimento indisponível'));return}if(steps>500){body.append(h('h2',{},'Reinicie o atendimento'),button('Recomeçar',()=>{steps=0;history.length=0;transcript.length=0;captured.clear();current=flow.start;drawCustomer()}));return}
 if(test){body.append(h('div',{class:'preview-step'},h('span',{},types[n.type]),h('span',{},'Etapa '+(history.length+1))),h('small',{},'Simulação do rascunho atual · sem envio de dados ou cobrança.'));if(transcript.length)body.append(h('div',{class:'flow-test-history'},transcript.flatMap(t=>[h('div',{class:'flow-test-bot'},h('strong',{},t.title||''),h('div',{},t.text||'')),h('div',{class:'flow-test-user'},t.answer||'Continuar')])));if(n.buttons.some(b=>!map.has(b.target)))body.append(h('div',{class:'flow-test-warning'},'Atenção: há respostas sem conexão nesta etapa.'));}
 if(!test)body.append(h('div',{class:'flow-stage-label'},n.type==='end'?'Atendimento finalizado':'Etapa '+(history.length+1)));body.append(h('h2',{tabindex:'-1'},n.title||types[n.type]),h('p',{},n.text||''));
 const media=url(n.url,n.type==='image');if(n.type==='image'&&media)body.append(h('img',{src:media,alt:n.title||'Imagem do atendimento',referrerpolicy:'no-referrer',loading:'lazy'}));
 if(n.type==='video'&&media)body.append(videoPlayer(media,n.title));
 if(['payment','link'].includes(n.type)&&media){const isCheckout=n.type==='payment'||media==='https://rayus.space/purchase.html?plan=start';body.append(test?button(n.type==='payment'?'Simular abertura do pagamento':'Simular abertura do link',()=>showError('Link configurado. Nenhuma navegação real foi executada.')):h('a',{href:media,target:'_blank',rel:'noopener noreferrer',class:'cta',onclick:()=>{if(tracking&&isCheckout&&!checkoutRecorded){checkoutRecorded=true;track('checkout').catch(()=>{checkoutRecorded=false})}}},n.type==='payment'?'Abrir pagamento seguro':media===RAYUS_START_CHECKOUT?'Contratar Rayus Start':media===RAYUS_START_WHATSAPP?'Falar pelo WhatsApp':'Abrir link'));}
 if(n.type==='payment')body.append(h('small',{},'A confirmação da compra é feita pelo meio de pagamento.'));
 const choices=h('div',{class:'stack flow-customer-choices'},n.buttons.map(b=>{
 const dest=map.get(b.target),external=quickStart&&n.type==='question'&&dest?.type==='link'&&[RAYUS_START_CHECKOUT,RAYUS_START_WHATSAPP].includes(dest.url)&&dest.buttons.length===1&&map.get(dest.buttons[0].target)?.type==='end';
 if(!external)return button(b.label||'Continuar',()=>go(b.target,b.label||'Continuar'),'flow-choice');
 const checkout=dest.url===RAYUS_START_CHECKOUT,caption=b.label||(checkout?'Contratar o plano Start':'Falar com alguém');
 const finish=()=>{go(dest.id,caption);if(tracking&&checkout&&!checkoutRecorded){checkoutRecorded=true;track('checkout').catch(()=>{checkoutRecorded=false})}go(dest.buttons[0].target,dest.buttons[0].label)};
 if(test)return button(caption,()=>{finish();showError(checkout?'Simulação: o checkout seria aberto.':'Simulação: o WhatsApp seria aberto.');},'flow-choice');
 return h('a',{class:'cta'+(checkout?'':' flow-contact-link'),href:dest.url,target:'_blank',rel:'noopener noreferrer',onclick:()=>setTimeout(finish,0)},caption);
 }));
 if(n.type==='input'){const form=h('form',{class:'stack'}),answer=h('input',{required:'',maxlength:180,placeholder:'Digite sua resposta',value:responses.get(n.id)?.answer||''}),next=n.buttons[0];form.append(label('Sua resposta',answer),h('button',{type:'submit'},next?.label||'Continuar'));form.addEventListener('submit',ev=>{ev.preventDefault();if(answer.value.trim()&&next)go(next.target,answer.value.trim())});body.append(form)}else if(n.type==='capture'&&!captured.has(n.id)){
 const simple=quickStart&&n.id===flow.start,form=h('form',{class:'stack'}),name=h('input',{name:'name',required:'',maxlength:120,autocomplete:'name',placeholder:simple?'Seu nome':null}),email=h('input',{name:'email',type:'email',maxlength:254,autocomplete:'email'}),phone=h('input',{name:'phone',type:'tel',maxlength:32,autocomplete:'tel',inputmode:'tel',required:simple?'':null,placeholder:simple?'(DDD) 99999-9999':null}),permission=h('input',{type:'checkbox',name:'permission'}),submit=h('button',{type:'submit'},simple?'Começar':'Enviar meus dados');
 form.append(label('Seu nome',name),label('WhatsApp',phone),...(simple?[]:[label('E-mail',email)]),h('small',{},simple?'Seu nome, WhatsApp e respostas serão registrados para acompanhar seu atendimento.':'Informe pelo menos um meio de contato. Seus dados e respostas serão encaminhados à empresa responsável, mesmo que você não conclua uma compra.'),h('label',{class:'check'},permission,'Autorizo que a empresa entre em contato sobre esta solicitação.'),submit);
 form.addEventListener('submit',async e=>{e.preventDefault();if(!name.value.trim()||(simple?!phone.value.trim():(!email.value.trim()&&!phone.value.trim()))){status.textContent=simple?'Informe seu nome e WhatsApp.':'Informe nome e pelo menos um contato.';return}if(simple&&!/^[+\d().\s-]{8,32}$/.test(phone.value.trim())){status.textContent='Informe um WhatsApp válido com DDD.';return}submit.disabled=true;try{if(!test){const contact={name:name.value.trim(),email:email.value.trim(),phone:phone.value.trim(),allowed:permission.checked,node:n.id};if(publicId)await api('capture',publicId,{submission,node:n.id,name:contact.name,email:contact.email,phone:contact.phone,requested:contact.allowed});if(tracking)await track('contact',contact);}captured.add(n.id);if(simple&&n.buttons[0]&&map.has(n.buttons[0].target))go(n.buttons[0].target,n.buttons[0].label);else drawCustomer();}catch(e){status.textContent=e.message;submit.disabled=false}});body.append(form)
 }else{if(n.type==='capture')body.append(h('p',{},test?'Dados recebidos na simulação.':'Dados recebidos. Obrigado!'));body.append(choices)}
 if(history.length)body.append(button('← Voltar',()=>{current=history.pop();if(test)transcript.pop();steps++;drawCustomer()},'back'));if(n.type==='end')body.append(button('Recomeçar',()=>{history.length=0;transcript.length=0;captured.clear();current=flow.start;steps=0;drawCustomer()},'back'));
 if(test&&n.type!=='end')body.append(button('↻ Reiniciar teste',()=>{history.length=0;transcript.length=0;captured.clear();current=flow.start;steps=0;captured.clear();drawCustomer()},'back preview-reset'));
 body.append(status);if(test)host.scrollTop=0;else window.scrollTo({top:0,behavior:'auto'});if(steps>0)body.querySelector('h2')?.focus({preventScroll:true});
 }
 drawCustomer()
}
window.addEventListener('beforeunload',e=>{if(editor&&(dirty||quickDirty)){e.preventDefault();e.returnValue=''}});
if(editor)home();else if(params.get('demo')==='start')customer(root,startDemoFlow());else if(publicId)api('public',publicId).then(r=>customer(root,r.flow)).catch(e=>root.replaceChildren(h('div',{class:'page stack'},h('h1',{},'Atendimento indisponível'),h('p',{},e.message))));else root.replaceChildren(h('div',{class:'page'},h('h1',{},'Rayus Flow'),h('p',{},'Abra o link de atendimento compartilhado pela empresa.')));
})();
