'use strict';
const auth=require('./rayus-auth');
const clean=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const groups=[
 ['sorveteria','sorveterias','sorvete','sorvetes','ice cream','ice_cream','gelateria','acai','acaiteria','milkshake'],
 ['estetica','esteticista','beauty','beauty salon','salao de beleza','lash designer','cilios','extensao de cilios'],
 ['dentista','odontologia','dentists','dentist','dental'],
 ['ortopedista','ortopedistas','orthopaedics','orthopedics','ortopedia','traumatologia'],
 ['cirurgiao plastico','cirurgioes plasticos','cirurgia plastica','plastic surgery','abdominoplastia'],
 ['filmmaker','videomaker','video production','producao audiovisual','editor de video'],
 ['fotografia','fotografo','photographer','photo'],
 ['designer','graphic design','designer grafico','design grafico'],
 ['especialista em branding','branding','brand strategy','estrategia de marca'],
 ['palestrante','palestras','speaker'],['mentores','mentor','mentoria'],
 ['jardinagem','jardineiro','gardener','garden maintenance'],
 ['pintor','pintores','pintura','painter'],['advocacia','advogado','lawyer'],
 ['corretor de imoveis','imobiliaria','estate agent'],['eletricista','electrician'],
 ['personal trainer','treinador pessoal','personal training'],
 ['ar condicionado','air conditioning','hvac'],['agencia de viagens','travel agency'],
 ['pousada','guest house'],['buffet eventos','caterer','buffet'],['delivery de comida','food delivery','delivery']
];
function terms(niche){const t=clean(niche);const g=groups.find(a=>a.includes(t));if(t==='lash designer'||t==='cilios'||t==='extensao de cilios')return ['lash designer','cilios','extensao de cilios'];return g||[t];}
function mapRow(x){return {id:'osm:'+x.osm_id,cnpj:'',name:x.name,legalName:'',activity:x.category,city:x.city,uf:x.uf,address:x.address,phone:[x.phone,x.whatsapp].filter(Boolean).join(' / '),email:'',status:'Cadastro público OSM',source:'© OpenStreetMap contributors (ODbL)',sourceUrl:'https://www.openstreetmap.org/'+x.osm_id,website:x.website||'não verificado',whatsapp:x.whatsapp?'divulgado':'não verificado',whatsappNumbers:x.whatsapp?[x.whatsapp]:[],distanceKm:Math.round(x.distance_km*10)/10};}
async function search(req,origin,radius,offset,limit){const token=auth.cookie(req,auth.cookieName);if(!token)throw Error('Sessão indisponível');
 const r=await fetch(process.env.RAYUS_AUTH_URL+'/rest/v1/rpc/rayus_osm_search',{method:'POST',headers:{apikey:process.env.RAYUS_AUTH_PUBLIC_KEY,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({p_lat:origin.latitude,p_lon:origin.longitude,p_radius:radius,p_terms:terms(req.query.niche),p_offset:offset,p_limit:limit+1}),signal:AbortSignal.timeout(8000),cache:'no-store'});
 if(!r.ok)throw Error('Índice OSM indisponível');const rows=await r.json();if(!Array.isArray(rows))throw Error('Resposta OSM inválida');return {results:rows.slice(0,limit).map(mapRow),more:rows.length>limit};}
module.exports={search,terms,mapRow};
