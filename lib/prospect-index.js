'use strict';
// Small, manually reviewed pilot index. Not a live web crawler or a claim of exhaustive coverage.
const records=[
  [
    "jardim-mauricio",
    "Mauricio Santos Soluções em Jardim",
    "Jardinagem, podas e paisagismo",
    "jardinagem jardineiro paisagismo corte de grama poda",
    "51996080758",
    "",
    "https://mauriciosantosjardim.com.br/",
    ""
  ],
  [
    "selau-filmes",
    "Selau Filmes",
    "Filmagem de casamentos e produção de filmes",
    "filmmaker videomaker cinegrafista filmagem produtor audiovisual",
    "51982141731",
    "contato@marceloselau.com",
    "https://www.marceloselau.com/contact",
    ""
  ],
  [
    "anne-roveda",
    "Studio Facial Anne Roveda",
    "Estética facial e corporal",
    "estetica esteticista clinica estetica limpeza de pele",
    "51989760931",
    "",
    "https://studioroveda.com.br/",
    "Rua Barbedo, 414, Menino Deus"
  ],
  [
    "jaque-souza",
    "Studio Jaque Souza",
    "Extensão de cílios e lash lifting",
    "lash designer extensionista de cilios alongamento de cilios lash lifting estetica",
    "51981965884",
    "",
    "https://studiojaquesouza.com.br/",
    "Rua Senhor dos Passos, 235, sala 705"
  ],
  [
    "mentaltec",
    "MentalTec",
    "Design gráfico e edição de vídeo",
    "editor de video edicao de video designer design grafico identidade visual",
    "51992652273",
    "contato@mentaltec.com.br",
    "https://mentaltec.com.br/",
    "Rua José do Patrocínio, 693, sala 308"
  ],
  [
    "exclusiva-pinturas",
    "Exclusiva Pinturas",
    "Pintura residencial",
    "pintor pintores pintura residencial pintura predial",
    "51997563823",
    "",
    "https://exclusivapinturas.com.br/pintor-porto-alegre",
    ""
  ]
];
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const groups=[['jardinagem','jardineiro','jardineiros','paisagismo'],['filmmaker','film maker','videomaker','video maker','cinegrafista','filmagem','produtor audiovisual'],['estetica','esteticista','clinica estetica','clinica de estetica'],['lash designer','extensionista de cilios','extensao de cilios','alongamento de cilios'],['editor de video','edicao de video','editores de video'],['designer','design grafico','designer grafico','designers'],['pintor','pintores','pintura residencial','pintura predial']];
function terms(niche){const n=norm(niche);return groups.find(g=>g.includes(n))||[n];}
function search(niche,city,limit=10){const c=norm(city);if(!['porto alegre','porto alegre rs','4314902'].includes(c))return [];const ts=terms(niche);if(!ts[0])return [];return records.filter(r=>{if(norm(niche)==='designer'&&r[0]==='jaque-souza')return false;const hay=' '+norm(r[1]+' '+r[2]+' '+r[3])+' ';return ts.some(t=>hay.includes(' '+t+' '));}).slice(0,limit).map(r=>({id:'rayus-pilot:'+r[0],cnpj:'',name:r[1],legalName:'',activity:r[2],city:'Porto Alegre',uf:'RS',address:r[7],phone:r[4],email:r[5],status:'CNPJ não consultado',source:'Índice piloto RAYUS · site comercial',sourceUrl:r[6],website:r[6],whatsapp:'divulgado',whatsappNumbers:['55'+r[4]],sourceChecked:'2026-12-05'}));}
module.exports={search,terms};
