'use strict';
(()=>{
 const presets=['E-mail','Chave Pix','Telefone','Site','Landing page','LinkedIn','Instagram','Facebook'];
 const max=200;
 const svg=(kind)=>'<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">'+({
  copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  edit:'<path d="m13.5 6.5 4 4M4 20l4.5-1 12-12a2.8 2.8 0 0 0-4-4l-12 12L4 20Z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',remove:'<path d="M5 7h14M10 7V4h4v3m3 0-1 13H8L7 7m3 4v5m4-5v5"/>',
  up:'<path d="m6 15 6-6 6 6"/>',down:'<path d="m6 9 6 6 6-6"/>',check:'<path d="m5 12 4 4L19 6"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',mail:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m3 7 9 6 9-6"/>',tasks:'<rect x="4" y="3" width="16" height="18" rx="3"/><path d="m8 10 2 2 5-5M8 16h8"/>',arrow:'<path d="M7 17 17 7M7 7h10v10"/>',profile:'<circle cx="12" cy="8" r="3.5"/><path d="M5 20v-2.5a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5V20"/>'
 })[kind]+'</svg>';
 function el(tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e}
 function makeButton(text,kind,fn,cls='ra-my-ghost'){const b=el('button',cls);b.type='button';if(kind)b.innerHTML=svg(kind);if(text)b.append(el('span','',text));b.addEventListener('click',fn);return b}
 function iconButton(label,kind,fn){const b=makeButton('',kind,fn,'ra-my-icon');b.title=label;b.setAttribute('aria-label',label);return b}
 function message(root,s,error=false){const t=root.querySelector('.ra-my-feedback');if(t){t.textContent=s;t.dataset.error=String(error)}}
 function liveAccount(){const id=window.RAYUS_USER?.id;return id&&window.RayusBrowser?.identity()?.id===id?id:null}
 async function request(action,accountId,items){
  if(!accountId||liveAccount()!==accountId)throw Error('A conta ativa mudou. Entre novamente.');
  const body={accountId};if(items!==undefined)body.items=items;
  const r=await fetch('/api/auth?action='+action,{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
  const data=await r.json().catch(()=>({}));
  if(!r.ok)throw Error(data.error||'Não foi possível concluir. Tente novamente.');
  if(data.accountId!==accountId||liveAccount()!==accountId||!Array.isArray(data.items))throw Error('A conta ativa mudou. Entre novamente.');
  return data.items.map(x=>({label:String(x.label??''),value:String(x.value??'')})).filter(x=>x.label&&x.value);
 }
 const style=document.createElement('style');style.id='rayus-my-account-style';style.textContent=
 '.ra-my{max-width:960px;width:100%;margin:0 auto;padding:10px 0 42px;box-sizing:border-box;min-width:0;color:var(--text,#eee)}'+
 '.ra-my *{box-sizing:border-box}.ra-my h1{font-size:clamp(28px,4vw,36px);font-weight:550;letter-spacing:-.045em;margin:0 0 22px;line-height:1.15}'+
 '.ra-my-card{border:1px solid var(--line,#343538);border-radius:12px;background:var(--panel,#171819);overflow:hidden;margin-bottom:20px;min-width:0}'+
 '.ra-my-profile{display:flex;justify-content:space-between;gap:16px;align-items:center;padding:18px 22px;flex-wrap:wrap}.ra-my-profileinfo{display:flex;align-items:center;gap:12px;min-width:0;flex:1 1 220px}'+
 '.ra-my-avatar{width:42px;height:42px;display:grid;place-items:center;border-radius:50%;background:#ffffff09;border:1px solid var(--line,#343538);flex:none}.ra-my-profiletext{min-width:0}.ra-my-profiletext strong{display:block;font-size:14px;font-weight:600}.ra-my-profiletext small{display:block;overflow-wrap:anywhere;margin-top:3px;color:var(--muted,#9da0a2)}'+
 '.ra-my-head{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center;padding:20px 22px}.ra-my-head h2{font-size:19px;margin:0;line-height:1.25;font-weight:550;letter-spacing:-.02em}.ra-my-head p{font-size:13px;color:var(--muted,#9da0a2);margin:5px 0 0;line-height:1.5}'+
 '.ra-my-list{padding:0 22px}.ra-my-row{display:grid;grid-template-columns:minmax(90px,150px) minmax(0,1fr) 34px;align-items:center;gap:12px;padding:13px 0;border-top:1px solid var(--line,#343538);min-width:0}'+
 '.ra-my-label{color:var(--muted,#9da0a2);font-size:12px;line-height:1.4;overflow-wrap:anywhere}.ra-my-value{font-size:14px;line-height:1.5;overflow-wrap:anywhere;white-space:pre-wrap;min-width:0;user-select:text}'+
 '.ra-my button.ra-my-icon,.ra-my button.ra-my-ghost,.ra-my button.ra-my-primary{display:inline-flex;align-items:center;justify-content:center;gap:7px;font-family:inherit;font-size:13px;min-height:36px;box-shadow:none;cursor:pointer;border-radius:7px;padding:8px 12px;line-height:1.35;white-space:normal;text-align:center;width:auto;transform:none}'+
 '.ra-my button.ra-my-icon{padding:0;width:34px;min-width:34px;height:34px;min-height:34px;border:0;background:transparent;color:var(--muted,#a4a7a7)}.ra-my button.ra-my-icon:hover{background:#ffffff0b;color:var(--text,#fff)}.ra-my button.ra-my-icon[data-copied=true]{color:#68d798}'+
 '.ra-my button.ra-my-ghost{border:1px solid var(--line,#343538);background:transparent;color:var(--text,#eee)}.ra-my button.ra-my-ghost:hover{background:#ffffff09}.ra-my button.ra-my-primary{border:1px solid #d4dcde;background:#d4dcde;color:#161a1c;font-weight:600}.ra-my button:disabled{opacity:.4;cursor:default}.ra-my button:focus-visible,.ra-my input:focus-visible{outline:2px solid #a7b7ba;outline-offset:2px}'+
 '.ra-my-bottom{padding:14px 22px 20px;display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap}.ra-my-feedback{font-size:12px;color:#81d6a0;margin:0;line-height:1.4;min-height:0}.ra-my-feedback:empty{display:none}.ra-my-feedback[data-error=true]{color:#ffb6ad}.ra-my-empty{padding:18px 0 20px;color:var(--muted,#a4a7a7);font-size:13px;border-top:1px solid var(--line,#343538)}'+
 '.ra-my-edit-row{display:grid;grid-template-columns:minmax(90px,150px) minmax(0,1fr) auto;gap:10px;align-items:center;padding:8px 0;min-width:0}.ra-my-edit-row input{width:100%;min-width:0;background:var(--bg,#111214);color:var(--text,#eee);border:1px solid var(--line,#343538);border-radius:7px;padding:10px;font:inherit;font-size:13px;min-height:40px}.ra-my-edit-actions{display:flex;align-items:center;gap:0}.ra-my-edit-row .ra-my-label{font-size:13px}.ra-my-form{margin:0}.ra-my-form[hidden]{display:none!important}.ra-my-edit-footer{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.ra-my-note{font-size:12px;color:var(--muted,#a4a7a7);margin:0 0 12px}'+
 '@media(max-width:600px){.ra-my{padding:0 0 24px}.ra-my h1{margin-bottom:16px}.ra-my-profile,.ra-my-head{padding:16px}.ra-my-list{padding:0 16px}.ra-my-bottom{padding:12px 16px 16px}.ra-my-row{grid-template-columns:minmax(0,1fr) 36px;gap:3px 8px;padding:12px 0}.ra-my-row .ra-my-label{grid-row:1;grid-column:1}.ra-my-row .ra-my-value{grid-row:2;grid-column:1}.ra-my-row button{grid-column:2;grid-row:1 / span 2}.ra-my-edit-row{grid-template-columns:minmax(0,1fr) auto;gap:6px}.ra-my-edit-row .ra-my-label,.ra-my-edit-row .ra-my-custom-label{grid-row:1;grid-column:1}.ra-my-edit-row .ra-my-edit-value{grid-row:2;grid-column:1}.ra-my-edit-actions{grid-column:2;grid-row:1 / span 2}.ra-my-edit-actions button{width:30px!important;min-width:30px!important}.ra-my-edit-row input{font-size:16px}.ra-my-head h2{font-size:18px}}';
 document.head.append(style);
 let state=null,activeRoot=null;
 function same(root){return root.isConnected&&root===activeRoot&&state?.id===liveAccount()}
 function draw(root){
  if(!same(root))return;
  const list=root.querySelector('.ra-my-list');list.replaceChildren();
  const edit=root.querySelector('.ra-my-edit'),add=root.querySelector('.ra-my-add');
  if(state.loading){list.append(el('p','ra-my-empty','Carregando seus dados…'));edit.disabled=add.disabled=true;return}
  if(state.error){list.append(el('p','ra-my-empty',state.error),makeButton('Tentar novamente','',()=>load(root)));edit.disabled=add.disabled=true;return}
  if(state.editing){renderEditor(root);return}
  edit.disabled=add.disabled=false;edit.hidden=add.hidden=false;
  if(!state.items.length)list.append(el('p','ra-my-empty','Adicione os dados que costuma enviar aos clientes.'));
  state.items.forEach(item=>{
   const row=el('div','ra-my-row'),label=el('span','ra-my-label',item.label),value=el('span','ra-my-value',item.value);
   const b=iconButton('Copiar '+item.label,'copy',async()=>{
    if(!same(root))return;
    try{await navigator.clipboard.writeText(item.value);if(!same(root))return;b.dataset.copied='true';b.innerHTML=svg('check');message(root,'Copiado.');setTimeout(()=>{b.dataset.copied='false';b.innerHTML=svg('copy');if(same(root)&&root.querySelector('.ra-my-feedback')?.textContent==='Copiado.')message(root,'')},1700)}catch{message(root,'Não foi possível copiar automaticamente. Selecione o valor e copie.',true)}
   });
   row.append(label,value,b);list.append(row)
  });
 }
 function startEdit(root,custom=false){
  if(!same(root)||state.loading||state.error||state.saving)return;
  state.draft=state.items.map(x=>({...x,custom:!presets.includes(x.label)}));
  for(const label of presets)if(state.draft.length<max&&!state.draft.some(x=>x.label===label))state.draft.push({label,value:'',custom:false});
  if(custom&&state.draft.length<max)state.draft.push({label:'',value:'',custom:true});
  state.editing=true;message(root,'');draw(root);if(custom)root.querySelector('.ra-my-edit-row:last-of-type .ra-my-custom-label')?.focus();
 }
 function renderEditor(root){
  const list=root.querySelector('.ra-my-list');list.replaceChildren();
  root.querySelector('.ra-my-edit').hidden=true;root.querySelector('.ra-my-add').hidden=true;
  list.append(el('p','ra-my-note','Preencha apenas o que deseja manter. Os campos vazios não aparecem na lista.'));
  const form=el('form','ra-my-form'),fields=el('div','');
  state.draft.forEach((item,i)=>{
   const row=el('div','ra-my-edit-row');
   let label;
   if(item.custom){label=el('input','ra-my-custom-label');label.type='text';label.value=item.label;label.maxLength=80;label.placeholder='Nome do campo';label.setAttribute('aria-label','Nome do campo personalizado '+(i+1));label.addEventListener('input',()=>{item.label=label.value})}
   else label=el('span','ra-my-label',item.label);
   const value=el('input','ra-my-edit-value');value.type='text';value.maxLength=2048;value.placeholder=item.custom?'Valor, texto ou link':'Adicionar '+item.label.toLocaleLowerCase('pt-BR');value.setAttribute('aria-label',item.label||'Valor personalizado '+(i+1));value.value=item.value;value.addEventListener('input',()=>{item.value=value.value});
   const actions=el('div','ra-my-edit-actions');
   const move=(offset)=>{const destination=i+offset;if(destination<0||destination>=state.draft.length)return;[state.draft[i],state.draft[destination]]=[state.draft[destination],state.draft[i]];draw(root)};
   const up=iconButton('Mover para cima','up',()=>move(-1));up.disabled=i===0;
   const down=iconButton('Mover para baixo','down',()=>move(1));down.disabled=i===state.draft.length-1;
   const remove=iconButton('Remover campo','remove',()=>{state.draft.splice(i,1);draw(root)});
   actions.append(up,down,remove);row.append(label,value,actions);fields.append(row);
  });
  const footer=el('div','ra-my-edit-footer');footer.style.margin='14px 0';
  const newField=makeButton('Adicionar campo personalizado','plus',()=>{if(state.draft.length>=max){message(root,'Limite de 200 campos atingido.',true);return}state.draft.push({label:'',value:'',custom:true});draw(root);root.querySelector('.ra-my-edit-row:last-child .ra-my-custom-label')?.focus()});
  const save=makeButton('Salvar dados','check',()=>form.requestSubmit(),'ra-my-primary');
  const cancel=makeButton('Cancelar','',()=>{state.editing=false;state.draft=[];message(root,'');draw(root)});
  footer.append(newField,save,cancel);form.append(fields,footer);list.append(form);
  form.querySelectorAll('input,button').forEach(x=>{if(state.saving)x.disabled=true});
  form.addEventListener('submit',async e=>{
   e.preventDefault();if(state.saving||!same(root))return;
   if(state.draft.some(x=>x.value.trim()&&!x.label.trim())){message(root,'Informe o nome do campo personalizado.',true);return}
   const items=state.draft.filter(x=>x.label.trim()&&x.value.trim()).map(x=>({label:x.label.trim(),value:x.value.trim()}));
   state.saving=true;message(root,'Salvando…');draw(root);
   try{const data=await request('share-data-save',state.id,items);if(!same(root))return;state.items=data;state.editing=false;state.draft=[];message(root,'Dados salvos na sua conta.')}
   catch(err){if(same(root))message(root,err.message,true)}
   finally{if(same(root)){state.saving=false;draw(root)}}
  })
 }
 async function load(root){
  if(!same(root))return;
  state.error='';state.loading=true;draw(root);
  try{const items=await request('share-data-read',state.id);if(same(root)){state.items=items;state.loading=false;draw(root)}}
  catch(err){if(same(root)){state.error=err.message;state.loading=false;draw(root)}}
 }
 function mount(root){
  if(!root||!root.isConnected)return;
  const accountId=liveAccount();if(!accountId)return;
  if(state?.id!==accountId||!state||!state.editing&&!state.saving){state={id:accountId,items:[],loading:true,error:'',editing:false,saving:false,draft:[]}}
  const prev=activeRoot;activeRoot=root;
  const email=root.querySelector('.ra-my-email');email.textContent=window.RAYUS_USER.email||'';
  const avatar=root.querySelector('.ra-my-avatar');avatar.innerHTML=svg('profile');const badge=root.querySelector('.ra-my-plan');if(badge){const plan=window.RAYUS_PLAN?.id;badge.textContent=({owner:'Administrador',start:'Plano R1',pro:'Plano R2',business:'Business',support:'Suporte'})[plan]||'Conta Rayus'}
  root.querySelector('.ra-my-profile-button').addEventListener('click',()=>document.getElementById('rayusProfileOpen')?.click());
  root.querySelector('.ra-my-edit').innerHTML=svg('edit')+'<span>Editar</span>';root.querySelector('.ra-my-edit').addEventListener('click',()=>startEdit(root));
  root.querySelector('.ra-my-add').innerHTML=svg('plus')+'<span>Adicionar informação</span>';root.querySelector('.ra-my-add').addEventListener('click',()=>startEdit(root,true));
  if(state.editing||state.saving){if(state.saving&&prev!==root){state.saving=false;message(root,'Confira seus dados antes de salvar novamente.',true)}draw(root)}else void load(root);
 }
 window.addEventListener('rayus-gmail-change',()=>{const status=document.querySelector('#rayusMyAccount [data-ra-gmail-state]');if(status&&activeRoot&&same(activeRoot)){status.textContent=window.RayusGmail?.status().connected?'Conectado':'Conectar'}});
 window.RayusMyAccount={render(metrics={}){
  queueMicrotask(()=>mount(document.getElementById('rayusMyAccount')));
  const count=n=>Number.isFinite(n)?Math.max(0,n).toLocaleString('pt-BR'):'—';
  const tile=(href,kind,label,value,tone)=>'<a class="ra-my-tile" href="'+href+'" style="--ra-accent:'+tone+'"><span class="ra-my-tile-head"><span class="ra-my-tile-icon">'+svg(kind)+'</span>'+svg('arrow')+'</span><small>'+label+'</small><strong'+(href==='#settings'?' data-ra-gmail-state':'')+'>'+value+'</strong></a>';
  const tiles=tile('#crm/contatos','profile','Meus contatos',count(metrics.contacts),'#6ab7ff')+tile('#campaigns','mail','Campanhas',count(metrics.campaigns),'#c993ff')+tile('#workspace','tasks','Tarefas',count(metrics.tasks),'#ffbd6a')+tile('#settings','mail','Gmail',metrics.gmail?'Conectado':'Conectar','#48e294');
  const admin=window.RAYUS_PLAN?.owner?'<a class="ra-my-admin-link" href="#admin">Central administrativa '+svg('arrow')+'</a>':'';
  return '<section class="ra-my" id="rayusMyAccount"><header class="ra-my-page-head"><h1>Minha conta</h1>'+admin+'</header><article class="ra-my-card ra-my-profile"><div class="ra-my-profileinfo"><span class="ra-my-avatar" aria-hidden="true"></span><div class="ra-my-profiletext"><strong>Seu perfil</strong><small class="ra-my-email"></small><span class="ra-my-plan"></span></div></div><button class="ra-my-ghost ra-my-profile-button" type="button">Configurações do perfil</button></article><div class="ra-my-tiles" aria-label="Acessos rápidos">'+tiles+'</div><article class="ra-my-card ra-my-data"><div class="ra-my-head"><div><h2>Meus dados</h2><p>Copie suas informações e compartilhe com seus clientes.</p></div><button class="ra-my-ghost ra-my-edit" type="button" disabled>Editar</button></div><div class="ra-my-list"></div><div class="ra-my-bottom"><button class="ra-my-ghost ra-my-add" type="button" disabled>Adicionar informação</button><p class="ra-my-feedback" role="status" aria-live="polite"></p></div></article></section>'
 }};
})();
