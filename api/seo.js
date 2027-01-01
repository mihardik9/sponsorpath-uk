const {readHomeSnapshot,readAmazonLicences,normaliseBrowseJobs}=require('./jobs.js');
const {readArchive}=require('../lib/job-archive.cjs');
const amazonLicences=require('../lib/amazon-licences.cjs');
const {catalogJobs,sitemap}=require('../lib/seo.cjs');
const {dataFor,extraPaths,pageFor,expandedRoles,cities}=require('../lib/seo-discovery.cjs');

const seoSnapshot=require('../lib/read-reuse.cjs').reuse(15000,1,c=>c.jobs.length>0&&c.complete);
async function buildCatalog(cache){
    const [home,saved]=await Promise.all([readHomeSnapshot(cache),readArchive()]);
    if(!home?.jobs?.length&&!saved?.jobs?.length)throw Error('Vacancy snapshot unavailable');
    const hidden=await require('../lib/link-health.cjs').excluded(cache);
    let jobs=catalogJobs(home,saved).filter(x=>!hidden(x.job));
    // Use the same existing conservative legal-entity and Amazon enrichment as the public job feed,
    // but never initiate refresh. Eligibility, vacancy identities and archive are unchanged.
    let complete=false;
    {
      const amazon=await readAmazonLicences();
      complete=Boolean(home&&saved&&amazon);
      const normalized=normaliseBrowseJobs(jobs.map(x=>x.job),home);
      jobs=jobs.map((x,i)=>({...x,job:amazonLicences.apply(normalized[i],amazon)}));
    }
    const data=dataFor(jobs);
    return {home,jobs,data,complete};
}

module.exports=async function seo(req,res){
  if(!['GET','HEAD'].includes(req.method)){
    res.setHeader('Allow','GET, HEAD');return res.status(405).end();
  }
  const view=String(req.query?.view||''),role=String(req.query?.role||''),city=String(req.query?.city||''),employer=String(req.query?.employer||'');
  const rawPage=req.query?.page;
  const page=rawPage===undefined?1:Number(rawPage);
  const valid=(rawPage===undefined||(typeof rawPage==='string'&&String(page)===rawPage&&Number.isSafeInteger(page)&&page>=2&&['directory','locations','employers'].includes(view)))&&['sitemap','directory','locations','employers','insights','guide'].includes(view)&&
    (!role||(view==='directory'&&(Object.hasOwn(expandedRoles,role)||/^sponsorship(?:-[a-z0-9-]+)?$/.test(role))))&&
    (!city||(['locations','directory'].includes(view)&&Object.hasOwn(cities,city)))&&
    (!employer||(view==='employers'&&/^[a-z0-9-]{1,64}-[a-f0-9]{10}$/.test(employer)))&&
    !(view==='directory'&&city&&!role);
  if(!valid){res.setHeader('X-Robots-Tag','noindex');return res.status(404).end();}
  try{
    const {getCache}=await import('@vercel/functions');
    // Read only. No refresh, discovery, external employer fetch or archive writes.
    const {home,jobs,data}=await seoSnapshot('catalog',()=>buildCatalog(getCache()));
    const body=view==='sitemap'?sitemap(jobs,extraPaths(data)):pageFor(jobs,data,view,role,city,employer,home?.checkedAt,page);
    if(body===null){res.setHeader('X-Robots-Tag','noindex');res.setHeader('Cache-Control','public, max-age=0, s-maxage=60');return res.status(404).end('No matching directory in the current snapshot.');}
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
