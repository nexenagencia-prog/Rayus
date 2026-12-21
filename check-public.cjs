const src=require('fs').readFileSync('api/auth.js','utf8')
const preview=eval('('+src.slice(src.indexOf('async function instagramPreview'),src.indexOf('async function workspaceAvatar'))+')')
const fetch=async(url,opt)=>{const r=await global.fetch(url,opt);console.log('IG_META',new URL(url).host,r.status,r.headers.get('content-type'));if(r.headers.get('content-type')?.includes('text/html')){
let s=await r.clone().text();for(let tag of s.match(/<meta\s[^>]{1,5000}>/gi)||[])if(/og:(url|image|title)/.test(tag))console.log('IG_META',tag.split('?')[0].slice(0,155))
for(let k of ['profile_pic_url','<img '])console.log('IG_META',k,s.slice(s.indexOf(k)-65,s.indexOf(k)+130).split('?')[0])
}return r}
;(async()=>{let out=await preview('rayusapp');console.log('IG_META out',out.length,out.slice(0,24));await fetch('https://www.instagram.com/rayusapp/embed/',{redirect:'manual',signal:AbortSignal.timeout(5500)})})().catch(e=>console.log('IG_META',e.name))