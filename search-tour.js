'use strict';
(()=>{
 const view=document.getElementById('view'),shell=document.querySelector('.shell');
 if(!view||!shell)return;
 const steps=[
 {title:'Escolha o nicho',text:'Digite o tipo de empresa que deseja encontrar.',example:'Ex.: clínicas de estética',icon:'search'},
 {title:'Defina a região',text:'Informe uma cidade ou um estado do Brasil.',example:'Ex.: Porto Alegre, RS',icon:'map'},
 {title:'Configure o alcance',text:'Escolha o raio da cidade e sua meta de WhatsApps.',example:'200 km · 100 WhatsApps',icon:'target'},
 {title:'Comece sua prospecção',text:'Clique em Buscar agora e aguarde os resultados.',example:'Buscar agora',icon:'bolt'},
 {title:'Converse com seus clientes',text:'Abra o WhatsApp quando disponível ou salve o contato.',example:'Abrir WhatsApp · Salvar',icon:'chat'}
 ];
 const icons={search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',map:'<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',bolt:'<path d="m13 2-9 12h7l-1 8 10-12h-7l1-8Z"/>',chat:'<path d="M20 11.5a8 8 0 0 1-8 8 9 9 0 0 1-3.3-.6L4 20l1.1-4.7A8 8 0 1 1 20 11.5Z"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01"/>'};
 const host=document.createElement('section');host.id='rayusSearchTour';host.hidden=true;host.setAttribute('aria-label','Apresentação da busca de clientes');host.setAttribute('aria-roledescription','carrossel');
 host.innerHTML='<div class="rst-top" tabindex="0" role="group" aria-label="Mover apresentação com as setas do teclado" title="Arraste para mover"><span class="rst-grip" aria-hidden="true">⠿</span><span>CONHEÇA A RAYUS</span><span class="rst-count"></span></div><div class="rst-slide"><div class="rst-icon" aria-hidden="true"></div><div class="rst-copy"><h2 class="rst-title"></h2><p class="rst-text"></p><div class="rst-example"></div></div></div><div class="rst-footer"><div class="rst-progress" aria-label="Slides da apresentação"></div><button type="button" class="rst-pause" aria-label="Pausar apresentação" title="Pausar apresentação">Ⅱ</button><button type="button" class="rst-close">Fechar apresentação <span aria-hidden="true">×</span></button></div>';
 document.body.append(host);
 const $=s=>host.querySelector(s),progress=$('.rst-progress'),pause=$('.rst-pause');
 let account='',index=0,timer=0,focus=false,paused=false,drag=null,moved=false;const dismissed=new Set();
 const key=()=> 'rayus:search-tour:v3:'+account;
 function hasSeen(){if(dismissed.has(account))return true;try{return localStorage.getItem(key())==='1'}catch{return false}}
 function remember(){dismissed.add(account);try{localStorage.setItem(key(),'1')}catch{}}
 function stop(){clearTimeout(timer);timer=0}
 function schedule(){stop();if(!host.hidden&&!drag&&!focus&&!paused&&!document.hidden)timer=setTimeout(()=>{timer=0;index=(index+1)%steps.length;renderStep();schedule()},3000)}
 steps.forEach((_,i)=>{const b=document.createElement('button');b.type='button';b.className='rst-dot';b.setAttribute('aria-label','Ir para slide '+(i+1));b.addEventListener('click',()=>{index=i;renderStep();schedule()});progress.append(b)});
 function renderStep(){
  const s=steps[index];$('.rst-count').textContent=(index+1)+' / '+steps.length;
  $('.rst-title').textContent=s.title;$('.rst-text').textContent=s.text;$('.rst-example').textContent=s.example;
  $('.rst-icon').innerHTML='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'+icons[s.icon]+'</svg>';
  for(let i=0;i<progress.children.length;i++){const b=progress.children[i];b.classList.toggle('active',i===index);if(i===index)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current')}
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)$('.rst-slide').animate?.([{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],{duration:230,easing:'ease-out'});
 }
 function close(){remember();const hadFocus=host.contains(document.activeElement);host.hidden=true;stop();drag=null;host.classList.remove('rst-dragging');focus=false;if(hadFocus)view.querySelector('#searchForm [name="niche"]')?.focus({preventScroll:true})}
 $('.rst-close').addEventListener('click',close);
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
 function sync(){
  const id=window.RAYUS_USER?.id||'';
  const changed=id!==account;
  if(changed){account=id;index=0;paused=false;drag=null;focus=false;moved=false;host.style.removeProperty('left');host.style.removeProperty('top');host.style.removeProperty('transform');host.classList.remove('rst-dragging');pause.textContent='Ⅱ';pause.setAttribute('aria-label','Pausar apresentação');pause.title='Pausar apresentação';stop()}
  const visible=Boolean(id&&!shell.hidden&&view.dataset.rayusRoute==='search'&&view.querySelector('#searchForm')&&!hasSeen());
  if(!visible){host.hidden=true;stop();drag=null;host.classList.remove('rst-dragging');focus=false;return}
  if(host.hidden||changed){host.hidden=false;renderStep();fitPosition();schedule()}
 }
 new MutationObserver(sync).observe(view,{childList:true,attributes:true,attributeFilter:['data-rayus-route']});
 new MutationObserver(sync).observe(shell,{attributes:true,attributeFilter:['hidden']});
 sync();
})();
