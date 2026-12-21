'use strict';
(()=>{
 const selector='form[data-rw-inline] textarea[name="notes"],form[data-rw-form] textarea[name="notes"]';
 const attached=new WeakMap();
 const excluded=new Set('accounts about api developer developers direct directory explore legal p press privacy reel reels share stories tags tv web challenge oauth'.split(' '));
 const css=document.createElement('style');
 css.textContent=String.raw`
 .rw-note-links{display:grid;gap:6px;min-width:0;width:100%;grid-column:1/-1}
 .rw-note-links .rnl-row button.rnl-photo{width:42px;min-width:42px;height:42px;padding:0;border-radius:50%;overflow:hidden;display:grid;place-items:center;font-size:21px;line-height:1}
 .rw-note-links .rnl-photo img{display:block;width:100%;height:100%;object-fit:cover}
 .rw-note-links .rnl-row [hidden]{display:none!important}
 .rw-note-links .rnl-row small{width:100%;font-size:12px}
 .rw-note-links .rnl-row a{flex-basis:95px!important}
 .rw-note-links:empty{display:none}
 .rw-note-links .rnl-row{min-width:0;display:flex;align-items:center;flex-wrap:wrap;gap:6px 10px;border:1px solid var(--line,#363639);border-radius:10px;padding:7px 10px;background:#ffffff04}
 .rw-note-links .rnl-row a{min-width:0;flex:1 1 120px;display:block;color:var(--text,#eee);font-size:13px;font-weight:500;line-height:1.45;text-decoration:underline;text-underline-offset:3px;text-decoration-color:#888;overflow-wrap:anywhere;white-space:normal}
 .rw-note-links .rnl-row button{color:var(--text,#eee);font:inherit;font-size:12px;line-height:1.4;background:transparent;box-shadow:none;min-height:34px;width:auto;padding:6px 8px;border:1px solid var(--line,#454545);border-radius:7px;cursor:pointer}
 .rw-note-links .rnl-preview{flex-basis:100%;min-width:0;color:var(--muted,#aaa);font-size:12px;line-height:1.45}
 .rw-note-links .rnl-preview iframe{width:100%;display:block;height:310px;border:0;border-radius:8px;margin-top:8px;background:#fff}
 .rw-note-links .rnl-row.rnl-ig{padding:8px;gap:5px 8px;background:#ffffff08}
 .rw-note-links .rnl-ig button.rnl-photo{flex:0 0 48px;width:48px;height:48px;padding:0;border:0;border-radius:8px}
 .rw-note-links .rnl-row.rnl-ig>a{flex:1 1 70px!important;overflow:hidden}
 .rnl-ig{position:relative;isolation:isolate}
 .rnl-ig>a::after{content:"";position:absolute;inset:0;z-index:1}
 .rnl-ig>button:not(.rnl-photo),.rnl-ig>.rnl-preview{position:relative;z-index:2}
 .rnl-ig strong,.rnl-ig a span{display:block;text-overflow:ellipsis;white-space:nowrap;overflow:hidden}
 .rnl-ig .rnl-description{font-size:11px;opacity:.78}
 .rw-note-links .rnl-row.rnl-ig>button:not(.rnl-photo){min-height:24px;padding:2px 5px;font-size:11px}
 `;
 document.head.append(css);
 function parse(value,matches=[]){
  const links=new Map();
  const pattern=/(?:^|[\s(<\[{"'“])((?:https?:\/\/|(?:www\.|m\.)?instagram\.com\/|www\.)[^\s<>"'“”]+)/gi;
  for(const result of value.matchAll(pattern)){
   const match=result[1];
   const text=match.replace(/[.,;:!?}\]]+$/,'').replace(/\)$/,m=>match.includes('(')?m:'');
   let url;
   try{url=new URL(/^https?:\/\//i.test(text)?text:'https://'+text)}catch{continue}
   if(url.username||url.password||!['https:','http:'].includes(url.protocol))continue;
   const instagram=/^(?:www\.|m\.)?instagram\.com$/.test(url.hostname)&&!url.port;
   const path=instagram&&url.pathname.match(/^\/([a-z0-9._]{1,30})\/?$/i);
   const profile=path&&!excluded.has(path[1].toLowerCase())&&!path[1].startsWith('.')&&!path[1].endsWith('.')?path[1]:'';
   if(profile)matches.push({text,profile,index:result.index+result[0].length-match.length});
   const href=profile?'https://www.instagram.com/'+profile+'/':url.href;
   links.set(href,{href,profile,label:profile?'@'+profile:url.host+url.pathname+url.search+url.hash});
  }
  return links;
 }
 const identity=()=>window.RAYUS_USER?.id;
 const queue=[];
 const recent=new Map();
 function remember(key,data){
  recent.delete(key);
  if(!data.image||data.readOnly)return;
  if(recent.size>=24)recent.delete(recent.keys().next().value);
  recent.set(key,{data,until:Date.now()+120000});
 }
 let running=0;
 function schedule(){
  while(running<3&&queue.length){
   const job=queue.shift();running++;job().finally(()=>{running--;schedule()});
  }
 }
 async function thumbnail(file){
  if(!file.type.startsWith('image/')||file.size>12000000)throw Error('Escolha uma foto de até 12 MB.');
  const img=await createImageBitmap(file);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=112;
  const side=Math.min(img.width,img.height);
  canvas.getContext('2d').drawImage(img,(img.width-side)/2,(img.height-side)/2,side,side,0,0,112,112);
  img.close();return canvas.toDataURL('image/jpeg',.78);
 }
 function avatar(item,handle,link){
  const title=link.querySelector('strong'),domain=link.querySelector('span');
  const description=document.createElement('span');
  description.className='rnl-description';link.append(description);
  function details(data){
   title.textContent=data.title||'@'+handle;
   domain.textContent=data.title?'@'+handle+' · Instagram':'Instagram';link.title=[data.title,'@'+handle,data.description].filter(Boolean).join(' · ');
   description.textContent=data.description||'';
  }
  const id=identity(),key=JSON.stringify([id,handle.toLowerCase()]);
  const photo=document.createElement('button'),remove=document.createElement('button');
  const message=document.createElement('small');
  photo.type=remove.type='button';photo.className='rnl-photo';
  const change=document.createElement('button');
  change.type='button';change.textContent='Trocar foto';change.hidden=true;
  remove.textContent='Remover foto';remove.hidden=true;message.hidden=true;
  item.prepend(photo);item.append(change,remove,message);
  const active=()=>item.isConnected&&identity()===id;
  let revision=0,loaded=false,manual=false;
  function show(image,custom){
   manual=!!custom;change.hidden=remove.hidden=!custom;
   photo.title='Abrir @'+handle;
   photo.setAttribute('aria-label',photo.title);
   photo.textContent='';photo.hidden=!image;
   if(image){
    const img=new Image();img.alt='Foto de @'+handle;img.referrerPolicy='no-referrer';
    img.onerror=()=>{if(img.parentNode===photo){recent.delete(key);show('',custom)}};
    img.src=image;photo.replaceChildren(img);
   }
  }
  async function request(op,image){
   if(!id||!active())return;
   change.disabled=photo.disabled=remove.disabled=true;message.hidden=true;
   try{
    const response=await fetch('/api/auth?action=workspace-avatar',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({accountId:id,handle,op,revision,image}),signal:AbortSignal.timeout(21000)});
    const d=await response.json();
    if(!active())return;
    if(!response.ok||d.accountId!==id)throw Error(d.error||'Reabra a tarefa para tentar novamente.');
    remember(key,d);details(d);
    revision=d.revision;loaded=!d.readOnly;show(d.image,d.custom);
    if(op==='save'&&!d.image){await request('read')}
   }catch(e){
    if(active()&&op==='save'){message.textContent='Alteração não salva. Reabra a tarefa.';message.hidden=false}
    else if(active())show('',false);
   }finally{change.disabled=photo.disabled=remove.disabled=false}
  }
  photo.onclick=()=>link.click();
  change.onclick=()=>{
   if(!manual)return;
   if(!loaded){request('read');return}
   const input=document.createElement('input');input.type='file';input.accept='image/*';
   input.onchange=async()=>{
    if(!input.files[0])return;
    try{await request('save',await thumbnail(input.files[0]))}
    catch{message.hidden=false;message.textContent='Escolha uma foto válida de até 12 MB.'}
   };
   input.click();
  };
  remove.onclick=()=>{if(confirm('Remover a foto personalizada de @'+handle+' desta conta?'))request('save','')};
  const hit=recent.get(key);
  if(hit&&hit.until>Date.now()){
   details(hit.data);revision=hit.data.revision;loaded=true;show(hit.data.image,hit.data.custom);
   return;
  }
  show('',false);photo.disabled=true;photo.textContent='…';
  setTimeout(()=>{if(active()){queue.push(()=>request('read'));schedule()}},100);
 }
 function row({href,profile,label},unlink){
  const item=document.createElement('div'),a=document.createElement('a');
  item.className='rnl-row';
  a.href=href;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';
  if(profile){
   const title=document.createElement('strong'),domain=document.createElement('span');
   title.textContent=label+' ↗';domain.textContent='Instagram';
   domain.style.cssText='display:block;font-size:11px;opacity:.72';
   a.style.textDecoration='none';a.append(title,domain);
  }else a.textContent=label+' ↗';a.title=href;item.append(a);
  if(profile){
   item.classList.add('rnl-ig');avatar(item,profile,a);
   const toggle=document.createElement('button');
   toggle.type='button';toggle.textContent='Prévia';toggle.setAttribute('aria-expanded','false');
   toggle.addEventListener('click',()=>{
    const old=item.querySelector('.rnl-preview');
    toggle.setAttribute('aria-expanded',String(!old));
    toggle.textContent=old?'Prévia':'Fechar prévia';
    if(old){old.remove();return}
    const preview=document.createElement('div'),frame=document.createElement('iframe');
    preview.className='rnl-preview';
    preview.textContent='Se a prévia não aparecer, toque em @'+profile+' para abrir no Instagram.';
    frame.title='Perfil de @'+profile+' no Instagram';
    frame.referrerPolicy='no-referrer';
    frame.src=href+'embed/';
    preview.append(frame);item.append(preview);
   });
   const dismiss=document.createElement('button');
   dismiss.type='button';dismiss.textContent='×';
   dismiss.title='Remover link de @'+profile;dismiss.setAttribute('aria-label',dismiss.title);
   dismiss.onclick=()=>unlink(href);
   item.append(toggle,dismiss);
  }
  return item;
 }
 function update(field){
  let state=attached.get(field);
  if(!state||!state.list.isConnected){
   const list=document.createElement('div');list.className='rw-note-links';
   (field.closest('label')||field).after(list);
   state={list};attached.set(field,state);
  }
  const {list}=state;
  const previous=new Map([...list.children].map(node=>[node.querySelector('a').href,node]));
  const matches=[];
  const links=parse(field.value,matches);
  if(matches.length&&!state.editor){
   const editor=field.cloneNode(false);
   editor.removeAttribute('name');editor.removeAttribute('id');
   editor.setAttribute('aria-label','Anotações');editor.classList.add('rnl-editor');
   const focused=document.activeElement===field,pos=field.selectionStart;
   field.after(editor);state.editor=editor;
   field.hidden=true;field.style.setProperty('display','none','important');
   state.urls=new Map();
   addProfiles(state,matches);
   editor.value=stripProfiles(field.value,matches);
   if(focused){
    editor.focus({preventScroll:true});
    const at=stripProfiles(field.value.slice(0,pos),matches.filter(m=>m.index+m.text.length<=pos)).length;
    editor.setSelectionRange(at,at);
   }
   editor.addEventListener('input',e=>{
    if(e.isComposing)return;
    const complete=e.inputType!=='insertText'||!e.data?.trim()||e.data.length>1;
    commit(field,state,editor.value,complete);
   });
   editor.addEventListener('blur',()=>{
    const pending=[];parse(editor.value,pending);
    if(pending.length)commit(field,state,editor.value,true);
   });
   editor.addEventListener('paste',e=>paste(e,field,state));
  }
  function unlink(href){
   if(!state.urls.has(href))return;
   const prior=state.urls;state.urls=new Map(prior);state.urls.delete(href);
   commit(field,state,state.editor.value,false);
   if(!state.editor.validity.valid)state.urls=prior;
   state.editor.focus({preventScroll:true});
  }
  for(const [href,node] of previous)if(!links.has(href))node.remove();
  let i=0;
  for(const [href,info] of links){
   const node=previous.get(href)||row(info,unlink);
   if(list.children[i]!==node)list.insertBefore(node,list.children[i]||null);
   i++;
  }
 }
 function stripProfiles(value,matches){
  if(!matches.length)return value;
  // Drop lines occupied only by profile links, retaining ordinary notes and blank lines.
  let marker='\u0000';while(value.includes(marker))marker+='\u0000';
  for(const {index,text} of [...matches].reverse())value=value.slice(0,index)+marker+value.slice(index+text.length);
  return value.split('\n').filter(line=>!line.includes(marker)||line.replaceAll(marker,'').trim()).map(line=>line.replaceAll(marker,'')).join('\n');
 }
 function addProfiles(state,matches){
  for(const {profile,text} of matches){
   const href='https://www.instagram.com/'+profile+'/';
   if(!state.urls.has(href))state.urls.set(href,text);
  }
 }
 function commit(field,state,value,complete,extra=[]){
  const {editor}=state, matches=[];
  if(complete)parse(value,matches);
  const before=editor.selectionStart;
  const notes=stripProfiles(value,matches);
  const next={urls:new Map(state.urls)};
  addProfiles(next,[...matches,...extra]);
  // Keep the original form contract: only the hidden field is submitted.
  const raw=[notes,...next.urls.values()].filter(Boolean).join('\n');
  editor.setCustomValidity('');
  if(raw.length>2000){
   editor.setCustomValidity('Limite de 2.000 caracteres, incluindo links.');
   editor.reportValidity();
   return;
  }
  state.urls=next.urls;
  if(editor.value!==notes){
   editor.value=notes;
   const at=stripProfiles(value.slice(0,before),matches.filter(m=>m.index+m.text.length<=before)).length;
   editor.setSelectionRange(at,at);
  }
  if(field.value===raw)return;
  field.value=raw;
  field.dispatchEvent(new Event('input',{bubbles:true}));
 }
 function paste(e,field,state){
  const value=e.clipboardData?.getData('text/plain')?.replace(/\r\n?/g,'\n');
  if(!value)return;
  const matches=[];parse(value,matches);
  if(!matches.length)return;
  e.preventDefault();
  const editor=state?.editor||field;
  const rest=stripProfiles(value,matches);
  const at=editor.selectionStart;
  const notes=rest?editor.value.slice(0,at)+rest+editor.value.slice(editor.selectionEnd):editor.value;
  if(state?.editor){
   commit(field,state,notes,false,matches);
  }else{
   const raw=[notes,...matches.map(m=>m.text)].filter(Boolean).join('\n');
   if(raw.length>2000){field.setCustomValidity('Limite de 2.000 caracteres, incluindo links.');field.reportValidity();field.setCustomValidity('');return}
   field.value=raw;
   field.dispatchEvent(new Event('input',{bubbles:true}));
  }
  const shown=attached.get(field)?.editor;
  if(shown){shown.focus({preventScroll:true});shown.setSelectionRange(at+rest.length,at+rest.length)}
 }
 document.addEventListener('paste',e=>{
  if(e.target.matches?.(selector))paste(e,e.target,attached.get(e.target));
 },true);
 function scan(node){
  if(node.nodeType!==1||!node.isConnected||node.closest('.rw-note-links'))return;
  if(node.matches(selector))update(node);
  else if(node.firstElementChild)node.querySelectorAll(selector).forEach(update);
 }
 document.addEventListener('input',e=>{
  if(!e.target.matches?.(selector))return;
  if(!attached.get(e.target)?.editor&&e.inputType==='insertText'&&e.data?.length===1&&e.data.trim())return;
  update(e.target);
 },true);
 document.addEventListener('focusout',e=>{if(e.target.matches?.(selector)&&!attached.get(e.target)?.editor)update(e.target)},true);
 new MutationObserver(changes=>{
  for(const change of changes)for(const node of change.addedNodes)scan(node);
 }).observe(document.body,{childList:true,subtree:true});
 scan(document.body);
})();
