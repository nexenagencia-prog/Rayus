const {protect:securityProtect}=require('../lib/rayus-security');
'use strict';
const osmIndex=require('../lib/osm-prospect');
const prospectJobs=require('../lib/prospect-jobs');
const nicheCatalog=require('../lib/niche-catalog');
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const aliases={'xis':'5611203','xis / lancheria':'5611203','lancheria':'5611203','hamburgueria':'5611203','hamburguerias':'5611203','delivery':'5620104','delivery de comida':'5620104','marmitas':'5620104','marmitaria':'5620104','pizzaria':'5611201','confeitaria':'4721102','designer':'7410299','corretor':'6821801','corretor de imoveis':'6821801','nutricionista':'8650002','fonoaudiologo':'8650006','terapeuta ocupacional':'8650005','veterinario':'7500100','engenheiro':'7112000','eletricista':'4321500','encanador':'4322301','personal trainer':'9313100','designer grafico':'7410299','programador':'6201501','consultor empresarial':'7020400','mecanico':'4520001','professor particular':'8599699','contador':'6920601','farmaceutico':'4771701','jardineiro':'8130300','tatuador':'9609206','chaveiro':'9529102','marceneiro':'3101200','acai':'5611203','acaiteria':'5611203','acaiterias':'5611203','loja de acai':'5611203','lojas de acai':'5611203','sorveteria':'5611203','lanchonete':'5611203','estetica':'9602502','fotografia':'7420001','agencia de viagens':'7911200','pousada':'5510801','aluguel de carros':'7711000','buffet / eventos':'5620102','ar-condicionado':'4322302','restaurantes':'5611201','imobiliarias':'6821801','contabilidade':'6920601','academias':'9313100','clinicas medicas':'8630503'};
const clean=s=>norm(s).replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ');
const iceCreamNiche=n=>/^(?:(?:sorvet\w*|gelat(?:o|os|eria|erias)|ice cream(?: shop| parlor)?|milkshakes?)(?: (?:gourmet|artesanal|artesanais|premium|especial|especiais))?)$/.test(clean(n));
const iceCreamEvidence=x=>/\b(?:sorvet\w*|gelat(?:o|os|eria|erias)|ice cream|milkshakes?)\b/.test(clean([x.name,x.legalName,x.activity,x.website].filter(Boolean).join(' ')));
const generalServices=n=>/^(?:(?:empresa[s]?|prestador(?:a|es|as)?|prestacao|terceirizacao|auxiliar(?:es)?) de )?(?:servicos? gera(?:l|is)|limpeza e conservacao|apoio predial|facilities|facility management)$/.test(clean(n));
const graphicServices=n=>/^(?:(?:empresa[s]?|servicos?) (?:de )?)?(?:graficas?|graficas? rapidas?|graficas? digitais?|grafico[s]?|industria grafica|impressao grafica|impressao digital|impressao offset|impressao comercial|servicos graficos)$/.test(clean(n));
const salesRepresentative=x=>/\b(?:representante[s]? (?:comercial|comerciais)|representacao comercial|sales representative|commercial agent)\b/.test(clean([x.activity,x.name,x.legalName].filter(Boolean).join(' ')));
const salesPerson=n=>/^(?:vendedor(?:a|es|as)?)(?: autonom[oa]s?)?$/.test(clean(n));
const serviceCodes=n=>generalServices(n)?['8111700','8121400','8129000']:graphicServices(n)?['1813001','1813099','1811302','1822901']:(nicheCatalog.match(n)?.codes||[]);
function resolveAlias(niche){const t=clean(niche).replace(/\b(?:film\s*maker|filme\s*maker|video\s*maker|video\s*grafo|film\s*making)\b/g,'filmmaker');const compact=t.replace(/ /g,'');if(/^[0-9]{7}$/.test(compact))return compact;const precise=nicheCatalog.match(t);if(precise)return precise.codes[0]||null;const direct=Object.entries(aliases).find(([k])=>clean(k)===t);if(direct)return direct[1];if(/^(alfaiatarias?|alfaiates?|tailors?|tailoring|costura sob medida)$/.test(t))return '1412602';if(/^(representante comercial|representantes comerciais|agente comercial|agentes comerciais)$/.test(t))return '4619200';if(salesPerson(t))return null;if(serviceCodes(t).length)return serviceCodes(t)[0];if(/^(sdr|closers?|sales closer|sales development representative|pre vendas|promotores? de vendas|promocao de vendas)$/.test(t))return '7319002';if(iceCreamNiche(t))return '5611203';if(/\b(cirurgiao plastico|cirurgioes plasticos|cirurgia plastica|abdominoplastia)\b/.test(t))return '8630503';if(/\b(ortoped\w*|traumatolog\w*|cardiolog\w*|dermatolog\w*|neurolog\w*|ginecolog\w*|pediatr\w*|urolog\w*|psiquiatr\w*|oftalmolog\w*|endocrinolog\w*|medic\w*)\b/.test(t))return '8630503';if(/\b(lash\s*designer|extensionista\s*de\s*cilios|extensao\s*de\s*cilios|cilios|ciliar)\b/.test(t))return '9602502';
if(/\b(designer\s*de\s*sobrancelhas?|design\s*de\s*sobrancelhas?|sobrancelhas?|brow\s*designer|micropigmenta\w*)\b/.test(t))return '9602502';
if(/\b(nail\s*designer|nail\s*artist|nails?|unhas?|manicure|pedicure|alongamento\s*de\s*unhas?)\b/.test(t))return '9602501';
if(/\b(massoterap\w*|massag\w*|massoterapia|massagista|drenagem\s*linfatica)\b/.test(t))return '9602502';
if(/\b(optica|otica|oculista|oculos|lentes\s*de\s*grau)\b/.test(t))return '4774100';
if(/\b(nutricion\w*|nutrolog\w*)\b/.test(t))return '8650002';
if(/\b(podolog\w*|podologia)\b/.test(t))return '8690904';
if(/\b(tatuag\w*|tatuador\w*|piercing|body\s*piercer)\b/.test(t))return '9609206';
if(/\b(esteticista|estetica\s*facial|estetica\s*corporal|limpeza\s*(?:de\s*)?pele|depilador\w*|depilacao)\b/.test(t))return '9602502';
if(/\b(dentist\w*|odontolog\w*)\b/.test(t))return '8630504';if(/\b(advogad\w*|advocacia)\b/.test(t))return '6911701';if(/\b(arquiteto\w*|arquitetura)\b/.test(t))return '7111100';if(/\b(fisioterap\w*)\b/.test(t))return '8650004';if(/\b(psicolog\w*)\b/.test(t))return '8650003';if(/\b(editor(?:a|es|as)? de videos?|edicao de videos?|pos producao de videos?)\b/.test(t))return '5912099';if(/\b(filmmaker\w*|videomaker\w*|videograf\w*|filmagem|filmagens|cinegraf\w*|produtor audiovisual|produtora audiovisual|producao audiovisual|producao de video\w*)\b/.test(t))return '7420004';if(/\b(fotograf\w*)\b/.test(t))return '7420001';if(/\b(lancher\w*|lanchonet\w*|hamburguer\w*|xis)\b/.test(t))return '5611203';if(/\b(delivery|marmit\w*)\b/.test(t))return '5620104';if(/\b(acai\w*)\b/.test(t))return '5611203';if(/\b(estetic\w*|esthet\w*|aesthet\w*|aestetic\w*)\b/.test(t))return '9602502';if(/\b(salao de beleza|saloes de beleza|cabeleireir\w*|barbearia\w*|manicure\w*)\b/.test(t))return '9602501';return null;}

