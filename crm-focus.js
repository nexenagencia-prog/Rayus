'use strict';
(()=>{
 const view=document.getElementById('view');
 if(!view)return;
 const box=document.createElement('dialog');
 box.setAttribute('aria-label','Inteligência comercial');
 box.style.cssText='padding:0;border:1px solid #ffffff20;border-radius:25px;box-shadow:0 30px 110px #0008;background:#15151b;color:#fafafa;width:min(1060px,95vw);max-width:96vw;max-height:92dvh;margin:auto;overflow:hidden';
 const host=document.createElement('div');box.append(host);const root=host.attachShadow({mode:'open'});
 document.body.append(box);
 const css=`<style>
 *{box-sizing:border-box} main{font:14px/1.48 system-ui;color:#f7f8fb;background:radial-gradient(ellipse at top right,#302951,transparent 44%),#17191c;max-height:90dvh;overflow:auto;padding:clamp(14px,3vw,28px);overflow-wrap:anywhere}
 header,nav,article,section,form{display:flex;flex-wrap:wrap;align-items:center;gap:8px}header,article{justify-content:space-between}h2,h3,p{margin:0}h2{font-size:22px;font-weight:550;letter-spacing:-.7px}h3{font-size:16px;margin:18px 0 8px}p,small{color:#b6c1ca;font-size:13px;display:block}nav,section{margin:16px 0}article{padding:14px 0;border-top:1px solid #ffffff17}article div{flex:1 1 230px;min-width:0}b{font-weight:550}strong{font-size:19px;font-weight:550;display:block}
 button,input,select{font:inherit;font-size:13px;max-width:100%;border:1px solid #ffffff20;background:#25292e;color:inherit;padding:9px 12px;border-radius:11px;min-height:39px}button{cursor:pointer}button:hover,button:focus-visible{border-color:#a9a3ff}button[aria-pressed=true],.go{background:var(--rw-gradient);color:#131225}section div{flex:1 1 142px;background:#ffffff09;padding:14px;border-radius:14px;min-width:0}label{display:grid;gap:5px;flex:1 1 150px}form{align-items:end;margin:12px 0}em[role]{display:block;margin-bottom:6px}em{color:#c7c4ff;font-style:normal;font-size:13px}input,select{width:100%;min-width:0;color-scheme:dark}
 @media(max-width:520px){nav button{flex:auto;padding:8px}article div{flex-basis:100%}section div{flex-basis:42%}strong{font-size:16px}h2{font-size:19px}}
main{--shine:linear-gradient(108deg,#83b6ff,#a997ff 58%,#e0e3ff);background:radial-gradient(ellipse at 100% 0%,#41367565,transparent 52%),#121317;font-family:Manrope,system-ui,sans-serif;padding:clamp(14px,2.4vw,28px);scrollbar-width:thin;scrollbar-color:#47465a transparent}
header{margin-bottom:20px}h2{font-size:clamp(19px,2.3vw,26px);font-weight:450;letter-spacing:-.05em}
.layout{display:grid;grid-template-columns:164px minmax(0,1fr);gap:24px;align-items:start}
.rail{display:grid;gap:5px;margin:0;position:sticky;top:0}
.rail button{background:none;border-color:transparent;display:flex;gap:11px;align-items:center;color:#b8bdcb;text-align:left;min-height:44px;border-radius:14px}
.rail button[aria-pressed=true]{background:#08090d;border-color:#ffffff19;color:#a5acff}
.rail button[aria-pressed=true] span,.number{background:var(--shine);background-clip:text;color:transparent;font-weight:600}
.rail svg{width:18px;height:18px;flex:none}
button,input,select{background:#ffffff09;border-color:#ffffff17;border-radius:13px;transition:background-color .18s}select option{background:#191a21}
button:hover,.rail button:hover{background-color:#ffffff10}button:focus-visible,input:focus-visible,summary:focus-visible{outline:2px solid #b3acff}
.go{background:var(--shine);font-weight:550;color:#101022}
button[data-do=close]{border-radius:50%;width:38px;min-height:38px;font-size:22px;line-height:1;padding:0}
article,section div,.filters{padding:15px;border:1px solid #ffffff12;background:linear-gradient(120deg,#ffffff0b,#ffffff05);border-radius:18px;margin:7px 0}
article:hover{border-color:#a6a0ff46}article b{font-weight:500;font-size:15px}article small{margin-top:3px}
.filters{margin:0 0 18px;padding:18px;background:linear-gradient(118deg,#6389d215,#b392ff10);border-color:#a6baff25}
.filters h3{margin:0;font-size:19px;font-weight:500;letter-spacing:-.04em}
.filters label{color:#c8ccda;font-size:12px}.filters input{background:#0f111880;color:white;font-size:14px}
.filters input,.filters .go{height:43px}
.filters nav{margin:0;gap:6px}.filters nav button,.routine button{font-size:12px;min-height:34px;padding:6px 10px}
.filters nav button:first-child{margin-right:auto}
.routine{margin:14px 0 0;padding:12px 0 0;border:0;border-radius:0;border-top:1px solid #ffffff17;background:none}
.routine b{font-size:13px}.routine small{font-size:12px}
.results{display:flex;gap:12px;justify-content:space-between;align-items:baseline;flex-wrap:wrap;margin:16px 0 8px}
.results h3{margin:0;font-size:17px;font-weight:450}.number{font-size:26px;letter-spacing:-.05em;margin-right:4px}
details{font-size:12px;color:#bcc3d8}summary{cursor:pointer;color:#b9c4ff}details[open]{flex:1 0 100%}
.match{display:grid;grid-template-columns:minmax(0,1fr) 92px auto;gap:18px}
.score{font-size:13px;color:#d8dbff;font-variant-numeric:tabular-nums}.score i{display:block;height:4px;border-radius:8px;background:#ffffff18;margin-top:5px;overflow:hidden}.score i:after{content:"";display:block;background:var(--shine);width:var(--points);height:100%;border-radius:inherit}
@media(max-width:780px){.layout{display:block}.rail{grid-template-columns:repeat(3,1fr);position:static;margin:0 0 14px;gap:3px}.rail button{justify-content:center;font-size:12px;min-height:36px;padding:6px 2px;gap:5px}.rail svg{width:15px;height:15px}header{margin-bottom:12px}.filters{padding:13px}.match{grid-template-columns:1fr auto;gap:8px}.match div{grid-column:1/-1}.score{max-width:100px}.filters nav button{flex:auto}.filters input{font-size:16px}#criteria label{flex-basis:100%}#criteria .go{width:100%}}
@media(max-width:365px){.rail svg{display:none}} </style>`;
 const icons=['M3 9V4h5M16 4h5v5M21 15v5h-5M8 20H3v-5M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0','M3 5v6h6M3 11a9 9 0 1 1 2 7M12 7v5l3 2','M3 4h18l-7 9v6l-4 2v-8Z','M15 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M3 20a8 6 0 0 1 16 0M18 5q5 3 0 6M20 15l2 4','M3 20V4M3 20h18M7 15l5-6 3 3 6-7M16 5h5v5','M21 12a9 9 0 1 1-9-9M17 12a5 5 0 1 1-5-5M12 12l8-8'];
 const icon=i=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[i]+'"/></svg>';
 const tabs=['Modo Foco','Recuperar','Funil','Equipe','Mercado','Radar'];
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
 // Local radar. Keep only the filter and review dates, never contact data.
 let targets=[],profile=null,detail=null,watch=null;
 const key=()=> 'rayus:radar:v1:'+window.RAYUS_USER.id;
 function readWatch(){
  try{const w=JSON.parse(localStorage.getItem(key()));return w&&[1,7].includes(w.days)&&typeof w.niche==='string'&&typeof w.city==='string'&&Number.isFinite(w.next)?w:null}catch{return null}
 }
 function writeWatch(w){
  try{if(w)localStorage.setItem(key(),JSON.stringify(w));else localStorage.removeItem(key());watch=w;return true}
  catch{draw('O navegador não permitiu salvar a rotina.');return false}
 }
 const dueNow=w=>w&&Date.now()>=w.next;
 const clean=v=>normText(String(v||'')).trim();
 const words=v=>new Set(clean(v).split(/[^a-z0-9]+/).filter(x=>x.length>2&&!['das','dos','com','para','ltda'].includes(x)).map(x=>x.replace(/s$/,'')));
 function score(x,q,p){
  const reasons=[],tokens=words([x.activity,x.niche].join(' ')),wanted=[...words(p.niche)];
  let total=0;
  function add(n,s){total+=n;reasons.push(s+' +'+n)}
  const hits=wanted.filter(w=>tokens.has(w)).length;
  if(hits)add(Math.round(50*hits/wanted.length),'Atividade');
  else if(clean(q.niche)===clean(p.niche))add(25,'Busca do segmento');
  const city=clean(x.city),where=clean(p.city);
  if(city&&[city,clean(x.city+' '+(x.uf||'')),clean(x.city+', '+(x.uf||'')),clean(x.city+' - '+(x.uf||''))].includes(where))add(30,'Cidade');
  else if(where&&where===clean(q.city))add(15,'Região pesquisada');
  if(phones(x).length)add(10,'Telefone');
  if(prospectEmail(x))add(10,'E-mail');
  return {total,reasons}
 }
 function candidates(p){
  const unique=new Map();
  return withProspectLookup(()=>{
   for(const q of state.searches){
    const cache=liveResults.get(q.id)||state.prospectCache[q.id];
    for(const x of cache?.results||[]){
     if(!x||x.demoMasked||x.consent==='no'||savedProspect(x)||stage(x)!=='Novo')continue;
     const id=String(x.cnpj||'').replace(/\D/g,'')||clean(x.name||x.legalName)+'|'+clean(x.city);
     if(id==='|'||unique.has(id))continue;
     const rank=score(x,q,p);
     if(!rank.reasons.some(s=>s.startsWith('Atividade')||s.startsWith('Busca')))continue;
     unique.set(id,{x,q,...rank});
    }
   }
   return [...unique.values()].sort((a,b)=>b.total-a.total)
  })
 }
 function searchAgain(p){
  if(pendingSearch){draw('Aguarde a busca atual terminar.');return}
  box.close();location.hash='#search';render();
  const f=document.getElementById('searchForm');if(!f)return;
  const {niche,city,radius,limit}=f.elements;
  delete niche.dataset.submittedNiche;niche.value=p.niche;city.value=p.city;
  radius.value=p.radius||'20';if(!radius.value)radius.value='20';
  if(p.limit&&[...limit.options].some(o=>o.value===String(p.limit)))limit.value=p.limit;
  rayusSyncNational(f);switchSearchOnEdit();notify('Confira os filtros antes de buscar.');f.scrollIntoView({block:'center'});
 }
 function radar(){
  const p=profile||watch||state.searches.find(q=>q.id===selectedSearch)||state.searches[0]||{};
  if(detail){
   const {x,q,reasons,total}=detail;
   const facts=[['Razão social',x.legalName],['CNPJ',x.cnpj],['Atividade',x.activity],['CNAE',x.cnae],['Porte',x.size],['Localização',[x.address,x.city,x.uf].filter(Boolean).join(' · ')],['Telefone',phones(x).join(', ')],['E-mail',prospectEmail(x)],['Site',x.website],['Origem',[q.niche,q.city].join(' · ')]];
   return btn('returnRadar','← Radar')+'<h3>'+esc(x.name||x.legalName)+'</h3><em>Rayus Score · '+total+'/100</em><p>'+esc(reasons.join(' · '))+'</p>'+
    facts.filter(([,v])=>v).map(([k,v])=>'<article><small>'+k+'</small><div>'+esc(String(v))+'</div></article>').join('')+
    '<h3>Pergunta para qualificar</h3><p>'+esc('Como vocês em '+(x.city||'sua região')+' resolvem hoje a questão de '+(state.prospectGuide?.offerTerm||'escolher fornecedores para '+p.niche)+'?')+'</p><nav>'+btn('add','Adicionar à lista','','go')+btn('like','Ver semelhantes')+'</nav>';
  }
  let html='<div class="filters"><h3>Radar de oportunidades</h3>';
  let routine='';
  if(watch)routine='<article class="routine"><div><b>'+esc(watch.niche+' · '+watch.city)+'</b><small>'+(watch.days===1?'Diária':'Semanal')+' · '+(Number(watch.count)||0)+' na última revisão · '+(dueNow(watch)?'Revisão pendente':'Próxima revisão em '+new Date(watch.next).toLocaleDateString('pt-BR'))+'</small></div>'+btn('review','Revisar agora')+btn('stopWatch','Desativar')+'</article>';
  html+='<form id="criteria"><label>Atividade<input name="niche" required maxlength="160" value="'+esc(p.niche||'')+'"></label><label>Cidade ou região<input name="city" required maxlength="140" value="'+esc(p.city||'')+'"></label><button class="go">Analisar</button></form>';
  if(!p.niche||!p.city)return html+routine+'</div><p>Informe seu perfil de cliente ou abra uma busca.</p>';
  profile=p;targets=candidates(p);
  return html+'<nav>'+btn('repeat','Preparar nova busca')+btn('daily','Revisão diária')+btn('weekly','Semanal')+'</nav>'+routine+'</div>'+
   '<div class="results"><h3><span class="number">'+targets.length+'</span>'+(targets.length===1?' oportunidade':' oportunidades')+'</h3><details><summary>Como funciona o Rayus Score?</summary>O radar compara buscas salvas neste aparelho e exclui duplicatas e contatos identificados no CRM. O score mede compatibilidade, sem prever vendas. Atividade vale até 50 pontos, localização até 30 e canais de contato até 20. A revisão usa a base local enquanto a Rayus está aberta. Só “Buscar agora” usa sua cota. Uma rotina por conta neste navegador.</details></div>'+
   (targets.length?list(targets,({x,total},i)=>'<article class="match"><div><b>'+esc(x.name||x.legalName||'Empresa')+'</b><small>'+esc([x.activity,x.city,x.uf].filter(Boolean).join(' · '))+'</small></div><em class="score">'+total+'/100<i style="--points:'+total+'%"></i></em>'+btn('inspect','Ver ficha',i)+'</article>'):'<p>Nenhuma empresa nova neste segmento. Prepare uma nova busca ou ajuste a atividade.</p>');
 }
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
  }else if(tab===5){html=radar()}else if(tab===2){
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
   html+='<form id="search"><label>Filtrar contatos<input name="q" value="'+esc(query)+'" placeholder="Nome, nicho ou cidade"></label><button>Filtrar</button>'+((owner||query)?btn('reset','Limpar filtros'):'')+'</form><small>'+items.length+(items.length===1?' contato':' contatos')+(owner?' · '+esc(owner.slice(1)||'Sem responsável'):'')+'</small>'+
    list(items,({l,reason,next},i)=>'<article><div><b>'+esc(l.name||'Contato')+'</b><small>'+esc([crmStage(l),seller(l),pipelineValue(l)!==null?money(pipelineValue(l)):''].filter(Boolean).join(' · '))+'</small>'+(active(l)?'<em>'+esc(reason)+'</em><p>'+esc(next)+'</p>':'')+'</div>'+(l.niche&&l.city?btn('findLike','Semelhantes',i):'')+(tab===1&&consent(l)?btn('draft','Preparar retorno',i):'')+btn('edit',active(l)?'Cadência e responsável':'Responsável',i)+btn('open','Abrir',i,'go')+'</article>');
  }
  root.innerHTML=css+'<main><header><h2>Inteligência comercial</h2><button type="button" data-do="close" aria-label="Fechar">×</button></header><div class="layout"><nav class="rail" aria-label="Inteligência comercial">'+tabs.map((t,i)=>'<button data-do="tab" data-i="'+i+'" aria-pressed="'+(i===tab)+'">'+icon(i)+'<span>'+t+'</span></button>').join('')+'</nav><div><em role="status">'+esc(msg)+'</em>'+html+'</div></div></main>';
 }
 function reset(){profile=detail=null;targets=[];owner=query='';page=0;edit=null}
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
  if(f.id==='criteria'){
   if(!v.niche.trim()||!v.city.trim())return;
   profile={niche:v.niche.trim(),city:v.city.trim()};page=0;draw();return;
  }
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
   case 'draft':{
    const l=items[i].l;
    if(!active(l)||!consent(l))return;
    const article=b.closest('article');
    let draft=article.querySelector('textarea');
    if(!draft){draft=document.createElement('textarea');draft.setAttribute('aria-label','Rascunho de retorno');draft.style.cssText='width:100%;min-height:110px;background:#ffffff0a;color:inherit;font:inherit;padding:10px;border:1px solid #ffffff30;border-radius:12px';draft.value=crmSuggestedMessage(l,[]);article.append(draft)}
    draft.focus();draft.select();return;
   }
   case 'findLike':{
    const l=items[i].l;reset();profile={niche:l.niche,city:l.city};tab=5;break;
   }
   case 'inspect':detail=targets[i];break;
   case 'returnRadar':detail=null;break;
   case 'like':profile={niche:detail.x.activity||profile.niche,city:detail.x.city||profile.city};page=0;detail=null;break;
   case 'add':{const x=detail.x;box.close();saveProspect(x);return}
   case 'repeat':searchAgain(profile);return;
   case 'review':profile=watch;page=0;
    if(!writeWatch({...watch,next:Date.now()+watch.days*86400000,count:candidates(watch).length}))return;
    break;
   case 'stopWatch':if(!writeWatch(null))return;break;
   case 'daily':case 'weekly':{
    const days=b.dataset.do==='daily'?1:7;
    const {niche,city,radius,limit}=profile;
    if(watch&&!confirm('Substituir a rotina atual por esta revisão?'))return;
    if(!writeWatch({niche,city,radius,limit,days,next:Date.now()+days*86400000,count:targets.length}))return;
    draw('Rotina salva neste navegador.');return;
   }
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
 function checkRoutine(){
  if(!window.RAYUS_USER?.id||window.RayusDemo||!['start','pro','business','owner'].includes(window.RAYUS_PLAN?.id)||document.hidden||typeof state==='undefined'||!state?.searches)return;
  watch=readWatch();
  if(dueNow(watch)&&!pendingSearch){
   const count=candidates(watch).length;
   try{watch={...watch,count,next:Date.now()+watch.days*86400000};localStorage.setItem(key(),JSON.stringify(watch))}
   catch{return}
   notify('Radar · '+count+(count===1?' oportunidade em ':' oportunidades em ')+watch.niche+'. Abra o Radar para revisar.');
  }
 }
 function mount(){
  const bar=view.querySelector('.crm-desk .cd-header-actions');
  if(!bar){if(box.open)box.close();return}
  const actions=view.querySelector('#rxDesk .cd-header .rxBar')||bar;
  if(['start','pro','business','owner'].includes(window.RAYUS_PLAN?.id)&&!window.RayusDemo&&!actions.querySelector('[data-radar]')){
   const launch=document.createElement('button');
   launch.type='button';launch.dataset.radar='';launch.textContent='Radar de oportunidades';
   launch.setAttribute('aria-haspopup','dialog');
   launch.onclick=()=>{reset();tab=5;watch=readWatch();draw();box.showModal()};
   actions.prepend(launch);
  }
  if(bar.querySelector('[data-focus-hub]'))return;
  const b=document.createElement('button');b.type='button';b.className='cd-chip';b.dataset.focusHub='';b.textContent='Modo Foco';
  b.onclick=()=>{watch=readWatch();tab=0;reset();draw();box.showModal()};
  bar.prepend(b);
 }
 let checked=false;
 function refresh(){
  mount();
  if(!checked&&window.RAYUS_USER?.id&&typeof state!=='undefined'&&state){checked=true;setTimeout(checkRoutine,1200)}
 }
 document.addEventListener('visibilitychange',checkRoutine);
 setInterval(checkRoutine,300000);
 new MutationObserver(refresh).observe(view,{childList:true});refresh();
})();
