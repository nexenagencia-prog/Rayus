'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const path=require('node:path');
const browser=fs.readFileSync(path.join(__dirname,'../browser-session.js'),'utf8');
const auth=fs.readFileSync(path.join(__dirname,'../auth.js'),'utf8');
const index=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const id='11111111-1111-4111-8111-111111111111',proof='a'.repeat(64),other='22222222-2222-4222-8222-222222222222';
const storageKey='rayus.browser.identity.v2';
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function deferred(){let resolve;const promise=new Promise(r=>resolve=r);return {resolve,promise}}
function setupBrowser(url='https://rayus.space/#workspace',remember=true){
 const storage=new Map(),calls=[],gates=[],events={},shell={hidden:true,inert:true,dataset:{}},view={innerHTML:''},loading={hidden:false},crumb={textContent:''},classes=new Set();
 if(remember)storage.set(storageKey,JSON.stringify({id,proof}));
 const location=new URL(url);location.reload=()=>calls.push({reload:true});
 const document={documentElement:{dataset:{},style:{}},body:{classList:{toggle:(k,v)=>v?classes.add(k):classes.delete(k)}},querySelector:()=>shell,getElementById:k=>({view,rayusAuthLoading:loading,crumb})[k],querySelectorAll:()=>[]};
 const window={fetch:(input,init)=>{const d=deferred();gates.push(d);calls.push({url:input,headers:init.headers,method:init.method});return d.promise},addEventListener:(n,f)=>events[n]=f};
 const localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
 vm.runInContext(browser,vm.createContext({window,location,localStorage,document,URL,URLSearchParams,Request,Headers,AbortSignal,crypto:require('crypto').webcrypto}));
 return {window,calls,gates,events,shell,view,loading,crumb,classes,storage,document};
}
function authHarness(){
 const shell={hidden:false,inert:true,dataset:{startupPreview:'true'}},authEl={hidden:true,dataset:{gmail:'gmail.js',app:'app.js'}},window={RayusBrowser:{identity:()=>currentIdentity},RayusStartup:{showAuthenticatedFrame:()=>calls.push('frame'),paintAuthorizedSearch:()=>calls.push('history paint')}};
 const calls=[],storage=new Map(),els={rayusAuthLoading:{hidden:true},rayusAccountEmail:{textContent:''},view:{replaceChildren(){}}};
 let currentIdentity={id,proof},billingResponse={ok:true,data:{active:true,available:true,plan:'start'}},workspaceResponse={ok:true,json:async()=>({accountId:id,workspace:null})};
 const context=vm.createContext({window,started:false,user:null,sessionIdentity:null,profile:{},draftAvatar:'',profileReady:false,auth:authEl,shell,el:k=>els[k],location:{search:'',replace:v=>calls.push(v)},URLSearchParams,document:{body:{classList:{remove(){}}}},
  api:async()=>({user:{id,email:'test@rayus.example'}}),invalidSession:()=>Error('Sessão inválida.'),sameBrowserSession:()=>{const x=window.RayusBrowser.identity(),u=vm.runInContext('sessionIdentity',context);return x?.id===u?.id&&x?.proof===u?.proof},
  resetForAccessChange:()=>{shell.hidden=true;shell.inert=true;calls.push('reset')},
  checkBilling:async()=>{calls.push('billing fallback');return billingResponse},fetchWorkspace:async()=>{calls.push('workspace fallback');return workspaceResponse},
  drawProfile:()=>calls.push('profile draw'),loadProfile:async()=>calls.push('profile loaded'),loadScript:async k=>calls.push(k),
  showAuth:()=>{shell.hidden=true;shell.inert=true;authEl.hidden=false;calls.push('login')},message:t=>calls.push(t),Date,setInterval:()=>1,lastSessionCheck:0,sessionTimer:0,
  localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}});
 const prepare=auth.slice(auth.indexOf(' async function prepareWorkspace('),auth.indexOf(' // A suspended tab'));
 const enter=auth.slice(auth.indexOf(' async function initialSession('),auth.indexOf(' let tokenHash'));
 vm.runInContext(prepare+enter,context);
 return {window,shell,calls,storage,authEl,els,context,setIdentity:v=>currentIdentity=v,setBilling:v=>billingResponse=v,setWorkspace:v=>workspaceResponse=v,enter:(p,access)=>{context.preflight=p;context.access=access;return vm.runInContext("enter({id:'"+id+"',email:'test@rayus.example'},preflight,access)",context)},prepare:p=>{context.pre=p;return vm.runInContext("prepareWorkspace({id:'"+id+"'},pre)",context)}};
}
(async()=>{
 let b=setupBrowser();assert.equal(b.calls.length,4);assert.deepEqual(b.calls.map(x=>x.url),['/api/auth?action=session','/api/auth?action=profile-read','/api/billing?action=status','/api/workspace']);assert.equal(b.calls[1].method,'POST');
 assert(b.calls.every(x=>x.headers.get('X-Rayus-Browser')===proof&&x.headers.get('X-Rayus-Account')===id));
 assert.equal(b.document.documentElement.dataset.rayusFastBoot,'true');
 b.window.RayusStartup.showPreview();assert.equal(b.shell.hidden,false);assert.equal(b.shell.inert,true);assert.equal(b.loading.hidden,true);assert.equal(b.crumb.textContent,'Workspace');assert(!b.view.innerHTML.includes(id));assert(!b.view.innerHTML.includes(proof));
 let warm=b.window.RayusStartup.take();assert(warm);assert.equal(b.window.RayusStartup.take(),null);
 b=setupBrowser();b.storage.set(storageKey,JSON.stringify({id:other,proof:'b'.repeat(64)}));b.window.RayusStartup.showPreview();assert(b.shell.hidden);assert.equal(b.window.RayusStartup.take(),null);
 for(const url of ['https://rayus.space/?mode=switch','https://rayus.space/?checkout=1','https://rayus.space/?token_hash=reset&type=recovery','https://rayus.space/#access_token=abc&type=recovery','https://rayus.space/checkout.html']){
  b=setupBrowser(url);assert.equal(b.calls.length,0);b.window.RayusStartup.showPreview();assert(b.shell.hidden);
 }
 b=setupBrowser('https://rayus.space/',false);assert.equal(b.calls.length,0);
 // History preview is permitted only for the confirmed account and active plan.
 b=setupBrowser('https://rayus.space/#search');b.window.RayusStartup.showPreview();
 const chunks=[],count={textContent:''},list={replaceChildren(fragment){chunks.splice(0,chunks.length,...fragment.children)}};
 const node=()=>({textContent:'',children:[],append(...items){this.children.push(...items)}});
 b.view.querySelector=sel=>sel==='.rayus-boot-history'?list:sel==='.rayus-boot-count'?count:null;
 b.document.createElement=node;b.document.createDocumentFragment=node;
 b.storage.set('rayus.pilot.v1:'+id,JSON.stringify({searches:[{niche:'<img onerror=alert(1)>',city:'Canoas'}]}));
 b.storage.set('rayus.pilot.v1:'+other,JSON.stringify({searches:[{niche:'Outra conta',city:'Porto Alegre'}]}));
 b.window.RayusStartup.paintAuthorizedSearch({id,proof});assert.equal(chunks.length,0);
 b.window.RAYUS_USER={id};b.window.RAYUS_PLAN={active:false,id:'start'};b.window.RayusStartup.paintAuthorizedSearch({id,proof});assert.equal(chunks.length,0);
 b.window.RAYUS_PLAN={active:true,id:'start'};b.window.RayusStartup.paintAuthorizedSearch({id,proof});assert.equal(chunks.length,1);assert.equal(chunks[0].children[0].textContent,'<img onerror=alert(1)>');assert.equal(count.textContent,'1');
 b.storage.set(storageKey,JSON.stringify({id:other,proof:'b'.repeat(64)}));b.window.RayusStartup.paintAuthorizedSearch({id,proof});assert.equal(chunks[0].children[0].textContent,'<img onerror=alert(1)>');
 let h=authHarness(),bill=deferred(),ws=deferred();
 let request=h.enter({identity:{id,proof},billing:bill.promise,workspace:ws.promise});await tick();assert(h.shell.inert);assert(!h.calls.includes('profile draw'));assert(!h.calls.includes('history paint'));assert(!h.calls.includes('app.js'));
 bill.resolve({ok:true,data:{active:true,available:true,plan:'start'}});await tick();assert(h.calls.includes('profile draw'));assert(h.calls.includes('history paint'));assert(!h.calls.includes('app.js'));assert(h.shell.inert);
 ws.resolve({ok:true,json:async()=>({accountId:id,workspace:{revision:7,data:{leads:[{id:'lead'}]}}})});await request;
 assert.equal(h.window.RAYUS_PLAN.id,'start');assert.equal(h.shell.inert,false);assert(h.calls.includes('app.js'));assert(!h.calls.includes('billing fallback'));assert(!h.calls.includes('workspace fallback'));assert.equal(JSON.parse(h.storage.get('rayus.pilot.v1:'+id)).leads.length,1);
 h=authHarness();await h.enter({identity:{id,proof},billing:Promise.resolve({ok:false}),workspace:Promise.resolve({ok:false})});assert(h.calls.includes('billing fallback'));assert(h.calls.includes('workspace fallback'));assert(!h.shell.inert);
 h=authHarness();await h.enter({identity:{id,proof},billing:Promise.resolve({ok:true,data:{available:true,active:false}}),workspace:Promise.resolve({ok:true,json:async()=>({accountId:id,workspace:null})})});assert(h.shell.hidden);assert(h.calls.includes('/checkout.html'));assert(!h.calls.includes('app.js'));
 h=authHarness();const gate=deferred();request=h.enter({identity:{id,proof},billing:gate.promise,workspace:Promise.resolve({ok:true,json:async()=>({accountId:id,workspace:null})})});h.setIdentity({id:other,proof:'b'.repeat(64)});gate.resolve({ok:true,data:{available:true,active:true}});await request;assert(h.shell.hidden);assert(h.calls.includes('reset'));assert(!h.calls.includes('app.js'));assert(!h.storage.has('rayus.pilot.v1:'+id));
 h=authHarness();h.storage.set('rayus.pilot.v1:'+id,JSON.stringify({leads:[{id:'pending'}]}));h.storage.set('rayus.pilot.v1:'+id+'.sync',JSON.stringify({revision:7,dirty:true}));
 await h.prepare(Promise.resolve({ok:true,json:async()=>({accountId:id,workspace:{revision:7,data:{leads:[]}}})}));assert.equal(h.window.RAYUS_WORKSPACE.status,'pending');assert.equal(JSON.parse(h.storage.get('rayus.pilot.v1:'+id)).leads[0].id,'pending');
 h=authHarness();const stillWaiting=deferred();request=h.enter({identity:{id,proof},billing:stillWaiting.promise,workspace:Promise.resolve({ok:true,json:async()=>({accountId:id,workspace:null})})},{accountId:id,owner:true,active:true,available:true,plan:'business'});await request;assert.equal(h.window.RAYUS_PLAN.id,'owner');assert(!h.calls.includes('billing fallback'));assert(!h.shell.inert);
 h=authHarness();await h.enter(null,{accountId:other,owner:true,active:true,available:true,plan:'business'});assert.equal(h.window.RAYUS_PLAN.id,'start');assert(h.calls.includes('billing fallback'));
 assert(index.includes('hidden inert'));assert(index.includes('RayusStartup?.showPreview()'));assert.match(index, /<script[^>]+src="(?:\/)?auth\.js\?v=[a-zA-Z0-9_-]+"/);const appVersion=index.match(/data-app="(app\.js\?v=[^"]+)"/);assert(appVersion);assert(index.includes('href="'+appVersion[1]+'" as="script"'));
 console.log('Fast startup: parallel account-bound reads; static, inert preview; login/checkout/recovery bypass; session binding, billing gating, fallbacks, and pending workspace preservation verified.');
})().catch(e=>{console.error(e);process.exitCode=1;});
