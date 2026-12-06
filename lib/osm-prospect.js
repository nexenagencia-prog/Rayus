'use strict';
const auth=require('./rayus-auth');
const clean=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const groups=[
 ['sorveteria','sorveterias','sorvete','sorvetes','ice cream','gelateria','milkshake'],
 ['acai','acaiteria','acaiterias','loja de acai'],
 ['estetica','esteticista','clinica de estetica','beauty','beauty salon','estetica facial','estetica corporal'],
 ['salao de beleza','saloes de beleza','cabeleireiro','cabeleireiros','hairdresser','hair salon'],
 ['lash designer','cilios','extensao de cilios','alongamento de cilios','lash lifting'],
 ['barbearia','barbearias','barber','barbershop'],
 ['dentista','dentistas','odontologia','odontologista','odontologistas','cirurgiao dentista','cirurgioes dentistas','clinica odontologica','clinicas odontologicas','consultorio odontologico','ortodontia','ortodontista','dentists','dentist','dental','dental clinic','orthodontics','orthodontist'],
 ['ortopedista','ortopedistas','orthopaedics','orthopedics','ortopedia','traumatologia'],
 ['cirurgiao plastico','cirurgioes plasticos','cirurgia plastica','plastic surgery','abdominoplastia'],
 ['filmmaker','videomaker','video production','producao audiovisual','editor de video','cinegrafista','filmagem'],
 ['fotografia','fotografo','fotografos','fotografa','fotografas','photography','photographer','photographers','photo','photo studio','photography studio','estudio fotografico','estudio de fotografia','fotografia de eventos','fotografo de casamento','ensaio fotografico'],
 ['designer','graphic design','designer grafico','design grafico'],
 ['especialista em branding','branding','brand strategy','estrategia de marca'],
 ['palestrante','palestras','speaker'],['mentores','mentor','mentoria'],
 ['jardinagem','jardineiro','gardener','garden maintenance','landscaping','paisagismo'],
 ['pintor','pintores','pintura','painter'],['advocacia','advogado','advogados','lawyer'],
 ['corretor de imoveis','imobiliaria','imobiliarias','estate agent'],['eletricista','electrician'],
 ['personal trainer','treinador pessoal','personal training'],
 ['ar condicionado','air conditioning','hvac'],['agencia de viagens','travel agency'],
 ['pousada','pousadas','guest house','guesthouse','inn','bed and breakfast','hospedaria','pousada de praia','pousada familiar','hospedagem'],['buffet eventos','caterer','buffet'],['delivery de comida','food delivery','delivery'],
 ['restaurante','restaurantes','restaurant'],['lanchonete','lancheria','hamburgueria','hamburguerias','fast food','xis'],
 ['farmacia','farmacias','drogaria','pharmacy'],['academia','academias','fitness centre','gym','musculacao'],
 ['oficina mecanica','mecanico','car repair','auto repair'],['autopecas','auto pecas','car parts'],
 ['loja de roupas','roupas','vestuario','clothes','moda'],['calcados','loja de calcados','shoes'],
 ['hotel','hoteis','hotelaria'],['pet shop','petshop','pet','loja de animais'],
 ['supermercado','supermercados','supermarket'],['otica','oticas','optician'],
 ['moveis','loja de moveis','furniture'],['material de construcao','ferragem','hardware'],
 ['escola','escolas','school'],['loja de celulares','celulares','mobile phone'],
 ['padaria','padarias','bakery'],['cafeteria','cafeterias','cafe','coffee shop'],
 ['contabilidade','contador','accountant'],['veterinario','veterinaria','veterinary'],
 ['fisioterapia','fisioterapeuta','physiotherapist'],['psicologo','psicologia','psychotherapist','psychologist']
];
function terms(niche){const t=clean(niche);if(!t)return [];const parts=String(niche).split(/[,;/|]+/).map(clean).filter(Boolean);const expanded=parts.flatMap(p=>groups.find(a=>a.includes(p))||[p]);return [...new Set(expanded.map(clean))];}
function mapRow(x){return {id:'osm:'+x.osm_id,cnpj:'',name:x.name,legalName:'',activity:x.category,city:x.city,uf:x.uf,address:x.address,phone:[x.phone,x.whatsapp].filter(Boolean).join(' / '),email:'',status:'Cadastro público OSM',source:'© OpenStreetMap contributors (ODbL)',sourceUrl:'https://www.openstreetmap.org/'+x.osm_id,website:x.website||'não verificado',whatsapp:x.whatsapp?'divulgado':'não verificado',whatsappNumbers:x.whatsapp?[x.whatsapp]:[],distanceKm:Math.round(x.distance_km*10)/10};}
async function search(req,origin,radius,offset,limit){const token=auth.cookie(req,auth.cookieName);if(!token)throw Error('Sessão indisponível');
 const r=await fetch(process.env.RAYUS_AUTH_URL+'/rest/v1/rpc/rayus_osm_search',{method:'POST',headers:{apikey:process.env.RAYUS_AUTH_PUBLIC_KEY,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({p_lat:origin.latitude,p_lon:origin.longitude,p_radius:radius,p_terms:terms(req.query.niche),p_offset:offset,p_limit:limit+1}),signal:AbortSignal.timeout(8000),cache:'no-store'});
 if(!r.ok)throw Error('Índice OSM indisponível');const rows=await r.json();if(!Array.isArray(rows))throw Error('Resposta OSM inválida');return {results:rows.slice(0,limit).map(mapRow),more:rows.length>limit};}
async function reviewedSearch(req,origin,radius,offset,limit){
 const token=auth.cookie(req,auth.cookieName);if(!token)throw Error('Sessão indisponível');
 const r=await fetch(process.env.RAYUS_AUTH_URL+'/rest/v1/rpc/rayus_public_contact_search',{method:'POST',headers:{apikey:process.env.RAYUS_AUTH_PUBLIC_KEY,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({p_lat:origin.latitude,p_lon:origin.longitude,p_radius:radius,p_terms:terms(req.query.niche),p_offset:offset,p_limit:limit+1}),signal:AbortSignal.timeout(5000),cache:'no-store'});
 if(!r.ok)throw Error('Índice comercial indisponível');const rows=await r.json();if(!Array.isArray(rows))throw Error('Resposta inválida');
 const labels={official_site:'Site oficial',open_directory:'Diretório aberto',commercial_profile:'Perfil comercial',business_submission:'Cadastro autorizado pela empresa'};
 return {results:rows.slice(0,limit).map(x=>({id:'public:'+x.id,cnpj:x.cnpj||'',name:x.name,legalName:'',activity:x.activity,city:x.city,uf:x.uf,address:x.address,phone:x.whatsapp,phones:[x.whatsapp],email:'',status:'Canal comercial revisado',source:labels[x.source_kind]||'Fonte comercial revisada',sourceUrl:x.source_url,sourceChecked:x.reviewed_at,website:x.website||'não verificado',whatsapp:'divulgado',whatsappNumbers:[x.whatsapp],distanceKm:Math.round(x.distance_km*10)/10})),more:rows.length>limit};
}
async function openPlacesSearch(req,origin,radius,offset,limit){
 const token=auth.cookie(req,auth.cookieName);if(!token)throw Error('Sessão indisponível');
 const r=await fetch(process.env.RAYUS_AUTH_URL+'/rest/v1/rpc/rayus_open_places_search',{method:'POST',headers:{apikey:process.env.RAYUS_AUTH_PUBLIC_KEY,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({p_lat:origin.latitude,p_lon:origin.longitude,p_radius:radius,p_terms:terms(req.query.niche),p_offset:offset,p_limit:limit+1}),signal:AbortSignal.timeout(5000),cache:'no-store'});
 if(!r.ok)throw Error('Base Overture indisponível');const rows=await r.json();if(!Array.isArray(rows))throw Error('Resposta inválida');
 return {results:rows.slice(0,limit).map(x=>({id:'overture:'+x.id,cnpj:'',name:x.name,legalName:'',activity:x.category,city:x.city,uf:x.uf,address:x.address,phone:[...new Set([...(x.whatsapp_numbers||[]),...(x.phones||[])])].join(' / '),phones:x.phones||[],email:x.email||'',status:'Estabelecimento comercial · base aberta',source:'Overture Maps Foundation · '+x.license,sourceUrl:x.source_url,sourceChecked:x.release_id,website:x.website||'não verificado',whatsapp:x.whatsapp_numbers?.length?'divulgado':'não verificado',whatsappNumbers:x.whatsapp_numbers||[],distanceKm:Math.round(x.distance_km*10)/10})),more:rows.length>limit};
}
module.exports={search,reviewedSearch,openPlacesSearch,terms,mapRow};
