'use strict';
const main=document.querySelector('main'),modal=document.querySelector('dialog'),account=document.querySelector('#account');
const plans={start:'R1 anual',business:'Empresarial anual',pro:'R2 anual',monthly:'R1 mensal',r0:'R0 · 30 dias'},stages=['Contato','Negociação','Proposta','Perdido'];
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const money=n=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const day=x=>new Date(x).toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'}),date=x=>day(x).split('-').reverse().join('/');
const btn=(label,action,key='',primary=false)=>`<button type="button" data-action="${action}" data-key="${key}" class="${primary?'primary':''}">${label}</button>`;
const opts=(pairs,value)=>pairs.map(([k,v])=>`<option value="${esc(k)}" ${k===value?'selected':''}>${esc(v)}</option>`).join('');
const field=(label,name,v='',type='text',extra='required')=>`<label>${label}<input name="${name}" type="${type}" value="${esc(v)}" ${extra}></label>`;
const embedded=window.parent!==window&&new URLSearchParams(location.search).has('integrado');
if(embedded)document.body.classList.add('embedded');
let first=true;
let data,tab='Resumo',who='',period='Tudo',timer,busy=false;
function notice(message){clearTimeout(timer);document.querySelector('#toast').textContent=message;timer=setTimeout(()=>noticeClear(),4500)}
function noticeClear(){document.querySelector('#toast').textContent=''}
async function api(body,action='commercial',headers={}){
 const r=await fetch('/api/auth?action='+action,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
 const d=await r.json();if(!r.ok){if(action==='commercial'&&[401,403].includes(r.status)){data=null;modal.close();login(d.error);return null}throw Error(d.error||'Tente novamente.')}return d;
}
function login(msg='Use o e-mail e a senha da sua conta Rayus.'){
 if(embedded){account.innerHTML='';main.innerHTML='<p>'+esc(msg)+'</p><a href="/" target="_top">Voltar à Rayus</a>';return}
 account.innerHTML=RayusBrowser.identity()?btn('Sair','logout'):'';
 main.innerHTML=`<form class="panel login" data-op="login"><h1>Portal <span class="shine">comercial</span></h1><p>${esc(msg)}</p>${field('E-mail','email','','email','required autocomplete="username"')}${field('Senha','password','','password','required autocomplete="current-password"')}<button class="primary">Entrar</button><small>Acesso exclusivo para o administrador e vendedores habilitados.</small></form>`;
}
async function refresh(){const d=await api({op:'read'});if(d){data=d;if(first&&d.owner&&new URLSearchParams(location.search).has('equipe'))tab='Equipe';first=false;render()}}
const person=id=>data.team.find(c=>c.id===id),deal=id=>data.crm.find(d=>d.id===id);
const sum=(rows,k)=>rows.reduce((a,r)=>a+r[k],0);
const won=d=>data.sales.some(s=>s.deal_id===d.id&&s.state==='approved');
const planKey=s=>s.plan==='start'&&s.kind!=='annual'?'monthly':s.plan;
const within=s=>period==='Tudo'||day(s.approved_at).slice(0,period==='Hoje'?10:7)===day(Date.now()).slice(0,period==='Hoje'?10:7);
function render(){
 const {owner,team,crm,sales}=data;
 const reports=(data.reports||[]).filter(r=>!who||r.seller===who).sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at));
 const pending=reports.filter(r=>r.status==='pending');
 const selected=crm.filter(d=>!who||d.seller===who),today=day(Date.now());
 const due=selected.filter(d=>!won(d)&&d.stage!=='Perdido'&&d.followup&&d.followup<=today);
 const rows=sales.filter(s=>within(s)&&(!who||deal(s.deal_id)?.seller===who)).sort((a,b)=>Date.parse(b.approved_at)-Date.parse(a.approved_at));
 const active=rows.filter(s=>s.state==='approved'&&s.deal_id),by=status=>sum(rows.filter(s=>s.status===status),'commission');
 const members=team.filter(c=>c.enabled).map(c=>[c.id,c.name]);
 account.innerHTML=`<small>${owner?'Administrador':esc(team[0].name)}</small>${btn('Atualizar','refresh')}${embedded?'':btn('Sair','logout')}`;
 const tabs=['Resumo','CRM','Vendas',...(owner?['Equipe']:[])];
 let html=`<div class="row spread"><nav>${tabs.map(t=>`<button class="${t===tab?'active':''}" data-action="tab" data-key="${t}">${t}</button>`).join('')}</nav>
 ${tab==='Equipe'||!members.length?owner?btn('+ Convidar closer','invite','',true):'':`<div class="row actions">${btn('+ Oportunidade','deal')}${btn('Registrar venda','report','',true)}</div>`}</div>
 <div class="row spread"><h1>${tab==='Resumo'?(owner?'Visão da equipe':'Meu desempenho'):tab}</h1><div class="row">
 ${owner&&tab!=='Equipe'?`<select aria-label="Vendedor" id="who">${opts([['','Toda a equipe'],...team.map(c=>[c.id,c.name])],who)}</select>`:''}
 ${['Resumo','Vendas'].includes(tab)?`<select aria-label="Período de aprovação" id="period">${opts(['Tudo','Hoje','Este mês'].map(t=>[t,t]),period)}</select>`:''}</div></div>`;
 if(tab==='Resumo'||tab==='Vendas'){
  html+='<div class="metrics">'+[['Vendas aprovadas',active.length,'R$ 300 por assinatura'],['Faturamento',money(sum(active,'amount_cents')),'Vendas aprovadas'],['Em espera',money(by('Em espera')),'Primeiros 7 dias'],[owner?'A pagar':'A receber',money(by('Liberada')),'Já pago · '+money(by('Paga'))]].map(([k,v,h])=>`<div class="panel"><small>${k}</small><b>${v}</b><small>${h}</small></div>`).join('')+'</div>';
 }
 if(tab==='Resumo'&&pending.length)html+=`<button class="review" data-action="tab" data-key="Vendas">${pending.length} em conferência <span>Ver vendas →</span></button>`;
 if(tab==='Resumo'){
  if(!team.length)html+='<div class="panel stack"><h2>Convide seu primeiro closer</h2><p>Informe o nome e o e-mail para gerar o link de acesso. Depois, crie uma oportunidade no CRM para gerar o link de compra.</p></div>';
  else{
   const groups=(owner&&!who?team.map(c=>[c.name,rows.filter(s=>deal(s.deal_id)?.seller===c.id),c.id]):Object.entries(plans).map(([k,v])=>[v,rows.filter(s=>s.deal_id&&planKey(s)===k),null])).sort((a,b)=>sum(b[1],'commission')-sum(a[1],'commission'));
   html+=`<div class="panel stack ledger"><div class="row spread"><h2>${owner&&!who?'Ganhos por closer':'Ganhos por assinatura'}</h2><small>${period} · Comissão total ${money(sum(rows,'commission'))}</small></div>${groups.map(([label,list,key])=>{
    const approved=list.filter(s=>s.state==='approved');
    const subtotal=status=>money(sum(list.filter(s=>s.status===status),'commission'));
    return `<div class="entry"><div class="row spread"><h3>${esc(label)} <span class="tag">${approved.length} ${approved.length===1?'venda':'vendas'}</span></h3><strong>${money(sum(list,'commission'))}</strong></div>
    <div class="bar"><div style="width:${100*approved.length/Math.max(1,active.length)}%"></div></div>
    <div class="breakdown">${[['Vendido',money(sum(approved,'amount_cents'))],['Em espera',subtotal('Em espera')],['Liberado',subtotal('Liberada')],['Pago',subtotal('Paga')]].map(([k,v])=>`<div><small>${k}</small>${v}</div>`).join('')}${key?btn('Ver vendas →','detail',key):''}</div></div>`
   }).join('')}</div>`;
  }
  html+=`<div class="row spread"><h2>Retornos até hoje · ${due.length}</h2>${btn('Abrir CRM →','tab','CRM')}</div>${due.length?'<div class="grid">'+due.map(card).join('')+'</div>':''}`;
  if(owner&&rows.some(s=>!s.deal_id))html+=btn('Conferir vendas sem vínculo · '+rows.filter(s=>!s.deal_id).length,'tab','Vendas');
 }
 if(tab==='CRM'){
  html+='<p>Crie uma oportunidade por cliente e plano. Envie o link do card. A aprovação do pagamento move o cliente para Vendido.</p><div class="board">'+[...stages.slice(0,3),'Vendido','Perdido'].map(k=>{
   const ds=selected.filter(d=>(won(d)?'Vendido':d.stage)===k).sort((a,b)=>(a.followup||'z').localeCompare(b.followup||'z'));
   return `<section><h3>${k} <span class="tag">${ds.length}</span></h3>${ds.map(card).join('')||'<p>Sem oportunidades</p>'}</section>`
  }).join('')+'</div>';
 }
 if(tab==='Equipe'){
  html+=`<section class="panel stack"><h2>Convites pendentes</h2><p>Convites sem prazo de validade, vinculados ao e-mail. Você pode cancelar ou substituir o link. Após o cadastro, use Suspender para encerrar o acesso comercial.</p>${(data.invites||[]).map(i=>`<div class="line"><div><h3>${esc(i.name)}</h3><small>${esc(i.email)} · Sem vencimento</small></div>${btn('Gerar novo link','renew',i.id)}${btn('Cancelar','cancel',i.id)}</div>`).join('')||'<small>Nenhum convite pendente.</small>'}</section><h2>Closers</h2>`;
 }
 if(tab==='Equipe')html+=`<div class="grid">${team.map(c=>`<section class="panel stack"><h2>${esc(c.name)}</h2><p>${esc(c.email)} · ${c.enabled?'Ativo':'Suspenso'}</p><p>R$ 300 por assinatura</p><div class="row">${btn('Editar','seller',c.id)}${btn(c.enabled?'Suspender':'Reativar','toggle',c.id)}</div></section>`).join('')||'Nenhum vendedor cadastrado.'}</div>`;
 if(tab==='Vendas'){
  const queue=reports.filter(r=>r.status!=='approved');
  html+=`<section class="panel stack"><div class="row spread"><h2>Vendas informadas</h2><span class="tag">${pending.length} em conferência</span></div><p>Use Registrar venda para compras que faltam no extrato. A comissão entra no cálculo após a conferência do pagamento.</p>
  ${queue.map(r=>{
   const candidates=owner&&r.status==='pending'?sales.filter(s=>s.state==='approved'&&s.payment_id&&planKey(s)===r.plan&&(!s.deal_id||deal(s.deal_id)?.seller===r.seller&&(!r.deal_id||r.deal_id===s.deal_id))&&(!r.reference||[s.id,String(s.payment_id)].includes(r.reference))&&(s.guest_email?s.guest_email.toLowerCase()===r.email:r.reference)&&!reports.some(x=>x.order_id===s.id)):[];
   return `<div class="line"><div><h3>${esc(r.client)}</h3><p>${esc(r.email)}<br>${esc(person(r.seller)?.name)} · ${plans[r.plan]} · ${r.sold_on.split('-').reverse().join('/')}</p><small>${esc(r.reference||'Sem número informado')}</small></div>
    ${r.status==='returned'?`<div><span class="hot">Revisar dados</span><p>${esc(r.reason)}</p>${btn('Corrigir e reenviar','retry',r.id)}</div>`:owner?`<div>${candidates.length?candidates.map(s=>`<p>${money(s.amount_cents)} · ${date(s.approved_at)} · MP ${esc(s.payment_id)}</p>${btn(s.deal_id?'Conferir vínculo':'Confirmar venda','validate',r.id+':'+s.id,true)}`).join(''):'Sem pagamento correspondente'}</div>${btn('Pedir correção','return-report',r.id)}`:'<span class="tag">Aguardando conferência</span>'}</div>`
  }).join('')}</section>`;
 }
 if(tab==='Vendas')html+=`<section class="panel stack"><h2>Extrato por data de aprovação</h2><p>Estorno em até 7 dias cancela a comissão. Depois desse prazo, a comissão permanece. Estornos sem data aguardam conferência.</p>${rows.map(s=>{
  const d=deal(s.deal_id);
  return `<div class="line"><div><h3>${esc(d?.client||s.guest_email||'Venda direta')}</h3><small>${esc(person(d?.seller)?.name||'Sem vendedor')} · ${date(s.approved_at)}</small><br><small>Venda #${s.id}</small>${owner?`<p>${esc(s.guest_email)} · MP ${esc(s.payment_id)}</p>`:''}</div>
  <div>${plans[planKey(s)]||esc(s.plan)}<p>${money(s.amount_cents)} · ${s.state==='approved'?'Aprovada':'Estornada'}</p></div>
  <div>${money(s.commission)} <p class="tag">${s.status}</p><p>${s.commission_paid?'Paga em '+date(s.commission_paid):s.status==='Em espera'?'Libera em '+date(s.due):''}</p></div>
  ${owner&&s.status==='Liberada'?btn('Registrar pagamento','paid',s.id):owner&&!d&&s.state==='approved'?btn('Vincular','assign',s.id):''}</div>`
 }).join('')||'<p>Nenhuma venda neste período.</p>'}</section>`;
 main.innerHTML=html;
}
function card(d){return `<article class="panel stack"><strong>${esc(d.client)}</strong><small>${plans[d.plan]} · ${esc(person(d.seller)?.name)}</small><p>${esc(d.contact)}</p>${d.followup?`<small class="${d.followup<=day(Date.now())?'hot':''}">Retorno · ${d.followup.split('-').reverse().join('/')}</small>`:''}<div class="row">${person(d.seller)?.enabled?btn('Editar','deal',d.id)+(!won(d)?btn('Copiar link','copy',d.id,true)+btn('Registrar venda','report',d.id):''):'Suspenso'}</div></article>`}

