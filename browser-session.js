(()=>{'use strict';
const key='rayus.browser.identity.v2',nativeFetch=window.fetch.bind(window);
const valid=x=>x&&typeof x.proof==='string'&&/^[a-f0-9]{64}$/.test(x.proof)&&typeof x.id==='string'&&/^[0-9a-f-]{36}$/i.test(x.id);
function identity(){try{const x=JSON.parse(localStorage.getItem(key)||'null');return valid(x)?x:null;}catch{return null;}}
let pageIdentity=identity();
function begin(){return Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');}
function remember(id,proof){const x={id,proof};if(!valid(x))throw Error('Identidade inválida.');localStorage.setItem(key,JSON.stringify(x));if(identity()?.proof!==proof)throw Error('Permita o armazenamento local para entrar com segurança.');pageIdentity=x;}
function forget(){pageIdentity=null;try{localStorage.removeItem(key)}catch{}}
window.RayusBrowser=Object.freeze({identity,begin,remember,forget,key});
window.fetch=function(input,init){let url;try{url=new URL(input instanceof Request?input.url:String(input),location.href)}catch{return nativeFetch(input,init);}if(url.origin!==location.origin||!url.pathname.startsWith('/api/'))return nativeFetch(input,init);const h=new Headers(init?.headers??(input instanceof Request?input.headers:undefined));const x=pageIdentity;if(x){if(!h.has('X-Rayus-Browser'))h.set('X-Rayus-Browser',x.proof);if(!h.has('X-Rayus-Account'))h.set('X-Rayus-Account',x.id);}return nativeFetch(input,{...init,headers:h,cache:'no-store',redirect:'error'});};
window.addEventListener('storage',e=>{if((e.key===key||e.key===null)&&pageIdentity&&identity()?.proof!==pageIdentity.proof){document.documentElement.style.visibility='hidden';location.reload();}});
})();