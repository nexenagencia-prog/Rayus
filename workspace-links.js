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
  remove.textContent='Remover foto';remove.hidden=true;message.hidden=true;
  item.prepend(photo);item.append(remove,message);
  const active=()=>item.isConnected&&identity()===id;
  let revision=0,loaded=false,manual=false;
  function show(image,custom){
   manual=!!custom;remove.hidden=!custom;
   photo.title=(custom?'Trocar foto de @':'Abrir @')+handle;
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
   photo.disabled=remove.disabled=true;message.hidden=true;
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
   }finally{photo.disabled=remove.disabled=false}
  }
  photo.onclick=()=>{
   if(!manual){link.click();return}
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
 function row({href,profile,label}){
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
   toggle.type='button';toggle.textContent='Ver perfil';toggle.setAttribute('aria-expanded','false');
   toggle.addEventListener('click',()=>{
    const old=item.querySelector('.rnl-preview');
    toggle.setAttribute('aria-expanded',String(!old));
    toggle.textContent=old?'Ver perfil':'Fechar prévia';
    if(old){old.remove();return}
    const preview=document.createElement('div'),frame=document.createElement('iframe');
    preview.className='rnl-preview';
    preview.textContent='Se a prévia não aparecer, toque em @'+profile+' para abrir no Instagram.';
    frame.title='Perfil de @'+profile+' no Instagram';
    frame.referrerPolicy='no-referrer';
    frame.src=href+'embed/';
    preview.append(frame);item.append(preview);
   });
   item.append(toggle);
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
   field.after(editor);state.editor=editor;
   editor.addEventListener('input',()=>{
    const start=editor.selectionStart,end=editor.selectionEnd;
    const original=expand(editor.value,state.tokens);
    if(original.length>2000){editor.value=state.short;editor.setCustomValidity('Limite de 2.000 caracteres, incluindo links.');editor.reportValidity();editor.setCustomValidity('');return}
    const before=expand(editor.value.slice(0,start),state.tokens);
    const through=expand(editor.value.slice(0,end),state.tokens);
    field.value=original;
    field.dispatchEvent(new Event('input',{bubbles:true}));
    editor.setSelectionRange(shorten(before).length,shorten(through).length);
   });
  }
  if(state.editor){
   const focused=document.activeElement===field;
   const pos=focused?shorten(field.value.slice(0,field.selectionStart)).length:0;
   field.hidden=true;field.style.setProperty('display','none','important');
   state.tokens=matches;state.short=shorten(field.value,matches);
   if(state.editor.value!==state.short)state.editor.value=state.short;
   if(focused){state.editor.focus({preventScroll:true});state.editor.setSelectionRange(pos,pos)}
  }
  for(const [href,node] of previous)if(!links.has(href))node.remove();
  let i=0;
  for(const [href,info] of links){
   const node=previous.get(href)||row(info);
   if(list.children[i]!==node)list.insertBefore(node,list.children[i]||null);
   i++;
  }
 }
 function shorten(value,matches){
  if(!matches){matches=[];parse(value,matches)}
  for(const {index,text,profile} of [...matches].reverse())value=value.slice(0,index)+'@'+profile+value.slice(index+text.length);
  return value;
 }
 function expand(value,tokens){
  const pool=tokens.slice();
  return value.replace(/(^|[\s(<\[{"'“])@([a-z0-9._]{1,30})(?![a-z0-9._])/gi,(whole,prefix,name)=>{
   const suffix=name.endsWith('.')?'.':'';
   const i=pool.findIndex(t=>t.profile===(suffix?name.slice(0,-1):name));
   return i<0?whole:prefix+pool.splice(i,1)[0].text+suffix;
  });
 }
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
