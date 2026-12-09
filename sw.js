'use strict';
// No forced activation or reload. Natural lifecycle waits until old controlled clients close.
const BUILD='9600680dec25e74cb4cfe42a46ec1f2a';
const ASSETS={"icons/icon-192.png": "d055dc27ebe0edc272989272b63825b389a83c96656c0dd535a48504ae04a1d9", "icons/icon-512.png": "e2b982a3e8d719ef3ca786802a539b70f78bdb36b38bae9ae234a9ed3640a928", "index.html": "01489cf965a01d8c869b48fd4838f3913930eeede45850171bb16a7723134593", "manifest.webmanifest": "7c8cbcb06fd310b81fc8ead954e7ad5b3899c12e8715ee1abccdb8685ea38944"};
const SCOPE=self.registration.scope;
const PREFIX='vr-tabi-static-v1:'+encodeURIComponent(SCOPE)+':';
const CACHE=PREFIX+BUILD;
const URLS=new Map(Object.entries(ASSETS).map(([p,h])=>[new URL(p,SCOPE).href,h]));
const INDEX=new URL('index.html',SCOPE).href;
async function valid(response,hash){if(!response||!response.ok||response.type==='opaque'||response.redirected)return false;const data=await response.clone().arrayBuffer();const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),x=>x.toString(16).padStart(2,'0')).join('');return digest===hash;}
async function complete(cache){for(const [url,hash] of URLS)if(!await valid(await cache.match(url),hash))return false;return true;}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);if(await complete(cache))return;
 // Fetch and verify all bytes before writing. An old active build has a distinct cache.
 const entries=[];for(const [url,hash] of URLS){const r=await fetch(url,{cache:'no-store',credentials:'omit',redirect:'error'});if(!await valid(r,hash))throw Error('static asset integrity failure');entries.push([url,r]);}
 for(const [url,r] of entries)await cache.put(url,r);
 if(!await complete(cache))throw Error('cache verification failure');
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);if(!await complete(cache))throw Error('cache incomplete');
 // Natural activation: no old controlled clients remain. Never touch other scope caches or IndexedDB.
 for(const name of await caches.keys())if(name.startsWith(PREFIX)&&name!==CACHE){try{await caches.delete(name);}catch{}}
})()));
self.addEventListener('fetch',event=>{
 const req=event.request;if(req.method!=='GET')return;
 const key=req.url===SCOPE&&req.mode==='navigate'?INDEX:req.url;
 if(!URLS.has(key))return;
 event.respondWith((async()=>{try{const cache=await caches.open(CACHE);const r=await cache.match(key);if(await valid(r,URLS.get(key)))return r;}catch{}
 // Do not fetch a different version into the currently controlled page.
 return new Response('VR旅手帖: キャッシュが不足しています。現在の保存領域は削除せず、単独HTML版またはオンラインでの復旧を確認してください。',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
 })());
});
self.addEventListener('message',event=>{
 if(event.data?.type!=='VR_TABI_CACHE_STATUS'||!event.ports?.[0])return;
 if(!event.source?.url||!event.source.url.startsWith(SCOPE))return;
 event.waitUntil((async()=>{let ok=false;try{ok=await complete(await caches.open(CACHE));}catch{}event.ports[0].postMessage({build:BUILD,complete:ok});})());
});
