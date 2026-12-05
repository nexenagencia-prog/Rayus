'use strict';
function analyze(articles,name,city){
 const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 const terms=norm(name).split(' ').filter(v=>!['ltda','sa','me','eireli','epp','s','a','de','da','do'].includes(v)).join(' ');
 const place=norm(city);
 const rules=[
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
  const url=String(a.url||'');if(!/^https?:\/\/[a-z0-9.-]+(?::\d+)?(?:[/?#]|$)/i.test(url)||/[\s\\]/.test(url)||url.length>2000||seen.has(url))continue;seen.add(url);
  const identity=!!place&&(' '+t+' ').includes(' '+place+' ');
  const index=evidence.length;
  evidence.push({title,url,date:String(a.seendate||'').slice(0,8),identity:identity?'Nome e município aparecem no título; confirme o CNPJ.':'Nome coincide; município/CNPJ ainda não confirmados.'});
  for(const [pattern,area,solution,question] of rules)if(pattern.test(t))opportunities.push({area,solution,question,evidence:index,confidence:identity?'Moderada — sinal em título; validar':'Baixa — identidade ainda não confirmada'});
  if(evidence.length>=8)break;
 }
 return {evidence,opportunities:opportunities.slice(0,12)};
}
const cache=new Map();let lastCall=0;
module.exports=async function(req,res){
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
  const r=await fetch('https://api.gdeltproject.org/api/v2/doc/doc?'+params,{signal:AbortSignal.timeout(10000),headers:{Accept:'application/json'}});
  if(!r.ok)throw Error('fonte indisponível');
  const data=await r.json();
  if(!Array.isArray(data.articles))throw Error('resposta inesperada');
  const body={...analyze(data.articles,name,city),source:'GDELT — notícias públicas dos últimos três meses',checkedAt:new Date().toISOString(),method:'Regras de interpretação de títulos; não é diagnóstico interno nem IA generativa. A data é a de indexação.'};
  cache.set(key,{at:Date.now(),body});if(cache.size>100)cache.delete(cache.keys().next().value);
  return res.status(200).json(body);
 }catch{return res.status(502).json({error:'A fonte de notícias não respondeu. Não foi possível verificar evidências externas nesta consulta.'})}
};
