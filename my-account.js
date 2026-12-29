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
 '.ra-my-card{border:1px solid var(--line,#353535);border-radius:12px;background:var(--panel,#191919);overflow:hidden;margin-bottom:20px;min-width:0}'+
 '.ra-my-profile{display:flex;justify-content:space-between;gap:16px;align-items:center;padding:18px 22px;flex-wrap:wrap}.ra-my-profileinfo{display:flex;align-items:center;gap:12px;min-width:0;flex:1 1 220px}'+
 '.ra-my-avatar{width:42px;height:42px;display:grid;place-items:center;border-radius:50%;background:#ffffff09;border:1px solid var(--line,#353535);flex:none}.ra-my-profiletext{min-width:0}.ra-my-profiletext strong{display:block;font-size:14px;font-weight:600}.ra-my-profiletext small{display:block;overflow-wrap:anywhere;margin-top:3px;color:var(--muted,#a0a0a0)}'+
 '.ra-my-head{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center;padding:20px 22px}.ra-my-head h2{font-size:19px;margin:0;line-height:1.25;font-weight:550;letter-spacing:-.02em}.ra-my-head p{font-size:13px;color:var(--muted,#a0a0a0);margin:5px 0 0;line-height:1.5}'+
 '.ra-my-list{padding:0 22px}.ra-my-row{display:grid;grid-template-columns:minmax(90px,150px) minmax(0,1fr) 34px;align-items:center;gap:12px;padding:13px 0;border-top:1px solid var(--line,#353535);min-width:0}'+
 '.ra-my-label{color:var(--muted,#a0a0a0);font-size:12px;line-height:1.4;overflow-wrap:anywhere}.ra-my-value{font-size:14px;line-height:1.5;overflow-wrap:anywhere;white-space:pre-wrap;min-width:0;user-select:text}'+
 '.ra-my button.ra-my-icon,.ra-my button.ra-my-ghost,.ra-my button.ra-my-primary{display:inline-flex;align-items:center;justify-content:center;gap:7px;font-family:inherit;font-size:13px;min-height:36px;box-shadow:none;cursor:pointer;border-radius:7px;padding:8px 12px;line-height:1.35;white-space:normal;text-align:center;width:auto;transform:none}'+
 '.ra-my button.ra-my-icon{padding:0;width:34px;min-width:34px;height:34px;min-height:34px;border:0;background:transparent;color:var(--muted,#a7a7a7)}.ra-my button.ra-my-icon:hover{background:#ffffff0b;color:var(--text,#fff)}.ra-my button.ra-my-icon[data-copied=true]{color:#f0f0f0}'+
 '.ra-my button.ra-my-ghost{border:1px solid var(--line,#353535);background:transparent;color:var(--text,#eee)}.ra-my button.ra-my-ghost:hover{background:#ffffff09}.ra-my button.ra-my-primary{border:1px solid #e3e3e3;background:#e3e3e3;color:#171717;font-weight:600}.ra-my button:disabled{opacity:.4;cursor:default}.ra-my button:focus-visible,.ra-my input:focus-visible{outline:2px solid #a8a8a8;outline-offset:2px}'+
 '.ra-my-bottom{padding:14px 22px 20px;display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap}.ra-my-feedback{font-size:12px;color:#d1d1d1;margin:0;line-height:1.4;min-height:0}.ra-my-feedback:empty{display:none}.ra-my-feedback[data-error=true]{color:#f2f2f2}.ra-my-empty{padding:18px 0 20px;color:var(--muted,#a7a7a7);font-size:13px;border-top:1px solid var(--line,#353535)}'+
 '.ra-my-edit-row{display:grid;grid-template-columns:minmax(90px,150px) minmax(0,1fr) auto;gap:10px;align-items:center;padding:8px 0;min-width:0}.ra-my-edit-row input{width:100%;min-width:0;background:var(--bg,#141414);color:var(--text,#eee);border:1px solid var(--line,#353535);border-radius:7px;padding:10px;font:inherit;font-size:13px;min-height:40px}.ra-my-edit-actions{display:flex;align-items:center;gap:0}.ra-my-edit-row .ra-my-label{font-size:13px}.ra-my-form{margin:0}.ra-my-form[hidden]{display:none!important}.ra-my-edit-footer{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.ra-my-note{font-size:12px;color:var(--muted,#a7a7a7);margin:0 0 12px}'+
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
 const goalWrites=new Map();
 function mountGoals(root,accountId){
  const card=el('article','ra-my-card rg');
  root.querySelector('.ra-my-data').after(card);
  const money=n=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
  const num=n=>n.toLocaleString('pt-BR');
  const line=(...nodes)=>{const div=el('div','rg-line');div.append(...nodes);return div};
  const small=t=>el('span','rg-muted',t);
  const active=()=>card.isConnected&&liveAccount()===accountId;
  let data,busy=false,simulation=0,simulationTeam=1;
  const simulatedSettings=()=>({...data.settings,goal:simulation,team:simulationTeam});
  function saveSimulation(){
   if(!active()||busy||!data)return;
   if(simulation!==data.settings.goal||simulationTeam!==data.settings.team)void run('save',simulatedSettings());
  }
  const maxRange=()=>Math.max(2000000,Math.ceil(simulation/100));
  async function run(op='read',settings,editorForm=null){
   if(!active()||busy)return;
   busy=true;
   const controls=[...card.querySelectorAll('button,input,select')].filter(b=>!b.disabled);
   controls.forEach(b=>b.disabled=true);
   const editStatus=editorForm?.querySelector('.rg-edit-status'),submit=editorForm?.querySelector('button[type=submit]');
   let failureStatus=0;
   if(op==='save'){
    const status=editStatus||card.querySelector('.rg-save-status');
    if(status)status.textContent='Salvando…';
    if(submit)submit.textContent='Salvando…';
   }
   if(!data)card.textContent='Carregando metas…';
   try{
    await goalWrites.get(accountId);
    if(!active())return;
    const pending=fetch('/api/auth?action=sales-goals',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({accountId,op,settings,date:data?.date,revision:data?.revision}),signal:AbortSignal.timeout(20000)});
    if(op!=='read')goalWrites.set(accountId,pending);
    let r;
    try{r=await pending}finally{if(goalWrites.get(accountId)===pending)goalWrites.delete(accountId)}
    const d=await r.json().catch(()=>({}));
    if(!active())return;
    if(!r.ok||d.accountId!==accountId||!d.settings){failureStatus=r.status;throw Error(d.error||'Não foi possível confirmar o salvamento. Tente novamente.')}
    data=d;data.settings={goal:100000000,commissionBps:0,advanceBps:0,commissionBase:'net',...d.settings};
    if(op==='read'||op==='save'){simulation=data.settings.goal;simulationTeam=data.settings.team}
    drawGoals();
    if(op!=='read'&&op!=='save'&&(simulation!==data.settings.goal||simulationTeam!==data.settings.team))setTimeout(saveSimulation,0);
    if(op==='save'){
     card.querySelector('.rg-save-status').textContent='Metas salvas com sucesso.';
     if(editorForm)card.scrollIntoView({block:'start',behavior:'instant'});
    }
   }catch(err){
    if(!active())return;
    const detail=failureStatus===409?'As metas foram atualizadas em outra sessão. Recarregue antes de salvar.':err?.message||'Não foi possível confirmar. Tente novamente.';
    if(editorForm?.isConnected){
     editStatus.textContent=detail;editStatus.dataset.error='true';
     if(failureStatus===409)editStatus.append(makeButton('Recarregar metas','',()=>run()));
    }else if(op==='save'&&data){
     drawGoals();const status=card.querySelector('.rg-save-status');status.textContent=detail;status.dataset.error='true';
     status.append(makeButton(failureStatus===409?'Recarregar metas':'Tentar salvar','',()=>failureStatus===409?run():run('save',simulatedSettings())));
    }else card.replaceChildren(line(small(op==='read'?'Não foi possível consultar suas metas.':'Alteração não confirmada. Confira o total antes de repetir.'),makeButton('Recarregar','',()=>run())));
   }finally{
    busy=false;
    controls.forEach(b=>{if(b.isConnected)b.disabled=false});
    if(submit?.isConnected)submit.textContent='Salvar metas';
   }
  }
  function edit(){
   const form=el('form','rg-edit-form'),grid=el('div','rg-grid'),preview=el('div','rg-preview'),feedback=el('div','rg-edit-status rg-muted');
   form.noValidate=true;feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');
   const fields=[['goal','Meta mensal',999999999999,'money'],['team','Vendedores',1000,'int'],['daily','Vendas por dia por vendedor',100,'int'],['days','Dias úteis no mês',31,'int'],['price','Valor da parcela',10000000,'money'],['parts','Parcelas por venda',60,'int'],['months','Meses de projeção',24,'int'],['commissionBps','Comissão do vendedor',10000,'percent'],['advanceBps','Taxa da plataforma para receber à vista',10000,'percent']];
   for(const [key,title,max,kind] of fields){
    const label=el('label','rg-muted',title),input=el('input');
    input.name=key;input.required=true;input.autocomplete='off';input.setAttribute('aria-label',title+(kind==='percent'?' em porcentagem':kind==='money'?' em reais':''));
    if(kind==='money'||kind==='percent'){
     input.type='text';input.inputMode='decimal';input.className=kind==='percent'?'rg-percent-input':'rg-money-input';
     input.value=((key==='goal'?simulation:data.settings[key])/100).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
     input.placeholder=kind==='percent'?'0,00':'0,00';
     const group=el('div','rg-unit-field'+(kind==='percent'?' rg-unit-percent':' rg-unit-money')),unit=el('span','rg-unit',kind==='percent'?'%':'R$');unit.setAttribute('aria-hidden','true');
     if(kind==='money')group.append(unit,input);else group.append(input,unit);
     label.append(group);
    }else{input.type='number';input.min=1;input.max=max;input.step=1;input.value=(key==='team'?simulationTeam:data.settings[key])||'';label.append(input)}
    grid.append(label);
   }
   const baseLabel=el('label','rg-muted','Base da comissão do vendedor'),baseSelect=el('select');baseSelect.name='commissionBase';
   for(const [value,txt] of [['net','Valor após a taxa da plataforma'],['gross','Faturamento bruto']]){const o=el('option','',txt);o.value=value;baseSelect.append(o)}baseSelect.value=data.settings.commissionBase;baseLabel.append(baseSelect);grid.append(baseLabel);
   // Rates use an explicit percentage parser. Never interpret them as currency.
   function parseRate(raw){
    const value=raw.trim().replace(/\s*%\s*$/,'').trim();
    if(!/^\d{1,3}(?:[.,]\d{1,2})?$/.test(value))return NaN;
    return Math.round(Number(value.replace(',','.'))*100);
   }
   function parseMoney(raw){
    raw=raw.trim().replace(/^R\$\s*/,'');
    const decimal=/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(raw)?raw.replaceAll('.','').replace(',','.'):/^\d+\.\d{1,2}$/.test(raw)?raw:'';
    return decimal===''?NaN:Math.round(Number(decimal)*100);
   }
   function simulate(focusInvalid=false){
    const s={...data.settings,commissionBase:baseSelect.value};
    let invalid=null;
    for(const [key,title,max,kind] of fields){
     const input=form.elements[key];input.removeAttribute('aria-invalid');
     const value=kind==='percent'?parseRate(input.value):kind==='money'?parseMoney(input.value):Number(input.value);
     if(!Number.isSafeInteger(value)||value<(kind==='percent'?0:1)||value>max||!input.value.trim()){
      input.setAttribute('aria-invalid','true');if(!invalid)invalid={input,title,kind};
     }else s[key]=value;
    }
    if(invalid){
     const detail=invalid.kind==='percent'?'Informe uma porcentagem entre 0 e 100, por exemplo 12,5%.' :'Confira o valor informado.';
     feedback.textContent=invalid.title+': '+detail;feedback.dataset.error='true';preview.replaceChildren();
     if(focusInvalid)invalid.input.focus();return null;
    }
    feedback.textContent='';feedback.dataset.error='false';preview.replaceChildren(panel(s,true));return s;
   }
   const save=el('button','ra-my-primary','Salvar metas');save.type='submit';
   form.append(grid,feedback,line(makeButton('Cancelar','',()=>{drawGoals();saveSimulation()}),save),preview);
   form.addEventListener('input',()=>simulate());form.addEventListener('change',()=>simulate());
   form.addEventListener('submit',e=>{e.preventDefault();e.stopPropagation();if(busy)return;const next=simulate(true);if(next)void run('save',next,form)});
   card.replaceChildren(el('h2','','Simulador de metas'),form);if(data.settings.goal)simulate();
  }
  function panel(s,editing=false){
   const {count,today,total,date,last}=data;
   const costs=gross=>{const fee=Math.round(gross*(s.advanceBps/10000)),base=s.commissionBase==='gross'?gross:gross-fee,commission=Math.round(base*(s.commissionBps/10000));return {gross,fee,commission,net:gross-fee-commission}};
   const rateText=bps=>(bps/100).toLocaleString('pt-BR',{maximumFractionDigits:2})+'%';
   const ticket=s.price*s.parts,configuredDaily=s.team*s.daily;
   const gap=Math.max(0,s.goal-total),left=Math.ceil(gap/ticket);
   const needed=Math.ceil(s.goal/ticket),slots=s.team*s.days;
   const rate=needed/slots,base=Math.floor(rate),extra=needed%slots;
   const compact=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:2});
   const month=new Date(date+'T12:00:00').toLocaleDateString('pt-BR',{month:'long',year:'numeric'});
   const wrap=el('div','rg-panel');
   const metric=(label,value,caption)=>{
    const block=el('div','rg-stat');block.append(small(label),el('strong','',value),small(caption));return block;
   };
   const hero=el('div','rg-hero');
   const headline=el('div');
   headline.append(small('Vendas registradas · '+month));
   if(editing)headline.append(el('div','rg-goal',money(s.goal)));
   const pct=s.goal?100*total/s.goal:0;
   const progress=el('div','rg-track'),bar=el('div');
   bar.style.width=Math.min(100,pct)+'%';progress.append(bar);if(!editing)progress.hidden=true;
   const status=line(el('strong','rg-total',money(total)),small(s.goal?compact(pct)+'% da meta':'Ajuste a meta'));
   status.setAttribute('aria-live','polite');
   headline.append(status,progress,line(small(num(count)+' vendas no mês'),small(!s.goal?'Escolha um valor':gap?'Faltam '+money(gap):'Meta atingida')));
   hero.append(headline,metric('Vendas que faltam',num(left),!s.goal?'Meta em aberto':gap?'com o preço atual':'Meta atingida'));
   wrap.append(hero);
   if(!editing){
    const actions=line(makeButton('Registrar venda','plus',()=>run('add'),'ra-my-primary'),small('Hoje · '+num(today)+' de '+num(Math.ceil(needed/s.days))+' vendas para a meta diária'));
    if(count)actions.append(makeButton('Desfazer última','',()=>{
     actions.replaceChildren(small('Desfazer a venda de '+money(last[1])+' do dia '+last[0]+'?'),makeButton('Cancelar','',drawGoals),makeButton('Desfazer','',()=>run('undo')));
    }));
    wrap.append(actions);
   }
   const pace=el('div','rg-pace');
   pace.append(metric('Vendas por vendedor/dia',compact(rate),'Média para atingir a meta'),
    metric('Vendas da equipe/dia',compact(needed/s.days),'Média em '+s.days+' dias úteis'),
    metric('Valor por venda',money(ticket),s.parts+' × '+money(s.price)));
   wrap.append(pace);
   const monthly=costs(s.goal),actual=costs(total),perSale=costs(ticket);
   const finances=el('section','rg-finance'),financeGrid=el('div','rg-finance-grid');
   finances.append(line(el('strong','','Diagnóstico financeiro da meta'),small(compact(needed/s.days)+' vendas/dia para a meta')));
   financeGrid.append(metric('Faturamento bruto simulado',money(monthly.gross),num(needed)+' vendas necessárias/mês'),metric('Taxa para receber à vista · '+rateText(s.advanceBps),money(monthly.fee),'Desconto sobre o faturamento bruto'),metric('Comissão do vendedor · '+rateText(s.commissionBps),money(monthly.commission),s.commissionBase==='gross'?'Sobre o faturamento bruto':'Sobre o valor após a taxa da plataforma'),metric('Resultado líquido estimado',money(monthly.net),'Após comissão e taxa de antecipação'));
   finances.append(financeGrid,line(small('Líquido por venda'),el('strong','',money(perSale.net))),line(small('Líquido estimado das vendas registradas'),el('strong','',money(actual.net))),small('Estimativa com as taxas informadas. Não inclui impostos, custos operacionais, estornos ou outras tarifas.'));
   if(!s.commissionBps&&!s.advanceBps)finances.append(small('Informe suas taxas em Editar configurações para simular os descontos.'));
   if(monthly.net<0)finances.append(small('As taxas e comissões informadas superam o faturamento bruto.'));
   const plan=el('div','rg-plan');
   plan.textContent=num(needed)+' vendas no mês · '+num(s.team)+' '+(s.team===1?'vendedor':'vendedores')+' · '+s.days+' dias úteis';
   wrap.append(plan);
   const table=el('table','rg-table');
   const head=table.createTHead().insertRow();
   for(const label of ['Por vendedor/dia','Equipe/dia','Vendas/mês','Contratado/mês'])head.append(el('th','',label));
   const body=table.createTBody();
   for(const n of [...new Set([1,2,3,4,5,...(rate>5?[6]:[]),s.daily,Math.ceil(rate)])].sort((a,b)=>a-b)){
    const row=body.insertRow(),sum=n*slots*ticket;
    const label=({1:'Mínima',3:'Ideal',5:'Alta performance'})[n];
    const cell=row.insertCell();
    cell.append(el('strong','',num(n)));
    if(label)cell.append(small(label));
    if(n===s.daily)row.className='rg-selected';
    row.insertCell().append(el('span','',num(n*s.team)));
    row.insertCell().append(el('span','',num(n*slots)));
    const amount=row.insertCell();amount.append(el('span','',money(sum)),small('Líquido: '+money(costs(sum).net)));
    if(n===Math.ceil(rate)){row.classList.add('rg-target');amount.append(small('Atinge a meta'))}
   }
   const title=line(el('strong','','Cenários de vendas'),small(s.team+' vendedores · '+s.days+' dias úteis'));
   wrap.append(title,table);
   const forecast=el('div','rg-forecast');
   const duration=s.months+(s.months===1?' mês':' meses');
   forecast.append(metric('Faturamento bruto em '+duration,money(s.goal*s.months),num(needed*s.months)+' vendas necessárias'),
    metric('Líquido estimado em '+duration,money(costs(s.goal*s.months).net),'Com a meta mensal simulada'),
    metric('Prazo no ritmo configurado',num(Math.ceil(s.goal/(configuredDaily*ticket)))+' dias úteis',num(s.daily)+' vendas por vendedor/dia'));
   wrap.append(forecast,small('Os valores em degradê indicam o ritmo mínimo para atingir a meta bruta.'),finances);
   return wrap;
  }
  function drawGoals(){
   if(!data.settings.goal&&!data.count){
    card.replaceChildren(el('h2','','Simulador de metas'),
     line(small('Meta mensal'),el('strong','',money(0))),
     line(small('0 vendas'),el('strong','',money(0))),
     makeButton('Definir metas','edit',edit,'ra-my-primary'),el('small','rg-save-status rg-muted'));
    return;
   }
   const range=el('input','rxRange'),result=el('div'),amount=el('output'),saveStatus=el('small','rg-save-status rg-muted');
   const team=el('input','rg-team-input'),teamMinus=makeButton('−','',()=>setTeam(simulationTeam-1,true),'rg-team-step'),teamPlus=makeButton('+','',()=>setTeam(simulationTeam+1,true),'rg-team-step');
   team.type='number';team.min=1;team.max=1000;team.step=1;team.inputMode='numeric';team.value=simulationTeam;team.setAttribute('aria-label','Quantidade de vendedores');teamMinus.setAttribute('aria-label','Diminuir vendedores');teamPlus.setAttribute('aria-label','Aumentar vendedores');
   function setTeam(value,commit=false){
    if(!Number.isInteger(value)||value<1||value>1000)return;
    simulationTeam=value;if(commit)team.value=value;
    saveStatus.textContent='';update();
    // Commit step buttons immediately: a delayed write is lost if this view unmounts.
    if(commit)saveSimulation();
   }
   team.oninput=()=>setTeam(team.valueAsNumber);
   team.onchange=()=>{team.value=simulationTeam;saveSimulation()};
   const teamControl=el('div','rg-team-control');teamControl.append(teamMinus,team,teamPlus);
   const teamBlock=el('div','rg-team-block');teamBlock.append(small('Vendedores na equipe'),teamControl);
   const goalBlock=el('div','rg-goal-block');goalBlock.append(line(small('Meta mensal simulada'),amount),range,line(small(money(1)),small(money(Number(maxRange())*100))));
   saveStatus.setAttribute('role','status');
   range.type='range';range.min=0.01;range.max=maxRange();range.step=0.01;range.value=simulation/100;
   range.setAttribute('aria-label','Simular meta mensal em reais');
   function update(){
    amount.textContent=money(simulation);
    range.setAttribute('aria-valuetext',amount.textContent);
    range.style.setProperty('--fill',100*range.value/range.max+'%');
    teamMinus.disabled=simulationTeam<=1;teamPlus.disabled=simulationTeam>=1000;
    result.replaceChildren(panel(simulatedSettings()));
   }
   range.oninput=()=>{simulation=Math.round(range.valueAsNumber*100);saveStatus.textContent='';update()};
   range.onchange=saveSimulation;
   const controls=el('div','rg-sim-controls');controls.append(goalBlock,teamBlock);
   card.replaceChildren(line(el('h2','','Simulador de metas'),makeButton('Editar configurações','edit',edit)),controls,saveStatus,result);
   update();
  }
  run();
 }
 style.textContent+=`
 .ra-my .rg{padding:16px 20px;font-size:13px;line-height:1.45;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
 .rg h2{font-size:17px;font-weight:550;margin:0;letter-spacing:-.025em}
 .rg-line{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
 .rg>.rg-line:first-child{margin-bottom:10px}
 .rg-muted{color:var(--muted,#aaa);font-size:12px}
 .rg-panel{container-type:inline-size}
 .rg-hero,.rg-pace,.rg-forecast{display:grid;gap:16px;align-items:center;margin:18px 0}
 .rg-hero{grid-template-columns:minmax(0,2fr) minmax(0,1fr)}
 .rg-goal{font-size:clamp(31px,6cqw,54px);font-weight:550;letter-spacing:-.055em;line-height:1.2;margin:4px 0 12px}
 .rg-track{height:5px;border-radius:6px;background:var(--line,#333);margin:8px 0;overflow:hidden}
 .rg-track div{background:currentColor;height:100%}
 .rg-stat{display:grid;gap:4px;min-width:0}
 .rg-stat strong{font-size:clamp(19px,3cqw,27px);font-weight:520;letter-spacing:-.035em;line-height:1.2}
 .rg-hero .rg-stat{border-left:1px solid var(--line,#333);padding-left:24px}
 .rg-hero .rg-stat strong{font-size:clamp(32px,5cqw,46px)}
 .rg-hero+.rg-line{justify-content:flex-start;gap:14px}
 .rg-pace{grid-template-columns:repeat(3,minmax(0,1fr));border-top:1px solid var(--line,#333);padding-top:18px}
 .rg-plan{margin-bottom:24px;color:var(--muted,#bbb)}
 .rg-forecast{grid-template-columns:1fr 1fr;background:#ffffff07;padding:16px;border-radius:12px;border:1px solid var(--line,#333)}
 .ra-my .rg-table{display:table;color:var(--text,#eee);width:100%;min-width:0;table-layout:fixed;border-collapse:collapse;margin-top:12px;font-size:13px}
 .ra-my .rg-table :is(th,td){font:inherit;text-align:right;border:0;border-bottom:1px solid var(--line,#333);padding:10px 6px;white-space:normal;overflow-wrap:anywhere;background:transparent;color:inherit}
 .ra-my .rg-table th{font-size:12px;color:var(--muted,#aaa)}
 .ra-my .rg-table :is(th,td):first-child{text-align:left;width:30%}
 .ra-my .rg-table :is(th,td):last-child{width:32%}
 .rg-table td:first-child span{margin-left:9px}
 .rg-table td:last-child .rg-muted{display:block}
 .ra-my .rg-table .rg-selected td{background:#ffffff14;font-weight:600}
 .ra-my .rg-table tr.rg-target{background:transparent!important}
 body #view .ra-my .rg-table tr.rg-target td{background:transparent!important;font-weight:700}
 body #view .ra-my .rg-table tr.rg-target td :is(strong,span){font-weight:750;color:#bcb7ff!important;background-image:var(--rw-gradient,linear-gradient(90deg,#6355f5,#8e8aff 48%,#e8eaff));background-clip:text;-webkit-background-clip:text;-webkit-text-fill-color:transparent}
 .rg-sim-controls{display:grid;grid-template-columns:minmax(0,1fr) minmax(150px,190px);gap:16px;align-items:start;padding:14px;background:#ffffff06;border:1px solid var(--line,#333);border-radius:12px}
 .rg-goal-block{min-width:0;display:grid;gap:6px}
 .rg-goal-block output{font-size:clamp(20px,4cqw,32px);font-weight:600;letter-spacing:-.04em;color:#eeeefa}
 .rg-goal-block .rxRange{padding:0!important;margin:3px 0!important}
 .rg-team-block{display:grid;gap:8px}
 .rg-team-control{display:grid;grid-template-columns:36px minmax(0,1fr) 36px;gap:5px;align-items:center}
 body #view .ra-my .rg .rg-team-control .rg-team-step{width:36px;height:39px;min-width:0;padding:0;font-size:20px;background:#ffffff0e;border:1px solid #ffffff23;color:#dedaff;border-radius:8px;justify-content:center}
 body #view .ra-my .rg .rg-team-control input{height:39px;text-align:center;padding:4px;appearance:textfield;-moz-appearance:textfield;font-size:17px;font-weight:600}
 .rg-team-input::-webkit-inner-spin-button,.rg-team-input::-webkit-outer-spin-button{-webkit-appearance:none;margin:0}
 .rg-total{font-size:23px;letter-spacing:-.04em;font-weight:550}
 .rg-plan{font-size:12px;margin-bottom:12px}
 @media(max-width:600px){.rg-sim-controls{grid-template-columns:1fr;gap:12px;padding:12px}.rg-team-block{grid-template-columns:minmax(0,1fr) minmax(123px,160px);align-items:center}.rg-goal-block output{font-size:22px}}
 @media(forced-colors:active){body #view .ra-my .rg-table tr.rg-target td :is(strong,span){background:none;-webkit-text-fill-color:currentColor;color:Highlight!important}}
 @container(max-width:590px){
 .rg-hero,.rg-forecast{grid-template-columns:1fr}
 .rg-hero .rg-stat,.rg-pace .rg-stat{display:flex;flex-wrap:wrap;align-items:center;gap:6px;border:0;padding:0}
 .rg-hero .rg-stat strong,.rg-pace .rg-stat strong{font-size:18px;margin-left:auto}
 .rg-pace{grid-template-columns:1fr;gap:10px}
 .rg-pace .rg-stat span:last-child{width:100%}
 .ra-my .rg-table :is(th,td){padding:10px 3px;font-size:12px}
 .ra-my .rg-table :is(th,td):nth-child(2){display:none}
 .ra-my .rg-table :is(th,td):last-child{width:43%}
 .rg-table td:first-child span{display:block;margin:0;font-size:11px}
 }
 .rg-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:12px;margin:14px 0}
 .rg-grid label{display:flex;flex-direction:column;justify-content:flex-end;gap:5px}
 .ra-my .rg-unit-field{display:flex;align-items:center;gap:7px;border:1px solid #ffffff24;border-radius:8px;background:#17171e;padding:0 10px;min-width:0}
 body #view .ra-my .rg .rg-unit-field input{border:0!important;background:transparent!important;min-width:0;padding:9px 0!important;box-shadow:none!important;flex:1;width:0}
 .ra-my .rg-unit-field .rg-unit{font-size:13px;color:#c5c2f3;flex:none;font-weight:600}
 .ra-my .rg-unit-field:focus-within{border-color:#a49dff}
 .ra-my .rg input[aria-invalid=true]{outline:1px solid #f08f8f;outline-offset:-1px}
 .rg-edit-status:empty{display:none}
 .rg-edit-status[data-error=true],.rg-save-status[data-error=true]{color:#f4aeae;font-weight:500}
 .rg-edit-status,.rg-save-status{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
 .rg-edit-form{scroll-margin-top:18px}
 .ra-my .rg :is(input,select){width:100%;min-width:0;padding:9px 10px;font:inherit;font-size:16px;border-radius:8px;background:transparent;color:var(--text,#eee);border:1px solid var(--line,#444)}
 .rg-finance{border:1px solid #a5a0ff38;background:linear-gradient(145deg,#29273c55,#18181f);border-radius:13px;padding:14px;margin:14px 0 20px;display:grid;gap:10px}
 .rg-finance-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 12px;padding:10px 0;border-bottom:1px solid #ffffff18}
 .rg-finance-grid .rg-stat:last-child{color:#e8e4ff}
 .rg-finance-grid .rg-stat strong{font-size:clamp(17px,3cqw,24px);overflow-wrap:anywhere}
 .rg-finance .rg-line strong{font-weight:600}
 .rg-table td:last-child .rg-muted{font-size:11px;line-height:1.3;margin-top:3px}
 @container(max-width:440px){.rg-finance-grid{grid-template-columns:1fr 1fr}.rg-finance{padding:10px}.rg-finance-grid .rg-stat strong{font-size:16px}.rg-table td:last-child .rg-muted{font-size:10px}}
 .rg-save-status:empty{display:none}
 .rg-preview{margin:14px 0}
 @media(max-width:560px){.ra-my .rg{padding:14px}.rg-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.rg h2{font-size:16px}}
 `;
 function mount(root){
  if(!root||!root.isConnected)return;
  const accountId=liveAccount();if(!accountId)return;
  if(state?.id!==accountId||!state||!state.editing&&!state.saving){state={id:accountId,items:[],loading:true,error:'',editing:false,saving:false,draft:[]}}
  const prev=activeRoot;activeRoot=root;
  if(!root.querySelector(".rg"))mountGoals(root,accountId);
  const email=root.querySelector('.ra-my-email');email.textContent=window.RAYUS_USER.email||'';
  const avatar=root.querySelector('.ra-my-avatar');avatar.innerHTML=svg('profile');const badge=root.querySelector('.ra-my-plan');if(badge){const plan=window.RAYUS_PLAN?.id;badge.textContent=({owner:'Administrador',start:'Plano R1',pro:'Plano R2',business:'Business',support:'Suporte'})[plan]||'Conta Rayus'}
  root.querySelector('.ra-my-profile-button').addEventListener('click',()=>document.getElementById('rayusProfileOpen')?.click());
  root.querySelector('.ra-my-edit').innerHTML=svg('edit')+'<span>Editar</span>';root.querySelector('.ra-my-edit').addEventListener('click',()=>startEdit(root));
  root.querySelector('.ra-my-add').innerHTML=svg('plus')+'<span>Adicionar informação</span>';root.querySelector('.ra-my-add').addEventListener('click',()=>startEdit(root,true));
  if(state.editing||state.saving){if(state.saving&&prev!==root){state.saving=false;message(root,'Confira seus dados antes de salvar novamente.',true)}draw(root)}else void load(root);
 }
 window.RayusMyAccount={render(metrics={}){
  queueMicrotask(()=>mount(document.getElementById('rayusMyAccount')));
  const count=n=>Number.isFinite(n)?Math.max(0,n).toLocaleString('pt-BR'):'—';
  const tile=(href,kind,label,value)=>'<a class="ra-my-tile" href="'+href+'"><span class="ra-my-tile-head"><span class="ra-my-tile-icon">'+svg(kind)+'</span>'+svg('arrow')+'</span><small>'+label+'</small><strong>'+value+'</strong></a>';
  const tiles=tile('#crm/contatos','profile','Meus contatos',count(metrics.contacts))+tile('#campaigns','mail','Campanhas',count(metrics.campaigns))+tile('#workspace','tasks','Tarefas',count(metrics.tasks));
  const admin=window.RAYUS_PLAN?.owner?'<a class="ra-my-admin-link" href="#admin">Central administrativa '+svg('arrow')+'</a>':'';
  return '<section class="ra-my" id="rayusMyAccount"><header class="ra-my-page-head"><h1>Minha conta</h1>'+admin+'</header><article class="ra-my-card ra-my-profile"><div class="ra-my-profileinfo"><span class="ra-my-avatar" aria-hidden="true"></span><div class="ra-my-profiletext"><strong>Seu perfil</strong><small class="ra-my-email"></small><span class="ra-my-plan"></span></div></div><button class="ra-my-ghost ra-my-profile-button" type="button">Configurações do perfil</button></article><div class="ra-my-tiles" aria-label="Acessos rápidos">'+tiles+'</div><article class="ra-my-card ra-my-data"><div class="ra-my-head"><div><h2>Meus dados</h2><p>Copie suas informações e compartilhe com seus clientes.</p></div><button class="ra-my-ghost ra-my-edit" type="button" disabled>Editar</button></div><div class="ra-my-list"></div><div class="ra-my-bottom"><button class="ra-my-ghost ra-my-add" type="button" disabled>Adicionar informação</button><p class="ra-my-feedback" role="status" aria-live="polite"></p></div></article></section>'
 }};
})();

