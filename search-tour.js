'use strict';
(()=>{
 const view=document.getElementById('view'),shell=document.querySelector('.shell');
 if(!view||!shell)return;
 const searchSteps=[
 {title:'Escolha o nicho',text:'Digite o tipo de empresa que deseja encontrar.',example:'Ex.: clínicas de estética',icon:'search'},
 {title:'Defina a região',text:'Informe uma cidade ou um estado do Brasil.',example:'Ex.: Porto Alegre, RS',icon:'map'},
 {title:'Configure o alcance',text:'Escolha o raio da cidade e sua meta de WhatsApps.',example:'200 km · 100 WhatsApps',icon:'target'},
 {title:'Comece sua prospecção',text:'Clique em Buscar agora e aguarde os resultados.',example:'Buscar agora',icon:'bolt'},
 {title:'Converse com seus clientes',text:'Abra o WhatsApp quando disponível ou salve o contato.',example:'Abrir WhatsApp · Salvar',icon:'chat'}
 ];
 const catalog={"tenders":{"title":"LICITAÇÕES PÚBLICAS","slides":[["Busque sua atividade","Digite o serviço que sua empresa oferece.","Ex.: fotografia, palestras","search"],["Selecione o estado","Escolha uma UF ou pesquise em todo o Brasil.","Todos os estados","map"],["Encontre oportunidades","Clique em Buscar oportunidades para consultar os editais.","Buscar oportunidades","bolt"],["Analise os editais","Confira valores estimados, objeto e prazos.","Valor estimado · Prazo","target"],["Consulte e salve","Abra o edital oficial e salve os que interessam.","Edital oficial · Salvas","search"]]},"leads":{"title":"MEUS CONTATOS","slides":[["Organize seus contatos","Salve empresas encontradas na busca ou cadastre novos contatos.","+ Contato","chat"],["Crie suas listas","Separe contatos por nicho, região ou objetivo.","+ Nova lista","target"],["Encontre seus clientes","Alterne entre listas e todos os contatos.","Todos os contatos","search"],["Abra a ficha","Consulte os dados de um contato e registre informações.","Ficha do contato","chat"],["Continue no CRM","Acompanhe negociações e retornos no CRM.","CRM de vendas","bolt"]]},"campaigns":{"title":"MINHAS CAMPANHAS","slides":[["Crie uma campanha","Comece uma nova campanha de e-mail.","+ Criar campanha","bolt"],["Conecte seu Gmail","Vincule sua conta para usar o envio de e-mails disponível.","Conectar Gmail","chat"],["Adicione os contatos","Selecione os destinatários autorizados da campanha.","Adicionar contatos","target"],["Prepare a mensagem","Edite o assunto e a mensagem antes de enviar.","Editar mensagem","chat"],["Acompanhe os envios","Consulte os contatos, envios e respostas registrados.","Contatos · Enviados · Respostas","search"]]},"crm":{"title":"CRM DE VENDAS","slides":[["Veja suas oportunidades","Acompanhe seus contatos e o andamento das negociações.","Em negociação","target"],["Atualize a situação","Classifique o contato conforme o progresso comercial.","Situação","bolt"],["Abra a ficha do cliente","Registre conversas e dados da oportunidade.","Abrir ficha","chat"],["Agende um retorno","Defina data e horário para acompanhar o cliente.","Próximo retorno","target"],["Acompanhe suas vendas","Consulte retornos pendentes e vendas concluídas.","Vendas concluídas","search"]]},"flow":{"title":"AUTOMAÇÕES DE VENDAS","slides":[["Crie seu vendedor digital","Seu vendedor digital ajudará nas negociações, conduzindo seus clientes até a compra.","+ Nova automação","bolt"],["Personalize a conversa","Crie perguntas, respostas e botões que conduzem o cliente à próxima etapa.","Ex.: Qual serviço você deseja?","chat"],["Prepare a compra","Adicione uma etapa de Pagamento com seu link de checkout.","Ex.: Comprar agora → Checkout","target"],["Publique seu link","Teste o atendimento e clique em Criar link para cliente.","Criar link para cliente","bolt"],["Divulgue onde quiser","Envie o link por WhatsApp, e-mail ou use como destino de anúncios pagos.","WhatsApp · E-mail · Anúncios","map"],["O cliente segue sozinho","Ao abrir o link, ele responde, escolhe opções e pode acessar o pagamento.","Escolher → Responder → Comprar","chat"],["Acompanhe os resultados","Veja acessos, respostas e contatos. A compra é confirmada pelo seu meio de pagamento.","Acessos e respostas","search"]]},"settings":{"title":"CONECTAR FERRAMENTAS","slides":[["Gerencie sua conta","Consulte a situação da sincronização dos seus dados.","Dados da sua conta","target"],["Conecte o Gmail","Vincule a conta para utilizar campanhas de e-mail.","Conectar Gmail","chat"],["Organize compromissos","Prepare reuniões e confirme no Google Agenda.","Criar na Google Agenda","target"],["Acesse o WhatsApp","Abra o WhatsApp Web para atender seus contatos.","Abrir WhatsApp Web","chat"],["Exporte seus registros","Baixe seus próprios dados quando precisar.","Exportar registros próprios","search"]]}};
 const tours=Object.fromEntries(Object.entries(catalog).map(([route,v])=>[route,{title:v.title,steps:v.slides.map(([title,text,example,icon])=>({title,text,example,icon}))}]));
 tours.search={title:'BUSCAR CLIENTES',steps:searchSteps};
 const icons={search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',map:'<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',bolt:'<path d="m13 2-9 12h7l-1 8 10-12h-7l1-8Z"/>',chat:'<path d="M20 11.5a8 8 0 0 1-8 8 9 9 0 0 1-3.3-.6L4 20l1.1-4.7A8 8 0 1 1 20 11.5Z"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01"/>'};
 const host=document.createElement('section');host.id='rayusSearchTour';host.hidden=true;host.setAttribute('aria-label','Apresentação da busca de clientes');host.setAttribute('aria-roledescription','carrossel');
 host.innerHTML='<div class="rst-top" tabindex="0" role="group" aria-label="Mover apresentação com as setas do teclado" title="Arraste para mover"><span class="rst-grip" aria-hidden="true">⠿</span><span class="rst-section">CONHEÇA A RAYUS</span><span class="rst-count"></span></div><div class="rst-slide"><div class="rst-icon" aria-hidden="true"></div><div class="rst-copy"><h2 class="rst-title"></h2><p class="rst-text"></p><div class="rst-example"></div></div></div><div class="rst-footer"><div class="rst-progress" aria-label="Slides da apresentação"></div><button type="button" class="rst-pause" aria-label="Pausar apresentação" title="Pausar apresentação">Ⅱ</button><button type="button" class="rst-close">Fechar apresentação <span aria-hidden="true">×</span></button></div><button type="button" class="rst-never" title="Desativar apresentações de todas as abas">Não ver mais</button>';
 document.body.append(host);
 const $=s=>host.querySelector(s),progress=$('.rst-progress'),pause=$('.rst-pause');
 let account='',route='',steps=searchSteps,index=0,timer=0,focus=false,paused=false,drag=null,moved=false;const dismissed=new Set(),disabledAccounts=new Set();
 const key=()=> route==='search'?'rayus:search-tour:v4:'+account:route==='flow'?'rayus:section-tour:v3:'+account+':flow':'rayus:section-tour:v1:'+account+':'+route;
 const disabledKey=()=> 'rayus:tours:disabled:'+account;
 function isDisabled(){if(disabledAccounts.has(account))return true;try{return localStorage.getItem(disabledKey())==='1'}catch{return false}}
 function disableAll(){if(!account)return;disabledAccounts.add(account);try{localStorage.setItem(disabledKey(),'1')}catch{}close()}
 function hasSeen(){if(dismissed.has(key()))return true;try{return localStorage.getItem(key())==='1'}catch{return false}}
 function remember(){dismissed.add(key());try{localStorage.setItem(key(),'1')}catch{}}
 function stop(){clearTimeout(timer);timer=0}
 function schedule(){stop();if(!host.hidden&&!drag&&!focus&&!paused&&!document.hidden)timer=setTimeout(()=>{timer=0;index=(index+1)%steps.length;renderStep();schedule()},3000)}
 function buildProgress(){progress.replaceChildren();steps.forEach((_,i)=>{const b=document.createElement('button');b.type='button';b.className='rst-dot';b.setAttribute('aria-label','Ir para slide '+(i+1));b.addEventListener('click',()=>{index=i;renderStep();schedule()});progress.append(b)})}
 function renderStep(){
  const s=steps[index];$('.rst-count').textContent=(index+1)+' / '+steps.length;
  $('.rst-title').textContent=s.title;$('.rst-text').textContent=s.text;$('.rst-example').textContent=s.example;
  $('.rst-icon').innerHTML='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'+icons[s.icon]+'</svg>';
  for(let i=0;i<progress.children.length;i++){const b=progress.children[i];b.classList.toggle('active',i===index);if(i===index)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current')}
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)$('.rst-slide').animate?.([{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],{duration:230,easing:'ease-out'});
 }
 function close(){manualFlowReplay=false;remember();const hadFocus=host.contains(document.activeElement);host.hidden=true;stop();drag=null;host.classList.remove('rst-dragging');focus=false;if(hadFocus){const activeNav=document.querySelector('#nav a[aria-current="page"]');activeNav?.focus({preventScroll:true})}}
 $('.rst-close').addEventListener('click',close);
 $('.rst-never').addEventListener('click',disableAll);
 window.addEventListener('storage',e=>{if(e.key===disabledKey()&&e.newValue==='1'){disabledAccounts.add(account);sync()}});
 pause.addEventListener('click',()=>{paused=!paused;pause.textContent=paused?'▷':'Ⅱ';pause.setAttribute('aria-label',paused?'Retomar apresentação':'Pausar apresentação');pause.title=paused?'Retomar apresentação':'Pausar apresentação';schedule()});

 function position(x,y){
  const r=host.getBoundingClientRect(),margin=8,w=document.documentElement.clientWidth,h=window.innerHeight;
  const left=Math.max(margin,Math.min(x,w-r.width-margin)),top=Math.max(margin,Math.min(y,h-r.height-margin));
  host.style.left=left+'px';host.style.top=top+'px';host.style.transform='none';moved=true;
 }
 const handle=$('.rst-top');
 host.addEventListener('pointerdown',e=>{
  if(e.target.closest('button')||e.button!==0||drag)return;
  const r=host.getBoundingClientRect();drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:r.left,top:r.top};
  host.setPointerCapture(e.pointerId);host.classList.add('rst-dragging');stop();e.preventDefault();
 });
 host.addEventListener('pointermove',e=>{if(drag?.id===e.pointerId)position(drag.left+e.clientX-drag.x,drag.top+e.clientY-drag.y)});
 function finishDrag(e){if(drag?.id!==e.pointerId)return;drag=null;host.classList.remove('rst-dragging');schedule()}
 host.addEventListener('pointerup',finishDrag);host.addEventListener('pointercancel',finishDrag);host.addEventListener('lostpointercapture',finishDrag);
 handle.addEventListener('keydown',e=>{const d={ArrowLeft:[-24,0],ArrowRight:[24,0],ArrowUp:[0,-24],ArrowDown:[0,24]}[e.key];if(!d)return;e.preventDefault();const r=host.getBoundingClientRect();position(r.left+d[0],r.top+d[1])});
 function fitPosition(){if(!host.hidden&&moved){const r=host.getBoundingClientRect();position(r.left,r.top)}}
 window.addEventListener('resize',fitPosition);

 host.addEventListener('focusin',()=>{focus=true;stop()});
 host.addEventListener('focusout',e=>{if(!host.contains(e.relatedTarget)){focus=false;schedule()}});
 host.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close()}});
 document.addEventListener('visibilitychange',schedule);
 let manualFlowReplay=false;
 window.addEventListener('message',e=>{const frame=view.querySelector('#rayusFlowFrame');if(e.origin!==location.origin||e.source!==frame?.contentWindow||e.data?.type!=='rayus:replay-flow-tour'||route!=='flow')return;manualFlowReplay=true;index=0;paused=false;focus=false;drag=null;moved=false;host.style.removeProperty('left');host.style.removeProperty('top');host.style.removeProperty('transform');host.hidden=false;renderStep();schedule()});
 function sync(){
  const id=window.RAYUS_USER?.id||'';
  const nextRoute=(view.dataset.rayusRoute||'').split('/')[0];
  const tour=Object.hasOwn(tours,nextRoute)?tours[nextRoute]:null;
  const changed=id!==account||nextRoute!==route;
  if(changed){
   manualFlowReplay=false;account=id;route=nextRoute;steps=tour?.steps||searchSteps;index=0;paused=false;drag=null;focus=false;moved=false;host.style.removeProperty('left');host.style.removeProperty('top');host.style.removeProperty('transform');host.classList.remove('rst-dragging');pause.textContent='Ⅱ';pause.setAttribute('aria-label','Pausar apresentação');pause.title='Pausar apresentação';stop();
   if(tour){$('.rst-section').textContent=tour.title;host.setAttribute('aria-label','Apresentação: '+tour.title);buildProgress()}
  }
  const allowed=route!=='flow'||Boolean(view.querySelector('#rayusFlowFrame'));
  const visible=Boolean(id&&!shell.hidden&&tour&&allowed&&view.childElementCount&&(manualFlowReplay||(!isDisabled()&&!hasSeen())));
  if(!visible){host.hidden=true;stop();drag=null;host.classList.remove('rst-dragging');focus=false;return}
  if(host.hidden||changed){host.hidden=false;renderStep();fitPosition();schedule()}
 }
 new MutationObserver(sync).observe(view,{childList:true,attributes:true,attributeFilter:['data-rayus-route']});
 new MutationObserver(sync).observe(shell,{attributes:true,attributeFilter:['hidden']});
 sync();
})();
