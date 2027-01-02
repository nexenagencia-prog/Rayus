'use strict';
const {randomBytes,createHash}=require('node:crypto');
const {getPlan}=require('./rayus-plans');
const sender='contato@rayus.space';
const sha=value=>createHash('sha256').update(value).digest('hex');
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const copy={
 approved:['Pagamento aprovado','O Mercado Pago confirmou seu pagamento.'],
 pending:['Pagamento em análise','A confirmação do Mercado Pago ainda está pendente. Se você já pagou, aguarde e não pague novamente.'],
 rejected:['Pagamento recusado','O Mercado Pago recusou a tentativa. Confira os dados ou escolha outra forma de pagamento.'],
 cancelled:['Pagamento cancelado','Esta tentativa de pagamento foi cancelada. Se ainda quiser assinar, inicie outra compra.'],
 refunded:['Pagamento revertido','O Mercado Pago informou uma reversão nesta compra. Consulte os detalhes no Mercado Pago ou responda a este e-mail.']
};
function compose(o,token){
 const [title,body]=copy[o.state];
 const first=String(o.name||'').trim().split(/\s+/)[0];
 const hello=/^[\p{L}\p{M}'-]{1,40}$/u.test(first)?'Olá, '+first+'!':'Olá!';
 const summary='Plano '+getPlan(o.plan).name+' · '+(o.amount/100).toLocaleString('pt-BR',{currency:'BRL',style:'currency'});
 const activate=o.state==='approved'&&o.activate;
 const retry=['rejected','cancelled'].includes(o.state);
 const note=activate?'Abra o link em até 48 horas para criar uma senha e confirmar seu e-mail. Se já criou a senha, entre com o e-mail da compra.':o.state==='approved'?'Entre com o e-mail usado na compra.':'';
 const href=activate?'https://rayus.space/ativar.html#'+token:retry?'https://lp.rayus.space/':o.state==='approved'?'https://rayus.space/':'';
 const label=activate?'Concluir cadastro':retry?'Ver opções de compra':'Entrar na Rayus';
 const login=activate?'Já tem senha? Entre em https://rayus.space/':'';
 const footer='Dúvidas? Responda a este e-mail. A Rayus nunca pede sua senha por mensagem.';
 const text=[hello,title,summary,body,note,href&&label+' — '+href,login,footer].filter(Boolean).join('\n\n');
 const html='<div lang="pt-BR" style="background:#f5f5f6;padding:24px;font:16px/1.55 Arial;color:#19191b"><div style="max-width:520px;margin:auto;padding:28px;background:white;border-radius:16px"><strong style="letter-spacing:4px">RAYUS</strong><p>'+escape(hello)+'</p><h2>'+title+'</h2><p>'+summary+'</p><p>'+body+'</p><p>'+note+'</p>'+
 (href?'<p><a style="display:inline-block;background:#171719;color:white;padding:12px 20px;text-decoration:none;border-radius:9px" href="'+href+'">'+label+'</a></p>':'')+
 (activate?'<p>Já tem senha? <a href="https://rayus.space/">Entre na Rayus</a>.</p>':'')+'<small>'+footer+'</small></div></div>';
 return {from:{name:'Rayus',address:sender},to:{address:o.email,name:''},subject:'Rayus | '+title,messageId:'<'+o.id+'.'+o.state+'@rayus.space>',text,html,disableFileAccess:true,disableUrlAccess:true};
}
async function rpc(name,body){
 const key=process.env.RAYUS_DB_SERVICE_ROLE_KEY;
 const r=await fetch(process.env.RAYUS_AUTH_URL+'/rest/v1/rpc/rayus_order_mail_'+name,{method:'POST',headers:{apikey:key,...(key.startsWith('sb_secret_')?{}:{Authorization:'Bearer '+key}),'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(6000)});
 if(!r.ok)throw Error('Mail queue unavailable');
 return r.status===204?null:r.json();
}
async function deliver(lease,check=false){
 const token=randomBytes(32).toString('hex');
 const o=check?(await rpc('check',{p_lease:lease,p_result:null})?{email:sender}:null):await rpc('take',{p_lease:lease,p_hash:sha(token)});
 if(!o)return;
 let result='unconfigured';
 const pass=process.env.RAYUS_SMTP_PASSWORD;
 if(!/^[^\s<>@,;:"\\]+@[^\s<>@,;:"\\]+\.[^\s<>@,;:"\\]+$/.test(o.email||''))result='invalid';
 else if(check&&pass?.trim().toLowerCase()===sender)result='invalid';
 else if(pass){
  try{
   const transport=require('nodemailer').createTransport({host:'smtp.hostinger.com',port:465,secure:true,auth:{user:sender,pass},connectionTimeout:8000,greetingTimeout:8000,socketTimeout:15000});
   const info=await transport.sendMail(check?{
    from:{name:'Rayus',address:sender},to:sender,subject:'Rayus | Verificação SMTP '+lease.slice(0,8),
    text:'Esta mensagem foi enviada pelo servidor de produção da Rayus para verificar a conexão com a Hostinger. Nenhuma compra ou conta foi criada.'
   }:compose(o,token));
   result=info.accepted?.length===1?'sent':'failed';
  }catch(e){result=e.code==='EAUTH'?'auth':check&&['ETIMEDOUT','ESOCKET','ECONNECTION','EDNS'].includes(e.code)?'connection':check&&e.responseCode>=400?'rejected':'failed'}
 }
 await rpc(check?'check':'finish',{p_lease:lease,p_result:result});
}
module.exports={compose,deliver,rpc};
