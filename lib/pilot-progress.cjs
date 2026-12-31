'use strict';
const {pilotPlan,parseBoard}=require('./uk-discovery.cjs');
const {jobKeys}=require('./job-archive.cjs');
const enabled=()=>process.env.VERCEL_ENV==='preview'&&process.env.VERCEL_GIT_COMMIT_REF==='uk-board-pilot-1231';
const key='uk-board-pilot-1231-progress-v1';
async function record(cache,slot,query,stats,accepted,previous){
 const ids=new Set(pilotPlan(slot));
 if(!stats.boardOutcomes?.some(x=>ids.has(x.board)))return;
 const seen=new Set(previous.flatMap(jobKeys));
 const rows=stats.boardOutcomes.filter(x=>ids.has(x.board)).map(({board,status,reason,matches})=>({board,status,reason,matches,verified:0,added:0}));
 for(const job of accepted){
  const b=parseBoard(job.applyUrl);
  if(!b)continue;
  const row=rows.find(r=>r.board===[b.kind,b.tenant,b.site].join('/').toLowerCase());
  if(!row)continue;
  row.verified++;
  if(!jobKeys(job).some(k=>seen.has(k)))row.added++;
 }
 const prior=await cache.get(key)||[];
 const data=[...prior.filter(r=>r.slot!==slot),{slot,query,at:new Date().toISOString(),rows}].slice(-30);
 await cache.set(key,data,{ttl:10*86400});
}
async function report(cache){
 const runs=await cache.get(key)||[];
 const all=runs.flatMap(r=>r.rows);
 const count=rows=>new Set(rows.map(r=>r.board)).size;
 return {slot:Math.floor(Date.now()/21600000),runs:runs.length,scheduled:count(all),
 completed:count(all.filter(r=>['matches','empty'].includes(r.status))),withVerified:count(all.filter(r=>r.verified)),history:runs};
}
module.exports={enabled,record,report};
