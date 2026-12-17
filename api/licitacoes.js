const {protect:securityProtect}=require('../lib/rayus-security');
const ROOT='https://pncp.gov.br';
const UFS='AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
const str=v=>typeof v==='string'?v:'';
const number=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))&&Number(v)>0?Number(v):null;
function urlId(x){const id=str(x.numero_controle_pncp||x.numeroControlePNCP||x.id);const m=id.match(/^(\d{14})-1-(\d+)\/(\d{4})$/);if(m)return [m[1],m[3],String(Number(m[2]))];const p=str(x.item_url).match(/(?:editais|compras)\/(\d{14})\/(\d{4})\/(\d+)/);if(p)return p.slice(1);const c=String(x.orgao_cnpj||x.orgaoEntidade?.cnpj||'').replace(/\D/g,''),y=String(x.ano||x.anoCompra||''),s=String(x.sequencial||x.sequencialCompra||'');return /^\d{14}$/.test(c)&&/^\d{4}$/.test(y)&&/^\d+$/.test(s)?[c,y,s]:null;}
function norm(x){const id=urlId(x);if(!id)return null;return {id:id.join('/'),title:str(x.title||x.titulo||x.numeroCompra),object:str(x.description||x.objetoCompra||x.objeto||x.title),org:str(x.orgao_nome||x.orgaoEntidadeRazaoSocial||x.orgaoEntidade?.razaoSocial||x.orgaoEntidade?.razaosocial),city:str(x.municipio_nome||x.unidadeOrgaoMunicipioNome||x.unidadeOrgao?.municipioNome),uf:str(x.uf||x.unidadeOrgaoUfSigla||x.unidadeOrgao?.ufSigla),modality:str(x.modalidade_licitacao_nome||x.modalidadeNome||x.modalidade_nome),value:(x.orcamentoSigiloso||Number(x.orcamentoSigilosoCodigo)===1)?null:number(x.valorTotalEstimado??x.valor_total_estimado??x.valor_global),deadline:str(x.data_fim_recebimento_propostas||x.dataEncerramentoProposta||x.dataEncerramentoPropostaPncp||x.data_fim_vigencia||x.data_fim),opening:str(x.data_inicio_recebimento_propostas||x.dataAberturaProposta||x.dataAberturaPropostaPncp||x.data_inicio_vigencia),status:str(x.situacaoCompraNome||x.situacaoCompraNomePncp||x.situacao_nome),source:str(x.linkSistemaOrigem||x.link_sistema_origem),info:str(x.informacaoComplementar),url:ROOT+'/app/editais/'+id.join('/')};}
const fold=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const stamp=v=>{if(!v)return NaN;let s=String(v).replace(' ','T');if(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(s))s+='-03:00';return Date.parse(s);};
const date=(offset=0)=>{const d=new Date();d.setUTCDate(d.getUTCDate()+offset);return d.toISOString().slice(0,10);};
async function get(url,timeout=12000){const r=await fetch(url,{headers:{accept:'application/json'},signal:AbortSignal.timeout(timeout)});if(r.status===204)return null;if(!r.ok)throw Error('HTTP '+r.status);return r.json();}
const cache=new Map(),companyCache=new Map();
const cnaeTerms=[
[/^7420004/,['filmagem','produção de vídeo']],
[/^7420/,['fotografia','serviços fotográficos']],
[/^(7311|7312|7319)/,['marketing','publicidade','gestão de redes sociais']],
[/^7410/,['design gráfico']],
[/^6201502/,['criação de sites','web design']],
[/^6204/,['consultoria em tecnologia da informação']],
[/^(6201|6202|6203)/,['desenvolvimento de software']],
[/^6209/,['suporte técnico em informática']],
[/^6311/,['hospedagem de dados']],
[/^6319/,['portais de internet']],
[/^(8599|8593|8592)/,['palestras','treinamento','capacitação']],
[/^8230/,['organização de eventos']],
[/^(5911|5912)/,['produção de vídeo']],
[/^5811/,['edição de livros']],
[/^6920/,['serviços contábeis']],
[/^6911/,['serviços jurídicos']],
[/^7111/,['arquitetura']],
[/^7112/,['engenharia']],
[/^(8121|8122|8129)/,['limpeza']],
[/^8130/,['jardinagem']],
[/^(5611|5620)/,['alimentação','refeições']],
[/^(4120|4211|4212|4213|4221|4222|4299)/,['construção']],
[/^7020/,['consultoria em gestão empresarial']]
];
function activityTerms(code,description){const mapped=cnaeTerms.find(([rx])=>rx.test(code));if(mapped)return mapped[1];const clean=description.replace(/\b(?:atividades? de|serviços? de|não especificad[oa]s? anteriormente|exceto.*$)\b/gi,' ').replace(/\s+/g,' ').replace(/^[\s,;]+|[\s,;]+$/g,'').trim();return [clean||description].filter(x=>x.length>2).map(x=>x.slice(0,100));}
function validCnpj(s){if(!/^\d{14}$/.test(s)||/^(\d)\1{13}$/.test(s))return false;const digit=(v,w)=>{const r=v.split('').reduce((a,n,i)=>a+Number(n)*w[i],0)%11;return r<2?0:11-r;};return digit(s.slice(0,12),[5,4,3,2,9,8,7,6,5,4,3,2])===Number(s[12])&&digit(s.slice(0,13),[6,5,4,3,2,9,8,7,6,5,4,3,2])===Number(s[13]);}
function companyProfile(x,cnpj,source){
 const e=x?.estabelecimento;
 const returned=String(e?.cnpj||x?.cnpj||'').replace(/\D/g,'');
 if(returned&&returned!==cnpj)throw Error('CNPJ divergente');
 const normalize=(code,description,primary)=>({code:String(code||'').replace(/\D/g,'').padStart(7,'0'),description:str(description).trim(),primary});
 const raw=e?[normalize(e.atividade_principal?.id,e.atividade_principal?.descricao,true),...(Array.isArray(e.atividades_secundarias)?e.atividades_secundarias.map(a=>normalize(a.id,a.descricao,false)):[])]:[normalize(x?.cnae_fiscal,x?.cnae_fiscal_descricao,true),...(Array.isArray(x?.cnaes_secundarios)?x.cnaes_secundarios.map(a=>normalize(a.codigo,a.descricao,false)):[])];
 const activities=[...new Map(raw.filter(a=>/^\d{7}$/.test(a.code)&&a.code!=='0000000'&&a.description).map(a=>[a.code,a])).values()].map(a=>({...a,terms:activityTerms(a.code,a.description)}));
 if(!activities.some(a=>a.primary))throw Error('CNAE principal não encontrado');
 const terms=[];for(let n=0;n<Math.max(...activities.map(a=>a.terms.length));n++)for(const a of activities)if(a.terms[n]&&!terms.includes(a.terms[n]))terms.push(a.terms[n]);
 if(!terms.length)throw Error('Nenhum termo de atividade');
 return {name:str(x.razao_social||e?.nome_fantasia||x.nome_fantasia)||'Empresa consultada',activities,terms,registrySource:source};
}
async function getCompany(cnpj){
 const hit=companyCache.get(cnpj);if(hit&&Date.now()-hit.time<600000)return hit.data;
 const providers=[['BrasilAPI','https://brasilapi.com.br/api/cnpj/v1/'],['CNPJ.ws','https://publica.cnpj.ws/cnpj/'],['openCNPJ','https://api.opencnpj.com.br/cnpj/']];
 const lookup=async ([name,url])=>companyProfile(await get(url+cnpj,5500),cnpj,name);
 let data;try{data=await lookup(providers[0]);}catch(first){try{data=await Promise.any(providers.slice(1).map(lookup));}catch(second){console.warn('Licitações cadastro: fontes indisponíveis ou sem CNAEs válidos');throw Error('Cadastro indisponível');}}
 if(companyCache.size>=100)companyCache.delete(companyCache.keys().next().value);companyCache.set(cnpj,{time:Date.now(),data});return data;
}



