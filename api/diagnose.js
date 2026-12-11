const {protect:securityProtect}=require('../lib/rayus-security');
'use strict';
function analyze(articles,name,city){
 const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 const terms=norm(name).split(' ').filter(v=>!['ltda','sa','me','eireli','epp','s','a','de','da','do'].includes(v)).join(' ');
 const place=norm(city);
 const rules=[
  [/\b(alta de custos|pressao de custos|queda de competitividade|pressao das importacoes|custos elevados|reduzir custos)\b/,'Custos / competitividade','Possível demanda por redução de custos, eficiência energética, revisão de fornecedores ou produtividade industrial; confirmar a prioridade atual.','Quais custos ou processos estão sendo priorizados na busca por competitividade?'],
  [/\b(encerra producao|fechou a producao|para de produzir|desativa usina|fecha fabrica|reestruturacao)\b/,'Reestruturação operacional','Possível demanda por planejamento de transição, realocação de ativos ou revisão operacional. Não presumir que outra unidade esteja afetada.','Há alguma necessidade de apoio externo na transição operacional ou em outras unidades?'],
  [/\b(expansao|expande|amplia|inaugura|inauguracao|nova unidade|novas unidades|nova fabrica|novas lojas)\b/,'Expansão / infraestrutura','Possível demanda por infraestrutura, fornecedores, recrutamento e implantação operacional.','Qual etapa da expansão ainda depende de fornecedores ou capacidade adicional?'],
  [/\b(vagas|contrata|contratacao|recrutamento|processo seletivo)\b/,'Pessoas / recrutamento','Possível demanda por recrutamento, integração ou capacitação.','Quais funções são mais difíceis de preencher ou capacitar?'],
  [/\b(atrasos|atraso|reclamacoes|insatisfacao|demora|falhas no atendimento)\b/,'Operações / atendimento','Possível demanda por melhoria de processos, atendimento ou logística.','Esse relato é recorrente ou foi um episódio isolado?'],
  [/\b(automacao|digitalizacao|transformacao digital|modernizacao|tecnologia)\b/,'Tecnologia / modernização','Possível demanda por integração, software ou automação.','Quais processos ainda precisam de modernização?'],
  [/\b(licitacao|edital|busca fornecedores|seleciona fornecedores|chamada publica)\b/,'Compras / fornecedores','Possível demanda por fornecimento; consulte o objeto e os requisitos do anúncio.','Qual é o objeto, prazo e requisito de participação?'],
  [/\b(novo produto|lancamento|nova marca|reposicionamento)\b/,'Comercial / marca','Possível demanda por distribuição, comunicação ou lançamento.','Quais canais comerciais e materiais ainda precisam ser estruturados?']
 ];
 const evidence=[],opportunities=[],seen=new Set();
 for(const a of articles||[]){
  const title=String(a.title||'').slice(0,400),t=norm(title);
  if(!terms||terms.length<5||!(' '+t+' ').includes(' '+terms+' '))continue;
  if(/\b(superliga|volei|voleibol|ingressos|campeonato|partida|fluminense)\b/.test(t)&&!/\b(patrocinio|patrocina|investimento|contratacao)\b/.test(t))continue;
  const url=String(a.url||'');if(!/^https?:\/\/[a-z0-9.-]+(?::\d+)?(?:[/?#]|$)/i.test(url)||/[\s\\]/.test(url)||url.length>2000||seen.has(url))continue;seen.add(url);
  const identity=!!place&&(' '+t+' ').includes(' '+place+' ');
  const index=evidence.length;
  evidence.push({title,url,date:String(a.seendate||'').slice(0,8),identity:identity?'Nome e município aparecem no título; confirme o CNPJ.':'Nome coincide; município/CNPJ ainda não confirmados.'});
  for(const [pattern,area,solution,question] of rules)if(pattern.test(t))opportunities.push({area,solution,question,evidence:index,confidence:identity?'Moderada — sinal em título; validar':'Baixa — identidade ainda não confirmada'});
  if(evidence.length>=8)break;
 }
 return {evidence,opportunities:opportunities.slice(0,12)};
}

function decodeXml(s){return String(s||'').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/&(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);/gi,m=>{const v=m.slice(1,-1);if(v[0]==='#'){const n=v[1].toLowerCase()==='x'?parseInt(v.slice(2),16):parseInt(v.slice(1),10);return n>0&&n<=0x10ffff?String.fromCodePoint(n):''}return {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"}[v.toLowerCase()]||m})}
function parseRss(xml){if(!/<rss\b/i.test(xml))throw Error('Formato RSS inesperado');return [...xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)].slice(0,20).map(m=>{const v=tag=>decodeXml((m[1].match(new RegExp('<'+tag+'(?:\\s[^>]*)?>([\\s\\S]*?)<\\/'+tag+'>','i'))||[])[1]);const date=new Date(v('pubDate'));return {title:v('title'),url:v('link'),seendate:Number.isFinite(date.getTime())?date.toISOString().slice(0,10).replace(/-/g,''):''}})}
async function rssNews(name){
 const params=new URLSearchParams({q:'"'+name+'" when:90d',hl:'pt-BR',gl:'BR',ceid:'BR:pt-419'});
 const r=await fetch('https://news.google.com/rss/search?'+params,{signal:AbortSignal.timeout(6500),headers:{Accept:'application/rss+xml,application/xml,text/xml'}});
 if(!r.ok)throw Error('RSS indisponível');
 return parseRss(await r.text());
}

const cache=new Map();let lastCall=0;
module.exports=async(req,res)=>{
 const securityUser=await require('../lib/rayus-auth').requireUser(req,res);if(!securityUser)return;
 if(req.method==='GET'&&!await securityProtect(req,res,'diagnose',{user:securityUser.id}))return;
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='GET')return res.status(405).json({error:'Método não permitido.'});
 const clean=v=>String(v||'').normalize('NFC').replace(/[^\p{L}\p{N} .&'-]/gu,' ').trim().replace(/\s+/g,' ');
 const name=clean(req.query.name),city=clean(req.query.city);
 if(name.length<5||name.length>120||city.length>100)return res.status(400).json({error:'Nome empresarial inválido para pesquisa.'});
 const key=(name+'|'+city).toLowerCase(),cached=cache.get(key);
 if(cached&&Date.now()-cached.at<3600000)return res.status(200).json(cached.body);
 if(Date.now()-lastCall<5500)return res.status(429).json({error:'A fonte de notícias limita consultas consecutivas. Tente novamente em alguns segundos.'});
 lastCall=Date.now();
 const params=new URLSearchParams({query:'"'+name+'" sourcecountry:brazil',mode:'artlist',format:'json',maxrecords:'20',timespan:'3months',sort:'HybridRel'});
 try{
  const news=await Promise.allSettled([fetch('https://api.gdeltproject.org/api/v2/doc/doc?'+params,{signal:AbortSignal.timeout(6500),headers:{Accept:'application/json'}}).then(async r=>{if(!r.ok)throw Error('GDELT indisponível');const data=await r.json();if(!Array.isArray(data.articles))throw Error('Formato inesperado');return data.articles}),rssNews(name)]);
  if(news.every(x=>x.status==='rejected'))throw Error('Fontes indisponíveis');
  const sourceNames=['GDELT','Google Notícias (RSS)'];
  const articles=news.flatMap(x=>x.status==='fulfilled'?x.value:[]);
  const body={...analyze(articles,name,city),source:news.map((x,i)=>x.status==='fulfilled'?sourceNames[i]:sourceNames[i]+' indisponível').join(' · '),checkedAt:new Date().toISOString(),method:'Regras de interpretação de títulos dos últimos três meses; não é diagnóstico interno nem IA generativa. Data de publicação ou indexação.'};
  cache.set(key,{at:Date.now(),body});if(cache.size>100)cache.delete(cache.keys().next().value);
  return res.status(200).json(body);
 }catch{return res.status(502).json({error:'A fonte de notícias não respondeu. Não foi possível verificar evidências externas nesta consulta.'})}
};
