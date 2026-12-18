'use strict';
/* Gmail pilot: short-lived OAuth access in this authenticated browser tab only. Reload-safe sessionStorage, no refresh tokens, localStorage bearer tokens or server-side mailbox access. */
window.RayusGmail=(()=>{
 const SEND='https://www.googleapis.com/auth/gmail.send',META='https://www.googleapis.com/auth/gmail.metadata';
 let config={enabled:false},loaded=false,token='',expires=0,email='',scopes=new Set(),records=[],busy=false,checking=false,connecting=false,scriptReady=false,sequence=0;
 const emit=(detail={})=>window.dispatchEvent(new CustomEvent('rayus-gmail-change',{detail}));
 const sessionLimit=()=>config.enabled?Math.min(200,Math.max(0,Number(config.sessionLimit)||20)):0;
 const owner=window.RAYUS_USER?.id,proof=window.RayusBrowser?.identity()?.proof;
 const storageKey='rayus.gmail.tab.v1:'+owner;
 const sameAccount=()=>!!owner&&!!proof&&window.RAYUS_USER?.id===owner&&window.RayusBrowser?.identity()?.id===owner&&window.RayusBrowser?.identity()?.proof===proof;
 const active=()=>sameAccount()&&!!token&&Date.now()<expires-10000;
 function saveSession(){if(!sameAccount()||!config.enabled)return;try{sessionStorage.setItem(storageKey,JSON.stringify({owner,proof,clientId:config.clientId,token,expires,email,scopes:[...scopes],records}))}catch{/* current page authorization remains intact */}}
 function clearSession(){try{sessionStorage.removeItem(storageKey)}catch{}}
 function restoreSession(){
  if(!sameAccount()||!config.enabled)return;
  try{const v=JSON.parse(sessionStorage.getItem(storageKey)||'null');if(!v||v.owner!==owner||v.proof!==proof||v.clientId!==config.clientId||!validEmail(v.email)){clearSession();return}
   email=v.email;records=Array.isArray(v.records)?v.records.filter(r=>r&&typeof r.id==='string'&&typeof r.thread==='string'&&validEmail(r.recipient)&&typeof r.subject==='string'&&typeof r.campaignId==='string'&&Number.isFinite(r.started)).slice(0,200):[];
   if(typeof v.token==='string'&&v.token&&Number.isFinite(v.expires)&&v.expires>Date.now()+10000&&v.expires<Date.now()+7200000&&Array.isArray(v.scopes)&&v.scopes.includes(SEND)){token=v.token;expires=v.expires;scopes=new Set(v.scopes)}else{token='';expires=0;scopes.clear();saveSession()}
  }catch{clearSession()}
 }
 function expire(){sequence++;token='';expires=0;scopes.clear();busy=false;checking=false;connecting=false;saveSession();emit();}

 const status=()=>({loaded,enabled:config.enabled===true,scriptReady,connected:active(),email:active()?email:'',metadata:active()&&scopes.has(META),send:active()&&scopes.has(SEND),busy,checking,connecting,sent:active()?records.length:0,remaining:active()?Math.max(0,sessionLimit()-records.length):0,sessionLimit:sessionLimit(),replies:active()?records.filter(r=>r.replied).length:0,records:active()?records.map(r=>({recipient:r.recipient,subject:r.subject,replied:r.replied,campaignId:r.campaignId})):[]});
 function reset(){sequence++;token='';expires=0;email='';scopes.clear();records=[];busy=false;checking=false;connecting=false;clearSession();}
 const validEmail=s=>typeof s==='string'&&s.length<=254&&/^[a-z0-9.!#$%&'*+/=?^_~-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(s)&&!/[\r\n]/.test(s);
 function loadGIS(){if(!config.enabled||document.getElementById('rayus-gis'))return;const s=document.createElement('script');s.id='rayus-gis';s.src='https://accounts.google.com/gsi/client';s.async=true;s.onload=()=>{scriptReady=!!window.google?.accounts?.oauth2;emit()};s.onerror=()=>emit({error:'Não foi possível carregar a autorização Google.'});document.head.appendChild(s);}
 fetch('/api/gmail-config',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('config');return r.json()}).then(c=>{if(!sameAccount())return;config=c;loaded=true;if(config.enabled){restoreSession();loadGIS()}else clearSession();emit()}).catch(()=>{loaded=true;emit()});
 async function connect(withReplies=false){
  if(!sameAccount()||!config.enabled||!scriptReady||!window.google?.accounts?.oauth2)throw Error('Integração ainda não habilitada.');
  if(connecting||busy||checking)throw Error('Aguarde a operação atual.');
  connecting=true;const seq=++sequence;emit();
  return new Promise((resolve,reject)=>{
   const fail=message=>{if(seq===sequence){connecting=false;emit()}reject(Error(message));};
   try{
    const client=google.accounts.oauth2.initTokenClient({client_id:config.clientId,scope:['openid','email',SEND].join(' '),include_granted_scopes:false,
     callback:async response=>{
      if(seq!==sequence||!sameAccount())return reject(Error('Conexão cancelada.'));
      if(response.error||!response.access_token)return fail('Autorização Google não concluída.');
      const newScopes=new Set(String(response.scope||'').split(/\s+/));
      if(!newScopes.has(SEND))return fail('Autorize o envio pelo Gmail para continuar.');
      try{
       const res=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:'Bearer '+response.access_token},cache:'no-store'});
       if(!res.ok)throw Error();const account=await res.json();
       if(seq!==sequence||!sameAccount())return reject(Error('Conexão cancelada.'));
       if(account.email_verified!==true||!validEmail(account.email))throw Error();
       if(email.toLowerCase()!==account.email.toLowerCase())records=[];
       token=response.access_token;email=account.email;expires=Date.now()+Math.max(0,Number(response.expires_in||0))*1000;scopes=newScopes;connecting=false;saveSession();emit();resolve(status());
      }catch{return fail('Não foi possível confirmar a identidade da conta Google.');}
     },error_callback:()=>fail('A janela de autorização foi fechada ou bloqueada.')});
    client.requestAccessToken({prompt:'select_account'});
   }catch{return fail('Não foi possível abrir a autorização do Google.');}
  });
 }
 function endSession(){const old=token;reset();emit();if(old&&window.google?.accounts?.oauth2)google.accounts.oauth2.revoke(old,()=>{});}
 function disconnect(){if(busy||checking)throw Error('Aguarde a operação atual.');endSession();}
 async function api(path,method='GET',body,seq=sequence){
  if(!active()||seq!==sequence)throw Error('Reconecte o Gmail para continuar.');
  const r=await fetch('https://gmail.googleapis.com/gmail/v1/users/me/'+path,{method,headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),cache:'no-store'});
  if(seq!==sequence||!sameAccount())throw Error('A conta foi desconectada.');
  if(r.status===401){expire();throw Error('Sessão Gmail expirada. Autorize novamente.');}
  if(r.status===429||r.status===403)throw Error('Envio ou acesso limitado pelo Google. Confira a autorização e a cota da conta.');
  if(!r.ok)throw Error('O Gmail não concluiu a operação. Código '+r.status+'.');return r.json();
 }
 const b64=s=>{const bytes=new TextEncoder().encode(s);let out='';for(let i=0;i<bytes.length;i+=8192)out+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(out)};
 const wrap=s=>s.match(/.{1,76}/g)?.join('\r\n')||'';
 const htmlEscape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function mime({recipient,subject,body,banner},sender){
  const related='rayus-'+crypto.randomUUID(),alt=related+'-alt';
  const html='<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto"><div style="padding:20px;white-space:pre-line">'+htmlEscape(body)+'</div>'+(banner?'<img src="cid:rayus-banner" width="600" alt="Banner comercial" style="display:block;width:100%;max-width:600px;height:auto">':'')+'</div>';
  const lines=['From: '+sender,'To: '+recipient,'Subject: =?UTF-8?B?'+b64(subject)+'?=','MIME-Version: 1.0','Content-Type: multipart/related; boundary="'+related+'"','','--'+related,'Content-Type: multipart/alternative; boundary="'+alt+'"','','--'+alt,'Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',wrap(b64(body)),'--'+alt,'Content-Type: text/html; charset=UTF-8','Content-Transfer-Encoding: base64','',wrap(b64(html)),'--'+alt+'--'];
  if(banner)lines.push('--'+related,'Content-Type: image/jpeg; name="banner.jpg"','Content-Transfer-Encoding: base64','Content-ID: <rayus-banner>','Content-Disposition: inline; filename="banner.jpg"','',wrap(banner.split(',')[1]));
  lines.push('--'+related+'--','');return b64(lines.join('\r\n')).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 }
 async function send(d){
  if(!active()||!scopes.has(SEND))throw Error('Conecte sua conta Gmail.');
  if(busy||connecting||checking)throw Error('Aguarde a operação atual.');
  if(d.authorized!==true)throw Error('Confirme que o destinatário autorizou esta mensagem.');
  if(!validEmail(d.recipient)||typeof d.subject!=='string'||!d.subject.trim()||d.subject.length>150||/[\r\n]/.test(d.subject)||typeof d.body!=='string'||!d.body.trim()||d.body.length>6000)throw Error('Confira destinatário, assunto e mensagem.');
  if(d.banner&&(!/^data:image\/jpeg;base64,[a-z0-9+/=]+$/i.test(d.banner)||d.banner.length>2500000))throw Error('Banner inválido ou grande demais para o piloto.');
  if(records.length>=sessionLimit())throw Error('Limite de '+sessionLimit()+' envios nesta sessão atingido. Respeite também a cota e as regras do Gmail.');
  const seq=sequence,started=Date.now(),recipient=d.recipient.toLowerCase();
  if(records.some(r=>r.recipient===recipient&&r.subject===d.subject&&r.campaignId===(d.campaignId||'')))throw Error('Esta mensagem já foi enviada nesta sessão.');
  busy=true;emit();
  try{const m=await api('messages/send','POST',{raw:mime(d,email)},seq);if(!m.id||!m.threadId)throw Error('O Gmail não retornou a confirmação completa. Verifique os enviados antes de tentar novamente.');
   records.push({id:m.id,thread:m.threadId,recipient,subject:d.subject,campaignId:d.campaignId||'',started,replied:false});saveSession();emit();return true;
  }finally{if(seq===sequence){busy=false;emit()}}
 }
 function fromAddress(v){const match=String(v||'').match(/<([^<>]+)>/);return String(match?match[1]:v||'').trim().toLowerCase();}
 async function check(){
  if(!active()||!scopes.has(META)||busy||checking||connecting)return 0;
  const seq=sequence;checking=true;emit();let count=0;
  try{
   for(const r of records.filter(x=>!x.replied)){
    const t=await api('threads/'+encodeURIComponent(r.thread)+'?format=metadata&metadataHeaders=From','GET',null,seq);
    const reply=(t.messages||[]).some(m=>m.id!==r.id&&Number(m.internalDate||0)>=r.started-10000&&!(m.labelIds||[]).some(l=>['SENT','DRAFT','SPAM','TRASH'].includes(l))&&fromAddress((m.payload?.headers||[]).find(h=>h.name.toLowerCase()==='from')?.value)===r.recipient);
    if(reply){r.replied=true;count++;saveSession();}
   }
   return count;
  }finally{if(seq===sequence){checking=false;emit({newReplies:count})}}
 }
 // Poll only while this tab is visible. No mailbox access after session ends.
 setInterval(()=>{if(document.visibilityState==='visible'&&active()&&scopes.has(META)&&records.some(r=>!r.replied))check().catch(()=>{});if(token&&!sameAccount()){reset();emit()}else if(token&&!active())expire()},60000);
 return Object.freeze({status,connect,disconnect,endSession,send,check});
})();