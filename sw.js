'use strict';
// No forced activation or reload. Natural lifecycle waits until old controlled clients close.
const BUILD='5114430b7d353d558995e6c0ce50';
const ASSETS={"icons/icon-192.png": "d7ef240f79be61d5c48567299c32f2b7b943c05b40db23af7c73859a35034375", "icons/icon-512.png": "b50fe8ebbc254669023e2179349076d6d638205189b4511fd8e9aeb302b69e2e", "index.html": "a8947d935d760b18af6ccc7fd168552e32aa870479fbd3821f95e99212d89332", "manifest.webmanifest": "8bd129615ebe3a32508a085f508c502093f4fde67c9a4e9bcea841b878316d33"};
const SCOPE=self.registration.scope;
const PREFIX='vtabi-collect-release-static-v1:'+encodeURIComponent(SCOPE)+':';
const CACHE=PREFIX+BUILD;
const URLS=new Map(Object.entries(ASSETS).map(([p,h])=>[new URL(p,SCOPE).href,h]));
const INDEX=new URL('index.html',SCOPE).href;
async function valid(response,hash){if(!response||!response.ok||response.type==='opaque'||response.redirected)return false;const data=await response.clone().arrayBuffer();const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),x=>x.toString(16).padStart(2,'0')).join('');return digest===hash;}
async function complete(cache){for(const [url,hash] of URLS)if(!await valid(await cache.match(url),hash))return false;return true;}
// Repair only missing/invalid assets; never overwrite a verified entry or delete old caches.
let repairing=null;
async function repair(){if(repairing)return repairing;repairing=(async()=>{const cache=await caches.open(CACHE),entries=[];for(const [url,hash] of URLS){if(await valid(await cache.match(url),hash))continue;const r=await fetch(url,{cache:'no-store',credentials:'omit',redirect:'error'});if(!await valid(r,hash))throw Error('static asset integrity failure');entries.push([url,r]);}for(const [url,r] of entries)if(!await valid(await cache.match(url),URLS.get(url)))await cache.put(url,r);if(!await complete(cache))throw Error('cache verification failure');return cache;})();try{return await repairing}finally{repairing=null}}
self.addEventListener('install',event=>event.waitUntil(repair()));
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
 // Only exact same-build bytes can repair the cache.
 try{const cache=await repair(),r=await cache.match(key);if(await valid(r,URLS.get(key)))return r;}catch{}
 return new Response('ぶいたびコレクト: キャッシュが不足しています。現在の保存領域は削除せず、単独HTML版またはオンラインでの復旧を確認してください。',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
 })());
});
self.addEventListener('message',event=>{
 if(event.data?.type!=='VR_TABI_CACHE_STATUS'||!event.ports?.[0])return;
 if(!event.source?.url||!event.source.url.startsWith(SCOPE))return;
 event.waitUntil((async()=>{let ok=false;try{ok=await complete(await caches.open(CACHE));if(!ok){await repair();ok=await complete(await caches.open(CACHE));}}catch{}event.ports[0].postMessage({build:BUILD,complete:ok});})());
});