// Buyer intent: these professions are prospecting potential buyers, not peers.
const eventBuyer=n=>/^(?:(?:contratantes? de )?(?:palestrantes?|palestras?|cerimonial(?:istas?)?|mestres? de cerimonias?|speakers?))(?: (?:corporativ[ao]s?|profissionais?))?$/.test(clean(n));
const eventCodes=['8230001','8230002','8599604','9411100','5620102','5510801'];
const eventTerms='organizacao de eventos;organizadora de eventos;agencia de eventos;eventos corporativos;event planner;event planning;event management;event venue;event space;event centre;event center;convention center;convention centre;conference center;conference centre;centro de convencoes;centro de eventos;congressos;feiras;buffet;treinamento empresarial;associacao comercial;wedding venue;espaco de eventos;casamentos;formaturas';
const eventDirectory=[["CI9 Eventos","São Paulo","SP","https://ci9eventos.com.br/contato","11956194369","contato@ci9eventos.com.br",true,"Agência de eventos corporativos"],["Bizz Eventos e Palestras","São Paulo","SP","https://bizzeventosepalestras.com.br/","","",false,"Agência de eventos, palestras e mestres de cerimônias"],["Tuna Eventos","São Paulo","SP","https://tunaevents.live/","","contato@tunaevents.com.br",false,"Congressos e eventos corporativos"],["JDE Organização de Eventos","São Paulo","SP","https://www.jdeeventos.com.br/Contato.aspx","","contato@jdeeventos.com.br",false,"Organização de congressos e eventos"],["Interface Eventos","São Paulo","SP","https://interfaceeventos.com.br/","","",false,"Agência de eventos corporativos"],["Shimai Eventos","São Paulo","SP","https://shimaieventos.com.br/eventos_corporativo/","","",false,"Convenções e eventos corporativos"],["Grupo EBS","São Paulo","SP","https://www.grupoebs.com.br/","","",false,"Feiras, eventos de negócios e RH"],["All Party Eventos","São Paulo","SP","https://www.allpartyeventos.com.br/assessoria-de-eventos-corporativos.php","","comercial@allpartyeventos.com.br",false,"Assessoria de eventos corporativos"],["ATO3 Eventos","São Paulo","SP","https://ato3.com.br/","","",false,"Congressos e eventos corporativos"],["BCD Meetings & Events","São Paulo","SP","https://bcdme.com/pt-br/contato/","","",false,"Eventos corporativos"],["OPUS Viagens e Eventos","São Paulo","SP","https://www.opusviagens.com.br/eventos-corporativos/","","",false,"Congressos e convenções"],["Supply Eventos","São Paulo","SP","https://www.supplyeventos.com.br/contato","11983396540","supplyeventos@uol.com.br",false,"Equipes para eventos e cerimonial"],["Trópico Eventos","Curitiba","PR","https://www.tropicoeventos.com/","41985322202","contato@tropicoeventos.com",true,"Agência de eventos corporativos"],["Onix Eventos","Curitiba","PR","https://onixeventos.com.br/","","",false,"Congressos e convenções"],["FM Agência","Curitiba","PR","https://fmagencia.com.br/","","",false,"Congressos e seminários"],["Eloar Eventos","Florianópolis","SC","https://www.eloareventos.com.br/","48991021184","contato@eloareventos.com.br",true,"Congressos científicos e eventos corporativos"],["Ziliotto Eventos","Florianópolis","SC","https://www.ziliottoeventos.com.br/","","contato@ziliottoeventos.com.br",false,"Convenções e congressos"],["Celebrare Con te","Porto Alegre","RS","https://www.celebrareconte.com.br/","","contato@celebrareconte.com.br",false,"Organização de eventos corporativos"],["Márcia Rech Eventos","Porto Alegre","RS","https://marciarech.com.br/","","",false,"Congressos e mestres de cerimônias"],["Tribeca Eventos","Porto Alegre","RS","https://www.tribecaeventos.com.br/contato","","diretoria@tribecaeventos.com.br",false,"Congressos e feiras"],["Envolve","Goiânia","GO","https://www.envolve.com.br/","62999807469","contato@envolve.com.br",true,"Eventos corporativos"],["Elo Eventos","Goiânia","GO","https://eloeventos.com/contato/","","",false,"Organização de eventos"]];
function knownEventBuyers(all,nearby,requestedState,origin){
 const towns=new Map(nearby.map(t=>[ufCodes[t.codigo_uf]+':'+clean(t.nome),t]));
 return eventDirectory.flatMap(([name,city,uf,website,phone,email,wa,activity])=>{
 const town=towns.get(uf+':'+clean(city));if(!town)return [];
 const number=phone?'55'+phone:'';
 return [{id:'event-buyer:'+uf+':'+clean(name).replace(/ /g,'-'),name,city,uf,activity,phone:number,phones:number?[number]:[],email,website,sourceUrl:website,source:'Site comercial público',status:'Potencial contratante — contratação não confirmada',whatsapp:wa?'divulgado':'não verificado',whatsappNumbers:wa?[number]:[],...(requestedState?{}:{distanceKm:Math.round(distance(origin,town)*10)/10})}];
 });
}

