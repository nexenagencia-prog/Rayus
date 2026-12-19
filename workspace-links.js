'use strict';
(()=>{
 const selector='form[data-rw-inline] textarea[name="notes"],form[data-rw-form] textarea[name="notes"]';
 const attached=new WeakMap();
 const excluded=new Set('accounts about api developer developers direct directory explore legal p press privacy reel reels share stories tags tv web challenge oauth'.split(' '));
 const css=document.createElement('style');
 css.textContent=String.raw`
 .rw-note-links{display:grid;gap:6px;min-width:0;width:100%;grid-column:1/-1}
 .rw-note-links:empty{display:none}
 .rw-note-links .rnl-row{min-width:0;display:flex;align-items:center;flex-wrap:wrap;gap:6px 10px;border:1px solid var(--line,#363639);border-radius:10px;padding:7px 10px;background:#ffffff04}
 .rw-note-links .rnl-row a{min-width:0;flex:1 1 120px;display:block;color:var(--text,#eee);font-size:13px;font-weight:500;line-height:1.45;text-decoration:underline;text-underline-offset:3px;text-decoration-color:#888;overflow-wrap:anywhere;white-space:normal}
 .rw-note-links .rnl-row button{color:var(--text,#eee);font:inherit;font-size:12px;line-height:1.4;background:transparent;box-shadow:none;min-height:34px;width:auto;padding:6px 8px;border:1px solid var(--line,#454545);border-radius:7px;cursor:pointer}
 .rw-note-links .rnl-preview{flex-basis:100%;min-width:0;color:var(--muted,#aaa);font-size:12px;line-height:1.45}
 .rw-note-links .rnl-preview iframe{width:100%;display:block;height:310px;border:0;border-radius:8px;margin-top:8px;background:#fff}
 `;
 document.head.append(css);
 function parse(value){
  const links=new Map();
  const pattern=/(?:^|[\s(<\[{"'“])((?:https?:\/\/|(?:www\.|m\.)?instagram\.com\/|www\.)[^\s<>"'“”]+)/gi;
  for(const [,match] of value.matchAll(pattern)){
   const text=match.replace(/[.,;:!?}\]]+$/,'').replace(/\)$/,m=>match.includes('(')?m:'');
   let url;
   try{url=new URL(/^https?:\/\//i.test(text)?text:'https://'+text)}catch{continue}
   if(url.username||url.password||!['https:','http:'].includes(url.protocol))continue;
   const instagram=/^(?:www\.|m\.)?instagram\.com$/.test(url.hostname)&&!url.port;
   const path=instagram&&url.pathname.match(/^\/([a-z0-9._]{1,30})\/?$/i);
   const profile=path&&!excluded.has(path[1].toLowerCase())&&!path[1].startsWith('.')&&!path[1].endsWith('.')?path[1]:'';
   const href=profile?'https://www.instagram.com/'+profile+'/':url.href;
   links.set(href,{href,profile,label:profile?'Instagram · @'+profile:url.host+url.pathname+url.search+url.hash});
  }
  return links;
 }
 function row({href,profile,label}){
  const item=document.createElement('div'),a=document.createElement('a');
  item.className='rnl-row';
  a.href=href;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';
  a.textContent=label+' ↗';a.title=href;item.append(a);
  if(profile){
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
  let list=attached.get(field);
  if(!list||!list.isConnected){
   list=document.createElement('div');list.className='rw-note-links';
   (field.closest('label')||field).after(list);attached.set(field,list);
  }
  const previous=new Map([...list.children].map(node=>[node.firstChild.href,node]));
  const links=parse(field.value);
  for(const [href,node] of previous)if(!links.has(href))node.remove();
  let i=0;
  for(const [href,info] of links){
   const node=previous.get(href)||row(info);
   if(list.children[i]!==node)list.insertBefore(node,list.children[i]||null);
   i++;
  }
 }
 function scan(node){
  if(node.nodeType!==1||!node.isConnected||node.closest('.rw-note-links'))return;
  if(node.matches(selector))update(node);
  else if(node.firstElementChild)node.querySelectorAll(selector).forEach(update);
 }
 document.addEventListener('input',e=>{if(e.target.matches?.(selector))update(e.target)},true);
 new MutationObserver(changes=>{
  for(const change of changes)for(const node of change.addedNodes)scan(node);
 }).observe(document.body,{childList:true,subtree:true});
 scan(document.body);
})();
