const BASE = 'https://uksponsoredjobs.online';
let memo;
async function load() {
  if(memo?.until>Date.now())return memo.data;
  const response=await fetch(BASE+'/api/jobs',{signal:AbortSignal.timeout(10000),headers:{Accept:'application/json'}});
  if(!response.ok)throw Error('Public feed unavailable');
  const data=await response.json();
  if(!Array.isArray(data.jobs))throw Error('Public feed unavailable');
  memo={data,until:Date.now()+20000};
  return data;
}
async function viewCount(token) {
  if(!/^[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{16}$/.test(token))return {views:null};
  const response=await fetch(BASE+'/api/job-views?'+new URLSearchParams({job:token}),{signal:AbortSignal.timeout(6000)});
  if(!response.ok)throw Error('View total unavailable');
  const {views}=await response.json();
  return {views};
}
function row(job) {
  const url=job.applyUrl||'';
  return {
    id:job.viewToken?.split('.')[0]||job.id,title:job.title,employer:job.employer,
    location:job.location,platform:job.platform,posted:job.publishedAt||null,closing:job.closing||null,
    sponsor:job.sponsorEntity||null,evidence:job.evidence||'silent',excerpt:job.evidenceQuote||'',
    applyUrl:/^https:\/\//.test(url)?url:null,status:'active',archived:Boolean(job.stored),viewToken:job.viewToken
  };
}
async function publicView(query) {
  if(query.action==='job-view')return viewCount(String(query.token||''));
  if(query.action==='history')return {events:[],readOnly:true};
  if(query.action==='views')return {rows:[],readOnly:true};
  const data=await load();
  if(query.action==='sources')return {
    checkedAt:data.checkedAt,sourceCount:data.sourceCount,healthySourceCount:data.healthySourceCount,
    issues:data.issues||[],feeds:data.feeds||[],total:data.jobs.length,active:data.jobs.length,
    archive:data.savedJobCount,readOnly:true
  };
  const q=String(query.q||'').trim().toLowerCase().slice(0,150);
  const all=query.status&&query.status!=='active'?[]:data.jobs.filter(job=>
    [job.title,job.employer,job.location,job.platform].join(' ').toLowerCase().includes(q));
  const size=26,pages=Math.max(1,Math.ceil(all.length/size));
  const page=Math.max(1,Math.min(pages,Number.parseInt(query.page,10)||1));
  return { jobs:all.slice((page-1)*size,page*size).map(row),total:all.length,page,pages,readOnly:true };
}
module.exports={publicView};
