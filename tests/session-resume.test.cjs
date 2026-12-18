'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const auth=fs.readFileSync(require('node:path').join(__dirname,'../auth.js'),'utf8');
const lifecycle=auth.slice(auth.indexOf(' // A suspended tab'),auth.indexOf(' const fetchWorkspace='));
const handlers=auth.slice(auth.indexOf(" window.addEventListener('pageshow'"),auth.indexOf(' (async()=>{try{const h='));
assert(lifecycle.length>1000&&handlers.length>100);
function setup(){
 const calls=[],timers=[],events={},shell={hidden:false},identity={id:'a',proof:'p'},document={hidden:false,addEventListener:(name,f)=>events[name]=f};
 let currentIdentity=identity,session=async()=>({user:{id:'a',email:'a@x'}}),refresh=async()=>({user:{id:'a',email:'a@x'}}),billing=async()=>({available:true,active:true,plan:'start'}),now=100000;
 const window={RayusBrowser:{identity:()=>currentIdentity,key:'identity'},RAYUS_PLAN:{id:'start'},addEventListener:(name,f)=>events[name]=f};
 const ctx=vm.createContext({window,document,shell,location:{reload:()=>calls.push('reload'),replace:v=>calls.push(v)},started:true,user:{id:'a',email:'a@x'},sessionIdentity:identity,sessionTimer:1,clearInterval:()=>{},clearTimeout:()=>{},setTimeout:f=>{timers.push(f);return timers.length;},Date:{now:()=>now},AbortSignal,el:()=>({}),drawProfile:()=>{},api:async action=>{calls.push(action);return action==='session'?session():refresh();},fetch:async()=>{calls.push('billing');return {ok:true,json:billing}},console});
 vm.runInContext(lifecycle+handlers,ctx);
 return {calls,timers,events,shell,document,setIdentity:v=>currentIdentity=v,setSession:f=>session=f,setRefresh:f=>refresh=f,setBilling:f=>billing=f,advance:v=>now+=v,check:force=>vm.runInContext('verifyVisibleSession('+!!force+')',ctx),run:()=>new Promise(r=>setImmediate(r))};
}
(async()=>{
 let s=setup();s.events.focus();s.events.visibilitychange();s.events.pageshow({persisted:true});await s.run();assert.deepEqual(s.calls,['session','billing']);assert.equal(s.shell.hidden,false);
 s.events.focus();await s.run();assert.deepEqual(s.calls,['session','billing']);
 s.advance(31000);s.setSession(async()=>{throw Error('Offline')});await s.check();assert(!s.calls.includes('reload'));assert.equal(s.shell.hidden,false);assert.equal(s.timers.length,1);
 s.setSession(async()=>({user:{id:'a',email:'a@x'}}));s.timers[0]();await s.run();assert.equal(s.shell.hidden,false);
 s=setup();s.setSession(async()=>({user:null}));s.setRefresh(async()=>{const e=Error('Unavailable');e.status=503;throw e});await s.check(true);assert(!s.calls.includes('reload'));assert.equal(s.shell.hidden,false);
 s=setup();let recheck=0;s.setSession(async()=>({user:++recheck===1?null:{id:'a',email:'a@x'}}));s.setRefresh(async()=>{const e=Error('Already renewed');e.status=401;throw e});await s.check(true);assert.deepEqual(s.calls,['session','refresh','session','billing']);assert.equal(s.shell.hidden,false);
 s=setup();s.setSession(async()=>({user:null}));s.setRefresh(async()=>{const e=Error('Expired');e.status=401;throw e});await s.check(true);assert(s.calls.includes('reload'));assert(s.shell.hidden);
 s=setup();s.document.hidden=true;await s.check(true);assert.deepEqual(s.calls,[]);s.setIdentity({id:'a',proof:'changed'});s.events.storage({key:'identity'});assert(s.shell.hidden);assert.deepEqual(s.calls,['reload']);
 s=setup();s.setBilling(async()=>({available:true,active:false,plan:'start'}));await s.check(true);assert(s.calls.includes('/checkout.html'));assert(s.shell.hidden);
 s=setup();s.setBilling(async()=>({available:true,active:true,plan:'pro'}));await s.check(true);assert(s.calls.includes('reload'));
 console.log('Session resume: no reload on focus, visibility, restored tab, or transient network failures; renewed session and account/access protection verified.');
})().catch(e=>{console.error(e);process.exitCode=1;});