function openForm(op,title,body,key=''){
 modal.innerHTML=`<form data-op="${op}" data-key="${key}"><div class="row spread"><h2>${title}</h2>${btn('Fechar','close')}</div>${body}<p role="alert"></p><button class="primary">Salvar</button></form>`;
 modal.showModal();
}
async function generate(b){
 const r=await api(b);if(!r)return;
 modal.close();tab='Equipe';
 modal.innerHTML=`<div class="stack"><h2>Convite gerado</h2><p>Compartilhe este link apenas com ${esc(r.email)}. Sem vencimento. Após a ativação, o link abre o login da Rayus.</p><textarea readonly rows="4" id="invitation">${esc(r.link)}</textarea>${btn('Copiar convite','link','',true)}${btn('Fechar','close')}</div>`;
 modal.showModal();await refresh();
}
async function save(b){const r=await api(b);if(!r)return;modal.close();if(b.op==='deal')tab='CRM';if(b.op==='report'){tab='Vendas';who=data.owner?b.seller:'';period='Tudo'}if(b.op==='seller')tab='Equipe';await refresh();notice(b.op==='report'?'Venda enviada para conferência.':'Alterações salvas.')}
async function run(fn){
 if(busy)return;busy=true;
 try{await fn()}catch(e){if(modal.open&&modal.querySelector('[role=alert]'))modal.querySelector('[role=alert]').textContent=e.message;else notice(e.message)}finally{busy=false}
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-action]');if(!el)return;
 const {action,key}=el.dataset;
 run(async()=>{
  if(action==='close')return modal.close();
  if(action==='logout'){await api({},'logout');RayusBrowser.forget();location.reload();return}
  if(action==='refresh')return refresh();
  if(action==='tab'){tab=key;return render()}
  if(action==='detail'){who=key;tab='Vendas';return render()}
  if(action==='validate'){
   const [id,order]=key.split(':'),r=data.reports.find(x=>x.id===id),s=data.sales.find(x=>x.id===order);
   if(confirm('Confirmar '+money(s.amount_cents)+' de '+r.client+' para '+person(r.seller).name+'? O vínculo será definitivo.'))return save({op:'confirm-report',id,order});
  }
  if(action==='return-report'){
   openForm(action,'Pedir correção',field('O que precisa ser corrigido?','reason','','text','required maxlength="240"'),key);
  }
  if(action==='report'||action==='retry'){
   const r=action==='retry'?data.reports.find(x=>x.id===key):{},d=deal(r.deal_id||key),today=day(Date.now());
   const seller=d?.seller||r.seller||who;
   openForm('report','Registrar venda',`<p>${d?'Oportunidade do CRM':'Venda fora do link individual'} · ${data.owner?'Confirme o responsável.':'Responsável · '+esc(data.team[0].name)}</p>
    ${data.owner?`<label>Closer<select required name="seller">${opts([['','Selecione'],...data.team.filter(c=>c.enabled&&(!d||c.id===seller)).map(c=>[c.id,c.name])],seller)}</select></label>`:''}
    ${field('Cliente ou empresa','client',r.client||d?.client,'text','required maxlength="100"')}
    ${field('E-mail usado na compra','email',r.email||(d?.contact?.includes('@')?d.contact:''),'email','required maxlength="254"')}
    <div class="two"><label>Assinatura<select name="plan" required>${opts(d?[[d.plan,plans[d.plan]]]:[['','Selecione'],...Object.entries(plans)],d?.plan||r.plan)}</select></label>${field('Data da venda','sold_on',r.sold_on||today,'date','required max="'+today+'"')}</div>
    ${field('Nº do pedido Rayus ou pagamento MP (opcional)','reference',r.reference,'text','maxlength="64"')}
    <small>O valor vem do pagamento aprovado. Comissão fixa de R$ 300 após 7 dias da aprovação.</small>`,d?.id||'');
   if(r.id)modal.querySelector('form').dataset.retry=r.id;
   modal.querySelector('button.primary').textContent='Enviar para conferência';
  }
  if(action==='invite'){
   openForm('invite','Convidar closer',field('Nome','name','','text','required maxlength="90"')+field('E-mail do closer','email','','email')+'<p>Acesso à Rayus e ao próprio CRM comercial. Comissão de R$ 300 por assinatura. Você receberá o link para compartilhar.</p>');
   modal.querySelector('button.primary').textContent='Gerar convite';
  }
  if(action==='link'){
   const box=modal.querySelector('#invitation');box.select();
   try{await navigator.clipboard.writeText(box.value);el.textContent='Convite copiado'}catch{el.textContent='Selecione e copie o link'}
  }
  if(action==='renew'&&confirm('Invalidar o convite anterior e gerar um novo?')){
   const {email,name}=data.invites.find(i=>i.id===key);return generate({op:'invite',email,name})
  }
  if(action==='cancel'&&confirm('Cancelar este convite?'))return save({op:'cancel',id:key});
  if(action==='seller'){
   const c=person(key)||{};
   openForm('seller',key?'Editar vendedor':'Novo vendedor',field('Nome','name',c.name,'text','required maxlength="90"')+field('E-mail confirmado na Rayus','email',c.email,'email',key?'readonly':'required')+
   '<p>Comissão fixa de R$ 300 por assinatura aprovada, após 7 dias.</p>',key);
  }
  if(action==='deal'){
   const d=deal(key)||{seller:who};
   openForm('deal',key?'Oportunidade':'Nova oportunidade',`<label>Vendedor<select name="seller" required>${opts(data.team.filter(c=>c.enabled&&(!key||c.id===d.seller)).map(c=>[c.id,c.name]),d.seller)}</select></label>
    ${field('Cliente ou empresa','client',d.client,'text','required maxlength="100"')}${field('Telefone ou e-mail','contact',d.contact,'text','maxlength="150"')}
    <div class="two"><label>Plano<select name="plan">${opts(Object.entries(plans).filter(([k])=>!key||d.plan===k),d.plan)}</select></label><label>Etapa<select name="stage">${opts(stages.map(s=>[s,s]),d.stage)}</select></label></div>
    ${field('Próximo retorno','followup',d.followup,'date','')}<label>Notas<textarea name="notes" maxlength="1500">${esc(d.notes)}</textarea></label>`,key)
  }
  if(action==='copy'){
   const d=deal(key),url=new URL('/purchase.html',location.origin);
   url.searchParams.set('plan',d.plan==='monthly'?'start':d.plan);
   if(!['monthly','r0'].includes(d.plan))url.searchParams.set('period','annual');
   url.searchParams.set('ref',key);
   try{await navigator.clipboard.writeText(url.href);notice('Link de compra copiado.')}catch{prompt('Copie o link de compra',url.href)}
  }
  if(action==='toggle'&&confirm('Alterar acesso de '+person(key).name+'?'))return save({op:action,id:key,enabled:!person(key).enabled});
  if(action==='paid'&&confirm('Confirma que já pagou '+money(data.sales.find(s=>s.id===key).commission)+' ao vendedor? Este registro não transfere dinheiro.'))return save({op:action,id:key});
  if(action==='assign'){
   const sale=data.sales.find(s=>s.id===key);
   const list=data.crm.filter(d=>d.plan===planKey(sale)&&person(d.seller)?.enabled);
   if(!list.length)return notice('Crie uma oportunidade para esse plano no CRM.');
   openForm('assign','Vincular venda',`<p>${esc(sale.guest_email)} · ${money(sale.amount_cents)} · ${plans[planKey(sale)]}</p><label>Oportunidade<select required name="deal"><option value="">Selecione</option>${opts(list.map(d=>[d.id,d.client+' · '+person(d.seller).name]))}</select></label><p>O vínculo é definitivo e gera R$ 300 de comissão após 7 dias.</p>`,key)
  }
 })
});
document.addEventListener('change',e=>{if(e.target.id==='who'){who=e.target.value;render()}if(e.target.id==='period'){period=e.target.value;render()}});
document.addEventListener('submit',e=>{
 e.preventDefault();const f=e.target,b=Object.fromEntries(new FormData(f));b.op=f.dataset.op;b.id=f.dataset.key;b.retry=f.dataset.retry;
 run(async()=>{
  if(b.op==='login'){
   const proof=RayusBrowser.begin(),r=await api({email:b.email.trim(),password:b.password},'login',{'X-Rayus-Browser':proof});
   RayusBrowser.remember(r.user.id,proof);return refresh();
  }
  if(b.op==='invite')return generate(b);
  await save(b);
 });
});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
if(RayusBrowser.identity())run(refresh);else login();
