'use strict';
const {requireUser}=require('../lib/rayus-auth');
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const plain=s=>String(s||'').replace(/<[^>]*>/g,' ').replace(/&(?:quot|#39|amp|lt|gt|nbsp);/g,m=>({'&quot;':'"','&#39;':"'",'&amp;':'&','&lt;':'<','&gt;':'>','&nbsp;':' '})[m]).replace(/\s+/g,' ').trim();
const redact=s=>plain(s).replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,'[e-mail oculto]').replace(/(?:\+?55[\s.-]*)?\(?\d{2}\)?[\s.-]*\d{4,5}[\s.-]?\d{4}\b/g,'[telefone oculto]').slice(0,360);
const valid=s=>typeof s==='string'&&s.trim().length>=2&&s.length<=100&&/^[\p{L}\p{N}\s,.'’/-]+$/u.test(s);
const request=/\b(alguem (indica|recomenda|sabe)|onde (comprar|compro|encontro|consigo|vende|achar)|quem vende|quero comprar|procuro (por )?|estou procurando|preciso comprar)\b/;
const seller=/\b(compre agora|peca agora|estamos vendendo|vendemos|somos uma loja|faca seu pedido|catalogo de produtos|entregamos|onde comprar nossos)\b/;
const social=u=>{try{const x=new URL(u);if(x.protocol!=='https:'||x.username||x.password)return false;const h=x.hostname.toLowerCase(),p=x.pathname;return ((h==='reddit.com'||h.endsWith('.reddit.com'))&&/\/comments\//.test(p))||((h==='x.com'||h==='twitter.com'||h==='www.x.com')&&/\/status\/\d+/.test(p))||(h==='bsky.app'&&/\/post\//.test(p))||((h==='facebook.com'||h==='www.facebook.com')&&/\/(posts|permalink|groups)\//.test(p))||((h==='instagram.com'||h==='www.instagram.com')&&/^\/(p|reel)\//.test(p));}catch{return false}};
const recent=new Map();
function classify(row,product,city){
 const title=plain(row.title),desc=plain(row.description),t=norm(title+' '+desc),place=norm(city.split(/[,/]/)[0]).trim(),terms=norm(product).split(/\s+/).filter(x=>x.length>2);
 if(!place||!t.includes(place)||!terms.length||!terms.every(x=>t.includes(x.replace(/s$/,'')))||!request.test(t)||seller.test(t)||!social(row.url))return null;
 // Indexed text is not proof that the poster is a local buyer; do not collect identities or private contact details.
 return {excerpt:redact(desc||title),url:row.url,source:new URL(row.url).hostname,date:row.page_age||null,signal:'Possível pedido de compra — validar publicação'};
}
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method!=='GET')return res.status(405).json({error:'Método não permitido.'});
 const u=await requireUser(req,res);if(!u)return;
 if(!process.env.BRAVE_SEARCH_API_KEY)return res.status(503).json({error:'Busca automática ainda não conectada. É necessário ativar a fonte de pesquisa autorizada.',code:'source_not_configured'});
 const {product,city}=req.query;if(!valid(product)||!valid(city))return res.status(400).json({error:'Informe produto e cidade válidos.'});
 const now=Date.now();for(const [k,v] of recent)if(now-v>60000)recent.delete(k);
 if(recent.has(u.id))return res.status(429).json({error:'Aguarde um minuto antes de repetir a busca.'});
 recent.set(u.id,now);
 const q='"'+product.trim()+'" "'+city.split(/[,/]/)[0].trim()+'" ("onde comprar" OR "alguém indica" OR "onde encontro" OR "quem vende" OR "quero comprar" OR "estou procurando")';
 try{
  const params=new URLSearchParams({q,country:'BR',search_lang:'pt-br',count:'20',freshness:'pm',text_decorations:'false',result_filter:'web'});
  const r=await fetch('https://api.search.brave.com/res/v1/web/search?'+params,{headers:{Accept:'application/json','X-Subscription-Token':process.env.BRAVE_SEARCH_API_KEY},signal:AbortSignal.timeout(12000)});
  if(!r.ok)return res.status(r.status===429?429:502).json({error:r.status===429?'Limite da fonte de busca atingido.':'Fonte de busca indisponível ou credencial não autorizada.'});
  const body=await r.json(),rows=body.web?.results;
  if(rows!==undefined&&!Array.isArray(rows))throw Error('Invalid results');
  const out=[],seen=new Set();for(const row of rows||[]){const item=classify(row,product,city);if(item&&!seen.has(item.url)){seen.add(item.url);out.push(item)}}
  return res.status(200).json({results:out,source:'Brave Search',scope:'Último mês de conteúdo indexado; data e localização precisam ser confirmadas na publicação.'});
 }catch{return res.status(502).json({error:'Não foi possível consultar a fonte de busca agora.'});}
};
