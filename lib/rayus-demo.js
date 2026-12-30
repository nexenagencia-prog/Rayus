'use strict';
const {randomBytes,createHash,createCipheriv,createDecipheriv,createHmac}=require('node:crypto');
const {searchHeaders}=require('./prospect-jobs');
const hash=s=>createHash('sha256').update(s).digest('hex');
const cookie='__Host-rayusDemo';
async function verify(token,email=null,pin=null,logout=false){
 const r=await fetch(process.env.RAYUS_AUTH_URL+'/rest/v1/rpc/rayus_demo_session',{method:'POST',headers:searchHeaders({rayusWorker:true}),body:JSON.stringify({p_email:email,p_pin:pin,p_hash:hash(token),p_logout:logout}),signal:AbortSignal.timeout(7000),cache:'no-store'});
 if(!r.ok)throw Error('demo unavailable');
 return r.json();
}
function clean(value){
 let s=String(value||'').trim();
 if(/@|https?:|www\.|wa\.me|\.[a-z]{2,}\b|(?:\d\D*){5}|\b(?:rua|avenida|av\.|travessa|rodovia|alameda|cep)\s/i.test(s))return '';
 return s.slice(0,85);
}
// Only the server can resume the provider cursor. Bind each page to its search and demo session.
function paging(token,params){
 const key=createHmac('sha256',process.env.RAYUS_DB_SERVICE_ROLE_KEY).update(JSON.stringify(['demo-v1',token,...params])).digest();
 return {
  seal(cursor){
   if(!cursor)return null;
   const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);
   const data=Buffer.concat([cipher.update(String(cursor),'utf8'),cipher.final()]);
   return Buffer.concat([iv,cipher.getAuthTag(),data]).toString('base64url');
  },
  read(value){
   if(!value)return '';
   if(typeof value!=='string'||value.length>5000)throw Error('page');
   const data=Buffer.from(value,'base64url'),cipher=createDecipheriv('aes-256-gcm',key,data.subarray(0,12));
   cipher.setAuthTag(data.subarray(12,28));
   return Buffer.concat([cipher.update(data.subarray(28)),cipher.final()]).toString('utf8');
  }
 };
}
function mask(x,i,token){
 const id='demo-'+createHmac('sha256',token).update(String(x.cnpj||x.id||JSON.stringify([x.name,x.city,x.uf]))).digest('hex').slice(0,24);
 return {id,hasPhone:!!(x.phone||x.phones?.length),name:clean(x.name)||'Empresa '+(i+1),city:clean(x.city),uf:/^[A-Z]{2}$/.test(x.uf)?x.uf:'',whatsapp:Array.isArray(x.whatsappNumbers)&&x.whatsappNumbers.length>0};
}
async function demo(req,res,search,protect){
 res.setHeader('Cache-Control','private, no-store');
 const fail=(status,error)=>res.status(status).json({error});
 const mode=req.query.demo;
 if(req.method!=='POST'||req.headers.origin!=='https://rayus.space'||!/^application\/json\b/i.test(req.headers['content-type']||''))return fail(403,'Abra a demonstração em rayus.space.');
 try{
 const b=typeof req.body==='string'?JSON.parse(req.body):req.body||{},login=mode==='login';
 let token=login?randomBytes(32).toString('hex'):String(req.headers.cookie||'').match(/(?:^|;\s*)__Host-rayusDemo=([a-f0-9]{64})(?:;|$)/)?.[1];
 if(!token)return fail(401,'Entre para iniciar a demonstração.');
 const email=String(b.email||'').trim().toLowerCase(),pin=String(b.pin||'');
 if(login){
 if(!/^[a-z0-9.-]{1,64}@rayus\.space$/.test(email)||!/^\d{4}$/.test(pin))return fail(401,'Confira o e-mail e a senha de quatro números.');
 if(!await protect(req,res,'login',{email}))return;
 }
 const session=await verify(token,login?email:null,login?pin:null,mode==='logout');
 const setCookie=(v,t)=>res.setHeader('Set-Cookie',cookie+'='+v+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+t);
 if(mode==='logout'){setCookie('',0);return res.status(200).json({ok:true})}
 if(session?.expired)return fail(410,'Os 20 minutos desta demonstração terminaram.');
 if(!session?.expires)return fail(401,login?'Confira os dados. Após cinco erros, aguarde 15 minutos.':'Entre novamente para continuar.');
 if(login)setCookie(token,Math.ceil((session.expires-session.now)/1000));
 if(login||mode==='status')return res.status(200).json(session);
 if(mode!=='search')return fail(400,'Operação inválida.');
 const niche=String(b.niche||'').trim(),city=String(b.city||'').trim(),radius=String(b.radius||'');
 if(!niche||!city||niche.length>90||city.length>90||!['municipio','5','10','20','50','100','150','200','400','500'].includes(radius))return fail(400,'Confira o segmento, a cidade e o raio.');
 if(!await protect(req,res,'prospect',{user:'demo:'+hash(token)}))return;
 const page=paging(token,[niche,city,radius]);
 let cursor;
 try{cursor=page.read(b.page)}catch{return fail(400,'Reinicie a busca para continuar.')}
 let status=200,body;
 await search({method:'GET',headers:{},rayusWorker:true,query:{city,niche,radius,cursor,limit:'50',noSite:''}},{setHeader(){},status(n){status=n;return this},json(data){body=data}});
 const check=await verify(token);
 if(!check?.expires)return fail(410,'Demonstração encerrada.');
 if(status!==200||!Array.isArray(body?.results))return fail(status===400?400:503,status===400?'Informe a cidade e o estado. Exemplo: Canoas, RS.':'A fonte não respondeu. Tente novamente.');
 return res.status(200).json({...check,results:body.results.map((x,i)=>mask(x,i,token)),page:page.seal(body.cursor),partial:!!body.partialSources?.length});
 }catch{return fail(503,'Demonstração temporariamente indisponível. Tente novamente.')}
}
module.exports=demo;