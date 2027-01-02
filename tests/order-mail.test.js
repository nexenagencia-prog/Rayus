'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {compose,deliver}=require('../lib/order-mail');
const o={id:'abc',email:'buyer@example.com',name:'Joana Silva',amount:25000,plan:'r0',state:'approved',activate:true};
test('only paid unclaimed orders can include activation',()=>{
 for(const state of ['approved','pending','cancelled','refunded','rejected']){
  const m=compose({...o,state},'unique-code');
  assert.equal(m.from.address,'contato@rayus.space');
  assert.equal(m.to.address,o.email);
  for(const part of [m.text,m.html]){
   assert.match(part,/Joana/);assert.match(part,/250,00/);
   assert.equal(part.includes('unique-code'),state==='approved');
  }
  assert.equal(m.messageId,compose({...o,state},'another').messageId);
 }
 assert.doesNotMatch(compose({...o,activate:false},'unique-code').html,/unique-code/);
 assert.doesNotMatch(compose({...o,name:'<img src=x>'},'x').html,/<img/);
});
test('lease and SMTP handling without real outbound mail',async t=>{
 let outcome,request,order=o;
 process.env.RAYUS_DB_SERVICE_ROLE_KEY='mock';process.env.RAYUS_AUTH_URL='https://example.invalid';
 delete process.env.RAYUS_SMTP_PASSWORD;
 t.mock.method(global,'fetch',async(url,opts)=>{
  if(url.endsWith('take'))return Response.json(order);
  outcome=JSON.parse(opts.body).p_result;
  return new Response(null,{status:204});
 });
 const mail=require('nodemailer');
 t.mock.method(mail,'createTransport',config=>({sendMail:async m=>{request=m;assert.equal(config.secure,true);return {accepted:[o.email]}}}));
 await deliver('mock');assert.equal(outcome,'unconfigured');assert.equal(request,undefined);
 process.env.RAYUS_SMTP_PASSWORD='mock';
 await deliver('mock');assert.equal(outcome,'sent');assert.equal(request.to.address,o.email);
 request=null;order=null;await deliver('mock');assert.equal(request,null);
 order={...o,email:'a@example.com,b@example.com'};await deliver('mock');assert.equal(outcome,'invalid');assert.equal(request,null);
});
test('SMTP diagnostic requires a lease and can only address the professional mailbox',async t=>{
 let allowed=false, sent=null,result;
 process.env.RAYUS_DB_SERVICE_ROLE_KEY='mock';process.env.RAYUS_AUTH_URL='https://example.invalid';
 process.env.RAYUS_SMTP_PASSWORD='mock';
 t.mock.method(global,'fetch',async(url,opts)=>{
  assert.ok(url.endsWith('_check'));result=JSON.parse(opts.body).p_result;
  return Response.json(allowed);
 });
 t.mock.method(require('nodemailer'),'createTransport',()=>({sendMail:async m=>{sent=m;return {accepted:[m.to]}}}));
 await deliver('mock',true);assert.equal(sent,null);
 allowed=true;await deliver('mock',true);assert.equal(sent.to,'contato@rayus.space');assert.equal(result,'sent');
});
