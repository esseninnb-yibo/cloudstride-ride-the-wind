// Compatibility tombstone for the old Nusantara root worker on yibo.work.
// Do not register this worker for Cloudstride. It has no cache/fetch interception.
const PROBE='cloudstride:legacy-worker-probe';
function alreadyCloudstride(client){
 return new Promise(resolve=>{
  const channel=new MessageChannel();let settled=false;
  const finish=value=>{if(settled)return;settled=true;clearTimeout(timer);channel.port1.close();resolve(value);};
  const timer=setTimeout(()=>finish(false),700);
  channel.port1.onmessage=event=>finish(event.data?.app==='cloudstride');
  try{client.postMessage({type:PROBE},[channel.port2]);}catch{finish(false);}
 });
}
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await self.clients.claim();
 const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
 await self.registration.unregister();
 await Promise.all(windows.map(async client=>{
  const url=new URL(client.url);
  if(url.origin!==self.location.origin||!(/^\/(?:index\.html)?$/.test(url.pathname)||/^\/(?:en|zh-cn|id)(?:\/|$)/i.test(url.pathname)))return;
  if(await alreadyCloudstride(client))return;
  try{await client.navigate(new URL('/?__cloudstride_recovered=1',self.location.origin).href);}catch{/* A tab may close during migration. */}
 }));
})()));
