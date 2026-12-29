const {readHomeSnapshot}=require('./jobs.js');
const {readArchive}=require('../lib/job-archive.cjs');
const {catalogJobs,sitemap,directory,roles}=require('../lib/seo.cjs');

module.exports=async function seo(req,res){
  if(!['GET','HEAD'].includes(req.method)){
    res.setHeader('Allow','GET, HEAD');return res.status(405).end();
  }
  const view=String(req.query?.view||''), role=String(req.query?.role||'');
  if(view!=='sitemap'&&(view!=='directory'||(role&&!Object.hasOwn(roles,role)))){
    res.setHeader('X-Robots-Tag','noindex');return res.status(404).end();
  }
  try{
    const {getCache}=await import('@vercel/functions');
    // Read only. No refresh, board discovery, archive write or external employer request.
    const [home,saved]=await Promise.all([readHomeSnapshot(getCache()),readArchive()]);
    if(!home?.jobs?.length&&!saved?.jobs?.length)throw Error('Vacancy snapshot unavailable');
    const jobs=catalogJobs(home,saved);
    const body=view==='sitemap'?sitemap(jobs):directory(jobs,role);
    res.setHeader('Content-Type',view==='sitemap'?'application/xml; charset=utf-8':'text/html; charset=utf-8');
    res.setHeader('Cache-Control','public, max-age=0, s-maxage=300, stale-while-revalidate=300');
    if(process.env.VERCEL_ENV==='preview')res.setHeader('X-Robots-Tag','noindex');
    return res.status(200).end(req.method==='HEAD'?undefined:body);
  }catch(error){
    console.warn('SEO snapshot read failed',error.name);
    res.setHeader('Cache-Control','no-store');res.setHeader('Retry-After','300');
    return res.status(503).end('Vacancy index temporarily unavailable');
  }
};
