(()=>{'use strict';
const key='rayus.browser.identity.v2',nativeFetch=window.fetch.bind(window);
const valid=x=>x&&typeof x.proof==='string'&&/^[a-f0-9]{64}$/.test(x.proof)&&typeof x.id==='string'&&/^[0-9a-f-]{36}$/i.test(x.id);
function identity(){try{const x=JSON.parse(localStorage.getItem(key)||'null');return valid(x)?x:null;}catch{return null;}}
let pageIdentity=identity();
function begin(){return Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');}
function remember(id,proof){const x={id,proof};if(!valid(x))throw Error('Identidade inválida.');localStorage.setItem(key,JSON.stringify(x));if(identity()?.proof!==proof)throw Error('Permita o armazenamento local para entrar com segurança.');pageIdentity=x;}
function forget(){pageIdentity=null;try{localStorage.removeItem(key)}catch{}}
window.RayusBrowser=Object.freeze({identity,begin,remember,forget,key});
window.fetch=function(input,init){let url;try{url=new URL(input instanceof Request?input.url:String(input),location.href)}catch{return nativeFetch(input,init);}if(url.origin!==location.origin||!url.pathname.startsWith('/api/'))return nativeFetch(input,init);const h=new Headers(init?.headers??(input instanceof Request?input.headers:undefined));const x=pageIdentity;if(x){if(!h.has('X-Rayus-Browser'))h.set('X-Rayus-Browser',x.proof);if(!h.has('X-Rayus-Account'))h.set('X-Rayus-Account',x.id);}return nativeFetch(input,{...init,headers:h,cache:'no-store',redirect:'error'});};
window.addEventListener('storage',e=>{if((e.key===key||e.key===null)&&pageIdentity&&identity()?.proof!==pageIdentity.proof){document.documentElement.style.visibility='hidden';location.reload();}});
/* Only the app home gets a read-only, account-bound startup preflight. No
   account data is rendered or written to storage until auth.js verifies access. */
const startupParams=new URLSearchParams(location.search),startupHash=new URLSearchParams(location.hash.slice(1));
const startupAllowed=location.pathname==='/'||location.pathname==='/index.html';
const specialStartup=['token_hash','type','mode','checkout','next'].some(k=>startupParams.has(k))||['access_token','refresh_token','error','error_code'].some(k=>startupHash.has(k));
const readStartup=(path,ms)=>window.fetch(path,{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(ms)}).catch(()=>null);
let startup=null;
if(startupAllowed&&!specialStartup&&pageIdentity){
 const snapshot=Object.freeze({...pageIdentity});
 document.documentElement.dataset.rayusFastBoot='true';
 // Issued together, before the larger app bundle and deferred auth script parse.
 startup={identity:snapshot,session:readStartup('/api/auth?action=session',10000),profile:window.fetch('/api/auth?action=profile-read',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({accountId:snapshot.id}),credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(10000)}).then(r=>r.ok?r.json():null).catch(()=>null),billing:readStartup('/api/billing?action=status',12000).then(async r=>r?{ok:r.ok,data:await r.json()}:null).catch(()=>null),workspace:readStartup('/api/workspace',10000)};
}
const startupMatches=()=>{const current=identity();return !!startup&&current?.id===startup.identity.id&&current.proof===startup.identity.proof;};
function showStartupFrame(){
 const shell=document.querySelector('.shell'),view=document.getElementById('view'),loading=document.getElementById('rayusAuthLoading');
 if(!shell||!view||!loading)return;
 // This frame contains only public interface labels, never cached leads,
 // search history, profile, account identifiers or subscription state.
 const routes={search:'Buscar clientes',crm:'CRM de vendas',leads:'Meus contatos',workspace:'Workspace',campaigns:'Minhas campanhas',flow:'Automações',tenders:'Licitações públicas',settings:'Conectar ferramentas','my-account':'Minha conta',admin:'Administração'};
 const requested=location.hash.slice(1).split('/')[0],route=Object.hasOwn(routes,requested)?requested:'search',label=routes[route];
 document.body.classList.toggle('capture-home',route==='search');
 document.body.classList.toggle('rayus-campaign-theme',route==='campaigns');
 const crumb=document.getElementById('crumb');if(crumb)crumb.textContent=label;
 document.querySelectorAll('#nav a').forEach(a=>{const active=a.hash==='#'+(route==='leads'?'crm':route);a.classList.toggle('active',active);if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
 const markup=route==='search'?'<div class="card prospect-form rayus-boot-form"><div class="prospect-fields"><label>QUEM VOCÊ QUER ENCONTRAR?<input placeholder="Ex.: Fotografia, academias" readonly tabindex="-1"></label><label>LOCALIZAÇÃO<input placeholder="Ex.: São Paulo, SP ou Todo o Brasil" readonly tabindex="-1"></label><label>RAIO (PARA CIDADES)<input placeholder="200 km" readonly tabindex="-1"></label><button type="button" class="capture" tabindex="-1">Buscar agora</button></div></div><div class="prospect-layout"><aside class="card history-panel"><div class="row spread"><h3>HISTÓRICO NESTE APARELHO</h3><span class="muted rayus-boot-count"></span></div><div class="history-list rayus-boot-history"><div class="rayus-boot-lines" aria-hidden="true"><i></i><i></i></div></div></aside><section class="results-panel"><div class="card results-header"><h2>Buscar clientes</h2><small>Informe um nicho e escolha uma cidade, estado ou todo o Brasil.</small></div><div class="card result-empty rayus-boot-empty"><span class="step-icon">⌕</span><h2>Pronto para uma nova busca</h2><p>Preencha o nicho e escolha a localização ou Todo o Brasil. Suas buscas anteriores permanecem no histórico.</p></div></section></div>':'<div class="rayus-boot-page"><h1>'+label+'</h1><div class="rayus-boot-grid" aria-hidden="true"><div class="card"><div class="rayus-boot-lines"><i></i><i></i></div></div><div class="card"><div class="rayus-boot-lines"><i></i><i></i></div></div><div class="card"><div class="rayus-boot-lines"><i></i><i></i></div></div></div></div>';
 view.innerHTML='<div class="rayus-boot-frame" aria-label="Preparando workspace">'+markup+'</div>';
 shell.dataset.startupPreview='true';shell.inert=true;shell.hidden=false;loading.hidden=true;
}
// Account-specific presentation is read-only and is painted only after
// auth.js has verified both session and entitlement. Never persist this view.
function paintAuthorizedSearch(bound){
 const current=identity(),u=window.RAYUS_USER,plan=window.RAYUS_PLAN;
 if(!bound||!current||current.id!==bound.id||current.proof!==bound.proof||u?.id!==bound.id||!plan?.active||plan.id==='support')return;
 const shell=document.querySelector('.shell');if(shell?.dataset.startupPreview!=='true')return;
 const view=document.getElementById('view'),list=view?.querySelector('.rayus-boot-history');if(!list)return;
 try{
  const raw=localStorage.getItem('rayus.pilot.v1:'+bound.id);
  if(!raw)return;
  const data=JSON.parse(raw),searches=data?.searches;
  if(!Array.isArray(searches))return;
  const fragment=document.createDocumentFragment();
  for(const item of searches.slice(0,40)){
   if(!item||typeof item.niche!=='string'||typeof item.city!=='string')continue;
   const card=document.createElement('button');card.type='button';card.className='history-item';card.tabIndex=-1;
   const title=document.createElement('strong');title.textContent=item.niche;
   const city=document.createElement('span');city.textContent=item.city;
   const detail=document.createElement('small');detail.textContent=item.status==='pending'?'Em andamento':'Busca salva';
   card.append(title,city,detail);fragment.append(card);
  }
  if(!searches.length){const empty=document.createElement('small');empty.textContent='Nenhuma busca salva.';fragment.append(empty);}
  const count=view.querySelector('.rayus-boot-count');if(count)count.textContent=String(searches.length);
  list.replaceChildren(fragment);
 }catch{/* The canonical renderer will load the workspace normally. */}
}
window.RayusStartup=Object.freeze({
 take(){if(!startupMatches()){startup=null;return null;}const ready=startup;startup=null;return ready;},
 showPreview(){if(startupMatches())showStartupFrame();},
 // For a freshly authenticated account that has not yet loaded app.js.
 showAuthenticatedFrame(){if(identity())showStartupFrame();},
 paintAuthorizedSearch
});

})();