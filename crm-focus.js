'use strict';
(()=>{
 const view=document.getElementById('view');
 if(!view)return;
 const box=document.createElement('dialog');
 box.setAttribute('aria-label','Inteligência comercial');
 box.style.cssText='padding:0;border:0;border-radius:22px;background:#181b1f;color:#fafafa;width:min(880px,95vw);max-width:96vw;max-height:92dvh;margin:auto;overflow:hidden';
 const host=document.createElement('div');box.append(host);const root=host.attachShadow({mode:'open'});
 document.body.append(box);
 const css=`<style>
 *{box-sizing:border-box} main{font:14px/1.48 system-ui;color:#f7f8fb;background:radial-gradient(ellipse at top right,#302951,transparent 44%),#17191c;max-height:90dvh;overflow:auto;padding:clamp(14px,3vw,28px);overflow-wrap:anywhere}
 header,nav,article,section,form{display:flex;flex-wrap:wrap;align-items:center;gap:8px}header,article{justify-content:space-between}h2,h3,p{margin:0}h2{font-size:22px;font-weight:550;letter-spacing:-.7px}h3{font-size:16px;margin:18px 0 8px}p,small{color:#b6c1ca;font-size:13px;display:block}nav,section{margin:16px 0}article{padding:14px 0;border-top:1px solid #ffffff17}article div{flex:1 1 230px;min-width:0}b{font-weight:550}strong{font-size:19px;font-weight:550;display:block}
 button,input,select{font:inherit;font-size:13px;max-width:100%;border:1px solid #ffffff20;background:#25292e;color:inherit;padding:9px 12px;border-radius:11px;min-height:39px}button{cursor:pointer}button:hover,button:focus-visible{border-color:#a9a3ff}button[aria-pressed=true],.go{background:var(--rw-gradient);color:#131225}section div{flex:1 1 142px;background:#ffffff09;padding:14px;border-radius:14px;min-width:0}label{display:grid;gap:5px;flex:1 1 150px}form{align-items:end;margin:12px 0}em[role]{display:block;margin-bottom:6px}em{color:#c7c4ff;font-style:normal;font-size:13px}input,select{width:100%;min-width:0;color-scheme:dark}
 @media(max-width:520px){nav button{flex:auto;padding:8px}article div{flex-basis:100%}section div{flex-basis:42%}strong{font-size:16px}h2{font-size:19px}}
 </style>`;
 const tabs=['Modo Foco','Recuperar','Funil','Equipe','Mercado'];
 let tab=0,page=0,query='',owner='',items=[],markets=[],edit=null;
 const btn=(a,t,i='',cls='')=>`<button type="button" class="${cls}" data-do="${a}" data-i="${i}">${esc(t)}</button>`;
 const stat=(t,v)=>'<div><small>'+esc(t)+'</small><strong>'+esc(v)+'</strong></div>';
 const won=l=>crmStage(l)==='Venda concluída',lost=l=>crmStage(l)==='Perdido';
 const active=l=>!won(l)&&!lost(l)&&l.consent!=='no';
 const value=rows=>money(rows.reduce((sum,l)=>sum+Math.round((pipelineValue(l)??0)*100),0)/100);
 const rate=(w,n)=>n?(100*w/n).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%':'—';
 function groups(rows,key){
  const map=new Map();
  for(const l of rows){const k=key(l);if(!map.has(k))map.set(k,[]);map.get(k).push(l)}
  return [...map].sort((a,b)=>b[1].length-a[1].length);
 }
 function info(l,now){
  const due=Date.parse(l.crmFollowup?l.crmFollowup+'T'+(l.crmFollowupTime||'00:00'):'');
  const last=Date.parse(l.crmLastInteraction||'');
  const age=Number.isFinite(last)?Math.floor((now-last)/86400000):null;
  const stage=crmStage(l),proposal=stage==='Proposta enviada',deal=proposal||stage==='Em negociação';
  const overdue=due<=now,stale=active(l)&&!(due>now)&&(overdue||age>=7||(!l.crmFollowup&&deal&&age===null));
  const reason=overdue?'Retorno pendente · '+crmReturn(l):due>now?'Agendado · '+crmReturn(l):age>=7?age+' dias sem interação registrada':deal?'Sem retorno agendado':crmDeskHeat(l)==='Alta'?'Interesse alto':stage;
  const next=!consent(l)?'Verifique a autorização de contato.':proposal?'Confirme se a proposta foi avaliada.':deal?'Revise as condições e combine o próximo passo.':l.crmLastInteraction?'Revise a última conversa e combine o retorno.':'Prepare a primeira abordagem.';
  return {l,reason,next,stale,due,rank:overdue?0:due>now?6:proposal?1:deal?2:stale?3:l.rayusHeat==='Quente'?4:5};
 }
 function list(rows,draw){
  page=Math.max(0,Math.min(page,Math.ceil(rows.length/12)-1));
  return rows.length?rows.slice(page*12,page*12+12).map((x,i)=>draw(x,page*12+i)).join('')+
   (rows.length>12?'<nav>'+(page?btn('prev','Anterior'):'')+' '+(page+1)+' / '+Math.ceil(rows.length/12)+(rows.length>12*(page+1)?btn('next','Próxima'):'')+'</nav>':''):'<p>Nenhum registro nesta seleção.</p>';
 }
 const seller=l=>String(l.crmSeller||'').trim();
 function draw(msg=''){
  const rows=state.leads.filter(l=>l&&l.id),now=Date.now(),all=rows.map(l=>info(l,now));
  const open=all.filter(x=>active(x.l)),recover=open.filter(x=>x.stale),wins=rows.filter(won),loss=rows.filter(lost);
  const month=crmDeskToday().slice(0,7);
  const sellers=groups(rows,seller),options=sellers.filter(([s])=>s).map(([s])=>'<option value="'+esc(s)+'">'+esc(s)+'</option>').join('');
  let html='';
  if(edit){
   const l=edit;
   html=btn('back','Voltar')+'<h3>'+esc(l.name)+'</h3><p>'+esc(crmStage(l))+' · '+esc(crmReturn(l))+'</p>'+
    '<form id="seller"><label>Responsável no CRM<input required maxlength="70" name="seller" list="names" value="'+esc(seller(l))+'"></label><datalist id="names">'+options+'</datalist><button class="go">Salvar responsável</button>'+ (seller(l)?btn('clear','Desvincular'):'')+'</form><p>A atribuição organiza os indicadores desta conta. Para transferir o contato, use Minha equipe.</p>';
   if(active(l)){
    const c=l.crmSequence,live=c&&l.crmFollowup===c.date&&l.crmFollowupTime===c.time;
    html+='<h3>Cadência de retornos</h3>';
    if(live)html+='<p>Etapa '+c.step+' de '+c.total+' · intervalo de '+c.days+' dia(s). Registre a interação para avançar.</p><nav>'+btn('done',c.step===c.total?'Registrar e concluir':'Registrar e agendar próxima','','go')+btn('stop','Cancelar cadência')+'</nav>';
    else html+='<p>O próximo retorno entra na agenda. Cada interação confirmada libera o seguinte. Nenhuma mensagem é enviada.</p><form id="sequence"><label>Primeiro dia<input name="date" type="date" required min="'+crmDeskToday()+'" value="'+esc(l.crmFollowup>=crmDeskToday()?l.crmFollowup:crmDeskToday())+'"></label><label>Horário<input name="time" type="time" required value="'+esc(l.crmFollowupTime||'10:00')+'"></label><label>Intervalo em dias<input required name="days" type="number" min="1" max="90" value="3"></label><label>Retornos<input required name="total" type="number" min="1" max="12" value="3"></label><button class="go">'+(l.crmFollowup?'Substituir retorno':'Agendar')+'</button></form>';
   }
  }else if(tab===2){
   const stages=groups(rows,crmStage),bottleneck=groups(recover.map(x=>x.l),crmStage)[0];
   html='<section>'+stat('Em aberto',rows.length-wins.length-loss.length)+stat('Vendas',wins.length)+stat('Perdas',loss.length)+stat('Vendas / encerrados',rate(wins.length,wins.length+loss.length))+'</section><p>'+(bottleneck?'Etapa com mais pendências · '+esc(bottleneck[0])+' · '+bottleneck[1].length:'Sem retornos em risco.')+'</p><h3>Distribuição atual</h3>'+
    stages.map(([s,g])=>'<article><div>'+esc(s)+' · '+g.length+'<small>'+rate(g.length,rows.length)+' da carteira · '+g.filter(l=>pipelineValue(l)===null).length+' sem valor</small></div>'+value(g)+'</article>').join('')+
    '<h3>Motivos de perda</h3>'+list(groups(loss,l=>l.crmLossReason||'Não informado'),([s,g])=>'<article><div>'+esc(s)+'</div>'+g.length+' · '+rate(g.length,loss.length)+'</article>');
  }else if(tab===4){
   markets=groups(rows.filter(l=>normText(l.niche)&&normText(l.city)),l=>JSON.stringify([normText(l.niche),normText(l.city)])).map(([,g])=>({l:g[0],g,w:g.filter(won)})).sort((a,b)=>b.w.length-a.w.length||b.w.length/b.g.length-a.w.length/a.g.length);
   html='<h3>Nicho e cidade por vendas fechadas</h3><p>Conversão sobre todos os contatos de cada grupo. '+(rows.length-markets.reduce((s,m)=>s+m.g.length,0))+' sem nicho ou cidade. Confira o tamanho da amostra.</p>'+list(markets,({l,g,w},i)=>'<article><div><b>'+esc(l.niche)+' · '+esc(l.city)+'</b><small>'+w.length+(w.length===1?' venda em ':' vendas em ')+g.length+' contatos · '+rate(w.length,g.length)+' · '+value(w)+'</small></div>'+(w.length?btn('similar','Buscar semelhantes',i):'')+'</article>');
  }else{
   if(tab===3){
    html='<h3>Desempenho por responsável</h3><p>Somente contatos desta conta. Selecione um vendedor para ver a carteira e alterar atribuições.</p>'+sellers.map(([s,g],i)=>{const w=g.filter(won),monthly=w.filter(l=>{const d=new Date(l.crmWonAt);return d.getFullYear()===+month.slice(0,4)&&d.getMonth()+1===+month.slice(5)}),goal=state.crmSellerGoals?.[JSON.stringify([month,s])];
     return '<article><div><b>'+esc(s||'Sem responsável')+'</b><small>'+g.length+' contatos · '+w.length+(w.length===1?' venda · ':' vendas · ')+rate(w.length,g.length)+' · '+value(w)+'</small><small>Mês atual · '+monthly.length+' de '+(goal||'—')+' vendas</small></div>'+btn('filter','Ver carteira',i)+'</article>'}).join('');
   }else html='<section>'+stat('Ativos',open.length)+stat('Retornos vencidos',open.filter(x=>x.rank===0).length)+stat('Para revisar',recover.length)+stat('Propostas a revisar',value(recover.filter(x=>crmStage(x.l)==='Proposta enviada').map(x=>x.l)))+'</section><p>'+(tab?'Retornos vencidos, sete dias sem interação ou negociações sem data de interação nem retorno. Agendamentos futuros ficam de fora.':'Primeiro os retornos vencidos, depois propostas e negociações. Horários futuros ficam na agenda até o vencimento.')+'</p>';
   if(tab===3&&owner.length>1){
    const key=JSON.stringify([month,owner.slice(1)]);
    html+='<form id="goal"><label>Meta mensal de vendas · '+esc(owner.slice(1))+'<input name="goal" type="number" min="1" max="1000000" placeholder="Sem meta" value="'+esc(state.crmSellerGoals?.[key]||'')+'"></label><button>Salvar meta</button></form><small>Contam as vendas com data de conclusão neste mês. Deixe vazio para remover a meta.</small>';
   }
   items=(tab===3?all:tab?recover:open.filter(x=>x.rank!==6)).filter(({l})=>(!owner||seller(l)===owner.slice(1))&&pipelineMatches(l,query)).sort((a,b)=>a.rank-b.rank||a.due-b.due||Number(consent(b.l))-Number(consent(a.l))||(pipelineValue(b.l)||0)-(pipelineValue(a.l)||0));
   html+='<form id="search"><label>Filtrar contatos<input name="q" value="'+esc(query)+'" placeholder="Nome, nicho ou cidade"></label><button>Filtrar</button>'+((owner||query)?btn('reset','Limpar filtros'):'')+'</form><small>'+items.length+' contatos'+(owner?' · '+esc(owner.slice(1)||'Sem responsável'):'')+'</small>'+
    list(items,({l,reason,next},i)=>'<article><div><b>'+esc(l.name||'Contato')+'</b><small>'+esc([crmStage(l),seller(l),pipelineValue(l)!==null?money(pipelineValue(l)):''].filter(Boolean).join(' · '))+'</small>'+(active(l)?'<em>'+esc(reason)+'</em><p>'+esc(next)+'</p>':'')+'</div>'+btn('edit',active(l)?'Cadência e responsável':'Responsável',i)+btn('open','Abrir',i,'go')+'</article>');
  }
  root.innerHTML=css+'<main><header><h2>Inteligência comercial</h2>'+btn('close','Fechar')+'</header><nav>'+tabs.map((t,i)=>'<button data-do="tab" data-i="'+i+'" aria-pressed="'+(i===tab)+'">'+t+'</button>').join('')+'</nav><em role="status">'+esc(msg)+'</em>'+html+'</main>';
 }
 function reset(){owner=query='';page=0;edit=null}
 function commit(patch,msg){
  if(!state.leads.includes(edit)){reset();draw('Contato atualizado. Abra novamente.');return}
  if(crmCommit(edit,patch,msg))draw(msg);else draw('Não foi possível salvar.');
 }
 function schedule(c,done=false){
  const date=c?.date||'',time=c?.time||'';
  commit({crmSequence:c,crmFollowup:date,crmFollowupTime:time,crmReturnDismissed:!c,crmTaskKind:c?'clock':'',...(done?{crmLastInteraction:new Date().toISOString()}:{})},(done?'Interação registrada. ':'')+(c?'Retorno '+c.step+'/'+c.total+' em '+crmDay(date)+' às '+time:done?'Cadência concluída.':'Cadência cancelada.'));
 }
 root.addEventListener('submit',e=>{
  e.preventDefault();
  const f=e.target,v=Object.fromEntries(new FormData(f));
  if(f.id==='search'){query=v.q.trim();page=0;draw();return}
  if(f.id==='goal'&&owner.length>1){
   const key=JSON.stringify([crmDeskToday().slice(0,7),owner.slice(1)]),prev=state.crmSellerGoals;
   state.crmSellerGoals={...prev};
   if(v.goal)state.crmSellerGoals[key]=Number(v.goal);else delete state.crmSellerGoals[key];
   if(!save()){state.crmSellerGoals=prev;draw('Não foi possível salvar.');return}
   draw('Meta atualizada.');return;
  }
  if(f.id==='seller'){if(v.seller.trim())commit({crmSeller:v.seller.trim()},'Responsável atualizado.');return}
  if(!active(edit))return;
  if(!(Date.parse(v.date+'T'+v.time)>Date.now())){root.querySelector('em').textContent='Escolha um horário futuro.';return}
  if(edit.crmFollowup&&!confirm('Substituir o retorno já agendado?'))return;
  schedule({...v,total:+v.total,days:+v.days,step:1});
 });
 root.addEventListener('click',e=>{
  const b=e.target.closest('[data-do]');if(!b)return;
  const i=+b.dataset.i;
  switch(b.dataset.do){
   case 'close':box.close();return;
   case 'tab':reset();tab=i;break;
   case 'prev':page--;break;
   case 'next':page++;break;
   case 'reset':reset();break;
   case 'filter':owner=':'+groups(state.leads.filter(l=>l&&l.id),seller)[i][0];page=0;query='';break;
   case 'edit':edit=items[i].l;break;
   case 'back':edit=null;break;
   case 'open':{const id=items[i].l.id;box.close();openCrmContact(id,'crm');return}
   case 'clear':commit({crmSeller:''},'Responsável removido.');return;
   case 'stop':if(confirm('Cancelar a sequência e remover o próximo retorno?'))schedule(null);return;
   case 'done':{
    if(!active(edit)||!confirm('Confirmar que a interação ocorreu?'))return;
    const c=edit.crmSequence,d=new Date();d.setDate(d.getDate()+c.days);
    const date=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
    schedule(c.step<c.total?{...c,date,step:c.step+1}:null,true);return;
   }
   case 'similar':{
    const {niche,city}=markets[i].l;box.close();location.hash='#search';render();
    const f=document.getElementById('searchForm');if(!f){notify('Abra a busca para continuar.');return}
    f.elements.niche.value=niche;f.elements.city.value=city;f.elements.radius.value='20';rayusSyncNational(f);switchSearchOnEdit();f.elements.niche.focus();notify('Confira o raio e inicie a busca.');return;
   }
  }
  draw();
 });
 box.addEventListener('close',()=>{reset();items=[];markets=[];root.replaceChildren()});
 function mount(){
  const bar=view.querySelector('.crm-desk .cd-header-actions');
  if(!bar){if(box.open)box.close();return}
  if(bar.querySelector('[data-focus-hub]'))return;
  const b=document.createElement('button');b.type='button';b.className='cd-chip';b.dataset.focusHub='';b.textContent='Modo Foco';
  b.onclick=()=>{tab=0;reset();draw();box.showModal()};
  bar.prepend(b);
 }
 new MutationObserver(mount).observe(view,{childList:true});mount();
})();
