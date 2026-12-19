'use strict';
(()=>{
if(location.pathname!=='/demo.html')return;
window.RayusDemo=true;
const send=window.fetch.bind(window),tab=window.sessionStorage;
let identity,user,deadline=0,clock,sessionKey='',closed=false;
const jobs=new Map(),uid=()=>crypto.randomUUID();
const resp=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});
const no=()=>resp({error:'Disponível somente no plano pago.'},403);
const raw=(mode,body={},signal)=>send('/api/prospect?demo='+mode,{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify(body),signal});
// Namespace all temporary app data, including global settings, away from subscriber storage.
let values={};
const cache={getItem:k=>Object.hasOwn(values,k)?values[k]:null,setItem(k,v){values[k]=String(v);sync()},removeItem(k){delete values[k];sync()},clear(){values={};sync()},key:i=>Object.keys(values)[i]??null,get length(){return Object.keys(values).length}};
function sync(){if(sessionKey)tab.setItem(sessionKey,JSON.stringify(values))}
for(const k of ['localStorage','sessionStorage'])Object.defineProperty(window,k,{value:cache,configurable:true});
function leave(expired){
 if(closed)return;closed=true;
 clearInterval(clock);for(const j of jobs.values())j.stop?.abort();
 if(sessionKey)tab.removeItem(sessionKey);values={};
 location.replace('/demo.html'+(expired?'?fim=1':''));
}
function tick(){
 if(!deadline)return;
 const secs=Math.ceil((deadline-Date.now())/1000);
 if(secs<=0){document.querySelector('.shell')?.setAttribute('hidden','');leave(true);return}
 let node=document.getElementById('demoTime');
 if(!node){node=document.createElement('a');node.id='demoTime';node.href='https://lp.rayus.space/#planos';node.target='_blank';node.rel='noopener';document.body.append(node)}
 node.textContent='Demo · '+String(Math.floor(secs/60)).padStart(2,'0')+':'+String(secs%60).padStart(2,'0');
}
const browser={identity:()=>identity,begin:()=>uid(),remember:(id,proof)=>{identity={id,proof}},forget:()=>{identity=null},key:'rayus.demo.session'};
window.RayusBrowser=browser;
async function session(mode,b){
 const start=Date.now(),r=await raw(mode,b),d=await r.json();
 if(!r.ok){
  if(user)leave(r.status===410||Date.now()>=deadline);
  if(mode==='status')return resp({user:null,signup:false});
  return resp({error:d.error},r.status);
 }
 if(closed)return no();
 if(!user){
  sessionKey='demo-only:'+d.expires;
  const email=b.email||tab.getItem(sessionKey+':email')||'visitante@rayus.space';
  tab.setItem(sessionKey+':email',email);
  user={id:'demo-'+d.expires,email};
  try{values=JSON.parse(tab.getItem(sessionKey)||'{}')}catch{}
  identity={id:user.id,proof:uid()};
  clock=setInterval(tick,500);
 }
 deadline=Math.min(deadline||Infinity,start+d.expires-d.now);tick();
 return resp({user,signup:false});
}
async function seed(){
 const board={id:uid(),name:'Projetos comerciais',rwDefaultsApplied:true,columns:['Novas tarefas','A fazer','Em análise','Esperando resposta','Concluído','Reavaliar'].map((name,i)=>({name,id:uid(),inbox:i===0,done:i===4}))};
 const entries=[['Proposta para o Estúdio Arco','Mentoria para arquitetos',0],['Apresentar Casa Horizonte','Campanha de lançamento',1],['Reunião com Lucas Paiva','Revisar o plano comercial',2],['Coleção Botânica','Aprovar fotos dos produtos',3],['Workshop de liderança','Confirmar a data da palestra',5],['Parceria com a Vértice','Apresentação comercial entregue',4]];
 const image=new Image();image.src='/demo-workspace.webp';await image.decode().catch(()=>{});
 const c=document.createElement('canvas');c.width=360;c.height=160;
 board.tasks=entries.map(([title,subtitle,j],i)=>{
 let photo='';
 if(image.naturalWidth){c.getContext('2d').drawImage(image,(i%2)*image.naturalWidth/2,Math.floor(i/2)*image.naturalHeight/3,image.naturalWidth/2,image.naturalHeight/3,0,0,360,160);photo=c.toDataURL('image/jpeg',.72);if(photo.length>36000)photo=c.toDataURL('image/jpeg',.50)}
 return {title,subtitle,id:uid(),photo,column:board.columns[j].id,priority:'Normal',checklist:[],notes:'',due:''}
 });
 return {offers:[],campaigns:[],leads:[],searches:[],taskBoards:[board],prospectGuide:{onboardingComplete:true,dismissed:true}}
}
async function job(p,b){
 const mode=p.get('job'),id=p.get('id')||b.id,store='queue'+id;
 if(mode==='list')return resp({jobs:[]});
 if(mode==='clear'){for(const j of jobs.values())j.stop?.abort();jobs.clear();return resp({ok:true})}
 if(mode==='start'){const j={input:b,step:0,page:null};jobs.set(id,j);cache.setItem(store,JSON.stringify(j));return resp({job:{...b,status:'running',step:0}})}
 const j=jobs.get(id)||JSON.parse(cache.getItem(store)||'null');
 if(!j)return resp({error:'Comece uma nova busca.'},404);
 jobs.set(id,j);
 if(mode==='stop'){j.done=true;j.stop?.abort();cache.removeItem(store);return resp({ok:true})}
 if(mode!=='read')return no();
 if(j.done)return resp({job:{...j.input,status:'done',step:Number(p.get('after'))||0},batches:[]});
 j.stop=new AbortController();
 try{
 const r=await raw('search',{...j.input,page:j.page},j.stop.signal),d=await r.json();
 if(!r.ok){if([401,410].includes(r.status))leave(true);return resp({error:d.error},400)}
 const results=d.results.map(x=>({...x,demoMasked:true,demoWA:x.whatsapp===true,whatsappNumbers:[],whatsapp:'',address:'••••••••',activity:j.input.niche,status:'Demonstração'}));
 j.page=d.page;j.step=Number(p.get('after')||0)+1;j.done=!j.page;
 cache.setItem(store,JSON.stringify({input:j.input,step:j.step,page:j.page,done:j.done}));
 return resp({job:{...j.input,status:j.done?'done':'running',step:j.step},batches:[{step:j.step,body:{results,warning:d.partial?'Algumas fontes não responderam.':'',cursor:j.done?null:'next'}}]})
 }catch{return resp({error:'Busca interrompida. Tente novamente.'},400)}
}
window.fetch=async(input,options={})=>{
 const url=new URL(input instanceof Request?input.url:input,location.href),path=url.pathname,p=url.searchParams;
 if(url.origin!==location.origin)return no();
 if(!path.startsWith('/api/'))return send(input,options);
 let b={};try{b=JSON.parse(options.body||'{}')}catch{}
 const action=p.get('action');
 if(path==='/api/auth'){
  if(action==='session'||action==='refresh')return session('status',{});
  if(action==='login')return session('login',{email:b.email,pin:b.password});
  if(action==='logout'){await raw('logout');leave(false);return resp({ok:true})}
 }
 if(!user||closed||Date.now()>=deadline)return no();
 if(path==='/api/auth'&&action==='profile-read')return resp({user,profile:JSON.parse(cache.getItem('profile')||'null')||{display_name:'Visitante',avatar:''}});
 if(path==='/api/auth'&&action==='profile-save'){const profile={display_name:b.name,avatar:b.avatar};cache.setItem('profile',JSON.stringify(profile));return resp({user,profile})}
 if(path==='/api/billing'&&action==='status')return resp({accountId:user.id,available:true,active:true,owner:false,plan:'pro'});
 if(path==='/api/workspace'&&!url.search){
 const key='rayus.pilot.v1:'+user.id;
 if(options.method==='POST')return resp({revision:Number(b.revision||0)+1});
 const data=JSON.parse(cache.getItem(key)||'null')||await seed();
 return resp({accountId:user.id,workspace:{revision:JSON.parse(cache.getItem(key+'.sync')||'{}').revision||1,data}});
 }
 if(path==='/api/prospect'&&p.has('job'))return job(p,b);
 if(path==='/api/prospect'&&p.has('status'))return resp({configured:true});
 return no();
};
function resume(){if(deadline){tick();if(!closed)session('status',{}).catch(()=>{})}}
window.addEventListener('pageshow',e=>{if(e.persisted)resume()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)resume()});
document.addEventListener('DOMContentLoaded',()=>{
 const field=document.getElementById('rayusPassword');field.inputMode='numeric';field.maxLength=4;field.autocomplete='off';
 if(location.search.includes('fim=1'))document.getElementById('rayusAuthNotice').textContent='Os 20 minutos desta demonstração terminaram.';
});
document.addEventListener('click',e=>{
 const link=e.target.closest('a[href]');if(link&&/^(tel:|mailto:|https?:\/\/(?:wa\.me|(?:api\.)?whatsapp\.com)\/|\/api\/)/i.test(link.getAttribute('href'))){e.preventDefault();e.stopImmediatePropagation()}
},true);
})();