function registeredEmail(value){const s=typeof value==='string'?value.trim():'';return s.length<=254&&/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(s)?s:'';}
function contactNumbers(value){const values=Array.isArray(value)?value:[value],out=[];for(const v of values){let raw=typeof v==='object'&&v!==null?String(v.ddd||'')+' '+String(v.numero||v.telefone||v.number||''):String(v||'');const link=raw.match(/(?:https?:\/\/)?(?:wa\.me\/|(?:api|web)\.whatsapp\.com\/send\?[^\s#]*?phone=)(\+?\d{10,13})(?!\d)/i);const matches=link?[link[1]]:raw.match(/(?:\+?55[\s.-]*)?\(?[1-9]\d\)?[\s.-]*[2-9]\d{3,4}[\s.-]*\d{4}(?!\d)/g)||[];for(let p of matches){p=p.replace(/\D/g,'');if(p.length===10||p.length===11)p='55'+p;if(/^55[1-9]\d(?:[2-5]\d{7}|9\d{8})$/.test(p))out.push(p)}}return [...new Set(out)]}
// Explicit WhatsApp destinations in authorized business feed fields only.
function explicitWhatsAppLinks(values){
 const out=new Set();
 for(const raw of values.flat().slice(0,40)){
  if(typeof raw!=='string'||raw.length>2000)continue;
  const u=raw.trim().replace(/&amp;/gi,'&');
  let n=(u.match(/^https?:\/\/(?:www\.)?wa\.me\/(\+?\d{10,13})\/?(?:[?#][^\s]*)?$/i)||[])[1];
  if(!n){
   const q=u.match(/^https?:\/\/(?:(?:api|web|www)\.)?whatsapp\.com\/send\/?\?([^#\s]*)(?:#[^\s]*)?$/i);
   if(q){const phones=q[1].split('&').filter(v=>v.split('=')[0]==='phone');if(phones.length===1){try{n=decodeURIComponent(phones[0].slice(6))}catch{}}}
  }
  if(!/^\+?\d{10,13}$/.test(n||''))continue;
  n=n.replace(/\D/g,'');if(n.length===10||n.length===11)n='55'+n;
  if(/^55[1-9]\d(?:[2-5]\d{7}|9\d{8})$/.test(n))out.add(n);
 }return [...out];
}
function directoryWhatsApp(x){
 const fields=[x.website,x.bookingUrl,x.booking_url,x.appointmentUrl,x.appointment_url,x.reservationUrl,x.reservation_url,x.contactUrl,x.contact_url,x.whatsappUrl,x.whatsapp_url,x.whatsapp,x.agendamento,x.agendamento_url,...(Array.isArray(x.bookingLinks)?x.bookingLinks.map(v=>typeof v==='string'?v:v?.url):[]),...(Array.isArray(x.contactLinks)?x.contactLinks.map(v=>typeof v==='string'?v:v?.url):[])];
 return [...new Set([...contactNumbers(Array.isArray(x.whatsappNumbers)?x.whatsappNumbers:[]),...explicitWhatsAppLinks(fields)])];
}
function registryPhones(x){return contactNumbers([x.telefone,x.celular,x.telefone_celular,x.telefone_comercial,x.whatsapp,x.contato_telefone,...(Array.isArray(x.telefones)?x.telefones:[]),...((Array.isArray(x.contatos)?x.contatos:[]).map(v=>typeof v==='object'?(v.telefone||v.celular||v.numero||''):v)),x.telefone_1,x.telefone_2,x.telefone1,x.telefone2,x.ddd_1&&x.telefone1?String(x.ddd_1)+' '+x.telefone1:'',x.ddd_2&&x.telefone2?String(x.ddd_2)+' '+x.telefone2:''])}
function publicWebsite(s){try{const u=new URL(String(s||''));return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:'não verificado'}catch{return 'não verificado'}}
let cities,activities;

let activityRequest;
const supplementNiche=n=>/^(?:(?:lojas?|comercio|revenda|distribuidor(?:a|es|as)?) (?:de )?)?(?:suplementos?(?: aliment(?:ar(?:es)?|ici[oa]s?)| esportiv[oa]s?)?|suplementacao(?: esportiva)?|dietary supplements?|sports supplements?|supplement stores?)$/.test(clean(n));
const supplementTerms=['suplemento','suplementos','suplementos alimentares','suplementos alimenticios','suplementacao','suplementacao esportiva','loja de suplementos','vitamin and supplement store','supplement store','dietary supplements','sports supplements'];
const supplementEvidence=x=>/\b(?:suplement\w*|supplement\w*)\b/.test(clean([x.name,x.legalName,x.activity,x.website].filter(Boolean).join(' ')));
const genericWords=new Set('a o as os de da do das dos e em para por com sem na no nas nos ao aos um uma umas uns empresa empresas comercio venda servico servicos profissional profissionais loja lojas atividade atividades prestacao prestador prestadores'.split(' '));
function wordRoot(w){return w.replace(/(?:oes|aes)$/,'ao').replace(/ais$/,'al').replace(/res$/,'r').replace(/s$/,'');}
function informative(value){return clean(value).split(' ').filter(w=>w.length>=4&&!genericWords.has(w));}
function roots(value){return informative(value).map(wordRoot);}
function rankActivities(niche,rows){
 const query=roots(niche);if(!query.length)return [];
 const term=clean(niche);
 return rows.flatMap(row=>{
   const id=String(row.id||'').replace(/\D/g,'');
   const desc=clean(row.descricao||'');
   if(!/^\d{7}$/.test(id)||!desc)return [];
   const names=roots(desc);
   if(!query.every(q=>names.includes(q)))return [];
   const score=((' '+desc+' ').includes(' '+term+' ')?100:60)+Math.min(20,query.length*5)-Math.min(15,names.length);
   return [{id,description:desc,score}];
 }).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
}
async function officialActivities(){
 if(Array.isArray(activities))return activities;
 if(!activityRequest)activityRequest=get('https://servicodados.ibge.gov.br/api/v2/cnae/subclasses').then(rows=>{if(!Array.isArray(rows))throw Error('Classificação inválida');activities=rows;return rows;}).finally(()=>{activityRequest=null;});
 return activityRequest;
}
function plural(w){if(/ao$/.test(w))return w.slice(0,-2)+'oes';if(/al$/.test(w))return w.slice(0,-2)+'ais';if(/[rz]$/.test(w))return w+'es';if(/s$/.test(w))return w;return w+'s';}
function lexicalTerms(niche){
 const term=clean(niche), base=term.replace(/^(?:(?:empresas?|lojas?|clinicas?|servicos?|profissiona(?:l|is)|prestacao de servicos|prestador(?:a|es|as)?) (?:de |da |do |das |dos )?)/,'').trim();
 const words=base.split(' '), variants=[term,base];
 for(let i=0;i<words.length;i++){
   const w=words[i];if(w.length<4||genericWords.has(w))continue;
   for(const other of [wordRoot(w),plural(w)]){
     if(other===w||other.length<3)continue;
     const v=words.slice();v[i]=other;variants.push(v.join(' '));
   }
 }
 const info=informative(base);
 if(info.length===1)variants.push(info[0],wordRoot(info[0]),plural(info[0]));
 return [...new Set(variants.filter(v=>v.length>=3&&informative(v).length))].slice(0,16);
}
async function classifyNiche(niche){
 if(supplementNiche(niche))return {codes:['4729699'],terms:supplementTerms};
 const exact=serviceCodes(niche),alias=resolveAlias(niche);
 const terms=[...new Set([...(nicheCatalog.terms(niche)||[]),...lexicalTerms(niche)])].slice(0,25);
 if(exact.length||alias)return {codes:[...new Set([...exact,...(alias?[alias]:[])])],terms};
 if(salesPerson(niche))return {codes:[],terms};
 try{
   const matches=rankActivities(niche,await officialActivities());
   // Do not select an arbitrary CNAE when a short term is too ambiguous.
   if(matches.length>0&&matches.length<=4)return {codes:matches.map(x=>x.id),terms};
 }catch{}
 return {codes:[],terms};
}
function internalCnae(req){return /^\d{7}$/.test(String(req.rayusClassifiedCnae||''))?String(req.rayusClassifiedCnae):'';}

async function get(url){const r=await fetch(url,{signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('Fonte de classificação indisponível');return r.json()}
const companySearch=async(req,res)=>{
res.setHeader('Cache-Control','no-store');
if(req.method!=='GET')return res.status(405).json({error:'Método não permitido'});
if(req.query.status==='1')return res.status(200).json({configured:!!process.env.APIPJ_API_KEY,provider:'apipj',scope:'municipio',pageLimit:10});
if(!process.env.APIPJ_API_KEY)return res.status(503).json({error:'A conexão ainda precisa da chave APIPJ_API_KEY na Vercel.'});
const niche=String(req.query.niche||'').trim(),city=String(req.query.city||'').trim(),cursor=String(req.query.cursor||'');
if(!niche||!city||niche.length>100||city.length>100||cursor.length>2000)return res.status(400).json({error:'Informe nicho e cidade válidos.'});
if(req.query.noSite==='yes')return res.status(400).json({error:'A base CNPJ não confirma ausência de site. Desmarque esse filtro.'});
try{
let municipality;
if(req.rayusWorker===true&&/^\d{7}$/.test(req.resolvedMunicipality))municipality=req.resolvedMunicipality;
else if(/^\d{7}$/.test(city))municipality=city;
else{
cities ||= await get('https://servicodados.ibge.gov.br/api/v1/localidades/municipios?view=nivelado');
const found=municipalityMatches(cities.map(x=>({nome:x['municipio-nome'],codigo_ibge:x['municipio-id'],codigo_uf:Number(String(x['municipio-id']).slice(0,2))})),city);
if(found.length!==1)return res.status(400).json({error:found.length?'Município ambíguo: informe cidade, UF.':'Município não encontrado. Informe cidade, UF.'});
municipality=String(found[0].codigo_ibge);
}
if(salesPerson(niche))return res.status(200).json({results:[],total:0,cursor:null,classificationNote:'Vendedor é uma profissão, não um CNAE específico. A consulta usa perfis comerciais identificáveis, sem incluir representantes automaticamente.'});
let cnae=internalCnae(req)||resolveAlias(niche);
if(!cnae){
 const classified=await classifyNiche(niche);cnae=classified.codes[0];
 if(!cnae)return res.status(200).json({results:[],total:0,cursor:null,classificationNote:'Não foi identificada uma classificação específica; a busca por palavra-chave continua nas demais fontes.'});
}
const params=new URLSearchParams({cnae,municipio:municipality,formato:'simplificado',limite:String(Math.min(10,Math.max(1,Number(req.query.limit)||10)))});
if(cursor)params.set('cursor',cursor);
const r=await fetch('https://apipj.com.br/v1/busca?'+params,{headers:{Authorization:'Bearer '+process.env.APIPJ_API_KEY,Accept:'application/json'},signal:AbortSignal.timeout(15000)});
if(!r.ok){if(r.status===429){let data={};try{data=await r.json()}catch{}const code=String(data.code||data.error?.code||data.error||'').toLowerCase();const quota=code.includes('quota_exceeded');const retry=Math.max(1,Math.min(120,Number(r.headers.get('retry-after'))||61));return res.status(429).json({error:quota?'Cota mensal da APIPJ esgotada.':'Limite temporário da APIPJ atingido.',code:quota?'quota_exceeded':'rate_limited',retryAfter:retry})}return res.status(502).json({error:r.status===401||r.status===403?'A chave foi recusada pelo fornecedor. Revise a configuração.':'A fonte de empresas não respondeu com sucesso.'})}
const body=await r.json();if(!Array.isArray(body.resultados))throw Error('Formato inesperado');
const results=body.resultados.map(x=>({cnpj:String(x.cnpj||''),name:String(x.fantasia||x.nome||''),legalName:String(x.nome||''),activity:String(x.atividade_principal?.[0]?.text||''),matchedCnae:cnae,city:String(x.municipio||''),uf:String(x.uf||''),address:[x.logradouro,x.numero,x.bairro].filter(Boolean).join(', '),phone:registryPhones(x).join(' / '),phones:registryPhones(x),email:registeredEmail(x.email),status:String(x.situacao||''),source:'apipj / Receita Federal',website:'não verificado',whatsapp:'não verificado'}));
return res.status(200).json({results,total:body.total??null,cursor:body.proximo_cursor||null,datasetMonth:body.dataset_month||null,scope:'municipio',cnae,classificationNote:/\b(acai|acaiteria|acaiterias)\b/.test(clean(niche))?'A busca utiliza CNAE 5611-2/03 (lanchonetes, casas de sucos e similares), que inclui açaiterias. Nem todo registro é uma açaiteria; confira o nome e a atividade.':null});
}catch(e){return res.status(502).json({error:'Não foi possível consultar as fontes. Tente novamente.'})}
};
/* Optional operator-managed directory: only published professional/business listings.
 * GET ?niche=&city=&limit= returns {results:[{id,name,activity,city,uf,address,phone,website,cnpj?}]}.
 * Do not set to a public community endpoint without permission for application traffic.
 */
async function directorySearch(req,limit){
 const endpoint=process.env.PROSPECT_DIRECTORY_URL;
 if(!endpoint)return null;
 const url=new URL(endpoint);
 if(url.protocol!=='https:')throw Error('Fonte complementar exige HTTPS');
 url.searchParams.set('niche',iceCreamNiche(req.query.niche)?'sorveteria':String(req.query.niche||'').trim());
 url.searchParams.set('city',String(req.query.city||'').trim());
 url.searchParams.set('limit',String(limit));
 const r=await fetch(url,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(9000)});
 if(!r.ok)throw Error('Fonte complementar indisponível');
 const data=await r.json();
 if(!Array.isArray(data.results))throw Error('Formato de diretório inválido');
 return data.results.filter(x=>x&&x.id&&x.name).slice(0,limit).map(x=>{
 const cnpj=String(x.cnpj||'').replace(/\D/g,'');
 return {id:'directory:'+String(x.id).slice(0,180),cnpj:cnpj.length===14?cnpj:'',name:String(x.name),legalName:'',activity:String(x.activity||''),city:String(x.city||''),uf:String(x.uf||''),address:String(x.address||''),phone:contactNumbers([x.phone,...(Array.isArray(x.phones)?x.phones:[])]).join(' / '),phones:contactNumbers([x.phone,...(Array.isArray(x.phones)?x.phones:[])]),whatsappNumbers:directoryWhatsApp(x),email:registeredEmail(x.email),status:'Não verificado',source:'Diretório profissional / comercial público',website:publicWebsite(x.website),whatsapp:directoryWhatsApp(x).length?'divulgado':'não verificado'};
 });
}
async function openRegistrySearch(req,limit){
 const auth=require('../lib/rayus-auth'),headers=prospectJobs.searchHeaders(req,auth);
 if(!headers)return null;
 const niche=String(req.query.niche||'').trim(),city=String(req.query.city||'').trim(),cursor=String(req.query.cursor||'');
 if(cursor&&!cursor.startsWith('rfb:'))return null;
 if(cursor&&!/^rfb:\d{14}$/.test(cursor))throw Error('Cursor de cadastro inválido');
 const all=await geographicCities(),matches=municipalityMatches(all,city);
 if(matches.length!==1)return null;
 const town=matches[0],cnae=internalCnae(req)||resolveAlias(niche)||'';
 const r=await fetch(process.env.RAYUS_AUTH_URL+'/rest/v1/rpc/rayus_cnpj_search',{method:'POST',headers,body:JSON.stringify({p_city:clean(town.nome),p_uf:ufCodes[town.codigo_uf],p_term:clean(niche),p_cnae:cnae,p_after:cursor.slice(4),p_limit:limit+1}),signal:AbortSignal.timeout(7000),cache:'no-store'});
 if(!r.ok)throw Error('Índice de CNPJ indisponível');
 const rows=await r.json();if(!Array.isArray(rows))throw Error('Resposta de cadastro inválida');
 if(!rows.length&&!cursor)return null;
 const page=rows.slice(0,limit);
 return {results:page.map(x=>({cnpj:x.cnpj,name:x.name,legalName:'',activity:'CNAE '+x.cnae,matchedCnae:x.cnae,city:x.city,uf:x.uf,address:x.address,phone:contactNumbers(x.phone).join(' / '),phones:contactNumbers(x.phone),email:registeredEmail(x.email),status:'Ativa no cadastro importado',source:'Dados abertos da Receita Federal',sourceChecked:x.dataset_month,website:'não verificado',whatsapp:'não verificado'})),total:null,cursor:rows.length>limit?'rfb:'+page[page.length-1].cnpj:null,datasetMonth:page[0]?.dataset_month||null,scope:'municipio',classificationNote:'Índice próprio de CNPJ com cobertura parcial; contatos cadastrais não confirmam WhatsApp ativo.'};
}
function key(x){return x.cnpj?String(x.cnpj).replace(/\D/g,''):x.id;}
const unifiedSearch=async(req,res)=>{
 if(req.method!=='GET')return companySearch(req,res);
 if(req.query.status==='1')return res.status(200).json({configured:true,provider:'unified',scope:'raio_municipal',pageLimit:10,directoryConfigured:!!process.env.PROSPECT_DIRECTORY_URL,pilotIndex:false,osmIndexPrepared:true,openRegistryPrepared:true,liveDirectoryConfigured:!!process.env.PROSPECT_DIRECTORY_URL});
 const niche=String(req.query.niche||'').trim(),city=String(req.query.city||'').trim(),cursor=String(req.query.cursor||'');
 if(!niche||!city||niche.length>100||city.length>100||cursor.length>2000||req.query.noSite==='yes')return companySearch(req,res);
 let code=200,body={};const capture={setHeader(){},status(n){code=n;return this},json(b){body=b;return b}};
 const limit=Math.min(50,Math.max(1,Number(req.query.limit)||10));
 let directory=null,failed=false;
 const pilot=[]; // Do not return unverified pilot fixtures as commercial listings.
 const directoryTask=cursor?null:directorySearch(req,limit).catch(()=>{failed=true;return null});
 let local=null;try{local=await openRegistrySearch(req,limit)}catch{failed=true;if(cursor.startsWith('rfb:'))return res.status(502).json({error:'Não foi possível continuar a consulta ao índice de CNPJ.'});}
 if(local){body=local;code=200;if(!body.cursor&&process.env.APIPJ_API_KEY)body={...body,cursor:'apipj:'};}else{const externalCursor=cursor.startsWith('apipj:')?cursor.slice(6):cursor;await companySearch({...req,query:{...req.query,cursor:externalCursor}},capture);if(code===200&&body.cursor)body={...body,cursor:'apipj:'+String(body.cursor)};}
 directory=await directoryTask;
 if(code!==200&&!directory?.length&&!pilot.length){return res.status(code).json({...body,warning:failed?'Fonte complementar indisponível.':undefined});}
 const first=[...pilot,...(directory||[])],byKey=new Map(),results=[];
 for(const x of [...first,...(body.results||[])]){if(!nicheCatalog.relevant(niche,x)||supplementNiche(niche)&&!supplementEvidence(x)||iceCreamNiche(niche)&&!iceCreamEvidence(x)||salesPerson(niche)&&salesRepresentative(x))continue;const k=key(x);if(!k)continue;if(byKey.has(k)){const a=results[byKey.get(k)];const phones=contactNumbers([a.phone,x.phone,...(a.phones||[]),...(x.phones||[])]);results[byKey.get(k)]={...x,...a,phone:phones.join(' / '),phones,whatsappNumbers:contactNumbers([...(a.whatsappNumbers||[]),...(x.whatsappNumbers||[])]),email:a.email||x.email,website:publicWebsite(a.website)!=='não verificado'?a.website:x.website,status:x.status||a.status};continue}byKey.set(k,results.length);results.push(x);}
 // Preserve every fetched company row for the client pagination; do not lose records behind the cursor.
 const notes=[body.classificationNote,resolveAlias(niche)==='7420004'?'A consulta de filmagem cobre festas e eventos (7420004). Para ampliar, busque também produção publicitária (5911102) e produção de vídeos (5911199).':null,resolveAlias(niche)==='8630503'&&/ortoped|traumatolog|cardiolog|dermatolog|neurolog|ginecolog|pediatr|urolog|psiquiatr|oftalmolog|endocrinolog/.test(clean(niche))?'A base CNPJ contém consultórios de várias especialidades; confirme a especialidade de cada resultado.':null,/\b(delivery|marmit\w*)\b/.test(clean(niche))?'A classificação de fornecimento de alimentos para consumo domiciliar não abrange todos os serviços de delivery; confirme a atividade de cada registro.':null,!process.env.PROSPECT_DIRECTORY_URL?'Busca CNPJ disponível nacionalmente; fonte OSM consultada por raio quando houver dados importados.':failed?'A fonte complementar não respondeu.':null,code!==200?'A fonte CNAE não respondeu: '+String(body.error||'erro de consulta'):null].filter(Boolean);
 return res.status(200).json({...body,error:undefined,choices:undefined,results,total:first.length?null:body.total??null,cursor:code===200?body.cursor:null,classificationNote:notes.join(' ')||null});
};

/* Radius is approximate: geographic reference points of municipalities, not individual addresses. */
let geoCities;
const ufCodes={11:'RO',12:'AC',13:'AM',14:'RR',15:'PA',16:'AP',17:'TO',21:'MA',22:'PI',23:'CE',24:'RN',25:'PB',26:'PE',27:'AL',28:'SE',29:'BA',31:'MG',32:'ES',33:'RJ',35:'SP',41:'PR',42:'SC',43:'RS',50:'MS',51:'MT',52:'GO',53:'DF'};
const ufNames={RO:'Rondônia',AC:'Acre',AM:'Amazonas',RR:'Roraima',PA:'Pará',AP:'Amapá',TO:'Tocantins',MA:'Maranhão',PI:'Piauí',CE:'Ceará',RN:'Rio Grande do Norte',PB:'Paraíba',PE:'Pernambuco',AL:'Alagoas',SE:'Sergipe',BA:'Bahia',MG:'Minas Gerais',ES:'Espírito Santo',RJ:'Rio de Janeiro',SP:'São Paulo',PR:'Paraná',SC:'Santa Catarina',RS:'Rio Grande do Sul',MS:'Mato Grosso do Sul',MT:'Mato Grosso',GO:'Goiás',DF:'Distrito Federal'};
function stateCode(value){const t=clean(value).replace(/^estado (?:de |do |da )?/,'');return Object.keys(ufNames).find(uf=>clean(uf)===t||clean(ufNames[uf])===t)||null;}
const regions=new Map([
 ['norte',['AC','AP','AM','PA','RO','RR','TO']],
 ['nordeste',['AL','BA','CE','MA','PB','PE','PI','RN','SE']],
 ['centro oeste',['DF','GO','MT','MS']],
 ['sudeste',['ES','MG','RJ','SP']],
 ['sul',['PR','RS','SC']]
]);
function municipalityMatches(all,value){
 const input=String(value||'').trim();
 if(/^\d{7}$/.test(input))return all.filter(x=>String(x.codigo_ibge)===input);
 let parts=input.replace(/-\s*([a-z]{2})$/i,', $1').split(/[,/]|\s+-\s+/).map(norm).filter(Boolean);
 if(parts.length===1){const m=parts[0].match(/^(.*?)\s+([a-z]{2})$/);if(m&&stateCode(m[2]))parts=[m[1],m[2]];}
 const uf=parts[1]?stateCode(parts[1]):null;
 if(parts[1]&&!uf)return [];
 return all.filter(x=>clean(x.nome)===clean(parts[0])&&(!uf||ufCodes[x.codigo_uf]===uf));
}
const radians=n=>n*Math.PI/180;
function distance(a,b){const dLat=radians(b.latitude-a.latitude),dLon=radians(b.longitude-a.longitude);const v=Math.sin(dLat/2)**2+Math.cos(radians(a.latitude))*Math.cos(radians(b.latitude))*Math.sin(dLon/2)**2;return 6371*2*Math.asin(Math.sqrt(Math.min(1,v)));}
async function geographicCities(){
 if(!geoCities){const raw=await get('https://raw.githubusercontent.com/kelvins/municipios-brasileiros/main/json/municipios.json');if(!Array.isArray(raw)||raw.length<5000)throw Error('Base geográfica indisponível');geoCities=raw.filter(x=>Number.isFinite(x.latitude)&&Number.isFinite(x.longitude)&&x.codigo_ibge);}
 return geoCities;
}
module.exports=async(req,res)=>{
 if(req.query.demo)return require('../lib/rayus-demo')(req,res,searchPage,securityProtect);
 if(req.query.worker==='1')return prospectJobs.worker(req,res,searchPage,securityProtect);
 const securityUser=await require('../lib/rayus-auth').requireUser(req,res);if(!securityUser)return;
 if(req.query.job)return prospectJobs.handleJob(req,res,securityUser);
 if(req.method==='GET'&&req.query.status!=='1'&&!await securityProtect(req,res,'prospect',{user:securityUser.id}))return;
 return searchPage(req,res);
};
async function searchPage(req,res){
 if(req.method!=='GET'||req.query.status==='1')return unifiedSearch(req,res);
 const cityInput=String(req.query.city||'').trim(),cityKey=clean(cityInput),national=['brasil','todo o brasil','brasil inteiro','todos os estados'].includes(cityKey);const explicitRadius=!!req.query.radius&&req.query.radius!=='municipio';const requestedState=explicitRadius&&['sao paulo','rio de janeiro'].includes(cityKey)?null:stateCode(cityInput);
 const region=cityKey.replace(/^regiao /,'').replace(/^centrooeste$/,'centro oeste');
 const states=regions.get(region),wide=!!(states||requestedState);
 const inScope=row=>states?states.includes(stateCode(row.uf)):!requestedState||stateCode(row.uf)===requestedState;
 if(!eventBuyer(req.query.niche)&&!serviceCodes(req.query.niche).length&&!wide&&!national&&(!req.query.radius||req.query.radius==='municipio')){
  const city=String(req.query.city||'').trim(),niche=String(req.query.niche||'').trim();
  if(req.query.cursor||req.query.noSite==='yes'||!city||!niche||city.length>100||niche.length>100)return unifiedSearch(req,res);
  let mapRows=[],mapNote='';
  const mapTask=(async()=>{
   try{
    const all=await geographicCities(),matches=municipalityMatches(all,city);
    if(matches.length!==1)return;
    const origin=matches[0],uf=ufCodes[origin.codigo_uf];
    const classified=await classifyNiche(niche);
    const expandedReq={headers:req.headers,method:req.method,query:{...req.query,niche:[niche,...classified.terms].join(';')}};
    const pages=await Promise.allSettled([osmIndex.search(expandedReq,origin,50,0,50),osmIndex.reviewedSearch(expandedReq,origin,50,0,50),osmIndex.openPlacesSearch(expandedReq,origin,50,0,50)]);
    mapRows=pages.flatMap(p=>p.status==='fulfilled'?p.value.results:[]).filter(x=>norm(x.city)===norm(origin.nome)&&norm(x.uf)===norm(uf)).map(x=>{const {distanceKm,...rest}=x;return rest});
    mapNote=mapRows.length?'Índices comerciais: '+mapRows.length+' estabelecimento(s) do município; cobertura parcial.':'Índice OSM sem registros correspondentes no município.';
   }catch{mapNote='Índice OSM indisponível nesta consulta.';}
  })();
  let code=200,body={};const capture={setHeader(){},status(n){code=n;return this},json(b){body=b;return b}};
  await Promise.all([mapTask,unifiedSearch(req,capture)]);
  if(code!==200&&!mapRows.length)return res.status(code).json(body);
  const registry=Array.isArray(body.results)?body.results:[],merged=[...registry];
  for(const x of mapRows){
   if(!nicheCatalog.relevant(niche,x)||salesPerson(niche)&&salesRepresentative(x))continue;
   const same=merged.findIndex(a=>clean(a.name)===clean(x.name)&&clean(a.city)===clean(x.city)&&clean(a.uf)===clean(x.uf)&&clean(a.address)&&clean(a.address)===clean(x.address));
   if(same<0){merged.push(x);continue}
   const a=merged[same],phones=contactNumbers([a.phone,x.phone,...(a.phones||[]),...(x.phones||[])]);
   merged[same]={...a,phone:phones.join(' / '),phones,website:publicWebsite(a.website)!=='não verificado'?a.website:x.website,whatsappNumbers:contactNumbers([...(a.whatsappNumbers||[]),...(x.whatsappNumbers||[])]),sourceUrl:x.sourceUrl};
  }
  const rank=x=>contactNumbers(x.whatsappNumbers||[]).length?2:contactNumbers([x.phone,...(x.phones||[])]).some(n=>/^55[1-9]\d9\d{8}$/.test(n))?1:0;
  merged.sort((a,b)=>rank(b)-rank(a));
  res.setHeader('Cache-Control','no-store');
  return res.status(200).json({...body,error:undefined,results:merged,total:mapRows.length?null:body.total??null,cursor:code===200?body.cursor:null,classificationNote:[mapNote,body.classificationNote].filter(Boolean).join(' '),warning:code!==200?'A fonte CNPJ não respondeu; exibindo os registros comerciais disponíveis.':body.warning});
 }
 const radius=national?500:wide?200:((!req.query.radius||req.query.radius==='municipio')?5:Number(req.query.radius)),city=String(req.query.city||'').trim(),niche=String(req.query.niche||'').trim(),rawCursor=String(req.query.cursor||'');
 if(![5,10,20,50,100,150,200,400,500].includes(radius)||!city||!niche||city.length>100||niche.length>100||rawCursor.length>2000)return res.status(400).json({error:'Informe segmento, cidade e raio válidos.'});
 try{
  const buyer=eventBuyer(niche);
  const [all,classification]=await Promise.all([geographicCities(),buyer?{codes:eventCodes,terms:[]}:classifyNiche(niche)]);
  const matches=national?all:states?all.filter(x=>states.includes(ufCodes[x.codigo_uf])):requestedState?all.filter(x=>ufCodes[x.codigo_uf]===requestedState):municipalityMatches(all,cityKey==='sao paulo'?'São Paulo, SP':cityKey==='rio de janeiro'?'Rio de Janeiro, RJ':city);
  if(!matches.length||(!wide&&!national&&matches.length!==1))return res.status(400).json({error:matches.length?'Há mais de uma cidade com esse nome. Informe cidade e UF.':'Localidade não encontrada. Informe um município com UF, estado, região ou Todo o Brasil.',choices:matches.map(x=>x.nome+', '+ufCodes[x.codigo_uf])});
  const origin=(wide||national)?(matches.find(x=>Number(x.capital)===1)||matches[0]):matches[0];
  const nearby=(wide||national?matches:all).map(x=>({...x,distanceKm:distance(origin,x)})).filter(x=>national||wide||x.distanceKm<=radius).sort((a,b)=>a.distanceKm-b.distanceKm||a.codigo_ibge-b.codigo_ibge);
  if(national||states){
   const groups=(states||Object.values(ufCodes)).map(uf=>nearby.filter(t=>ufCodes[t.codigo_uf]===uf).sort((a,b)=>Number(b.capital||0)-Number(a.capital||0)||a.codigo_ibge-b.codigo_ibge));
   nearby.length=0;
   const longest=Math.max(...groups.map(g=>g.length));for(let i=0;i<longest;i++)for(const g of groups)if(g[i])nearby.push(g[i]);
  }
  // For statewide queries, cover municipal reference points with overlapping regional map queries.
  // Registry queries independently walk all municipalities in the selected UF.
  const tiles=national?[]:[origin];
  if(wide||national)for(const town of nearby)if(!tiles.some(center=>distance(center,town)<=radius*0.7))tiles.push(town);
  const originKey=national?'BR':states?'REG:'+region:requestedState?'UF:'+requestedState:origin.codigo_ibge;
  // Each source has an independent cursor. A failure in one source never blocks the others.
  const limit=Math.min(50,Math.max(1,Number(req.query.limit)||10));
  let pos={v:2,origin:originKey,radius,niche,osm:0,reviewed:0,places:0,town:0,provider:'',tile:0};
  const nationalWidth=3,makeLane=tile=>({tile,osm:0,reviewed:0,places:0,retries:{}});
  if(national){pos.osm=pos.reviewed=pos.places=null;pos.lanes=Array.from({length:Math.min(nationalWidth,tiles.length)},(_,i)=>makeLane(i));}
  if(rawCursor){
   let p;try{p=JSON.parse(rawCursor)}catch{}
   if(!p||p.origin!==originKey||p.radius!==radius||p.niche!==niche)return res.status(400).json({error:'Cursor inválido. Reinicie a busca.'});
   if(national&&(p.v!==2||!Array.isArray(p.lanes)||p.lanes.length>nationalWidth))return res.status(400).json({error:'Cursor nacional inválido. Reinicie a busca.'});
   if(p.v===2)pos={...p,places:p.places===undefined?0:p.places,tile:p.tile===undefined?0:p.tile};
   else if(p.phase==='osm'){pos.osm=p.osmOffset;pos.reviewed=null}
   else if(p.phase==='reviewed'){pos.reviewed=p.offset}
   else {pos.osm=null;pos.reviewed=null;pos.town=p.offset;pos.provider=p.cursor}
   const valid=(n,max)=>n===null||(Number.isInteger(n)&&n>=0&&n<=max);
   if(national&&!pos.lanes.every(l=>l&&Number.isInteger(l.tile)&&l.tile>=0&&l.tile<tiles.length&&valid(l.osm,10000)&&valid(l.reviewed,10000)&&valid(l.places,100000)))return res.status(400).json({error:'Cursor nacional inválido. Reinicie a busca.'});
   if(!Number.isInteger(pos.tile)||pos.tile<0||pos.tile>=tiles.length||!valid(pos.osm,10000)||!valid(pos.reviewed,10000)||!valid(pos.places,100000)||!valid(pos.town,nearby.length-1)||typeof pos.provider!=='string'||pos.provider.length>1500)return res.status(400).json({error:'Cursor inválido. Reinicie a busca.'});
  }
  const codes=classification.codes,mapTerms=buyer?eventTerms:classification.terms.length?[niche,...classification.terms].join(';'):niche;
  const mapReq={headers:req.headers,method:req.method,rayusWorker:req.rayusWorker===true,query:{...req.query,niche:mapTerms}};
  const notes=[],results=buyer&&!rawCursor?knownEventBuyers(all,nearby,wide||national,origin):[],sourceStatus={};
  // National worker uses bounded keyset scans instead of overlapping geographic queries.
  function rankResults(){
  const merged=new Map();
  for(const x of results){
   const k=key(x);if(!k)continue;
   const old=merged.get(k);
   if(!old){merged.set(k,x);continue;}
   if(old.previousSearchDate&&!x.previousSearchDate&&(x.phone||x.email)){merged.set(k,x);continue;}
   if(x.previousSearchDate&&!old.previousSearchDate&&(old.phone||old.email))continue;
   if(x.previousSearchDate&&!old.previousSearchDate){merged.set(k,x);continue;}
   const phones=contactNumbers([old.phone,x.phone,...(old.phones||[]),...(x.phones||[])]);
   merged.set(k,{...x,...old,phone:phones.join(' / '),phones,whatsappNumbers:contactNumbers([...(old.whatsappNumbers||[]),...(x.whatsappNumbers||[])]),email:old.email||x.email,website:publicWebsite(old.website)!=='não verificado'?old.website:x.website,sourceUrl:old.sourceUrl||x.sourceUrl});
  }
  const mobile=x=>contactNumbers([x.phone,...(x.phones||[])]).some(n=>/^55[1-9]\d9\d{8}$/.test(n));
  return [...merged.values()].filter(x=>nicheCatalog.relevant(niche,x)&&(!supplementNiche(niche)||supplementEvidence(x))&&(!salesPerson(niche)||!salesRepresentative(x))).sort((a,b)=>Number(!!b.whatsappNumbers?.length)-Number(!!a.whatsappNumbers?.length)||Number(mobile(b))-Number(mobile(a))||(a.distanceKm??999)-(b.distanceKm??999));
  }
  const nationalFast=national&&req.rayusWorker===true;
  if(nationalFast){
   if(pos.natMap===undefined)pos.natMap={wa:true,after:'',tries:0};
   if(pos.natCnpj===undefined)pos.natCnpj={after:'',tries:0};
   if(pos.freeRegistry===undefined)pos.freeRegistry=codes.length?{index:0,after:'',tries:0}:null;
   // Keep regional auxiliary sources and existing registry cursor; don't repeat overlapping places tiles.
   for(const lane of pos.lanes)lane.places=null;
  }
  // Supplement the first few local batches under the existing shared free quota.
  const regionalFast=!national&&!wide&&!buyer&&req.rayusWorker===true&&codes.length>0&&req.query.radius!=='municipio';
  const regionUF=ufCodes[origin.codigo_uf];
  const towns=regionalFast?new Set(nearby.filter(t=>ufCodes[t.codigo_uf]===regionUF).map(t=>clean(t.nome))):null;
  if(regionalFast&&pos.freeRegistry===undefined)pos.freeRegistry={index:0,after:'',tries:0};
  const nationalRpc=async(name,args)=>{
   const headers=prospectJobs.searchHeaders(req,require('../lib/rayus-auth'));
   const response=await fetch(process.env.RAYUS_AUTH_URL+'/rest/v1/rpc/'+name,{method:'POST',headers,body:JSON.stringify(args),signal:AbortSignal.timeout(12000),cache:'no-store'});
   if(!response.ok)throw Error('National index HTTP '+response.status);return response.json();
  };
  const nationalMap=async()=>{
   const p=pos.natMap;if(!p)return;
   try{
    const data=await nationalRpc('rayus_national_places_scan',{p_terms:osmIndex.terms(mapTerms),p_after:p.after,p_whatsapp:p.wa});
    if(!Array.isArray(data?.rows))throw Error('Invalid national places response');
    const rows=data.rows.map(x=>({id:'overture:'+x.id,cnpj:'',name:x.name,legalName:'',activity:x.category,city:x.city,uf:x.uf,address:x.address,phone:[...new Set([...(x.whatsapp_numbers||[]),...(x.phones||[])])].join(' / '),phones:x.phones||[],email:x.email||'',status:'Estabelecimento comercial · base aberta',source:'Overture Maps Foundation · '+x.license,sourceUrl:x.source_url,sourceChecked:x.release_id,website:x.website||'não verificado',whatsapp:x.whatsapp_numbers?.length?'divulgado':'não verificado',whatsappNumbers:x.whatsapp_numbers||[]}));
    results.push(...rows);sourceStatus.nationalPlaces={count:rows.length};
    if(data.next&&data.next!==p.after)pos.natMap={wa:p.wa,after:String(data.next),tries:0};
    else pos.natMap=p.wa?{wa:false,after:'',tries:0}:null;
   }catch(e){p.tries=(p.tries||0)+1;sourceStatus.nationalPlaces={error:true,retrying:p.tries<3};if(p.tries>=3){pos.natMap=null;failedSources.add('nationalPlaces');notes.push('Índice nacional comercial indisponível; resultado parcial.');}}
  };
  const nationalCnpj=async()=>{
   const p=pos.natCnpj;if(!p)return;
   try{
    const data=await nationalRpc('rayus_national_cnpj_page',{p_codes:codes,p_term:clean(niche),p_after:p.after,p_limit:501});
    if(!Array.isArray(data))throw Error('Invalid national CNPJ response');
    const page=data.slice(0,500);
    const rows=page.map(x=>({cnpj:x.cnpj,name:x.name,legalName:'',activity:'CNAE '+x.cnae,matchedCnae:codes.find(k=>k===x.cnae||(x.secondary_cnaes||[]).includes(k))||x.cnae,city:x.city,uf:x.uf,address:x.address,phone:contactNumbers(x.phone).join(' / '),phones:contactNumbers(x.phone),email:registeredEmail(x.email),status:'Ativa no cadastro importado',source:'Dados abertos da Receita Federal',sourceChecked:x.dataset_month,website:'não verificado',whatsapp:'não verificado',whatsappNumbers:[]}));
    results.push(...rows);sourceStatus.nationalCnpj={count:rows.length};
    pos.natCnpj=data.length>500&&page.at(-1)?.cnpj!==p.after?{after:page.at(-1).cnpj,tries:0}:null;
   }catch(e){p.tries=(p.tries||0)+1;sourceStatus.nationalCnpj={error:true,retrying:p.tries<3};if(p.tries>=3){pos.natCnpj=null;failedSources.add('nationalCnpj');notes.push('Cadastro nacional importado indisponível; resultado parcial.');}}
  };
  const freeNationalRegistry=async()=>{
   const p=pos.freeRegistry;if(!p)return;
   const code=codes[p.index];if(!/^\d{7}$/.test(code||'')){pos.freeRegistry=null;return;}
   try{
    // One shared budget for the project, below the documented free provider limits.
    if(await nationalRpc('rayus_claim_free_directory_slot',{})!==true){pos.freeRegistry=null;failedSources.add('freeRegistry');sourceStatus.freeRegistry={limited:true};notes.push('Fonte cadastral gratuita atingiu a cota compartilhada; outras fontes continuam.');return;}
    const url=new URL('https://api.apifordevs.com/api/v1/cnpj');
    url.search=new URLSearchParams({...(regionalFast?{uf:regionUF}:{}),cnae:code,situacao:'2',limit:'100',...(p.after?{cursor:p.after}:{})}).toString();
    const response=await fetch(url,{signal:AbortSignal.timeout(10000),cache:'no-store',headers:{Accept:'application/json'}});
    if(response.status===429){pos.freeRegistry=null;failedSources.add('freeRegistry');sourceStatus.freeRegistry={limited:true};notes.push('Fonte cadastral gratuita atingiu a cota; outras fontes continuam.');return;}
    if(!response.ok)throw Error('Free directory HTTP '+response.status);
    const payload=await response.json(),page=payload?.data?.[0];
    if(payload.success!==true||!Array.isArray(page?.results))throw Error('Invalid free directory response');
    const rows=page.results.slice(0,100).flatMap(x=>{
     const cnpj=String(x.cnpj||'').replace(/\D/g,''),name=String(x.nome_fantasia||x.razao_social||'').trim();
     if(!/^\d{14}$/.test(cnpj)||!name||String(x.cnae_principal)!==code)return [];
     if(regionalFast&&(String(x.uf).toUpperCase()!==regionUF||!towns.has(clean(x.municipio))))return [];
     const formatted=regionalFast?cnpj.replace(/^(..)(...)(...)(....)(..)$/, '$1.$2.$3/$4-$5'):cnpj;
     return [{cnpj:formatted,...(regionalFast?{locationUnverified:true}:{}),name,legalName:String(x.razao_social||''),activity:'CNAE '+code,matchedCnae:code,city:String(x.municipio||''),uf:String(x.uf||''),address:'',phone:'',phones:[],email:'',status:'Ativa no cadastro público',source:'ApiForDevs · Receita Federal',sourceChecked:page.reference_month||null,website:'não verificado',whatsapp:'não verificado',whatsappNumbers:[]}];
    });
    results.push(...rows);sourceStatus.freeRegistry={count:rows.length};
    if(regionalFast){
     pos.localPages=(pos.localPages||0)+1;
     if(pos.localPages>=Math.min(4,Math.ceil((req.jobGoal||50)/100))){pos.freeRegistry=null;return;}
    }
    const next=String(page.next_cursor||'');
    if(next&&next!==p.after&&next.length<=256)pos.freeRegistry={index:p.index,after:next,tries:0};
    else if(next){pos.freeRegistry=null;failedSources.add('freeRegistry');notes.push('Paginação da fonte cadastral gratuita não avançou.');}
    else pos.freeRegistry=p.index+1<codes.length?{index:p.index+1,after:'',tries:0}:null;
   }catch(e){p.tries=(p.tries||0)+1;sourceStatus.freeRegistry={error:true,retrying:p.tries<3};if(p.tries>=3){pos.freeRegistry=null;failedSources.add('freeRegistry');notes.push('Fonte cadastral gratuita indisponível; outras fontes continuam.');}}
  };
  // Preserve source offsets on transient failures; retry on the next request without losing other results.
  const retryFields=['osm','reviewed','places'];
  const retryCounts=Object.fromEntries(retryFields.map(f=>[f,Math.min(3,Math.max(0,Math.floor(Number(pos.retries?.[f])||0)))]));
  const failedSources=new Set(Array.isArray(pos.failedSources)?pos.failedSources.filter(f=>[...retryFields,'nationalPlaces','nationalCnpj','freeRegistry','registry'].includes(f)):[]);
  if(buyer){sourceStatus.eventDirectory={count:results.length};notes.push('Potenciais contratantes e parceiros de eventos; não significa que exista contratação aberta.');}
  // Return reviewed contacts immediately; subsequent pages continue national sources.
  if(buyer&&!rawCursor&&results.length){res.setHeader('Cache-Control','no-store');return res.status(200).json({results:results.sort((a,b)=>Number(!!b.whatsappNumbers.length)-Number(!!a.whatsappNumbers.length)),cursor:JSON.stringify(pos),total:null,scope:national?'brasil':states?'regiao':requestedState?'estado':'raio_multifonte',uf:requestedState||undefined,radius:wide||national?null:radius,municipalities:nearby.length,sourceStatus,classificationNote:notes.join(' ')});}
  const town=pos.town===null?null:nearby[pos.town];

  const collect=async(field,fn,p=pos,retries=retryCounts)=>{
   if(p[field]===null)return;
   try{
    const batchSize=field==='places'?200:limit;
    const maxOffset=field==='places'?100000:10000;
    const offset=p[field];
    // Fetch two open-index pages concurrently; consume only contiguous successful pages.
    const offsets=field==='places'&&offset>0&&offset+batchSize<=maxOffset?[offset,offset+batchSize]:[offset];
    const pages=await Promise.allSettled(offsets.map(n=>fn(mapReq,tiles[p.tile],radius,n,batchSize)));
    let count=0;
    for(let i=0;i<pages.length;i++){
     const settled=pages[i];if(settled.status==='rejected'){if(i===0)throw settled.reason;break;}
     const page=settled.value,rows=national?page.results.map(({distanceKm,...x})=>x):wide?page.results.filter(inScope).map(({distanceKm,...x})=>x):page.results;
     results.push(...rows);count+=rows.length;retries[field]=0;
     p[field]=page.more&&offsets[i]+batchSize<=maxOffset?offsets[i]+batchSize:null;
     if(p[field]===null)break;
    }
    sourceStatus[field]={count};
   }catch(e){console.warn('Prospect source failed',field,String(e?.message||'unknown'));retries[field]=(Number(retries[field])||0)+1;sourceStatus[field]={error:true,retrying:retries[field]<3};if(retries[field]>=3){failedSources.add(field);p[field]=null;}notes.push(retries[field]<3?'Uma fonte está sendo consultada novamente.':'Uma fonte não respondeu após três tentativas. Resultado parcial.');}
  };
  const registry=async()=>{
   if(!town)return;
   if(req.rayusWorker===true&&pos.registryWait>Date.now()){
    pos.waitStep=(pos.waitStep||0)+1;
    sourceStatus.registry={retrying:true,status:429};return;
   }
   delete pos.waitStep;delete pos.registryWait;

   const retryRegistry=(status)=>{
    const attempts=Math.min(3,Math.max(0,Math.floor(Number(pos.registryRetries)||0)))+1;
    if(attempts<3){pos.registryRetries=attempts;sourceStatus.registry={error:true,status,retrying:true};return;}
    pos.registryRetries=0;failedSources.add('registry');sourceStatus.registry={error:true,status,retrying:false};pos.town=pos.town+1<nearby.length?pos.town+1:null;pos.provider='';
   };
   let status=200,body={};const capture={setHeader(){},status(n){status=n;return this},json(b){body=b;return b}};
   try{
    let codeIndex=0,providerCursor=pos.provider;
    if(codes.length&&pos.provider.startsWith('evt:')){let cur;try{cur=JSON.parse(pos.provider.slice(4))}catch{}if(!Array.isArray(cur)||!Number.isInteger(cur[0])||cur[0]<0||cur[0]>=codes.length||typeof cur[1]!=='string')throw Error('Cursor inválido');[codeIndex,providerCursor]=cur;}
    await unifiedSearch({method:'GET',headers:req.headers,rayusWorker:req.rayusWorker===true,resolvedMunicipality:String(town.codigo_ibge),rayusClassifiedCnae:codes[codeIndex]||'',query:{...req.query,niche:buyer&&codes.length?codes[codeIndex]:niche,city:town.nome+', '+ufCodes[town.codigo_uf],cursor:providerCursor,limit:String(limit)}},capture);
    if(status!==200){
     sourceStatus.registry={error:true,status};
     notes.push('Fonte empresarial: '+String(body.error||'consulta indisponível'));
     if(status===429&&req.rayusWorker===true&&body.retryAfter){
      if(body.code==='quota_exceeded'){failedSources.add('registry');pos.town=null;return;}
      pos.registryWait=Date.now()+1000*Math.max(1,Math.min(120,Number(body.retryAfter)||60));
      retryRegistry(status);return;
     }
     if(status===429||status>=500){retryRegistry(status);return;}
     pos.registryRetries=0;failedSources.add('registry');pos.town=pos.town+1<nearby.length?pos.town+1:null;pos.provider='';return;
    }
    pos.registryRetries=0;
    const rows=Array.isArray(body.results)?body.results:[];
     const broadRole=/^(sdr|closers?|sales closer|sales development representative|pre vendas|vendedor(?:a|es|as)?)$/.test(clean(niche));
     results.push(...rows.filter(inScope).map(x=>({...x,...(buyer?{status:'Potencial contratante — contratação não confirmada'}:broadRole?{status:'Atividade comercial relacionada — confirme a função'}:{}),...(wide||national?{}:{distanceKm:undefined,locationUnverified:true})})));
    sourceStatus.registry={count:rows.length,city:town.nome};
    if(body.classificationNote)notes.push(body.classificationNote);
    if(body.cursor&&body.cursor!==providerCursor){pos.provider=codes.length?'evt:'+JSON.stringify([codeIndex,String(body.cursor)]):String(body.cursor);}
    else if(codes.length&&codeIndex+1<codes.length){pos.provider='evt:'+JSON.stringify([codeIndex+1,'']);}
    else{pos.town=pos.town+1<nearby.length?pos.town+1:null;pos.provider='';}
   }catch{retryRegistry(503);notes.push('Fonte empresarial temporariamente indisponível.');}
  };
  if(national){
   await Promise.all([registry(),...(nationalFast?[nationalMap(),nationalCnpj(),freeNationalRegistry()]:[]),...pos.lanes.flatMap(l=>{l.retries=Object.fromEntries(retryFields.map(f=>[f,Math.min(3,Math.max(0,Math.floor(Number(l.retries?.[f])||0)))]));return [collect('osm',osmIndex.search,l,l.retries),collect('reviewed',osmIndex.reviewedSearch,l,l.retries),...(nationalFast?[]:[collect('places',osmIndex.openPlacesSearch,l,l.retries)])];})]);
   pos.lanes=pos.lanes.flatMap(l=>l.osm===null&&l.reviewed===null&&l.places===null?(l.tile+nationalWidth<tiles.length?[makeLane(l.tile+nationalWidth)]:[]):[l]);
  }else{
   // Read history once per job, always scoped to the lease and account by the database.
   const recent=async()=>{
    if(pos.historyRead||!req.recentContacts||buyer)return;
    pos.historyRead=true;
    const rows=await req.recentContacts();
    if(!Array.isArray(rows))return;
    for(const x of rows){
     if(!x.previousSearchDate||!codes.includes(x.matchedCnae)||!inScope(x))continue;
     results.push({...x,status:'Busca anterior de '+x.previousSearchDate+' · confirmar cadastro'});
    }
   };
   const tasks=[recent(),...(regionalFast?[freeNationalRegistry()]:[]),collect('osm',osmIndex.search),collect('reviewed',osmIndex.reviewedSearch),collect('places',osmIndex.openPlacesSearch),registry()];
   let sent=false;
   await Promise.all(tasks.map(async task=>{
    await task;
    if(sent||rawCursor||!req.onFirstResults||!results.length)return;
    const first=rankResults().slice(0,100);
    if(first.length){sent=true;req.onFirstResults(first);}
   }));
  }
  if(wide&&pos.osm===null&&pos.reviewed===null&&pos.places===null&&pos.tile+1<tiles.length){pos.tile++;pos.osm=0;pos.reviewed=0;pos.places=0;}
  const rows=rankResults();
  pos.retries=retryCounts;pos.failedSources=[...failedSources];
  const cursor=pos.osm!==null||pos.reviewed!==null||pos.places!==null||pos.town!==null||(national&&pos.lanes.length)||(regionalFast&&pos.freeRegistry)||(nationalFast&&(pos.natMap||pos.natCnpj||pos.freeRegistry))?JSON.stringify(pos):null;
  res.setHeader('Cache-Control','no-store');
  return res.status(200).json({results:rows,cursor,total:null,scope:national?'brasil':states?'regiao':requestedState?'estado':'raio_multifonte',uf:requestedState||undefined,radius:wide||national?null:radius,municipalities:nearby.length,sourceStatus,partialSources:[...failedSources],classificationNote:notes.join(' '),warning:notes.filter(n=>/indisponível|Fonte empresarial:|Resultado parcial/.test(n)).join(' ')||undefined});
 }catch(e){return res.status(502).json({error:'Não foi possível consultar a base geográfica ou a fonte de empresas.'});}
};
