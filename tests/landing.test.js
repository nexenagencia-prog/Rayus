const {test}=require('node:test');
const assert=require('node:assert/strict');
const {landing,clean}=require('../lib/lp');
process.env.RAYUS_DB_SERVICE_ROLE_KEY='isolated-test';
process.env.RAYUS_LP_PREVIEW_LIMIT='3';
let accepted=true;
global.fetch=async()=>({ok:true,json:async()=>accepted});
async function request(body){
 const res={code:200,setHeader(){},status(c){this.code=c;return this},json(v){this.body=v}};
 await landing({method:'POST',headers:{origin:'https://lp.rayus.space'},socket:{remoteAddress:'127.0.0.1'},body},res,
  async(req,response)=>response.json({results:Array(8).fill({name:'private',email:'private@example.com',phone:'5555',whatsappNumbers:['5555'],city:'Canoas'})}));
 return res;
}
const search={mode:'preview',city:'Canoas, RS',niche:'Estética',radius:'5',goal:5};
test('anonimização, limite e meta',async()=>{
 const r=await request(search);
 assert.deepEqual(r.body.rows,Array(3).fill({city:'Canoas',whatsapp:true}));
 assert.equal((await request({...search,goal:1})).body.rows.length,1);
});
test('rate limit, validação e eventos privilegiados',async()=>{
 for(const data of [{...search,radius:'invalido'},{mode:'wait',email:'test@example.com'},{mode:'event',name:'purchase',id:crypto.randomUUID()},{mode:'event',name:'signup_complete',id:crypto.randomUUID()}])assert.equal((await request(data)).code,400);
 accepted=false;
 assert.equal((await request(search)).code,429);
 accepted=true;
 assert.deepEqual(clean({email:'test@example.com',telefone:'123',utm_source:'site',profissao:'test@example.com'}),{utm_source:'site'});
});
test('preços em centavos sem oferta de R2',async()=>{
 const {body}=await request({mode:'plans'});
 assert.deepEqual(body.map(p=>[p.name,p.annual,p.installments*p.annualInstallmentEstimate]),[['R1',118800,145068],['Empresarial',1196400,1196400]]);
});
