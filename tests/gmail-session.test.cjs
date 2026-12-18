'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const code=fs.readFileSync(require('node:path').join(__dirname,'../gmail.js'),'utf8');
const storage=new Map(),makeStorage=()=>({setItem(k,v){storage.set(k,v)},getItem(k){return storage.get(k)||null},removeItem(k){storage.delete(k)}});
const make=async(id='a',proof='proof-a',clientId='test',configOK=true)=>{
 const events=[],window={RAYUS_USER:{id},RayusBrowser:{identity:()=>({id,proof})},dispatchEvent:e=>events.push(e),google:{accounts:{oauth2:{initTokenClient:({callback})=>({requestAccessToken:()=>callback({access_token:'secret-token',scope:'openid email https://www.googleapis.com/auth/gmail.send',expires_in:3600})}),revoke:()=>{}}}}};
 const document={getElementById:()=>null,createElement:()=>({}),head:{appendChild:s=>s.onload?.()},visibilityState:'visible'};
 const ctx=vm.createContext({window,document,sessionStorage:makeStorage(),Date,Set,JSON,Error,Number,Math,Array,String,CustomEvent:class{},google:window.google,setInterval:()=>0,fetch:async url=>url.includes('gmail-config')?{ok:configOK,json:async()=>({enabled:true,clientId,sessionLimit:20})}:{ok:true,json:async()=>({email_verified:true,email:'test@example.com'})}});
 vm.runInContext(code,ctx);await new Promise(r=>setImmediate(r));return window.RayusGmail;
};
(async()=>{let g=await make();await g.connect();assert(g.status().connected);assert(storage.has('rayus.gmail.tab.v1:a'));g=await make();assert(g.status().connected);assert.equal(g.status().email,'test@example.com');
 let bad=await make('b','proof-b');assert(!bad.status().connected);let failure=await make('a','proof-a','test',false);assert(!failure.status().connected);assert(storage.has('rayus.gmail.tab.v1:a'));
 let wrong=await make('a','new-proof');assert(!wrong.status().connected);assert(!storage.has('rayus.gmail.tab.v1:a'));
 g=await make();await g.connect();const v=JSON.parse(storage.get('rayus.gmail.tab.v1:a'));v.expires=Date.now()-1000;storage.set('rayus.gmail.tab.v1:a',JSON.stringify(v));g=await make();assert(!g.status().connected);assert.equal(JSON.parse(storage.get('rayus.gmail.tab.v1:a')).token,'');
 await g.connect();g.endSession();assert(!storage.has('rayus.gmail.tab.v1:a'));assert(!g.status().connected);console.log('Gmail: reload restores valid tab authorization, transient errors retain it, different accounts/browser proofs cannot reuse it, expiry and logout clear bearer tokens.')})().catch(e=>{console.error(e);process.exitCode=1});
