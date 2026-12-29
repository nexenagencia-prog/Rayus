'use strict';
(()=>{
 const auth=document.getElementById('rayusAuth'),shell=document.querySelector('.shell'),form=document.getElementById('rayusAuthForm'),email=document.getElementById('rayusEmail'),password=document.getElementById('rayusPassword'),heading=document.getElementById('rayusAuthHeading'),intro=document.getElementById('rayusAuthIntro'),submit=document.getElementById('rayusAuthSubmit'),notice=document.getElementById('rayusAuthNotice'),emailRow=document.getElementById('rayusEmailRow'),passwordRow=document.getElementById('rayusPasswordRow');
 let mode='login',signup=false,started=false,busy=false,user=null,sessionTimer,sessionIdentity=null;
 let closerInvite=/^#convite=(novo|login)-([a-f0-9]{64})$/.exec(location.hash);
 if(closerInvite)history.replaceState(null,'',location.pathname);
 form.noValidate=true;
 // Device-local vault. Only the platform authenticator can derive its key.
 const bioBox=document.createElement('div'),bioKey='rayus.deviceLogin.v1';
 bioBox.className='rxBio';bioBox.hidden=true;submit.after(bioBox);
 const randomBytes=n=>crypto.getRandomValues(new Uint8Array(n));
 const deviceName=/iPhone|iPad/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1?'Face ID ou Touch ID':'biometria';
 let deviceAvailable=false,activateDevice;
 async function deviceSecret(item,initial){
  let result=initial;
  if(!result){
   const assertion=await navigator.credentials.get({publicKey:{
    challenge:randomBytes(32),userVerification:'required',timeout:60000,
    allowCredentials:[{type:'public-key',id:new Uint8Array(item.id),transports:['internal']}],
    extensions:{prf:{eval:{first:new Uint8Array(item.salt)}}}
   }});
   result=assertion.getClientExtensionResults().prf?.results?.first;
  }
  if(!result)throw Error('PRF indisponível');
  return crypto.subtle.importKey('raw',result,'AES-GCM',false,['encrypt','decrypt']);
 }
 async function enableDevice(account,secret){
  const salt=randomBytes(32),iv=randomBytes(12);
  const credential=await navigator.credentials.create({publicKey:{
   rp:{name:'Rayus'},challenge:randomBytes(32),user:{id:randomBytes(32),name:account,displayName:account},
   pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],
   authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required',residentKey:'preferred'},
   timeout:60000,extensions:{prf:{eval:{first:salt}}}
  }});
  const prf=credential.getClientExtensionResults().prf;
  if(!prf?.enabled&&!prf?.results)throw Error('PRF indisponível');
  const item={salt:[...salt],iv:[...iv],id:[...new Uint8Array(credential.rawId)]};
  const key=await deviceSecret(item,prf.results?.first);
  const plain=new TextEncoder().encode(JSON.stringify([account,secret]));
  try{item.data=[...new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,plain))]}finally{plain.fill(0)}
  localStorage.setItem(bioKey,JSON.stringify(item));
 }
 function deviceControls(){
  bioBox.hidden=true;activateDevice=null;
  if(!deviceAvailable||mode!=='login')return;
  let saved;
  try{saved=localStorage.getItem(bioKey)}catch{return}
  bioBox.replaceChildren();bioBox.hidden=false;
  if(!saved){
   const label=document.createElement('label');label.className='rxBio';
   activateDevice=document.createElement('input');activateDevice.type='checkbox';
   label.append(activateDevice,'Ativar '+deviceName+' após entrar');
   const note=document.createElement('small');note.textContent='Guarda o login criptografado neste navegador. Use apenas em aparelho pessoal.';
   bioBox.append(label,note);return;
  }
  const access=document.createElement('button'),forget=document.createElement('button');
  access.type=forget.type='button';access.textContent='Entrar com '+deviceName;forget.textContent='Desativar';
  forget.onclick=()=>{if(!busy){localStorage.removeItem(bioKey);deviceControls();message('Acesso rápido removido deste navegador.')}};
  access.onclick=async()=>{
   if(busy||mode!=='login')return;
   setBusy(true);
   try{
    const item=JSON.parse(saved),key=await deviceSecret(item);
    const bytes=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(item.iv)},key,new Uint8Array(item.data)));
    try{
     const [account,secret]=JSON.parse(new TextDecoder().decode(bytes));
     await signIn(account,secret,false);
    }finally{bytes.fill(0)}
   }catch(e){message(e.status?e.message:'Acesso rápido indisponível ou cancelado. Entre com sua senha.','error')}
   finally{setBusy(false)}
  };
  bioBox.append(access,forget);
 }
 async function signIn(requested,secret,enroll){
  const proof=window.RayusBrowser.begin();
  const r=await api('login',{email:requested,password:secret,closerToken:closerInvite?.[2]},{'X-Rayus-Browser':proof});
  password.value='';
  if(!r.user?.id||r.user.email.toLowerCase()!==requested)throw Error('A conta retornada não corresponde ao e-mail informado.');
  window.RayusBrowser.remember(r.user.id,proof);
  if(enroll){
   try{await enableDevice(requested,secret);deviceControls()}
   catch{window.alert('Não foi possível ativar o acesso rápido. Seu login com senha continua disponível.')}
  }
  if(closerInvite){closerInvite=null;history.replaceState(null,'','/#closers')}
  await enter(r.user);
 }
 (async()=>{
  if(!window.isSecureContext||!window.PublicKeyCredential||!window.crypto?.subtle)return;
  const caps=await PublicKeyCredential.getClientCapabilities?.();
  if(caps?.['extension:prf']===false)return;
  deviceAvailable=await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  deviceControls();
 })().catch(()=>{});

 const message=(s,kind='')=>{notice.textContent=s;notice.dataset.kind=kind;};
 async function api(action,body,extraHeaders={}){if(['profile-read','profile-save','account-password','account-email'].includes(action)&&body!==undefined)body={...body,accountId:user?.id};const res=await fetch('/api/auth?action='+encodeURIComponent(action),{method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(20000),...(body===undefined?{}:{headers:{'Content-Type':'application/json',...extraHeaders},body:JSON.stringify(body)})});const v=await res.json().catch(()=>({}));if(!res.ok){const e=Error(v.error||'Não foi possível concluir. Tente novamente.');e.status=res.status;throw e;}return v;}

 const el=id=>document.getElementById(id);
 function showAuth(){shell.hidden=true;shell.inert=true;if(shell.dataset.startupPreview==='true'){delete shell.dataset.startupPreview;el('view').replaceChildren();document.body.classList.remove('capture-home','rayus-campaign-theme');}auth.hidden=false;el('rayusAuthLoading').hidden=true;}
 let profile={display_name:'',avatar:''},draftAvatar='',profileReady=false;
 const pd=el('rayusProfileDialog'),status=el('rayusProfileStatus');
 function pmsg(msg,error=false){status.textContent=msg;status.dataset.error=String(error);}
 function avatarInto(node,src,name){node.replaceChildren();if(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(src||'')){const img=document.createElement('img');img.src=src;img.alt='';node.append(img);}else node.textContent=(name||'R').trim().split(/\s+/).slice(0,2).map(x=>x[0]?.toUpperCase()).join('')||'R';}
 function drawProfile(){const custom=String(profile.display_name||'').trim();const name=custom||String(user?.name||'').trim();const greeting=el('rayusProfileGreeting');greeting.textContent=name?'Olá, '+(custom||name.split(/\s+/)[0])+'!':'Olá!';greeting.title=name;avatarInto(el('rayusProfileAvatar'),profile.avatar,name);el('rayusProfileEmail').textContent=user?.email||'';}
 async function loadProfile(prefetch){profileReady=false;const expected=user?.id;try{const early=prefetch?await prefetch:null;if(!sameBrowserSession())return;const r=early?.user?.id===expected&&early.profile?early:await api('profile-read',{});if(!expected||r.user?.id!==expected||user?.id!==expected||!sameBrowserSession())return;profile=r.profile;profileReady=true;user=r.user;}catch{if(!sameBrowserSession()||user?.id!==expected)return;profile={display_name:user?.name||'',avatar:''};}drawProfile();}

 // Inline display-name editing; uses the existing authenticated profile store.
 const profileOpen=el('rayusProfileOpen'), profileGroup=document.createElement('div');
 profileGroup.id='rayusQuickProfile';profileOpen.before(profileGroup);profileGroup.append(profileOpen);
 const quickStyle=document.createElement('style');quickStyle.textContent=
 '#rayusQuickProfile{display:flex;align-items:center;gap:2px;max-width:100%;min-width:0;position:relative;flex-wrap:wrap}'+
 '#rayusQuickProfile #rayusProfileOpen{flex:0 1 auto;min-width:0;max-width:calc(100% - 34px);padding-right:2px}'+
 '#rayusQuickProfile #rayusProfileOpen>span:last-child{display:none!important}'+
 '#rayusQuickProfile button.rayus-name-pencil{display:inline-grid;place-items:center;background:transparent;border:0;color:#a3aaa7;padding:0;width:30px;height:32px;min-height:0;flex:none;box-shadow:none;cursor:pointer;border-radius:5px}'+
 '#rayusQuickProfile button.rayus-name-pencil:hover{color:#fff;background:#ffffff09}'+
 '#rayusQuickProfile button.rayus-name-pencil:focus-visible{outline:2px solid #a7b7ba;outline-offset:2px}'+
 '#rayusQuickProfile .rayus-name-form{display:flex;align-items:center;gap:6px;max-width:100%;min-width:0;flex-wrap:wrap;margin:0}'+
 '#rayusQuickProfile .rayus-name-form input{width:clamp(115px,30vw,230px);max-width:100%;min-width:0;background:#171a19;color:#f2f4f3;border:1px solid #4b5650;border-radius:6px;padding:7px 9px;font-size:16px;box-sizing:border-box}'+
 '#rayusQuickProfile .rayus-name-form button{min-height:32px;font-size:12px;padding:6px 9px;white-space:nowrap}'+
 '#rayusQuickProfile[data-editing=true] #rayusProfileOpen{max-width:44px;flex:none}'+
 '#rayusQuickProfile[data-editing=true] #rayusProfileGreeting{display:none}'+
 '#rayusQuickProfile .rayus-name-feedback{flex:0 0 100%;font-size:11px;color:#c5d6cb;line-height:1.4}'+
 '#rayusQuickProfile .rayus-name-feedback[data-error=true]{color:#ffb5ad}';
 document.head.append(quickStyle);
 const pencil=document.createElement('button');pencil.type='button';pencil.className='rayus-name-pencil';pencil.title='Editar nome de exibição';pencil.setAttribute('aria-label',pencil.title);
 const penSvg=document.createElementNS('http://www.w3.org/2000/svg','svg');for(const [k,v] of Object.entries({width:'13',height:'13',viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.65','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))penSvg.setAttribute(k,v);
 const penPath=document.createElementNS('http://www.w3.org/2000/svg','path');penPath.setAttribute('d','M12 20H4v-8L16 0'.replace('M12 20H4v-8L16 0','M13.5 5.5l5 5M4 20l1.2-5.1L16.8 3.3a2.2 2.2 0 0 1 3.1 0l.8.8a2.2 2.2 0 0 1 0 3.1L9.1 18.8 4 20Z'));penSvg.append(penPath);pencil.append(penSvg);
 const quickForm=document.createElement('form');quickForm.className='rayus-name-form';quickForm.hidden=true;
 const quickName=document.createElement('input');quickName.type='text';quickName.maxLength=100;quickName.required=true;quickName.autocomplete='name';quickName.placeholder='Seu nome ou empresa';quickName.setAttribute('aria-label','Nome de exibição');
 const quickSave=document.createElement('button');quickSave.type='submit';quickSave.textContent='Salvar';
 const quickCancel=document.createElement('button');quickCancel.type='button';quickCancel.className='ghost';quickCancel.textContent='Cancelar';
 const quickFeedback=document.createElement('small');quickFeedback.className='rayus-name-feedback';quickFeedback.setAttribute('role','status');quickFeedback.hidden=true;
 quickForm.append(quickName,quickSave,quickCancel);profileGroup.append(pencil,quickForm,quickFeedback);
 function quickMessage(t,error=false){quickFeedback.textContent=t;quickFeedback.dataset.error=String(error);quickFeedback.hidden=!t;}
 let quickBusy=false;
 function closeQuick(focus=true){profileGroup.dataset.editing='false';quickForm.hidden=true;pencil.hidden=false;quickMessage('');if(focus)pencil.focus();}
 pencil.addEventListener('click',()=>{if(!user||pd.open||quickBusy)return;quickName.value=profile.display_name||user.name||'';quickMessage('');profileGroup.dataset.editing='true';pencil.hidden=true;quickForm.hidden=false;quickName.focus();quickName.select();});
 quickCancel.addEventListener('click',()=>{if(!quickBusy)closeQuick();});
 quickForm.addEventListener('keydown',e=>{if(e.key==='Escape'&&!quickBusy){e.preventDefault();closeQuick();}});
 quickForm.addEventListener('submit',async e=>{e.preventDefault();if(quickBusy||!user)return;const name=quickName.value.trim();if(!name){quickMessage('Digite um nome válido.',true);quickName.focus();return;}quickBusy=true;quickSave.disabled=true;quickCancel.disabled=true;quickName.disabled=true;quickSave.textContent='Salvando…';quickMessage('');
 try{const current=await api('profile-read',{});if(current.user?.id!==user?.id)throw Error('Conta alterada. Atualize a página.');const r=await api('profile-save',{name,avatar:current.profile.avatar||''});profile=r.profile;profileReady=true;drawProfile();closeQuick();quickMessage('Nome atualizado.');setTimeout(()=>{if(profileGroup.dataset.editing!=='true'&&quickFeedback.textContent==='Nome atualizado.')quickMessage('');},2500);}catch(err){quickMessage(err.message||'Não foi possível salvar o nome.',true);}finally{quickBusy=false;quickSave.disabled=false;quickCancel.disabled=false;quickName.disabled=false;quickSave.textContent='Salvar';}});
 el('rayusProfileOpen').addEventListener('click',async()=>{if(!user||quickBusy)return;if(profileGroup.dataset.editing==='true')closeQuick(false);el('rayusProfileName').value=profile.display_name||user.name||'';draftAvatar=profile.avatar||'';avatarInto(el('rayusProfilePreview'),draftAvatar,el('rayusProfileName').value);pmsg('');pd.showModal();if(!profileReady){await loadProfile();if(!pd.open)return;if(profileReady){el('rayusProfileName').value=profile.display_name||user.name||'';draftAvatar=profile.avatar||'';avatarInto(el('rayusProfilePreview'),draftAvatar,el('rayusProfileName').value);}else pmsg('Não foi possível carregar seu perfil. Feche e tente novamente.',true);}});
 el('rayusProfileClose').addEventListener('click',()=>pd.close());
 pd.addEventListener('close',()=>{el('rayusProfilePassword').reset();el('rayusProfileChangeEmail').reset();el('rayusProfileFile').value='';});
 el('rayusProfileLogout').addEventListener('click',()=>{pd.close();el('rayusSignOut').click();});
 el('rayusProfileName').addEventListener('input',()=>avatarInto(el('rayusProfilePreview'),draftAvatar,el('rayusProfileName').value));
 el('rayusProfileRemove').addEventListener('click',()=>{draftAvatar='';el('rayusProfileFile').value='';avatarInto(el('rayusProfilePreview'),'',el('rayusProfileName').value);});
 el('rayusProfileFile').addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024){pmsg('Escolha uma foto JPG, PNG ou WebP de até 10 MB.',true);e.target.value='';return;}const url=URL.createObjectURL(file);try{const im=new Image();im.src=url;await im.decode();const c=document.createElement('canvas');c.width=c.height=240;const ctx=c.getContext('2d');ctx.fillStyle='#202522';ctx.fillRect(0,0,240,240);const side=Math.min(im.width,im.height);ctx.drawImage(im,(im.width-side)/2,(im.height-side)/2,side,side,0,0,240,240);let data=c.toDataURL('image/jpeg',.8);if(data.length>90000)data=c.toDataURL('image/jpeg',.5);if(data.length>90000)throw Error();draftAvatar=data;avatarInto(el('rayusProfilePreview'),draftAvatar,el('rayusProfileName').value);pmsg('Foto pronta. Salve o perfil para aplicar.');}catch{pmsg('Não foi possível processar a foto.',true);}finally{URL.revokeObjectURL(url);}});
 function bindProfileForm(id,handler){el(id).addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('[type=submit]');if(button.disabled)return;button.disabled=true;pmsg('');try{await handler(form);}catch(e){pmsg(e.message||'Não foi possível concluir.',true);}finally{button.disabled=false;}});}
 bindProfileForm('rayusProfileForm',async()=>{if(!profileReady)throw Error('Reabra o perfil para carregar seus dados.');const r=await api('profile-save',{name:el('rayusProfileName').value.trim(),avatar:draftAvatar});profile=r.profile;drawProfile();pmsg('Perfil atualizado.');});
 bindProfileForm('rayusProfilePassword',async form=>{const b=Object.fromEntries(new FormData(form));if(b.password!==b.confirmation)throw Error('As novas senhas não coincidem.');const r=await api('account-password',{currentPassword:b.currentPassword,password:b.password});form.reset();pmsg(r.reauth?'Senha alterada. Use a nova senha no próximo acesso.':'Senha alterada com sucesso.');});
 bindProfileForm('rayusProfileChangeEmail',async form=>{const b=Object.fromEntries(new FormData(form));const r=await api('account-email',b);form.reset();pmsg(r.message);});

 function setMode(m,clear=true){mode=m;auth.dataset.screen=m;auth.querySelector('.access-more')?.removeAttribute('open');deviceControls();heading.textContent={login:'Acesse sua conta',signup:'Crie sua conta',recover:'Recupere sua senha',resend:'Confirme seu e-mail',password:'Crie uma nova senha',confirm:tokenType==='recovery'?'Redefina sua senha':'Confirme seu e-mail'}[m];intro.textContent={login:'Entre no seu workspace e encontre novas oportunidades.',signup:'Comece sua jornada de prospecção com a RAYUS.',recover:'Receba um link da RAYUS para recuperar seu acesso.',resend:'Solicite um novo link de confirmação da sua conta.',password:'Defina uma nova senha para sua conta.',confirm:tokenType==='recovery'?'Valide seu link de recuperação para cadastrar uma nova senha.':'Confirme o endereço para acessar seu workspace.'}[m];submit.textContent={login:'Entrar',signup:'Criar conta',recover:'Enviar link',resend:'Reenviar confirmação',password:'Salvar senha',confirm:tokenType==='recovery'?'Redefinir senha':'Confirmar e acessar'}[m];emailRow.hidden=['password','confirm'].includes(m);email.required=!emailRow.hidden;passwordRow.hidden=['recover','resend','confirm'].includes(m);password.required=!passwordRow.hidden;password.autocomplete=m==='login'?'current-password':'new-password';password.minLength=['signup','password'].includes(m)?10:0;document.getElementById('rayusAuthNav').hidden=['confirm','password'].includes(m);submit.disabled=(m==='signup'&&!signup);if(clear)message('');if(m==='signup'&&!signup)message('Disponível em breve. As contas existentes já podem acessar.');}
 function setBusy(v){busy=v;submit.disabled=v||(mode==='signup'&&!signup);if(v&&mode==='recover')submit.textContent='Enviando link…';else if(mode==='recover')submit.textContent='Enviar link';form.setAttribute('aria-busy',String(v));}
 function loadScript(path){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=path;s.onload=resolve;s.onerror=()=>reject(Error('Não foi possível carregar o workspace. Atualize a página.'));document.head.appendChild(s);});}
 async function prepareWorkspace(u,requestPromise){
  const bound=window.RayusBrowser.identity(),key='rayus.pilot.v1:'+u.id, mk=key+'.sync';const ctx={revision:0,status:'offline',dirty:false};window.RAYUS_WORKSPACE=ctx;
  try{const raw=localStorage.getItem(key);let meta={};try{meta=JSON.parse(localStorage.getItem(mk)||'{}')||{};}catch{}const prepared=requestPromise?await requestPromise:null;const r=prepared?.ok?prepared:await fetchWorkspace();if(!r?.ok)throw Error();const d=await r.json(),current=window.RayusBrowser.identity();if(!bound||bound.id!==u.id||current?.id!==bound.id||current.proof!==bound.proof||d.accountId!==u.id)throw Error('Conta alterada');const remote=d.workspace;
   if(remote){ctx.revision=Number(remote.revision);const remoteRaw=JSON.stringify(remote.data);let localReset;try{localReset=JSON.parse(raw||'{}')?._workspaceReset}catch{}if(remote.data?._workspaceReset&&remote.data._workspaceReset!==localReset){if(raw&&raw!==remoteRaw&&(meta.dirty||!meta.revision)){ctx.status='conflict';return;}localStorage.removeItem('rayus:crm:examples:v1:'+u.id);localStorage.removeItem('rayus:crm:examples:v1:'+u.id+':visual');localStorage.setItem(key,remoteRaw);localStorage.setItem(mk,JSON.stringify({revision:ctx.revision,dirty:false}));ctx.status='synced';return;}if(raw&&raw!==remoteRaw&&(meta.dirty||!meta.revision)&&Number(meta.revision||0)!==ctx.revision){ctx.status='conflict';return;}
    if(raw&&meta.dirty&&Number(meta.revision)===ctx.revision){ctx.dirty=true;ctx.status='pending';return;}
    if(raw!==remoteRaw)localStorage.setItem(key,remoteRaw);if(meta.revision!==ctx.revision||meta.dirty!==false)localStorage.setItem(mk,JSON.stringify({revision:ctx.revision,dirty:false}));ctx.status='synced';
   }else{ctx.dirty=!!raw;ctx.status=raw?'pending':'ready';localStorage.setItem(mk,JSON.stringify({revision:0,dirty:!!raw}));}
  }catch{ctx.status='offline';}
 }
 // A suspended tab may resume before the network is ready. Only a confirmed
 // account/session/access change may replace the page; keep the live DOM otherwise.
 let sessionRecovery=null,checkingSession=false,accessChanging=false,lastSessionCheck=0,sessionRetry=null;
 const sameBrowserSession=()=>{const identity=window.RayusBrowser.identity();return !!(sessionIdentity&&identity?.id===sessionIdentity.id&&identity.proof===sessionIdentity.proof);};
 function invalidSession(){const e=Error('Sessão inválida.');e.sessionInvalid=true;return e;}
 function resetForAccessChange(path){if(accessChanging)return;accessChanging=true;clearInterval(sessionTimer);clearTimeout(sessionRetry);shell.inert=true;shell.hidden=true;if(path)location.replace(path);else location.reload();}
 function recoverSession(){if(sessionRecovery)return sessionRecovery;sessionRecovery=(async()=>{
  if(!user||!sameBrowserSession())throw invalidSession();
  let x=await api('session');
  if(!x.user){
   try{x=await api('refresh',{});}
   catch(e){
    if(e.status!==401&&e.status!==403)throw e;
    // Another tab may already have renewed the same cookie. Verify once more.
    x=await api('session');if(!x.user)throw invalidSession();
   }
  }
  if(!sameBrowserSession()||!x.user||x.user.id!==user.id)throw invalidSession();
  user=x.user;return true;
 })().finally(()=>{sessionRecovery=null;});return sessionRecovery;}window.RayusRefreshSession=recoverSession;
 const checkBilling=()=>fetch('/api/billing?action=status',{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(12000)}).then(async b=>({ok:b.ok,data:await b.json()})).catch(()=>null);
 async function verifyBillingAccess(){const d=await checkBilling();if(!sameBrowserSession())throw invalidSession();if(!d?.ok||!d.data.available)return;const id=d.data.owner?'owner':d.data.plan||'start';if(!d.data.active&&!d.data.owner){resetForAccessChange('/checkout.html');return;}if(id!==window.RAYUS_PLAN?.id||!!d.data.closer!==!!window.RAYUS_PLAN?.closer)resetForAccessChange();}
 async function verifyVisibleSession(force=false){
  if(!started||!user||accessChanging)return;
  if(!sameBrowserSession()){resetForAccessChange();return;}
  if(document.hidden||checkingSession||(!force&&Date.now()-lastSessionCheck<30000))return;
  checkingSession=true;lastSessionCheck=Date.now();clearTimeout(sessionRetry);
  try{const oldEmail=user.email,oldName=user.name;await recoverSession();await verifyBillingAccess();if(!accessChanging&&(user.email!==oldEmail||user.name!==oldName)){el('rayusAccountEmail').textContent=user.email;drawProfile();}}
  catch(e){if(e.sessionInvalid||!sameBrowserSession())resetForAccessChange();else sessionRetry=setTimeout(()=>void verifyVisibleSession(true),30000);}
  finally{checkingSession=false;}
 }
 const fetchWorkspace=()=>fetch('/api/workspace',{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(10000)}).catch(()=>null);
 async function initialSession(preflight){
  if(preflight?.session){const r=await preflight.session,current=window.RayusBrowser.identity();if(current?.id!==preflight.identity.id||current.proof!==preflight.identity.proof)throw invalidSession();try{if(r?.ok)return await r.json();}catch{}}
  return api('session');
 }
 async function enter(u,preflight,verifiedAccess){
  const identity=window.RayusBrowser.identity();
  if(!u?.id||!u.email||identity?.id!==u.id)throw Error('Sessão não corresponde à conta deste navegador. Entre novamente.');
  if(started)return;
  if(new URLSearchParams(location.search).get('checkout')==='1'){location.replace('/checkout.html');return;}
  started=true;user=u;sessionIdentity=identity;profile={display_name:'',avatar:''};draftAvatar='';profileReady=false;
  window.RAYUS_USER=Object.freeze({id:u.id,email:u.email});
  const ready=preflight?.identity?.id===identity.id&&preflight.identity.proof===identity.proof?preflight:null;
  const ownerAccess=verifiedAccess?.accountId===u.id&&verifiedAccess.owner===true&&verifiedAccess.available===true&&verifiedAccess.active===true;
  const billing=ownerAccess?Promise.resolve({ok:true,data:verifiedAccess}):ready?.billing?ready.billing.then(d=>d?.ok&&d.data?.available?d:checkBilling()):checkBilling();
  const workspace=prepareWorkspace(u,ready?.workspace);
  const decision=await billing;
  if(!sameBrowserSession()){resetForAccessChange();return;}
  if(!decision?.ok||!decision.data?.available){started=false;showAuth();message('Sua conta foi autenticada, mas não foi possível verificar o acesso agora. Atualize a página para continuar sem criar outra conta.','error');return;}
  if(!decision.data.active&&!decision.data.owner){shell.hidden=true;shell.inert=true;location.replace('/checkout.html');return;}
  window.RAYUS_PLAN=Object.freeze({id:decision.data.owner?'owner':decision.data.plan||'start',active:!!decision.data.active,owner:!!decision.data.owner,complimentary:decision.data.complimentary===true,closer:decision.data.closer===true});
  if(decision.data.closer&&!location.hash)history.replaceState(null,'','/#closers');
  // Render the static chrome immediately; do not show a second loading screen.
  // Keep all controls inert until the validated workspace and app are ready.
  if(shell.dataset.startupPreview!=='true')window.RayusStartup?.showAuthenticatedFrame();
  auth.hidden=true;shell.hidden=false;shell.inert=true;el('rayusAuthLoading').hidden=true;
  el('rayusAccountEmail').textContent=u.email;drawProfile();void loadProfile(ready?.profile);
  window.RayusStartup?.paintAuthorizedSearch?.(identity);
  try{
   // Paint the reconciled history even if the app bundle is still compiling.
   await Promise.all([workspace.then(()=>{if(sameBrowserSession())window.RayusStartup?.paintAuthorizedSearch?.(identity);}),loadScript(auth.dataset.gmail)]);
   if(!sameBrowserSession()){resetForAccessChange();return;}
   await loadScript(auth.dataset.app);
   if(!sameBrowserSession()){resetForAccessChange();return;}
   delete shell.dataset.startupPreview;shell.inert=false;
  }catch(e){started=false;showAuth();message(e.message,'error');return;}
  lastSessionCheck=Date.now();sessionTimer=setInterval(()=>void verifyVisibleSession(true),10*60*1000);
 }
 let tokenHash='',tokenType='',recoveryToken='',linkSession=null;
 form.addEventListener('submit',async e=>{e.preventDefault();if(busy)return;if(!emailRow.hidden){email.value=email.value.trim();if(!email.validity.valid){message('Digite um e-mail válido para continuar.','error');email.focus();return;}}if(!passwordRow.hidden&&(!password.value||(['signup','password'].includes(mode)&&password.value.length<10))){message(mode==='login'?'Digite sua senha.':'Escolha uma senha de pelo menos 10 caracteres.','error');password.focus();return;}setBusy(true);message(mode==='recover'?'Solicitando o link de recuperação…':'');try{
  if(mode==='login'){await signIn(email.value.trim().toLowerCase(),password.value,activateDevice?.checked)}
  else if(mode==='signup'||mode==='recover'||mode==='resend'){const r=await api(mode,{email:email.value.trim(),...(mode==='signup'?{password:password.value,closerToken:closerInvite?.[2]}:{})});password.value='';if(mode==='signup'){closerInvite=null;signup=false;setMode('login');}message(r.message,'ok');}
  else if(mode==='confirm'){const r=linkSession?await api('complete-link',linkSession):await api('confirm',{token_hash:tokenHash,type:tokenType});tokenHash='';linkSession=null;if(r.recovery){recoveryToken=r.recoveryToken||'';if(!recoveryToken)throw Error('Solicite um novo link de recuperação.');setMode('password');}else{if(window.RayusBrowser.identity()){location.replace(location.pathname);return;}email.value=r.email||'';setMode('login');message('E-mail confirmado. Entre com a sua senha.','ok');}}
  else if(mode==='password'){if(recoveryToken){const r=await api('recovery-password',{password:password.value,access_token:recoveryToken});recoveryToken='';password.value='';if(window.RayusBrowser.identity()){location.replace(location.pathname);return;}email.value=r.email||'';setMode('login');message('Senha atualizada. Entre com sua nova senha.','ok');}else{await api('password',{password:password.value});password.value='';const r=await api('session');await enter(r.user);}}
 }catch(e){message(e.name==='TimeoutError'||e.name==='AbortError'?'A solicitação demorou demais. Confira seu e-mail antes de tentar novamente.':e.message,'error');}finally{setBusy(false);}});
 document.querySelectorAll('[data-auth-mode]').forEach(b=>b.addEventListener('click',()=>{if(!busy){if(b.dataset.authMode==='signup'){location.assign('/purchase.html');return;}password.value='';setMode(b.dataset.authMode);}}));
 document.getElementById('rayusShowPassword').addEventListener('click',e=>{const show=password.type==='password';password.type=show?'text':'password';e.currentTarget.textContent=show?'Ocultar':'Mostrar';});
 document.getElementById('rayusSignOut').addEventListener('click',async e=>{const button=e.currentTarget;if(button.disabled)return;button.disabled=true;const label=button.querySelector('span');if(label)label.textContent='Saindo…';try{await api('logout',{});try{window.RayusGmail?.endSession?.()}catch{}window.RayusBrowser.forget();clearInterval(sessionTimer);shell.hidden=true;location.replace(location.pathname);}catch{button.disabled=false;if(label)label.textContent='Sair da conta';window.alert('Não foi possível sair. Tente novamente.');}});
 window.addEventListener('pageshow',e=>{if(e.persisted)void verifyVisibleSession(true);});
 window.addEventListener('storage',e=>{if((e.key===window.RayusBrowser.key||e.key===null)&&started&&user&&!sameBrowserSession())resetForAccessChange();});
 window.addEventListener('focus',()=>void verifyVisibleSession());document.addEventListener('visibilitychange',()=>void verifyVisibleSession());
 window.addEventListener('online',()=>void verifyVisibleSession(true));
 (async()=>{try{
 if(closerInvite&&(await api('closer-link',{token:closerInvite[2]})).used){
  closerInvite=null;history.replaceState(null,'','/#closers');
 }
 if(closerInvite){
  signup=closerInvite[1]==='novo';showAuth();setMode(signup?'signup':'login');
  heading.textContent=signup?'Crie seu acesso de closer':'Acesso de closer';
  intro.textContent='Use o e-mail que recebeu o convite e crie uma senha de pelo menos 10 caracteres.';
  submit.textContent=signup?'Criar acesso':'Entrar e aceitar convite';
  document.getElementById('rayusAuthNav').hidden=true;
  if(!signup)message('Use o e-mail convidado e sua senha atual da Rayus.','ok');
  return;
 }
 const h=new URLSearchParams(location.hash.slice(1));if(h.has('access_token')||h.has('refresh_token')||h.has('error')||h.has('error_code')){history.replaceState(null,'',location.pathname+location.search);if(h.get('type')==='recovery'&&h.get('access_token')){recoveryToken=h.get('access_token');showAuth();setMode('password');return;}if(['signup','email','magiclink'].includes(h.get('type'))&&h.get('access_token')&&h.get('refresh_token')){linkSession={access_token:h.get('access_token'),refresh_token:h.get('refresh_token')};tokenType='email';showAuth();setMode('confirm');return;}if(h.has('error')||h.has('error_code')){setMode('login');showAuth();message('Link inválido ou expirado. Solicite um novo e-mail de recuperação.','error');return;}}const p=new URLSearchParams(location.search);if(p.get('mode')==='switch'){try{sessionStorage.removeItem('rayus.checkout.email')}catch{}history.replaceState(null,'',location.pathname+location.hash);}const preflight=window.RayusStartup?.take()||null,r=await initialSession(preflight);signup=r.signup===true;tokenHash=p.get('token_hash')||'';tokenType=p.get('type')||'';if(tokenHash&&['email','recovery'].includes(tokenType)){history.replaceState(null,'',location.pathname+location.hash);showAuth();setMode('confirm');return;}if(r.user&&window.RayusBrowser.identity()?.id===r.user.id){await enter(r.user,preflight,r.startupAccess);return;}if(window.RayusBrowser.identity()){try{const s=await api('refresh',{});if(s.user&&window.RayusBrowser.identity()?.id===s.user.id){await enter(s.user);return;}}catch{}}setMode(p.get('mode')==='recover'?'recover':p.get('mode')==='resend'||p.get('next')==='resend'?'resend':'login');showAuth();}catch{setMode(new URLSearchParams(location.search).get('mode')==='recover'?'recover':'login');showAuth();message('Não foi possível verificar sua sessão. Tente entrar novamente.','error');}finally{document.getElementById('rayusAuthLoading').hidden=true;}})();
})();