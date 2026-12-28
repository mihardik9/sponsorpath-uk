const { timingSafeEqual } = require('node:crypto');
const jobsApi = require('./jobs.js');
const archive = require('../lib/job-archive.cjs');
const { viewIdentity } = require('../lib/view-token.cjs');
const moderation = require('../lib/admin-moderation.cjs');

function authorised(header) {
  const secret = process.env.ADMIN_SERVICE_SECRET;
  if (!secret || typeof header !== 'string') return false;
  const expected = Buffer.from('Bearer ' + secret);
  const supplied = Buffer.from(header);
  return expected.length === supplied.length && timingSafeEqual(expected, supplied);
}

function asJob(job) {
  const url = new URL(job.applyUrl);
  return {
    id: viewIdentity(job),
    title: job.title,
    employer: job.employer,
    location: job.location,
    platform: job.platform,
    posted: job.publishedAt || null,
    closing: job.closing || null,
    sponsor: job.sponsorEntity || null,
    evidence: job.evidence || 'silent',
    excerpt: job.evidenceQuote || '',
    applyUrl: url.protocol === 'https:' ? url.href : null
  };
}

function summaryJob(job) {
  return { id: job.id, title: job.title, employer: job.employer, location: job.location, platform: job.platform, applyUrl: job.applyUrl };
}

async function inventory() {
  const { getCache } = await import('@vercel/functions');
  const cache = getCache();
  const [home, saved, state] = await Promise.all([
    jobsApi.readHomeSnapshot(cache),
    archive.readArchive(),
    moderation.load()
  ]);
  const snapshot = home || {};
  const map = new Map();
  for (const job of jobsApi.combineSavedJobs((snapshot.jobs || []).filter(job=>archive.isOpen(job)).map(job=>({...job})), saved)) {
    const row = asJob(job);
    map.set(row.id, { ...row, status: state.data.overrides[row.id]?.status || 'active', archived: Boolean(job.stored) });
  }
  for (const [id, override] of Object.entries(state.data.overrides)) {
    if (!map.has(id)) map.set(id, { ...override.job, status: override.status, archived: false });
  }
  return { jobs: [...map.values()], snapshot, savedCount: saved.jobs.length, state: state.data, cache };
}

async function readViews(path) {
  const { get } = await import('@vercel/blob');
  const item = await get(path, { access: 'private', useCache: false, abortSignal: AbortSignal.timeout(3500) });
  if (!item) return 0;
  const data = await new Response(item.stream).json();
  return Number.isSafeInteger(data.views) ? data.views : 0;
}

async function listViews(jobs, cursor) {
  const { list } = await import('@vercel/blob');
  const index = new Map(jobs.map(job => [job.id, job]));
  const result = await list({ prefix: 'uk-job-views/', limit: 24, cursor: cursor || undefined, abortSignal: AbortSignal.timeout(4500) });
  const rows = [];
  const paths = result.blobs.map(blob => blob.pathname);
  for (let i = 0; i < paths.length; i += 6) {
    const page = await Promise.allSettled(paths.slice(i, i+6).map(async path => {
      const id = /\/([A-Za-z0-9_-]{16})\.json$/.exec(path)?.[1];
      return { job: index.get(id) || { title: 'Vacancy no longer in the active feed' }, views: await readViews(path) };
    }));
    for (const item of page) if (item.status === 'fulfilled') rows.push(item.value);
  }
  return { rows: rows.sort((a,b)=>b.views-a.views), unavailable: paths.length-rows.length, cursor: result.cursor || null };
}

module.exports = async function adminBridge(req,res) {
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Robots-Tag','noindex, nofollow');
  if(!authorised(req.headers.authorization))return res.status(401).json({error:'Authorisation required'});
  if(!['GET','POST'].includes(req.method)){
    res.setHeader('Allow','GET, POST');
    return res.status(405).json({error:'Method not allowed'});
  }
  const action=req.method==='POST'?req.body?.action:req.query?.action;
  try {
    if(req.method==='POST'&&action==='refresh'){
      const { getCache, waitUntil }=await import('@vercel/functions');
      const cache=getCache();
      const prior=await jobsApi.readHomeSnapshot(cache);
      waitUntil(jobsApi.refreshJobs(prior,cache).catch(error=>console.warn('Admin refresh failed',error.name)));
      return res.status(202).json({ message:'Employer refresh requested. Check the source timestamp for completion.' });
    }
    const data=await inventory();
    if(req.method==='POST'){
      if(action!=='moderate')return res.status(400).json({error:'Invalid admin action'});
      const { id,status,reason,actor }=req.body;
      if(!['hidden','closed','active'].includes(status)||typeof id!=='string'||actor!==process.env.ADMIN_OWNER_EMAIL||
        (reason!==undefined&&(typeof reason!=='string'||reason.length>240)))return res.status(400).json({error:'Invalid update'});
      const job=data.jobs.find(job=>job.id===id);
      if(!job)return res.status(404).json({error:'Vacancy unavailable'});
      const next=await moderation.setStatus(summaryJob(job),status,actor,reason?.trim()||'');
      return res.status(200).json({status:next.overrides[id]?.status || 'active'});
    }
    if(action==='sources'){
      const { checkedAt,sourceCount,healthySourceCount,issues,feeds }=data.snapshot;
      return res.status(200).json({
        checkedAt,sourceCount,healthySourceCount,issues:issues||[],feeds:feeds||[],
        total:data.jobs.length,archive:data.savedCount,
        active:data.jobs.filter(j=>j.status==='active').length,
        moderated:Object.keys(data.state.overrides).length
      });
    }
    if(action==='history')return res.status(200).json({ events:data.state.events });
    if(action==='views')return res.status(200).json(await listViews(data.jobs,String(req.query.cursor||'').slice(0,500)));
    if(action!=='jobs')return res.status(400).json({error:'Unknown admin view'});
    const q=String(req.query.q||'').trim().toLowerCase().slice(0,150);
    const status=String(req.query.status||'');
    const all=data.jobs.filter(job=>(!status||job.status===status)&&
      [job.title,job.employer,job.location,job.platform].join(' ').toLowerCase().includes(q));
    all.sort((a,b)=>String(b.posted||'').localeCompare(String(a.posted||''))||a.title.localeCompare(b.title));
    const size=26,page=Math.max(1,Math.min(Math.ceil(all.length/size)||1,Number.parseInt(req.query.page,10)||1));
    return res.status(200).json({jobs:all.slice((page-1)*size,page*size),total:all.length,page,pages:Math.max(1,Math.ceil(all.length/size))});
  } catch(error) {
    console.warn('Admin jobs request failed',error.name);
    return res.status(503).json({error:'The admin data source is temporarily unavailable'});
  }
};
