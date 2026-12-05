'use strict';
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const aliases={'acai':'5611203','acaiteria':'5611203','acaiterias':'5611203','loja de acai':'5611203','lojas de acai':'5611203','sorveteria':'5611203','lanchonete':'5611203','estetica':'9602502','fotografia':'7420001','agencia de viagens':'7911200','pousada':'5510801','aluguel de carros':'7711000','buffet / eventos':'5620102','ar-condicionado':'4322302','restaurantes':'5611201','imobiliarias':'6821801','contabilidade':'6920601','academias':'9313100','clinicas medicas':'8630503'};
const clean=s=>norm(s).replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ');
function resolveAlias(niche){const t=clean(niche).replace(/\b(?:film\s*maker|filme\s*maker|video\s*maker|video\s*grafo|film\s*making)\b/g,'filmmaker');const compact=t.replace(/ /g,'');if(/^[0-9]{7}$/.test(compact))return compact;const direct=Object.entries(aliases).find(([k])=>clean(k)===t);if(direct)return direct[1];if(/\b(ortoped\w*|traumatolog\w*|cardiolog\w*|dermatolog\w*|neurolog\w*|ginecolog\w*|pediatr\w*|urolog\w*|psiquiatr\w*|oftalmolog\w*|endocrinolog\w*|medic\w*)\b/.test(t))return '8630503';if(/\b(dentist\w*|odontolog\w*)\b/.test(t))return '8630504';if(/\b(advogad\w*|advocacia)\b/.test(t))return '6911701';if(/\b(arquiteto\w*|arquitetura)\b/.test(t))return '7111100';if(/\b(fisioterap\w*)\b/.test(t))return '8650004';if(/\b(psicolog\w*)\b/.test(t))return '8650003';if(/\b(filmmaker\w*|videomaker\w*|videograf\w*|filmagem|filmagens|cinegraf\w*|produtor audiovisual|produtora audiovisual|producao audiovisual|producao de video\w*)\b/.test(t))return '7420004';if(/\b(fotograf\w*)\b/.test(t))return '7420001';if(/\b(acai\w*)\b/.test(t))return '5611203';if(/\b(estetic\w*|esthet\w*|aesthet\w*|aestetic\w*)\b/.test(t))return '9602502';if(/\b(salao de beleza|saloes de beleza|cabeleireir\w*|barbearia\w*|manicure\w*)\b/.test(t))return '9602501';return null;}
let cities,activities;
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
if(/^\d{7}$/.test(city))municipality=city;
else{
cities ||= await get('https://servicodados.ibge.gov.br/api/v1/localidades/municipios?view=nivelado');
const parts=city.split(/[,/]|\s+-\s+/).map(norm).filter(Boolean);
const found=cities.filter(x=>norm(x['municipio-nome'])===parts[0]&&(!parts[1]||norm(x['UF-sigla'])===parts[1]));
if(found.length!==1)return res.status(400).json({error:found.length?'Município ambíguo: informe cidade, UF.':'Município não encontrado. Informe cidade, UF.'});
municipality=String(found[0]['municipio-id']);
}
let cnae=resolveAlias(niche);
if(!cnae){
activities ||= await get('https://servicodados.ibge.gov.br/api/v2/cnae/subclasses');
const words=clean(niche).split(' ').filter(w=>w.length>=3&&!['para','com','das','dos','uma','servicos','empresas'].includes(w));const singular=w=>w.replace(/(?:es|s)$/,'');const found=activities.filter(x=>{const d=clean(x.descricao);return d.includes(clean(niche))||(words.length>0&&words.every(w=>d.includes(singular(w))));});
if(found.length!==1)return res.status(400).json({error:found.length?'Há várias atividades possíveis. Use um dos códigos CNAE abaixo.':'Não encontramos uma atividade para “'+niche+'”. Tente um termo mais simples, como Estética, Fotografia ou Restaurantes, ou informe um CNAE.',choices:found.slice(0,8).map(x=>({code:String(x.id).replace(/\D/g,''),label:x.descricao}))});
cnae=String(found[0].id).replace(/\D/g,'');
}
const params=new URLSearchParams({cnae,municipio:municipality,formato:'simplificado',limite:String(Math.min(10,Math.max(1,Number(req.query.limit)||10)))});
if(cursor)params.set('cursor',cursor);
const r=await fetch('https://apipj.com.br/v1/busca?'+params,{headers:{Authorization:'Bearer '+process.env.APIPJ_API_KEY,Accept:'application/json'},signal:AbortSignal.timeout(15000)});
if(!r.ok){if(r.status===429){let data={};try{data=await r.json()}catch{}const code=String(data.code||data.error?.code||data.error||'').toLowerCase();const quota=code.includes('quota_exceeded');const retry=Math.max(1,Math.min(120,Number(r.headers.get('retry-after'))||61));return res.status(429).json({error:quota?'Cota mensal da APIPJ esgotada.':'Limite temporário da APIPJ atingido.',code:quota?'quota_exceeded':'rate_limited',retryAfter:retry})}return res.status(502).json({error:r.status===401||r.status===403?'A chave foi recusada pelo fornecedor. Revise a configuração.':'A fonte de empresas não respondeu com sucesso.'})}
const body=await r.json();if(!Array.isArray(body.resultados))throw Error('Formato inesperado');
const results=body.resultados.map(x=>({cnpj:String(x.cnpj||''),name:String(x.fantasia||x.nome||''),legalName:String(x.nome||''),activity:String(x.atividade_principal?.[0]?.text||''),city:String(x.municipio||''),uf:String(x.uf||''),address:[x.logradouro,x.numero,x.bairro].filter(Boolean).join(', '),phone:String(x.telefone||''),status:String(x.situacao||''),source:'apipj / Receita Federal',website:'não verificado',whatsapp:'não verificado'}));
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
 url.searchParams.set('niche',String(req.query.niche||'').trim());
 url.searchParams.set('city',String(req.query.city||'').trim());
 url.searchParams.set('limit',String(limit));
 const r=await fetch(url,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(9000)});
 if(!r.ok)throw Error('Fonte complementar indisponível');
 const data=await r.json();
 if(!Array.isArray(data.results))throw Error('Formato de diretório inválido');
 return data.results.filter(x=>x&&x.id&&x.name).slice(0,limit).map(x=>{
 const cnpj=String(x.cnpj||'').replace(/\D/g,'');
 return {id:'directory:'+String(x.id).slice(0,180),cnpj:cnpj.length===14?cnpj:'',name:String(x.name),legalName:'',activity:String(x.activity||''),city:String(x.city||''),uf:String(x.uf||''),address:String(x.address||''),phone:String(x.phone||''),status:'Não verificado',source:'Diretório profissional / comercial público',website:'não verificado',whatsapp:'não verificado'};
 });
}
function key(x){return x.cnpj?String(x.cnpj).replace(/\D/g,''):x.id;}
module.exports=async(req,res)=>{
 if(req.method!=='GET')return companySearch(req,res);
 if(req.query.status==='1')return res.status(200).json({configured:!!(process.env.APIPJ_API_KEY||process.env.PROSPECT_DIRECTORY_URL),provider:'unified',scope:'municipio',pageLimit:10,directoryConfigured:!!process.env.PROSPECT_DIRECTORY_URL});
 const niche=String(req.query.niche||'').trim(),city=String(req.query.city||'').trim(),cursor=String(req.query.cursor||'');
 if(!niche||!city||niche.length>100||city.length>100||cursor.length>2000||req.query.noSite==='yes')return companySearch(req,res);
 let code=200,body={};const capture={setHeader(){},status(n){code=n;return this},json(b){body=b;return b}};
 const limit=Math.min(10,Math.max(1,Number(req.query.limit)||10));
 let directory=null,failed=false;
 await Promise.all([companySearch(req,capture),(!cursor?directorySearch(req,Math.max(1,Math.floor(limit/2))).then(x=>{directory=x}).catch(()=>{failed=true}):Promise.resolve())]);
 if(code!==200&&!directory?.length)return res.status(code).json({...body,warning:failed?'Fonte complementar indisponível.':undefined});
 const first=directory||[],seen=new Set();const results=[];
 for(const x of [...first,...(body.results||[])]){const k=key(x);if(!k||seen.has(k))continue;seen.add(k);results.push(x);}
 // Preserve every fetched company row for the client pagination; do not lose records behind the cursor.
 const notes=[body.classificationNote,resolveAlias(niche)==='7420004'?'A consulta de filmagem cobre festas e eventos (7420004). Para ampliar, busque também produção publicitária (5911102) e produção de vídeos (5911199).':null,resolveAlias(niche)==='8630503'&&/ortoped|traumatolog|cardiolog|dermatolog|neurolog|ginecolog|pediatr|urolog|psiquiatr|oftalmolog|endocrinolog/.test(clean(niche))?'A base CNPJ contém consultórios de várias especialidades; confirme a especialidade de cada resultado.':null,!process.env.PROSPECT_DIRECTORY_URL?'A fonte de profissionais sem CNPJ ainda não está conectada.':failed?'A fonte complementar não respondeu.':code!==200?'A fonte CNPJ não respondeu: '+String(body.error||'erro de consulta'):null].filter(Boolean);
 return res.status(200).json({...body,error:undefined,choices:undefined,results,total:directory?.length?null:body.total??null,cursor:code===200?body.cursor:null,classificationNote:notes.join(' ')||null});
};
