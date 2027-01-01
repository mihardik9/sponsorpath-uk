'use strict';
// Per warm instance. No response objects, user credentials or CV data.
function reuse(ttl,limit=1,accept=Boolean){
 const entries=new Map();
 function get(key,load){
  const old=entries.get(key);
  if(old&&old.until>Date.now())return old.promise;
  const entry={until:Infinity};
  function drop(){if(entries.get(key)===entry)entries.delete(key)}
  entry.promise=Promise.resolve().then(load).then(value=>{
   if(!accept(value))drop();
   else entry.until=Date.now()+ttl;
   return value;
  }).catch(e=>{drop();throw e});
  entries.set(key,entry);
  while(entries.size>limit)entries.delete(entries.keys().next().value);
  return entry.promise;
 }
 get.clear=()=>entries.clear();
 return get;
}
function cacheableSearch(d){
 return d.jobs?.length>0&&d.jobs.length<=100&&!d.pending&&!d.limited&&!d.failed?.length&&
   !d.jobs.some(j=>j.closing)&&Buffer.byteLength(JSON.stringify(d))<=512000;
}
module.exports={reuse,cacheableSearch};
