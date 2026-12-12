(function(){
'use strict';
const base='/api/workspace?support=1',defaults=window.RAYUS_HELP_DEFAULTS||[];
const el=(tag,txt,cls)=>{const x=document.createElement(tag);if(txt!=null)x.textContent=txt;if(cls)x.className=cls;return x};
const btn=(txt,fn,cls)=>{const x=el('button',txt,cls);x.type='button';x.onclick=fn;return x};
const link=(txt,href)=>{const x=el('a',txt,'rh-link');x.href=href;return x};
const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const safe=v=>{try{const u=new URL(v,location.origin);return (u.protocol==='https:'&&(!u.username&&!u.password))?u.href:''}catch{return ''}};
async function req(body,admin=false){const r=await fetch(base+(admin?'&admin=1':''),{credentials:'same-origin',cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(10000)});const d=await r.json();if(!r.ok)throw Error(d.error||'Não foi possível concluir.');return d}
let faq=defaults.slice(),loaded=false;async function load(){if(loaded)return;try{const d=await req();if(Array.isArray(d.faq)){faq=d.faq;loaded=true}}catch{}}
function mount(root,inline=false){
 root.classList.add('rh-chat');
 const top=el('header',null,'rh-head');top.append(el('span','R','rh-brand'),el('div','Central de ajuda','rh-title'));
 if(!inline)top.append(btn('×',()=>root.closest('dialog')?.close(),'rh-close'));
 const transcript=el('div',null,'rh-thread');transcript.setAttribute('aria-live','polite');
 const footer=el('div',null,'rh-foot');footer.append(link('Abrir central de ajuda ↗','/ajuda.html'),link('E-mail de suporte','mailto:contato@rayus.space'));
 root.replaceChildren(top,transcript,footer);
 const show=(text,items=[])=>{transcript.replaceChildren(el('div',text,'rh-bubble'),...items);transcript.scrollTop=0};
 const options=(rows)=>rows.map(q=>btn(q.question,()=>answer(q),'rh-option'));
 function answer(q){const nodes=[el('div',q.answer,'rh-bubble')];if(q.link&&safe(q.link))nodes.push(link('Abrir recurso ↗',safe(q.link)));nodes.push(el('p','Isso resolveu sua dúvida?'),btn('Sim, resolveu',()=>show('Que bom! Se precisar de mais alguma coisa, estamos aqui.',[btn('Voltar ao início',home,'rh-option')]),'rh-option'),btn('Não, ainda preciso de ajuda',()=>ask(q.question),'rh-option'),btn('Voltar às perguntas',()=>category(q.category),'rh-muted'));show(q.question,nodes)}
 function category(c){show(c,[...options(faq.filter(q=>q.category===c)),btn('Não encontrei minha dúvida',()=>ask(),'rh-option'),btn('Voltar ao início',home,'rh-muted')])}
 function ask(initial=''){const form=el('form',null,'rh-form'),label=el('label','Qual é a sua dúvida?'),input=el('textarea');input.required=true;input.maxLength=1500;input.value=initial;label.append(input);const status=el('p');status.setAttribute('role','status');const submit=el('button','Registrar dúvida');submit.type='submit';form.append(label,el('small','Não inclua senhas, dados de pagamento ou informações de clientes.'),submit,status);
 form.onsubmit=async e=>{e.preventDefault();if(input.value.trim().length<3)return;submit.disabled=true;try{await req({action:'question',question:input.value.trim()});show('Sua dúvida foi registrada. A equipe pode usá-la para melhorar a central.',[link('Falar por e-mail','mailto:contato@rayus.space'),btn('Voltar ao início',home,'rh-option')])}catch(err){status.textContent=err.message;submit.disabled=false}};
 show('Vamos entender o que você precisa.',[form,link('Falar por e-mail','mailto:contato@rayus.space'),btn('Voltar ao início',home,'rh-muted')])}
 function home(){const search=el('input');search.type='search';search.placeholder='Buscar uma dúvida';search.setAttribute('aria-label','Buscar uma dúvida');const results=el('div',null,'rh-options');function update(){const q=norm(search.value);results.replaceChildren(...(q?options(faq.filter(x=>norm(x.question+' '+x.category+' '+x.answer).includes(q)).slice(0,15)):[...new Set(faq.map(x=>x.category))].map(c=>btn(c,()=>category(c),'rh-option'))));if(!results.children.length)results.append(el('p','Não encontramos uma resposta.'))}search.oninput=update;update();show('Olá! Como podemos ajudar você?', [search,results,btn('Outra dúvida / falar com suporte',()=>ask(),'rh-option')]);void load().then(()=>{if(search.isConnected)update()})}
 home();
}
async function admin(root){let data;try{data=await req(null,true)}catch{return}root.hidden=false;
 function render(){root.replaceChildren(el('h2','Gerenciar central de ajuda'),el('p','Cadastre respostas públicas. As dúvidas recebidas ficam restritas à administração.'));
 const form=el('form',null,'rh-admin-form'),fields={};for(const [k,label,tag,max] of [['category','Categoria','input',80],['question','Pergunta','input',220],['answer','Resposta','textarea',5000],['link','Link HTTPS (opcional)','input',500]]){const l=el('label',label),x=el(tag);x.maxLength=max;x.required=k!=='link';l.append(x);form.append(l);fields[k]=x}
 let editing=null;const active=el('input');active.type='checkbox';active.checked=true;const l=el('label','Publicar resposta');l.prepend(active);const status=el('p');status.setAttribute('role','status');const submit=el('button','Salvar resposta');form.append(l,submit,btn('Limpar',()=>{editing=null;form.reset();active.checked=true;submit.textContent='Salvar resposta'},'rh-muted'),status);
 form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{await req({action:'save',id:editing,...Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value])),active:active.checked});data=await req(null,true);loaded=false;render()}catch(err){status.textContent=err.message;submit.disabled=false}};
 root.append(form,el('h3','Respostas cadastradas'));
 for(const q of data.faq){const row=el('div',null,'rh-admin-row');row.append(el('strong',q.question),el('small',q.active?'Publicada':'Oculta'),btn('Editar',()=>{editing=q.id;for(const k in fields)fields[k].value=q[k]||'';active.checked=q.active;submit.textContent='Salvar alterações';form.scrollIntoView({block:'start'});fields.category.focus()}));root.append(row)}
 root.append(el('h3','Dúvidas recebidas'));if(!data.questions.length)root.append(el('p','Nenhuma dúvida pendente.'));
 for(const q of data.questions){const row=el('div',null,'rh-admin-row');row.append(el('p',q.question),el('small',new Date(q.created_at).toLocaleString('pt-BR')),btn('Criar resposta',()=>{editing=null;form.reset();fields.question.value=q.question.slice(0,220);fields.category.focus();form.scrollIntoView({block:'start'})}),btn('Marcar resolvida',async()=>{try{await req({action:'resolve',id:q.id});data=await req(null,true);render()}catch(err){status.textContent=err.message}}));root.append(row)}
 }render()}
 function boot(){const main=document.getElementById('rayusHelpRoot');if(main){mount(main,true);const a=document.getElementById('rayusHelpAdmin');if(a)void admin(a);return}
 const shell=document.querySelector('.shell');if(!shell)return;
 const launcher=btn('Suporte',()=>{if(!dialog.open){mount(dialog);dialog.showModal()}},'rh-launch');launcher.setAttribute('aria-haspopup','dialog');
 const dialog=el('dialog',null,'rh-dialog');dialog.setAttribute('aria-label','Central de ajuda');document.body.append(dialog);shell.append(launcher);
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
