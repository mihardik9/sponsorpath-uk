'use strict';
const {createHash}=require('node:crypto');
const fingerprint=url=>createHash('sha256').update(url).digest('hex');
const scope='uk-link-health-v1-'+(process.env.VERCEL_ENV||'local');
const hour=3600000;
function supported(url){
 try{
  const u=new URL(url);
  return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&
   ((/^[a-z0-9-]+\.wd\d+\.myworkdayjobs\.com$/.test(u.hostname)&&u.pathname.includes('/job/'))||
   (['jobs.lever.co','jobs.ashbyhq.com','jobs.smartrecruiters.com','job-boards.greenhouse.io','boards.greenhouse.io'].includes(u.hostname)&&/^\/[\w.-]+\/(?:jobs\/)?[\w-]+/.test(u.pathname)));
 }catch{return false}
}
async function excluded(cache,now=Date.now()){
 try{
  const blocked=await cache.get(scope)||{};
  return job=>Boolean(job?.applyUrl&&blocked[fingerprint(job.applyUrl)]>now);
 }catch{return ()=>false}
}
// Check stored employer URLs only. A temporary network error never closes a job.
async function check(cache,job,now=Date.now()){
 const url=job?.applyUrl;
 if(!supported(url))return false;
 const id=fingerprint(url),key=scope+'-'+id;
 try{
  if((await excluded(cache,now))(job))return true;
  const prior=await cache.get(key);
  if(prior?.next>now)return false;
  const response=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(2200),headers:{Accept:'text/html'}});
  await response.body?.cancel().catch(()=>{});
  const status=response.status;
  if(status===410||(status===404&&prior?.missing&&now-prior.missing>=hour)){
   const entries=Object.entries(await cache.get(scope)||{}).filter(([,until])=>until>now).slice(-999);
   await cache.set(scope,{...Object.fromEntries(entries),[id]:now+24*hour},{ttl:86400});
   await cache.set(key,{next:now+hour},{ttl:3600}).catch(()=>{});
   return true;
  }
  await cache.set(key,{next:now+hour,missing:status===404?now:null},{ttl:86400});
 }catch{}
 return false;
}
module.exports={check,excluded,supported};
