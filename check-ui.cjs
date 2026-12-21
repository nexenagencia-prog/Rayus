const {chromium}=require('playwright-core'),browser=require('@sparticuz/chromium'),assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({args:browser.args,executablePath:await browser.executablePath(),headless:true});
try{const context=await b.newContext();for(const width of [390,800,1366]){
const p=await context.newPage();await p.setViewportSize({width,height:850});
await p.route('**/*',r=>r.abort());
await p.setContent('<style>*{box-sizing:border-box}textarea{width:100%}</style><form data-rw-inline style="width:185px;background:#222;color:white"><label>Notas<textarea name="notes" maxlength="2000"></textarea></label></form>');
await p.evaluate(()=>{window.RAYUS_USER={id:'demo'};window.fetch=async()=>({ok:true,json:async()=>({accountId:'demo',title:'Perfil de teste',image:'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=='})})});
await p.addScriptTag({path:'workspace-links.js'});
const result=await p.evaluate(async()=>{
 const form=document.querySelector('form'),f=form.querySelector('textarea');
 const paste=(el,value)=>{const data=new DataTransfer();data.setData('text/plain',value);el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}))}
 f.value='Minha nota';f.focus();paste(f,'https://www.instagram.com/rayusapp/?igsh=abc');
 const e=document.querySelector('.rnl-editor');if(e.value!=='Minha nota')throw Error('note');
 paste(e,'https://instagram.com/example/');e.value+=' @anotacao';e.dispatchEvent(new Event('input',{bubbles:true}));
 const saved=new FormData(form).get('notes');if(!saved.includes('igsh=abc'))throw Error('lost link');
 form.innerHTML='<label>Notas<textarea name="notes"></textarea></label>';form.querySelector('textarea').value=saved;
 await new Promise(r=>setTimeout(r,250));
 let cards=form.querySelectorAll('.rnl-ig'),a=cards[0].querySelector('a');
 const rect=cards[0].querySelector('img').getBoundingClientRect();
 const target=document.elementFromPoint(rect.x+10,rect.y+10);
 const ok=target.closest('a')===a;
 const result=[cards.length,form.querySelector('.rnl-editor').value,a.href,a.target,ok,form.scrollWidth<=form.clientWidth];
 cards[0].querySelector('[aria-label^="Remover link"]').click();result.push(new FormData(form).get('notes'));return result;
});
console.log('IG_META',width,JSON.stringify(result));assert.deepEqual(result,[2,'Minha nota @anotacao','https://www.instagram.com/rayusapp/','_blank',true,true,'Minha nota @anotacao\nhttps://instagram.com/example/']);
}}finally{await b.close()}})().catch(e=>{console.error('IG_META FAIL',String(e).slice(0,190));process.exitCode=1})