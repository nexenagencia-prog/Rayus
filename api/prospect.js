'use strict';
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const aliases={'acai':'5611203','acaiteria':'5611203','acaiterias':'5611203','loja de acai':'5611203','lojas de acai':'5611203','sorveteria':'5611203','lanchonete':'5611203','estetica':'9602502','fotografia':'7420001','agencia de viagens':'7911200','pousada':'5510801','aluguel de carros':'7711000','buffet / eventos':'5620102','ar-condicionado':'4322302','restaurantes':'5611201','imobiliarias':'6821801','contabilidade':'6920601','academias':'9313100','clinicas medicas':'8630503'};
const clean=s=>norm(s).replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ');
function resolveAlias(niche){const t=clean(niche);const compact=t.replace(/ /g,'');if(/^[0-9]{7}$/.test(compact))return compact;const direct=Object.entries(aliases).find(([k])=>clean(k)===t);if(direct)return direct[1];if(/\b(estetic\w*|esthet\w*|aesthet\w*|aestetic\w*)\b/.test(t))return '9602502';if(/\b(salao de beleza|saloes de beleza|cabeleireir\w*|barbearia\w*|manicure\w*)\b/.test(t))return '9602501';return null;}
let cities,activities;
async function get(url){const r=await fetch(url,{signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('Fonte de classificação indisponível');return r.json()}
module.exports=async(req,res)=>{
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