// Relevance measures the object of procurement, not incidental use or buyer name.
const profiles=[
 {query:/^(?:palestras?|palestrantes?|servicos? de palestras?|contratacao de palestrantes?)$/,aliases:['palestrante','ministrar palestra','realização de palestras','conferencista'],label:'Palestras',direct:/\b(?:palestrantes?|conferencistas?|ministr(?:ar|acao|ante|antes)\s+(?:de\s+)?palestras?|proferir\s+palestras?)\b|\b(?:realizacao|execucao|prestacao|oferta|apresentacao|contratacao|servicos?|promocao)\s+(?:(?:de|das|dos|uma|um|especializados?|educativas?|motivacionais?|e)\s+){0,5}palestras?\b|^palestras?\b/,target:/\bpalestras?\b/,reject:/\b(?:aquisicao|fornecimento|locacao|compra|confeccao|construcao|reforma|instalacao|manutencao|equipamentos?|embarcacao|balsa|alimentacao|refeicoes|coffee break|buffet|restaurante|sonorizacao|estrutura|mobiliario|material(?:is)?|espaco fisico|transporte|hospedagem)\b/},
 {query:/^(?:fotografia|fotografos?|servicos? fotograficos?|fotografo)$/,aliases:['serviços fotográficos','fotógrafo','cobertura fotográfica'],label:'Fotografia',direct:/\b(?:fotografos?|fotografias?|fotografic[oa]s?)\b/,target:/\b(?:fotografos?|fotografias?|fotografic[oa]s?)\b/,reject:/\b(?:aquisicao|fornecimento|compra|locacao|manutencao|equipamentos?|cameras?|impressoras?|material(?:is)?)\b/},
 {query:/^(?:criacao de sites?|desenvolvimento de sites?|web design|webdesign|sites?|website)$/,aliases:['desenvolvimento de site','portal institucional','criação de website'],label:'Criação de sites',direct:/\b(?:criacao|desenvolvimento|implantacao|construcao|reformulacao|manutencao)\b.{0,100}\b(?:sites?|websites?|portais?|portal)\b/,target:/\b(?:sites?|websites?|portais?|portal)\b/,reject:/\b(?:aquisicao|fornecimento|compra|equipamentos?)\b/},
 {query:/^(?:marketing|publicidade|marketing digital)$/,aliases:['serviços de publicidade','marketing digital','comunicação publicitária'],label:'Marketing',direct:/\b(?:marketing|publicidade|publicitari[oa]s?|comunicacao publicitaria)\b/,target:/\b(?:marketing|publicidade|publicitari[oa]s?)\b/,reject:/\b(?:aquisicao|fornecimento|compra|equipamentos?|material(?:is)?)\b/}
];
const ignore=/^(?:de|da|do|das|dos|para|em|e|a|o|um|uma|servico|servicos|contratacao|empresa)$/;
const variants=t=>[t,...(t.endsWith('s')&&t.length>4?[t.slice(0,-1)]:[t+'s'])];
const words=s=>new Set(s.match(/[a-z0-9]+/g)||[]);
function relevance(item,tokens,profile){if(!tokens.length)return 100;
 const object=fold(item.object).replace(/^\s*\[[^\]]+\]\s*/,'').replace(/^\s*(?:pregao|edital|aviso de contratacao direta)[^.:]{0,80}[.:]\s*/,'').trim();
 const primary=object.split(/\b(?:visando|destinad[oa]s?|com a finalidade|a fim de|com o objetivo|para atender|para suprir|para apoio|em apoio|a serem utilizad[oa]s?|para utilizacao|para realizacao de eventos|tais como|incluindo|como por exemplo)\b/)[0];
 if(profile){
   const hit=profile.direct.exec(primary);
   const rejected=profile.reject.exec(primary);
   if(hit&&(!rejected||rejected.index>hit.index))return 100;
   // A mixed object explicitly contracting the requested service can still qualify,
   // but equipment or facilities merely used for that service cannot.
   if(rejected)return 0;
   if(profile.direct.test(object.slice(0,280))&&profile.target.test(primary))return 85;
   return 0;
 }
 const terms=tokens.filter(t=>!ignore.test(t));const use=terms.length?terms:tokens;
 const pw=words(primary),ow=words(object);
 if(use.every(t=>variants(t).some(v=>pw.has(v))))return 90;
 // Exact generic terms later in a long description are not sufficient.
 if(use.every(t=>variants(t).some(v=>ow.has(v)))&&object.length<220)return 65;
 return 0;
}
function matching(item,tokens,uf,min,max,profile){return item&&(!uf||item.uf===uf)&&(!item.status||!/(suspens|revog|anulad|cancel|homolog|encerr)/.test(fold(item.status)))&&Number.isFinite(stamp(item.deadline))&&stamp(item.deadline)>Date.now()&&(!item.opening||!Number.isFinite(stamp(item.opening))||stamp(item.opening)<=Date.now())&&(!min||item.value!=null&&item.value>=min)&&(!max||item.value!=null&&item.value<=max)&&relevance(item,tokens,profile)>0;}
module.exports=async(req,res)=>{if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'Método não permitido.'});}const q=req.query||{};const securityUser=await require('../lib/rayus-auth').requireUser(req,res);if(!securityUser)return;if(!await securityProtect(req,res,'tenders',{user:securityUser.id}))return;
try{if(q.id){const id=String(q.id);if(!/^\d{14}\/\d{4}\/\d{1,10}$/.test(id))return res.status(400).json({error:'Edital inválido.'});const [c,y,s]=id.split('/');const x=await get(ROOT+'/api/pncp/v1/orgaos/'+c+'/compras/'+y+'/'+s);if(!x)return res.status(404).json({error:'Edital não encontrado.'});const item=norm({...x,orgao_cnpj:c,ano:y,sequencial:s});if(!item)throw Error('Formato inválido');return res.json({item});}
const page=Math.max(1,Math.min(500,parseInt(q.page,10)||1)),uf=UFS.includes(String(q.uf||'').toUpperCase())?String(q.uf).toUpperCase():'',mode=/^(?:[1-9]|1[0-3])$/.test(String(q.mode||''))?String(q.mode):'',term=String(q.q||'').trim().slice(0,160),tokens=fold(term).split(/\s+/).filter(Boolean),min=Math.max(0,Number(q.min)||0),max=Math.max(0,Number(q.max)||0);
const city=String(q.city||'').trim().slice(0,100),cityCode=/^\d{7}$/.test(String(q.cityCode||''))?String(q.cityCode):'',digits=term.replace(/\D/g,''),looksCnpj=/^[\d.\s\/-]+$/.test(term)&&term.length>0;let company=null,searchTerms=[term],sourcePage=page;if(looksCnpj){if(!validCnpj(digits))return res.status(400).json({error:'Informe um CNPJ numérico válido com 14 dígitos.'});try{company=await getCompany(digits);}catch(e){return res.status(503).json({error:'Não foi possível consultar os CNAEs deste CNPJ agora. Confira o número ou pesquise pela atividade.'});}const groups=Math.max(1,Math.ceil(company.terms.length/12)),group=(page-1)%groups;searchTerms=company.terms.slice(group*12,group*12+12);sourcePage=Math.floor((page-1)/groups)+1;company={...company,queriedTerms:searchTerms,limited:groups>1,allTerms:company.terms.length};}
const key=JSON.stringify([page,uf,mode,term,min,max,city,cityCode]);const previous=cache.get(key);if(previous&&Date.now()-previous.time<90000)return res.json(previous.data);
const profile=profiles.find(p=>p.query.test(fold(term)));const criteria=(company?company.terms:searchTerms).map(word=>({word,tokens:fold(word).split(/\s+/).filter(Boolean),profile:profiles.find(p=>p.query.test(fold(word)))}));const matched=x=>criteria.filter(c=>matching(x,c.tokens,uf,min,max,c.profile));const valid=x=>!!x&&(!city||fold(x.city).trim()===fold(city).trim())&&matched(x).length>0;
const p=new URLSearchParams({tipos_documento:'edital',status:'recebendo_proposta',pagina:String(sourcePage),tam_pagina:'50',ordenacao:'-data'});if(!company&&term)p.set('q',term);if(uf)p.set('ufs',uf);if(mode)p.set('modalidades',mode);
async function search(){const queries=company?searchTerms:[...new Set([term,...(profile?.aliases||[])])];const done=await Promise.allSettled(queries.map(async word=>{const params=new URLSearchParams(p);if(word)params.set('q',word);else params.delete('q');const x=await get(ROOT+'/api/search/?'+params,10000);const rows=x===null?[]:x.items??x.data??x.resultados;if(!Array.isArray(rows))throw Error('Formato de busca');const normalized=rows.map(norm).filter(Boolean);if(rows.length&&!normalized.length)throw Error('Identificadores ausentes');return {rows,items:normalized.filter(valid),next:rows.length===50||Number(x?.total??x?.total_registros??x?.totalRegistros)>sourcePage*50};}));const ok=done.filter(x=>x.status==='fulfilled').map(x=>x.value);if(!ok.length)throw Error('Busca PNCP indisponível');return {items:ok.flatMap(x=>x.items),hasNext:ok.some(x=>x.next)||ok.length<queries.length,source:'PNCP',partial:true,scanned:ok.reduce((n,x)=>n+x.rows.length,0)};}
async function proposal(){const start=(sourcePage-1)*3+1;const params=new URLSearchParams({dataFinal:date(90).replace(/-/g,''),tamanhoPagina:'50'});if(uf)params.set('uf',uf);if(cityCode)params.set('codigoMunicipioIbge',cityCode);if(mode)params.set('codigoModalidadeContratacao',mode);const jobs=[start,start+1,start+2].map(async n=>{const p=new URLSearchParams(params);p.set('pagina',String(n));const x=await get(ROOT+'/api/consulta/v1/contratacoes/proposta?'+p,10000);if(x&&!Array.isArray(x.data))throw Error('Formato de propostas');return {rows:x?.data||[],next:Number(x?.totalPaginas||0)>start+2};});const done=await Promise.allSettled(jobs);const ok=done.filter(x=>x.status==='fulfilled').map(x=>x.value);if(!ok.length)throw Error('PNCP propostas indisponível');const rows=ok.flatMap(x=>x.rows);return {items:rows.map(norm).filter(valid),hasNext:ok.some(x=>x.next)||ok.length<jobs.length,source:'PNCP — propostas',partial:true,scanned:rows.length};}
async function compras(){const map={'3':[20],'4':[3,4,33,44],'5':[3,4,33,44],'6':[5],'7':[5],'8':[6],'9':[7],'12':[12]};const modes=mode?map[mode]||[]:[5,6,3,33,12,20];if(!modes.length)throw Error('Modalidade não coberta pela fonte alternativa');const jobs=modes.map(async m=>{const p=new URLSearchParams({pagina:String(sourcePage),tamanhoPagina:'100',dataPublicacaoPncpInicial:date(-60),dataPublicacaoPncpFinal:date(),codigoModalidade:String(m),contratacaoExcluida:'false'});if(uf)p.set('unidadeOrgaoUfSigla',uf);if(!company&&term)p.set('objetoCompra',term);const x=await get('https://dadosabertos.compras.gov.br/modulo-contratacoes/1_consultarContratacoes_PNCP_14133?'+p,10000);if(x&&!Array.isArray(x.resultado))throw Error('Formato Compras.gov.br');return {rows:x?.resultado||[],next:Number(x?.totalPaginas||0)>sourcePage};});const done=await Promise.allSettled(jobs);const ok=done.filter(x=>x.status==='fulfilled').map(x=>x.value);if(!ok.length)throw Error('Compras.gov.br indisponível');const rows=ok.flatMap(x=>x.rows).filter(x=>Number(x.contratacaoExcluida||0)===0&&(!mode||String(x.modalidadeIdPncp)===mode));return {items:rows.map(norm).filter(valid),hasNext:ok.some(x=>x.next),source:'Compras.gov.br',partial:true,scanned:rows.length,alternative:true};}
const attempts=await Promise.allSettled([search(),proposal(),compras()]);const results=attempts.filter(x=>x.status==='fulfilled').map(x=>x.value);attempts.forEach((x,i)=>{if(x.status==='rejected')console.warn('Licitações fonte '+i+': '+x.reason?.message);});if(!results.length){if(previous)return res.json({...previous.data,items:previous.data.items.filter(valid),stale:true});return res.status(503).json({error:'As fontes de editais não responderam. Tente novamente em instantes.',company});}
const items=[...new Map(results.flatMap(r=>r.items.map(x=>[x.id,{...x,dataSource:r.source}])).reverse()).values()].map(x=>({...x,relevance:Math.max(0,...matched(x).map(c=>relevance(x,c.tokens,c.profile))),matchLabel:[...new Set(matched(x).map(c=>c.profile?.label||c.word).filter(Boolean))].join(' / '),matchedActivities:company?company.activities.filter(a=>a.terms.some(term=>matched(x).some(c=>c.word===term))).map(a=>({code:a.code,description:a.description,primary:a.primary})):[]})).sort((a,b)=>b.relevance-a.relevance||stamp(a.deadline)-stamp(b.deadline));const data={items,total:items.length,page,hasNext:page<500&&(results.some(x=>x.hasNext)||!!company?.limited),company,partial:true,source:results.map(x=>x.source).join(' + '),alternative:results.some(x=>x.alternative),scanned:results.reduce((a,x)=>a+x.scanned,0),checkedAt:new Date().toISOString(),unmapped:0};if(cache.size>=100)cache.delete(cache.keys().next().value);cache.set(key,{time:Date.now(),data});res.setHeader('Cache-Control','private, no-store');return res.json(data);
}catch(e){console.warn('Licitações:',e.message);return res.status(502).json({error:'Consulta temporariamente indisponível.'});}};
