'use strict';
(()=>{
const root=document.getElementById('flow-root'),params=new URLSearchParams(location.search),editor=params.get('editor')==='1',publicId=params.get('id')||'';
const $=s=>document.querySelector(s),uid=()=>crypto.randomUUID(),types={message:'Mensagem',question:'Pergunta',image:'Fotografia',video:'Vídeo',capture:'Captura de contato',payment:'Pagamento',link:'Link externo',end:'Encerramento'},icons={message:'✦',question:'?',image:'▧',video:'▷',capture:'◎',payment:'$',link:'↗',end:'✓'};
const h=(tag,attrs={},...children)=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs)){if(v===null||v===undefined)continue;if(k==='class')e.className=v;else if(k.startsWith('on')&&typeof v==='function')e.addEventListener(k.slice(2),v);else if(k==='value')e.value=v;else if(k==='text')e.textContent=v;else e.setAttribute(k,String(v))}for(const c of children.flat(Infinity)){if(c===null||c===undefined)continue;e.append(c instanceof Node?c:document.createTextNode(String(c)))}return e};
const button=(text,fn,cls='secondary')=>h('button',{type:'button',class:cls,onclick:fn},text);
const label=(text,field)=>h('label',{},text,field);
const input=(v,fn,attrs={})=>{const el=h('input',attrs);el.value=v||'';el.addEventListener('input',()=>fn(el.value));return el};
const textarea=(v,fn)=>{const el=h('textarea',{maxlength:6000,rows:4});el.value=v||'';el.addEventListener('input',()=>fn(el.value));return el};
const select=(v,options,fn)=>{const el=h('select',{},options.map(([value,text])=>h('option',{value},text)));el.value=v||'';el.addEventListener('change',()=>fn(el.value));return el};
const copy=async value=>{try{await navigator.clipboard.writeText(value);return true}catch{window.prompt('Copie o link:',value);return false}};
const url=(value,image=false)=>{if(image&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]{1,350000}$/.test(value||''))return value;try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}};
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
function template(kind){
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
function message(t,error=false){if(notice){notice.textContent=t;notice.classList.toggle('error',error)}else root.append(h('p',{class:'notice'+(error?' error':'')},t))}
function change(){dirty=true;if(notice)message('Alterações não salvas.');}
function clearEditor(){draft=null;selected='';dirty=false;notice=null}
async function home(){
 if(busy)return;if(dirty&&!confirm('Descartar as alterações ainda não salvas?'))return;clearEditor();
 const page=h('div',{class:'page'},h('div',{class:'hero'},h('div',{},h('div',{class:'eyebrow'},'RAYUS FLOW'),h('h1',{},'Automações'),h('p',{},'Crie jornadas de atendimento e vendas. Conecte perguntas, apresente seu trabalho e receba contatos pelo seu próprio link.')),button('+ Nova automação',()=>create('blank'),'')));
 page.append(h('h2',{},'Comece com um modelo'),h('div',{class:'templates'},[['service','↗','Venda de sites','Qualifique o cliente e apresente a solução.'],['offer','✦','Venda de serviços','Apresente ofertas e receba pedidos.'],['booking','◷','Agendamento','Organize solicitações de atendimento.'],['blank','＋','Fluxo em branco','Crie seu próprio caminho do zero.']].map(([key,ic,t,d])=>h('button',{type:'button',class:'template',onclick:()=>create(key)},h('span',{class:'template-icon'},ic),h('strong',{},t),h('small',{},d)))));
 const list=h('div',{class:'flow-list'});page.append(h('h2',{},'Meus fluxos'),list);
 notice=h('p',{class:'notice',role:'status'});page.append(notice);root.replaceChildren(page);
 list.setAttribute('aria-busy','true');list.append(h('div',{class:'flow-list-skeleton','aria-hidden':'true'},h('span'),h('span'),h('span')));
 try{let data=null;try{if(window.parent!==window&&typeof window.parent.RayusTakeWarmFlowList==='function')data=await window.parent.RayusTakeWarmFlowList()}catch{}if(!data)data=await api('list');if(!page.isConnected)return;list.replaceChildren();list.removeAttribute('aria-busy');
 if(!data.flows.length)list.append(h('div',{class:'flow-card'},h('div',{},h('strong',{},'Nenhuma automação criada'),h('p',{class:'muted'},'Escolha um modelo ou comece em branco.'))));
 for(const f of data.flows){const actions=h('div',{class:'row'},button('Editar',()=>open(f.id)));if(f.active)actions.append(button('Copiar link',async()=>{await copy(publicLink(f.id));message('Link disponível para compartilhar.')}),h('a',{href:publicLink(f.id),target:'_blank',rel:'noopener noreferrer'},'Abrir'));list.append(h('article',{class:'flow-card'},h('div',{class:'stack'},h('div',{class:'row'},h('strong',{},f.name),h('span',{class:'status'+(f.active?' on':'')},f.active?'Publicado':'Rascunho')),h('small',{},f.blocks+' blocos')),actions))}
 }catch(e){if(!page.isConnected)return;list.removeAttribute('aria-busy');list.replaceChildren(h('div',{class:'flow-card'},h('p',{class:'notice error'},e.message),button('Tentar novamente',home)));}

}
function create(kind){record={id:'',revision:0,active:false};draft=template(kind);selected=draft.start;dirty=true;zoom=1;build();layout()}
async function open(id){if(busy)return;busy=true;try{const f=await api('get',id);record={id:f.id,revision:f.revision,active:f.active};draft=f.draft;selected=draft.start;dirty=false;zoom=1;build()}catch(e){message(e.message,true)}finally{busy=false}}
function publicLink(id=record.id){return location.origin+'/flow.html?id='+encodeURIComponent(id)}
function markBusy(flag){busy=flag;toolbar?.querySelectorAll('button').forEach(b=>b.disabled=flag)}
async function persist(action){
 if(busy)return;markBusy(true);const snapshot=JSON.stringify(draft);try{const result=await api(action,record.id,{draft:JSON.parse(snapshot),revision:record.revision});record=result;dirty=action==='unpublish'?dirty:JSON.stringify(draft)!==snapshot;renderLink();message(action==='publish'?'Automação publicada. Seu link está pronto.':action==='unpublish'?'Link desativado.':'Rascunho salvo.');}catch(e){message(e.message,true)}finally{markBusy(false)}
}
function renderLink(){linkRow.replaceChildren(h('span',{class:'status'+(record.active?' on':'')},record.active?'Publicado':'Rascunho'));if(record.active){const field=h('input',{readonly:'', 'aria-label':'Link público'});field.value=publicLink();linkRow.append(field,button('Copiar link',async()=>{await copy(field.value);message('Link disponível para compartilhar.')}),h('a',{href:field.value,target:'_blank',rel:'noopener noreferrer'},'Abrir'),button('Despublicar',()=>{if(confirm('Desativar o atendimento público?'))persist('unpublish')},'danger'))}}
function build(){
 root.replaceChildren();const wrap=h('div',{class:'editor'});toolbar=h('div',{class:'toolbar'},h('div',{class:'row'},button('← Fluxos',home),h('div',{},h('div',{class:'eyebrow'},'EDITOR VISUAL'),h('h1',{},'Rayus Flow'))),h('div',{class:'row'},button('Testar fluxo',preview),button('Salvar',()=>persist('save')),button('Publicar',()=>persist('publish'),'')));
 notice=h('p',{class:'notice',role:'status'},dirty?'Alterações não salvas.':'Rascunho carregado.');linkRow=h('div',{class:'public-link'});
 const palette=h('aside',{class:'palette'},h('h3',{},'Adicionar bloco'),h('small',{},'Selecione um cartão e adicione a próxima etapa.'));for(const [type,name] of Object.entries(types)){const main=button(icons[type]+'  '+name,()=>add(type,true)),plus=button('+',()=>add(type,true),'secondary palette-plus');plus.setAttribute('aria-label','Adicionar outra etapa: '+name);plus.title='Inserir '+name+' após o bloco selecionado';palette.append(h('div',{class:'palette-item'},main,plus));}
 const tools=h('div',{class:'row spread'},h('small',{},'Arraste o cabeçalho para mover. Arraste o ponto de uma resposta até outro cartão para conectar.'),h('div',{class:'canvas-tools'},button('−',()=>setZoom(zoom-.15)),button('100%',()=>setZoom(1)),button('+',()=>setZoom(zoom+.15)),button('Organizar',layout)));
 canvas=h('div',{class:'canvas',tabindex:'0','aria-label':'Editor de blocos'});panel=h('aside',{class:'inspector'});wrap.append(toolbar,linkRow,notice,tools,h('div',{class:'workspace'},palette,canvas,panel));root.append(wrap);renderLink();draw();inspect();
}
function setZoom(v){zoom=Math.max(.4,Math.min(1.3,v));draw()}
function draw(){
 const w=Math.max(960,...draft.nodes.map(n=>n.x+370)),ht=Math.max(570,...draft.nodes.map(n=>n.y+260+n.buttons.length*35));
 const scroll=[canvas.scrollLeft,canvas.scrollTop],sizer=h('div',{style:'position:relative;width:'+Math.ceil(w*zoom)+'px;height:'+Math.ceil(ht*zoom)+'px;'});
 stage=h('div',{class:'stage',style:'width:'+w+'px;height:'+ht+'px;transform:scale('+zoom+');'});
 edges=document.createElementNS('http://www.w3.org/2000/svg','svg');edges.setAttribute('class','edges');edges.setAttribute('width',w);edges.setAttribute('height',ht);stage.append(edges);
 for(const n of draft.nodes){
 const head=h('div',{class:'node-head'},h('span',{},icons[n.type]+' '+types[n.type]),h('span',{},n.id===draft.start?'● INÍCIO':'⋮⋮'));
 const activate=()=>{if(selected===n.id)return;selected=n.id;stage.querySelectorAll('.node').forEach(el=>el.classList.toggle('selected',el.dataset.node===n.id));inspect()};
 const title=input(n.title,v=>{n.title=v;change()},{maxlength:120,placeholder:'Título da etapa','aria-label':'Título da etapa'});
 const copy=textarea(n.text,v=>{n.text=v;change()});copy.placeholder='Escreva a mensagem ou pergunta…';copy.setAttribute('aria-label','Mensagem da etapa');
 const choices=h('div',{class:'node-choices'});
 for(const opt of n.buttons){
  const field=input(opt.label,v=>{opt.label=v;change()},{maxlength:100,placeholder:'Resposta','aria-label':'Texto da resposta'});
  const port=button(opt.target?'●':'○',()=>{},'flow-port');port.title='Arraste para conectar ou mudar o destino';port.setAttribute('aria-label','Arrastar conexão desta resposta');
  const unlink=button('×',()=>{opt.target='';change();draw();inspect()},'flow-unlink');unlink.title='Desvincular destino';unlink.disabled=!opt.target;
  const row=h('div',{class:'flow-choice-row'},field,unlink,port);choices.append(row);wire(port,n,opt);
 }
 const extra=n.type==='end'?null:button('+ Resposta',()=>{if(n.buttons.length>=12)return;n.buttons.push({label:'Nova opção',target:''});change();choose(n.id)},'flow-add-choice');
 const body=h('div',{class:'node-body',onfocusin:activate,onclick:activate},title,copy,choices,extra);
 const card=h('article',{class:'node'+(n.id===selected?' selected':'')+(n.id===draft.start?' flow-start':''),style:'left:'+n.x+'px;top:'+n.y+'px;', 'data-node':n.id},head,body);stage.append(card);drag(head,card,n);
 }
 sizer.append(stage);canvas.replaceChildren(sizer);canvas.scrollLeft=scroll[0];canvas.scrollTop=scroll[1];drawEdges();
}
function drawEdges(){
 edges.replaceChildren();const ns='http://www.w3.org/2000/svg',defs=document.createElementNS(ns,'defs'),marker=document.createElementNS(ns,'marker');for(const [k,v] of Object.entries({id:'arrow',markerWidth:'8',markerHeight:'8',refX:'7',refY:'4',orient:'auto'}))marker.setAttribute(k,v);const triangle=document.createElementNS(ns,'path');triangle.setAttribute('d','M0 0 L8 4 L0 8Z');triangle.setAttribute('fill','#8298d4');marker.append(triangle);defs.append(marker);edges.append(defs);
 const map=new Map(draft.nodes.map(n=>[n.id,n]));for(const n of draft.nodes){const card=stage.querySelector('[data-node="'+n.id+'"]');for(let i=0;i<n.buttons.length;i++){const b=n.buttons[i],target=map.get(b.target);if(!target)continue;const t=stage.querySelector('[data-node="'+target.id+'"]'),port=card.querySelectorAll('.flow-port')[i],x=n.x+card.offsetWidth,y=port?((port.getBoundingClientRect().top-card.getBoundingClientRect().top)/zoom+n.y+port.offsetHeight/2):n.y+65,tx=target.x,ty=target.y+Math.min(t.offsetHeight/2,65),bend=Math.max(44,Math.abs(tx-x)*.35);const p=document.createElementNS(ns,'path');p.setAttribute('d',n.id===target.id?'M '+x+' '+y+' C '+(x+65)+' '+(y+80)+' '+(tx-65)+' '+(ty+80)+' '+tx+' '+ty:'M '+x+' '+y+' C '+(x+bend)+' '+y+' '+(tx-bend)+' '+ty+' '+tx+' '+ty);p.setAttribute('fill','none');p.setAttribute('stroke','#8298d4');p.setAttribute('stroke-width','1.6');p.setAttribute('marker-end','url(#arrow)');edges.append(p)}}
}

function wire(port,n,opt){
 port.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;e.preventDefault();e.stopPropagation();port.setPointerCapture(e.pointerId);
  const ns='http://www.w3.org/2000/svg',p=document.createElementNS(ns,'path');p.setAttribute('fill','none');p.setAttribute('stroke','#8ee7b6');p.setAttribute('stroke-width','2');p.setAttribute('stroke-dasharray','5 4');edges.append(p);
  let moved=false;const sx=e.clientX,sy=e.clientY;
  const move=ev=>{if(Math.abs(ev.clientX-sx)+Math.abs(ev.clientY-sy)>4)moved=true;const box=stage.getBoundingClientRect(),x=(sx-box.left)/zoom,y=(sy-box.top)/zoom,tx=(ev.clientX-box.left)/zoom,ty=(ev.clientY-box.top)/zoom;p.setAttribute('d','M '+x+' '+y+' C '+(x+60)+' '+y+' '+(tx-60)+' '+ty+' '+tx+' '+ty);stage.querySelectorAll('.flow-drop').forEach(a=>a.classList.remove('flow-drop'));const card=document.elementFromPoint(ev.clientX,ev.clientY)?.closest('[data-node]');if(card&&card.dataset.node!==n.id)card.classList.add('flow-drop')};
  const end=ev=>{port.removeEventListener('pointermove',move);port.removeEventListener('pointerup',end);port.removeEventListener('pointercancel',end);p.remove();stage.querySelectorAll('.flow-drop').forEach(a=>a.classList.remove('flow-drop'));if(ev.type==='pointercancel')return;const dest=document.elementFromPoint(ev.clientX,ev.clientY)?.closest('[data-node]');if(moved&&dest&&dest.dataset.node!==n.id){opt.target=dest.dataset.node;change();draw();inspect();message('Conexão atualizada.')}else if(!moved)message('Arraste o ponto até o cartão de destino ou use × para desvincular.');};
  port.addEventListener('pointermove',move);port.addEventListener('pointerup',end);port.addEventListener('pointercancel',end);
 });
}

