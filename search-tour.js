'use strict';
(()=>{
 const view=document.getElementById('view'),shell=document.querySelector('.shell');
 if(!view||!shell)return;
 const steps=[
 {title:'Escolha quem você quer encontrar',text:'Digite o tipo de empresa ou profissional que você deseja prospectar. Você também pode escolher um dos nichos sugeridos.',example:'Ex.: clínicas de estética, imobiliárias',label:'Nicho',icon:'search',selector:'#searchForm [name="niche"]'},
 {title:'Defina a região da busca',text:'Digite uma cidade ou estado. Ao selecionar uma cidade, você pode definir o raio; ao selecionar um estado, a busca considera todo o território.',example:'Ex.: Porto Alegre, RS',label:'Cidade ou estado',icon:'map',selector:'#searchForm [name="city"]'},
 {title:'Escolha o raio e a meta',text:'Defina o alcance em quilômetros para cidades e quantos WhatsApps deseja encontrar. A meta é um objetivo; a quantidade encontrada depende da disponibilidade dos contatos.',example:'Ex.: 200 km · 100 WhatsApps',label:'Raio e meta',icon:'target',selector:'#searchForm [name="radius"]'},
 {title:'Inicie sua busca',text:'Clique em Buscar agora para consultar os contatos. Aguarde os resultados e utilize os filtros para encontrar as oportunidades mais relevantes.',example:'Buscar agora',label:'Iniciar busca',icon:'bolt',selector:'#searchForm button.capture'},
 {title:'Transforme resultados em conversas',text:'Quando disponível, abra o WhatsApp comercial de uma empresa. Você também pode salvar os contatos e organizar sua prospecção.',example:'Filtrar · Abrir WhatsApp · Salvar',label:'Seus resultados',icon:'chat',selector:'.results-toolbar [data-filter="waOnly"]'}
 ];
 const icons={search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',map:'<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',bolt:'<path d="m13 2-9 12h7l-1 8 10-12h-7l1-8Z"/>',chat:'<path d="M20 11.5a8 8 0 0 1-8 8 9 9 0 0 1-3.3-.6L4 20l1.1-4.7A8 8 0 1 1 20 11.5Z"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01"/>'};
 const host=document.createElement('section');host.id='rayusSearchTour';host.hidden=true;host.setAttribute('aria-label','Tutorial de busca de clientes');
 host.innerHTML='<button type="button" class="rst-reopen" aria-expanded="false"><span aria-hidden="true">?</span> Como funciona a busca</button><div class="rst-card" hidden><div class="rst-top"><span>GUIA RÁPIDO · BUSCAR CLIENTES</span><button type="button" class="rst-close" aria-label="Fechar tutorial" title="Fechar tutorial">×</button></div><div class="rst-content"><div class="rst-visual" aria-hidden="true"><div class="rst-icon"></div><span class="rst-example-label"></span><div class="rst-example"></div><small>EXEMPLO ILUSTRATIVO</small></div><div class="rst-copy" aria-live="polite"><span class="rst-count"></span><h2 class="rst-title"></h2><p class="rst-text"></p><button type="button" class="rst-field">Mostrar na tela <span aria-hidden="true">↗</span></button></div></div><div class="rst-bottom"><div class="rst-progress" aria-label="Etapas do tutorial"></div><div class="rst-actions"><button type="button" class="rst-skip">Pular</button><button type="button" class="rst-prev">Voltar</button><button type="button" class="rst-next">Próximo <span aria-hidden="true">→</span></button></div></div></div>';
 view.before(host);
 const $=s=>host.querySelector(s),card=$('.rst-card'),reopen=$('.rst-reopen'),prev=$('.rst-prev'),next=$('.rst-next');
 let account='',index=0,open=false;const dismissed=new Set();let highlight=null,highlightTimer=0;
 const key=()=> 'rayus:search-tour:v1:'+account;
 function hasSeen(){if(dismissed.has(account))return true;try{return localStorage.getItem(key())==='1'}catch{return false}}
 function remember(){dismissed.add(account);try{localStorage.setItem(key(),'1')}catch{}}
 function clearHighlight(){clearTimeout(highlightTimer);highlight?.classList.remove('rst-highlight');highlight=null}
 function renderStep(){
  const step=steps[index];$('.rst-count').textContent='PASSO '+(index+1)+' DE '+steps.length;
  $('.rst-title').textContent=step.title;$('.rst-text').textContent=step.text;
  $('.rst-example-label').textContent=step.label;$('.rst-example').textContent=step.example;
  $('.rst-icon').innerHTML='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'+icons[step.icon]+'</svg>';
  prev.hidden=index===0;next.textContent=index===steps.length-1?'Começar a buscar':'Próximo →';
  const progress=$('.rst-progress');progress.replaceChildren();
  steps.forEach((_,i)=>{const b=document.createElement('button');b.type='button';b.className='rst-dot'+(i===index?' active':'');b.setAttribute('aria-label','Etapa '+(i+1));if(i===index)b.setAttribute('aria-current','step');b.addEventListener('click',()=>{index=i;clearHighlight();renderStep();progress.children[i]?.focus()});progress.append(b)});
 }
 function display(){card.hidden=!open;reopen.hidden=open;reopen.setAttribute('aria-expanded',String(open));if(open)renderStep()}
 function close(){remember();open=false;clearHighlight();display();reopen.focus({preventScroll:true})}
 reopen.addEventListener('click',()=>{index=0;open=true;display();$('.rst-close').focus({preventScroll:true})});
 $('.rst-close').addEventListener('click',close);$('.rst-skip').addEventListener('click',close);
 prev.addEventListener('click',()=>{if(index>0){index--;clearHighlight();renderStep();if(prev.hidden)next.focus({preventScroll:true})}});
 next.addEventListener('click',()=>{if(index===steps.length-1){close();return}index++;clearHighlight();renderStep()});
 $('.rst-field').addEventListener('click',()=>{const target=view.querySelector(steps[index].selector);if(!target)return;clearHighlight();highlight=target;target.classList.add('rst-highlight');target.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});target.focus({preventScroll:true});highlightTimer=setTimeout(clearHighlight,4000)});
 host.addEventListener('keydown',e=>{if(e.key==='Escape'&&open){e.preventDefault();close()}});
 function sync(){
  const id=window.RAYUS_USER?.id||'';
  const visible=Boolean(id&&!shell.hidden&&view.dataset.rayusRoute==='search'&&view.querySelector('#searchForm'));
  if(id!==account){clearHighlight();account=id;index=0;open=Boolean(id&&!hasSeen());display()}
  host.hidden=!visible;if(!visible)clearHighlight();
 }
 new MutationObserver(sync).observe(view,{childList:true,attributes:true,attributeFilter:['data-rayus-route']});
 new MutationObserver(sync).observe(shell,{attributes:true,attributeFilter:['hidden']});
 sync();
})();
