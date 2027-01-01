const amazonLicences=require('../lib/amazon-licences.cjs');
const { recentlyObserved }=require('../lib/extra-uk-employers.cjs');
const { readHomeSnapshot, readAmazonLicences, normaliseBrowseJobs, advertEvidence }=require('./jobs.js');
const { archiveKey,isOpen,readArchive }=require('../lib/job-archive.cjs');
const { parseViewToken,viewIdentity }=require('../lib/view-token.cjs');
const { ROOT,render }=require('../lib/share-page.cjs');
const {eligible}=require('../lib/seo.cjs');

const ID=/^[A-Za-z0-9_-]{16}$/;
const prefix=process.env.VERCEL_ENV==='preview'?'uk-shared-jobs-preview/':'uk-shared-jobs/';
const pathFor=id=>prefix+id+'.json';

function statusFor(job,record,closed,now=Date.now()){
  const marker=job?.archiveKey||record?.archiveKey;
  if((marker&&closed?.[marker]) || (job&&!isOpen(job,now)) || (!job&&record&&!isOpen(record,now)))return 'closed';
  return job?'open':record?'unknown':'missing';
}

async function catalog(id,fresh=false){
  const { getCache }=await import('@vercel/functions');
  const [home,saved,amazon]=await Promise.allSettled([readHomeSnapshot(getCache(),fresh),readArchive(fresh),readAmazonLicences()]);
  const archived=saved.value?.jobs?.find(j=>viewIdentity(j)===id&&recentlyObserved(j));
  const local=home.value?.jobs?.find(j=>viewIdentity(j)===id);
  let job=local?{...local,archiveKey:archived?.archiveKey||archiveKey(local)}:archived;
  if(job){
    [job]=normaliseBrowseJobs([job],home.value);
    job=amazonLicences.apply(job,amazon.value);
    if(archived?.feedText&&!local)Object.assign(job,advertEvidence(archived.feedText));
  }
  return {
    job,
    closed:saved.value?.closed,
    unavailable:!home.value&&!saved.value
  };
}

async function readRecord(id){
  const {get}=await import('@vercel/blob');
  const blob=await get(pathFor(id),{access:'private',useCache:false,abortSignal:AbortSignal.timeout(3200)});
  return blob?{data:await new Response(blob.stream).json(),etag:blob.blob.etag}:null;
}

async function retainShare(id,job,previous){
  const record={
    title:job.title,employer:job.employer,applyUrl:job.applyUrl,
    closing:job.closing||null,reviewUntil:job.reviewUntil||null,
    archiveKey:job.archiveKey||archiveKey(job)
  };
  if(previous&&JSON.stringify(previous.data)===JSON.stringify(record))return;
  const {put}=await import('@vercel/blob');
  try{
    await put(pathFor(id),JSON.stringify(record),{
      access:'private',contentType:'application/json',addRandomSuffix:false,
      ...(previous?.etag?{ifMatch:previous.etag}:{}),abortSignal:AbortSignal.timeout(4500)
    });
  }catch(error){
    if(!/precondition|already exists|allowOverwrite/i.test(error.message))throw error;
    if(!(await readRecord(id)))throw error;
  }
}

function sameOrigin(req){
  const host=req.headers.host||'';
  return req.headers.origin==='https://'+host;
}

module.exports=async function shareJob(req,res){
  res.setHeader('Cache-Control','no-store');
  if(req.method==='POST'){
    if(!sameOrigin(req))return res.status(403).json({error:'Origin not allowed'});
    const id=parseViewToken(req.body?.token);
    if(!id)return res.status(404).json({error:'Vacancy unavailable'});
    try{
      const [state,previous]=await Promise.all([catalog(id,true),readRecord(id)]);
      if(!state.job&&!previous)return res.status(404).json({error:'Vacancy unavailable'});
      if(state.job)await retainShare(id,state.job,previous);
      return res.status(200).json({path:'/jobs/'+id});
    }catch(error){
      console.warn('Vacancy sharing failed',error.name);
      return res.status(503).json({error:'Vacancy sharing is temporarily unavailable'});
    }
  }

  if(req.method!=='GET'&&req.method!=='HEAD'){
    res.setHeader('Allow','GET, HEAD, POST');
    return res.status(405).end();
  }
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' https://www.googletagmanager.com; connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com; img-src 'self' https://*.google-analytics.com https://*.googletagmanager.com; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
  if(!ID.test(String(req.query?.id||''))){
    res.setHeader('X-Robots-Tag','noindex');
    return res.status(404).end(render({id:'',job:null,status:'missing'}));
  }
  const id=String(req.query.id);
  try{
    const state=await catalog(id);
    const record=state.job?null:(await readRecord(id))?.data;
    let status=statusFor(state.job,record,state.closed);
    if(status==='open'){
      const {getCache}=await import('@vercel/functions');
      if(await require('../lib/link-health.cjs').check(getCache(),state.job))status='closed';
    }
    const code=status==='missing'?(state.unavailable?503:404):status==='closed'?410:200;
    if(status!=='open'||!eligible(state.job)||process.env.VERCEL_ENV==='preview')res.setHeader('X-Robots-Tag','noindex');
    if(status==='closed')res.setHeader('Cache-Control','s-maxage=30');
    // Pages with deadlines are read again on each visit so a cached Apply link cannot outlive the deadline.
    if(status==='open'&&!state.job.closing&&!state.job.reviewUntil)res.setHeader('Cache-Control','s-maxage=30');
    res.setHeader('Link','<'+ROOT+'/jobs/'+id+'>; rel="canonical"');
    return res.status(code).end(req.method==='HEAD'?undefined:render({id,job:state.job||record,status}));
  }catch(error){
    console.warn('Vacancy page read failed',error.name);
    res.setHeader('X-Robots-Tag','noindex');
    return res.status(503).end(req.method==='HEAD'?undefined:render({id,job:null,status:'missing'}));
  }
};
module.exports.statusFor=statusFor;