function drag(handle,card,n){
 handle.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();handle.setPointerCapture(e.pointerId);const sx=e.clientX,sy=e.clientY,x=n.x,y=n.y;let moved=false;const move=ev=>{const dx=(ev.clientX-sx)/zoom,dy=(ev.clientY-sy)/zoom;if(Math.abs(dx)+Math.abs(dy)>3)moved=true;if(!moved)return;n.x=Math.round(Math.max(0,Math.min(40000,x+dx)));n.y=Math.round(Math.max(0,Math.min(40000,y+dy)));card.style.left=n.x+'px';card.style.top=n.y+'px';drawEdges()};const end=()=>{handle.removeEventListener('pointermove',move);handle.removeEventListener('pointerup',end);handle.removeEventListener('pointercancel',end);if(moved)change();choose(n.id)};handle.addEventListener('pointermove',move);handle.addEventListener('pointerup',end);handle.addEventListener('pointercancel',end)})
}
function choose(id){selected=id;draw();inspect()}
function add(type,sequential=false){
 if(draft.nodes.length>=300){message('Limite técnico de 300 blocos por fluxo.',true);return}
 const previous=draft.nodes.find(x=>x.id===selected),n=node(type,types[type],'',Math.max(20,Math.round(canvas.scrollLeft/zoom)+40),Math.max(20,Math.round(canvas.scrollTop/zoom)+40));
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
 draft.nodes.push(n);selected=n.id;change();draw();inspect();canvas.scrollLeft=Math.max(0,n.x*zoom-canvas.clientWidth/3);canvas.scrollTop=Math.max(0,n.y*zoom-80);if(hint)message(hint);
}
function layout(){
 const levels=new Map([[draft.start,0]]),q=[draft.start],byId=new Map(draft.nodes.map(n=>[n.id,n]));
 while(q.length){const id=q.shift(),n=byId.get(id);if(!n)continue;for(const b of n.buttons)if(b.target&&byId.has(b.target)&&!levels.has(b.target)){levels.set(b.target,levels.get(id)+1);q.push(b.target)}}
 const max=Math.max(0,...levels.values()),columns=new Map();for(const n of draft.nodes){const level=levels.has(n.id)?levels.get(n.id):max+1;if(!columns.has(level))columns.set(level,[]);columns.get(level).push(n)}
 for(const [level,nodes] of columns){let y=40;for(const n of nodes){const height=stage?.querySelector('[data-node="'+n.id+'"]')?.offsetHeight||220+n.buttons.length*35;n.x=Math.min(40000,40+level*360);n.y=Math.min(40000,y);y+=height+52}}
 change();draw();
}
function imageUpload(done){const file=h('input',{type:'file',accept:'image/jpeg,image/png,image/webp'});file.addEventListener('change',async()=>{try{const f=file.files[0];if(!f)return;if(f.size>12000000||!['image/jpeg','image/png','image/webp'].includes(f.type))throw Error('Use JPG, PNG ou WebP até 12 MB.');const bitmap=await createImageBitmap(f),c=document.createElement('canvas'),scale=Math.min(1,900/Math.max(bitmap.width,bitmap.height));c.width=Math.max(1,Math.round(bitmap.width*scale));c.height=Math.max(1,Math.round(bitmap.height*scale));const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(bitmap,0,0,c.width,c.height);bitmap.close();let result=c.toDataURL('image/jpeg',.76);if(result.length>340000)result=c.toDataURL('image/jpeg',.45);if(result.length>340000)throw Error('Imagem muito grande. Use um link HTTPS.');done(result);change();draw();inspect()}catch(e){message(e.message,true)}});return file}
function inspect(){
 panel.replaceChildren();const settings=h('details',{},h('summary',{},'Identidade do atendimento'));settings.append(label('Nome do fluxo',input(draft.name,v=>{draft.name=v;change()},{maxlength:120})),label('Nome da marca',input(draft.brand,v=>{draft.brand=v;change()},{maxlength:120})),label('Cor dos botões',input(draft.color,v=>{draft.color=v;change()},{type:'color'})),label('Link HTTPS do logo',input(draft.logo.startsWith('data:')?'':draft.logo,v=>{draft.logo=v;change()},{type:'url',placeholder:'https://...'})),label('Ou carregar logo',imageUpload(v=>draft.logo=v)));panel.append(settings,h('hr',{}));
 const n=draft.nodes.find(x=>x.id===selected);if(!n){panel.append(h('small',{},'Selecione um bloco para editar.'));return}
 panel.append(h('h3',{},icons[n.type]+' '+types[n.type]),label('Título',input(n.title,v=>{n.title=v;change();draw()},{maxlength:120})),label('Texto',textarea(n.text,v=>{n.text=v;change();draw()})));
 if(n.type==='question'){
 const picker=select('',[['','Escolher sugestão de pergunta'],...questionIdeas.map(q=>[q[0],q[1]])],()=>{});
 const apply=button('Aplicar sugestão',()=>{const q=questionIdeas.find(v=>v[0]===picker.value);if(!q){message('Escolha uma sugestão de pergunta.',true);return}if((n.text||n.title!==types[n.type])&&!confirm('Substituir o título e o texto da pergunta? As conexões existentes serão preservadas.'))return;n.title=q[2];n.text=q[3];if(n.buttons.length===1&&!n.buttons[0].target&&n.buttons[0].label==='Continuar')n.buttons=q[4].map(label=>({label,target:''}));change();draw();inspect();message('Sugestão aplicada. Confira os botões e destinos.');});
 panel.append(h('div',{class:'question-ideas'},h('small',{},'Sugestões por nicho'),picker,apply));
 }
 if(['image','video','payment','link'].includes(n.type)){const hint=n.type==='video'?'YouTube ou arquivo MP4 HTTPS':n.type==='payment'?'Link de checkout HTTPS':'Endereço HTTPS';panel.append(label(hint,input(n.url.startsWith('data:')?'':n.url,v=>{n.url=v;change()},{type:'url',placeholder:'https://...'})));if(n.type==='image')panel.append(label('Ou carregar fotografia',imageUpload(v=>n.url=v)));if(n.url.startsWith('data:'))panel.append(h('small',{},'Imagem carregada.'))}
 if(n.type==='capture')panel.append(h('small',{},'Solicita nome e telefone ou e-mail. O contato entra no CRM após sincronização. Não inscreve em campanhas automaticamente.'));
 if(n.type==='payment')panel.append(h('small',{},'Abre o checkout em nova aba. Não confirma pagamento nem marca venda automaticamente.'));
 if(n.type!=='end'){panel.append(h('h3',{},'Botões e caminhos'));for(let i=0;i<n.buttons.length;i++){const b=n.buttons[i];panel.append(h('div',{class:'choice'},label('Texto do botão',input(b.label,v=>{b.label=v;change();draw()},{maxlength:100})),label('Conectar ao bloco',select(b.target,[['','Selecione o destino'],...draft.nodes.map(v=>[v.id,(v.id===draft.start?'Início · ':'')+(v.title||types[v.type])])],v=>{b.target=v;change();draw()})),button('Conectar no mapa',()=>{message('Clique no bloco de destino.');const click=e=>{const card=e.target.closest('[data-node]');if(!card)return;e.preventDefault();e.stopPropagation();canvas.removeEventListener('click',click,true);b.target=card.dataset.node;change();draw();inspect()};canvas.addEventListener('click',click,true);},'secondary'),button('Remover botão',()=>{n.buttons.splice(i,1);change();draw();inspect()},'subtle')))}
 panel.append(button('+ Adicionar botão',()=>{if(n.buttons.length>=12){message('Limite técnico de 12 opções por bloco.',true);return}n.buttons.push({label:'Nova opção',target:''});change();draw();inspect()}))}
 panel.append(h('hr',{}),h('div',{class:'stack'},button(n.id===draft.start?'Bloco inicial':'Definir como início',()=>{draft.start=n.id;change();draw();inspect()}),button('Duplicar bloco',()=>{if(draft.nodes.length>=300)return;const v=JSON.parse(JSON.stringify(n));v.id=uid();v.x=Math.min(40000,v.x+40);v.y=Math.min(40000,v.y+160);draft.nodes.push(v);selected=v.id;change();draw();inspect()}),button('Excluir bloco',()=>{if(draft.nodes.length===1||!confirm('Excluir este bloco e suas conexões?'))return;draft.nodes=draft.nodes.filter(v=>v.id!==n.id);for(const v of draft.nodes)for(const b of v.buttons)if(b.target===n.id)b.target='';if(draft.start===n.id)draft.start=draft.nodes[0].id;selected=draft.start;change();draw();inspect()},'danger')));
}
function preview(){const d=$('#flow-preview');customer($('#preview-body'),JSON.parse(JSON.stringify(draft)),true);if(!d.open)d.showModal()}
$('#preview-close').addEventListener('click',()=>$('#flow-preview').close());
function customer(host,flow,test=false){
 const map=new Map(flow.nodes.map(n=>[n.id,n])),history=[],submission=uid(),captured=new Set();let current=flow.start,steps=0;
 function go(id){if(!map.has(id)){showError('Este caminho ainda não está conectado.');return}history.push(current);current=id;steps++;drawCustomer()}
 function showError(msg){host.querySelector('.notice')?.replaceChildren(msg)}
 function drawCustomer(){
 const n=map.get(current);host.replaceChildren();const shell=h('div',{class:'customer'+(test?' preview':''),style:'--brand:'+(/^#[0-9a-f]{6}$/i.test(flow.color)?flow.color:'#3455d7')});const logo=url(flow.logo,true),head=h('header',{class:'chat-head'},logo?h('img',{src:logo,alt:'',referrerpolicy:'no-referrer'}):null,h('div',{},h('strong',{},flow.brand||flow.name),h('small',{},'Atendimento automático'+(test?' · prévia':''))));
 const body=h('section',{class:'chat-body'});const status=h('p',{class:'notice',role:'status'});const foot=h('footer',{class:'chat-foot'},'Powered by RAYUS · ',h('a',{href:'/privacidade.html',target:'_blank',rel:'noopener noreferrer'},'Privacidade'),h('div',{},'Nunca informe senhas ou dados de cartão neste atendimento.'));
 shell.append(h('article',{class:'chat'},head,body,foot));host.append(shell);if(!n){body.append(h('h2',{},'Atendimento indisponível'));return}if(steps>500){body.append(h('h2',{},'Reinicie o atendimento'),button('Recomeçar',()=>{steps=0;history.length=0;current=flow.start;drawCustomer()}));return}
 if(test)body.append(h('div',{class:'preview-step'},h('span',{},icons[n.type]+' '+types[n.type]),h('span',{},'Etapa '+(history.length+1))),h('div',{class:'preview-glow'}));
 body.append(h('h2',{},n.title||types[n.type]),h('p',{},n.text||''));
 const media=url(n.url,n.type==='image');if(n.type==='image'&&media)body.append(h('img',{src:media,alt:n.title||'Imagem do atendimento',referrerpolicy:'no-referrer',loading:'lazy'}));
 if(n.type==='video'&&media){const embed=yt(media);if(embed)body.append(h('iframe',{src:embed,title:'Vídeo de apresentação',allow:'fullscreen; encrypted-media; picture-in-picture',allowfullscreen:'',referrerpolicy:'strict-origin-when-cross-origin',loading:'lazy'}));else if(/\.(mp4|webm|ogg)(?:[?#]|$)/i.test(media))body.append(h('video',{src:media,controls:'',playsinline:'',preload:'metadata'}));else body.append(h('a',{href:media,target:'_blank',rel:'noopener noreferrer',class:'cta'},'Assistir vídeo'))}
 if(['payment','link'].includes(n.type)&&media)body.append(h('a',{href:media,target:'_blank',rel:'noopener noreferrer',class:'cta'},n.type==='payment'?'Abrir pagamento seguro':'Abrir link'));
 if(n.type==='payment')body.append(h('small',{},'A confirmação da compra é feita pelo meio de pagamento.'));
 const choices=h('div',{class:'stack'},n.buttons.map(b=>button(b.label||'Continuar',()=>go(b.target),'')));
 if(n.type==='capture'&&!captured.has(n.id)){
 const form=h('form',{class:'stack'}),name=h('input',{name:'name',required:'',maxlength:120,autocomplete:'name'}),email=h('input',{name:'email',type:'email',maxlength:254,autocomplete:'email'}),phone=h('input',{name:'phone',type:'tel',maxlength:32,autocomplete:'tel'}),permission=h('input',{type:'checkbox',name:'permission'}),submit=h('button',{type:'submit'},'Enviar meus dados');
 form.append(label('Seu nome',name),label('E-mail',email),label('Telefone / WhatsApp',phone),h('small',{},'Informe pelo menos um meio de contato. Seus dados serão encaminhados à empresa responsável por este atendimento.'),h('label',{class:'check'},permission,'Autorizo que a empresa entre em contato sobre esta solicitação.'),submit);
 form.addEventListener('submit',async e=>{e.preventDefault();if(!name.value.trim()||(!email.value.trim()&&!phone.value.trim())){status.textContent='Informe nome e pelo menos um contato.';return}submit.disabled=true;try{if(!test)await api('capture',publicId,{submission,node:n.id,name:name.value,email:email.value,phone:phone.value,requested:permission.checked});captured.add(n.id);drawCustomer();}catch(e){status.textContent=e.message;submit.disabled=false}});body.append(form)
 }else{if(n.type==='capture')body.append(h('p',{},test?'Dados recebidos na simulação.':'Dados recebidos. Obrigado!'));body.append(choices)}
 if(history.length)body.append(button('← Voltar',()=>{current=history.pop();steps++;drawCustomer()},'back'));if(n.type==='end')body.append(button('Recomeçar',()=>{history.length=0;current=flow.start;steps=0;drawCustomer()},'back'));
 if(test&&n.type!=='end')body.append(button('↻ Reiniciar teste',()=>{history.length=0;current=flow.start;steps=0;captured.clear();drawCustomer()},'back preview-reset'));
 body.append(status);if(test)host.scrollTop=0;else window.scrollTo({top:0,behavior:'auto'});
 }
 drawCustomer()
}
window.addEventListener('beforeunload',e=>{if(editor&&dirty){e.preventDefault();e.returnValue=''}});
if(editor)home();else if(publicId)api('public',publicId).then(r=>customer(root,r.flow)).catch(e=>root.replaceChildren(h('div',{class:'page stack'},h('h1',{},'Atendimento indisponível'),h('p',{},e.message))));else root.replaceChildren(h('div',{class:'page'},h('h1',{},'Rayus Flow'),h('p',{},'Abra o link de atendimento compartilhado pela empresa.')));
})();