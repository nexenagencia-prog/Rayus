'use strict';
const $=s=>document.querySelector(s), stages=['A fazer','Em análise','Esperando resposta','Concluído','Reavaliar'];
let until=0, generation=0, tasks=[], key='',drag=null;
const seed=()=>[['Proposta para o Estúdio Arco','Mentoria para arquitetos',0],['Apresentar Casa Horizonte','Campanha de lançamento',1],['Reunião com Lucas Paiva','Revisar o plano comercial',0],['Coleção Botânica','Aprovar fotos dos produtos',2],['Workshop de liderança','Confirmar data da palestra',4],['Parceria com a Vértice','Apresentação comercial entregue',3]].map(([title,sub,stage],photo)=>({title,sub,stage,photo}));
function reset(expired=false){
 generation++;until=0;
 if(key)try{sessionStorage.removeItem(key)}catch{}
 key='';tasks=[];$('#modal').close();$('#task').reset();$('#pin').value='';
 for(const s of ['nav','#out','#search','#workspace'])$(s).hidden=true;
 $('#list').replaceChildren();$('#lanes').replaceChildren();$('#summary').textContent='Prévia de até 50 empresas por busca';$('#count').textContent='';
 $('#gate').hidden=expired;$('#end').hidden=!expired;$('#timer').textContent='Demonstração';
}
function tick(){
 if(!until)return;
 let n=Math.ceil((until-Date.now())/1000);if(n<=0)return reset(true);
 $('#timer').textContent='Demo · '+String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
}
setInterval(tick,500);
async function call(mode,data={}){
 const g=generation,start=Date.now(),r=await fetch('/api/prospect?demo='+mode,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),cache:'no-store'}),body=await r.json();
 if(g!==generation)throw Error('Sessão alterada.');
 if(!r.ok){if(r.status===410)reset(true);else if(r.status===401&&until)reset();throw Error(body.error||'Tente novamente.')}
 if(body.expires){until=Math.min(until||Infinity,start+body.expires-body.now);tick();if(!until)throw Error('Tempo encerrado.')}
 return body;
}
function view(work){
 if(!until)return;
 $('#search').hidden=work;$('#workspace').hidden=!work;$('#find').classList.toggle('active',!work);$('#work').classList.toggle('active',work);
}
function enter(body){
 if(!until)return;
 $('#gate').hidden=true;$('#end').hidden=true;$('nav').hidden=false;$('#out').hidden=false;$('#pin').value='';$('#msg').textContent='';
 key='rayus-demo-'+body.expires;tasks=seed();try{tasks=JSON.parse(sessionStorage.getItem(key))||tasks}catch{}
 draw();view(false)
}
$('#find').onclick=()=>view(false);$('#work').onclick=()=>view(true);
$('#gate').onsubmit=async e=>{e.preventDefault();$('#gate button').disabled=true;try{enter(await call('login',{email:$('#email').value,pin:$('#pin').value}))}catch(x){$('#msg').textContent=x.message}finally{$('#gate button').disabled=false}};
$('#out').onclick=async()=>{reset();try{await call('logout')}catch{}};
$('#lookup').onsubmit=async e=>{
 e.preventDefault();const button=$('#lookup button'),g=generation;button.disabled=true;button.textContent='Buscando contatos…';$('#list').replaceChildren();$('#count').textContent='';$('#summary').textContent='Consultando empresas…';
 try{
 const {results,more}=await call('search',Object.fromEntries(new FormData(e.target)));
 if(!until||generation!==g)return;
 $('#summary').textContent=results.length?results.length+' empresa(s) na prévia · '+results.filter(x=>x.whatsapp).length+' com WhatsApp identificado':'Sem resultados neste lote. Tente outro termo ou amplie o raio.';
 $('#count').textContent=more?'Amostra parcial da busca':'';
 for(const row of results){
 let el=document.createElement('article');el.innerHTML='<h3></h3><small></small><div class="lock">Telefone · •••• ••••<br>Endereço e e-mail · ••••••••<br>Somente no plano pago</div><button class="wa" disabled></button>';
 el.querySelector('h3').textContent=row.name;el.querySelector('small').textContent=[row.city,row.uf].filter(Boolean).join(', ');
 el.querySelector('button').textContent=row.whatsapp?'WhatsApp identificado · Bloqueado':'WhatsApp não confirmado';
 $('#list').append(el)
 }
 }catch(x){$('#summary').textContent=x.message}finally{button.disabled=false;button.textContent='Buscar empresas'}
};
function draw(){
 if(!until)return;
 try{sessionStorage.setItem(key,JSON.stringify(tasks))}catch{}
 $('#lanes').replaceChildren();
 stages.forEach((stage,j)=>{
 let lane=document.createElement('section');lane.className='lane';lane.innerHTML='<div class="row"><b></b><small></small></div>';
 lane.querySelector('b').textContent=stage;lane.querySelector('small').textContent=tasks.filter(t=>t.stage===j).length;
 lane.ondragover=e=>e.preventDefault();lane.ondrop=e=>{e.preventDefault();if(tasks[drag]){tasks[drag].stage=j;drag=null;draw()}};
 tasks.forEach((t,i)=>{
 if(t.stage!==j)return;
 let el=document.createElement('article');el.draggable=true;el.ondragstart=e=>{drag=i;e.dataTransfer.setData('text/plain',String(i))};el.ondragend=()=>drag=null;
 el.innerHTML='<div class="photo"></div><h3></h3><small></small><select aria-label="Alterar etapa"></select>';
 const photo=el.querySelector('.photo');if(Number.isInteger(t.photo))photo.style.backgroundPosition=(t.photo%2*100)+'% '+Math.floor(t.photo/2)*50+'%';else photo.remove();
 el.querySelector('h3').textContent=t.title;el.querySelector('small').textContent=t.sub;
 const sel=el.querySelector('select');stages.forEach((s,k)=>sel.add(new Option(s,k,false,k===j)));sel.onchange=()=>{t.stage=Number(sel.value);draw()};lane.append(el)
 });$('#lanes').append(lane)
 })
}
$('#add').onclick=()=>$('#modal').showModal();$('#cancel').onclick=()=>$('#modal').close();
$('#task').onsubmit=e=>{e.preventDefault();if(!until)return;tasks.unshift({...Object.fromEntries(new FormData(e.target)),stage:0});e.target.reset();$('#modal').close();draw();$('#lanes').scrollLeft=0};
async function restore(){tick();if(!$('#end').hidden)return;try{const b=await call('status');if(!key)enter(b)}catch{}}
addEventListener('pageshow',e=>{if(e.persisted)restore()});document.addEventListener('visibilitychange',()=>{if(!document.hidden&&until)restore()});restore();