const {archiveKey,isOpen,jobKeys}=require('./job-archive.cjs');
const {viewIdentity}=require('./view-token.cjs');
const {recentlyObserved}=require('./extra-uk-employers.cjs');
const ROOT='https://uksponsoredjobs.online';
const roles={
  'data-analyst':{title:'Data Analyst',match:/\b(?:data analyst|analytics analyst|bi analyst|business intelligence analyst|insights? analyst)\b/i},
  'software-engineer':{title:'Software Engineer',match:/\b(?:software engineer|software developer|software development engineer|backend engineer|frontend engineer|full.stack engineer|application developer)\b/i},
  'devops-engineer':{title:'DevOps Engineer',match:/\b(?:devops|dev ops|site reliability engineer|platform engineer|cloud infrastructure engineer)\b/i},
  'data-engineer':{title:'Data Engineer',match:/\b(?:data engineer|data platform engineer|etl developer|analytics engineer|big data engineer)\b/i}
};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ukClock=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'});
function windowFor(now){
  const uk=ukClock.format(now).replace(' ','T');
  const [year,month,date]=uk.slice(0,10).split('-').map(Number);
  const last=new Date(Date.UTC(year,month-2,0)).getUTCDate();
  return {uk,lower:new Date(Date.UTC(year,month-3,Math.min(date,last))).toISOString().slice(0,10)};
}
function dateDay(value){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}(?:T| |$)/.test(value)||!Number.isFinite(Date.parse(value)))return '';
  const day=value.slice(0,10);
  return new Date(day+'T00:00:00Z').toISOString().slice(0,10)===day?day:'';
}
function recentDate(value,now,lower){
  const day=dateDay(value);
  return Boolean(day&&Date.parse(value)<=now&&day>=lower);
}
function validUrl(value){
  try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false}
}
function eligible(job,now=Date.now(),window=windowFor(now)){
  if(!job?.title||!job.employer||!job.location||!validUrl(job.applyUrl)||!isOpen(job,now,window.uk)||!recentlyObserved(job,now))return false;
  if(job.extraMethod==='employer-discovery'&&job.platform==='Workday'&&job.boardCountryVerified!==true)return false;
  if(job.publishedAt)return recentDate(job.publishedAt,now,window.lower);
  // Undated jobs are indexable only while an actual employer closing date remains valid.
  return Boolean(dateDay(job.closing));
}
function catalogJobs(home,saved,now=Date.now()){
  const closed=saved?.closed||{}, out=[], seen=new Set(), window=windowFor(now);
  const archivedById=new Map((saved?.jobs||[]).map(j=>[viewIdentity(j),j]));
  const localIds=new Set((home?.jobs||[]).map(viewIdentity));
  for(const job of [...(home?.jobs||[]),...(saved?.jobs||[]).filter(j=>!localIds.has(viewIdentity(j)))]){
    if(!eligible(job,now,window))continue;
    const id=viewIdentity(job), archived=archivedById.get(id);
    if(closed[job.archiveKey]||closed[archived?.archiveKey]||closed[archiveKey(job)])continue;
    const keys=[id,...jobKeys(job)];
    if(keys.some(k=>seen.has(k)))continue;
    keys.forEach(k=>seen.add(k));
    out.push({id,job});
  }
  return out.sort((a,b)=>(b.job.publishedAt||'').localeCompare(a.job.publishedAt||'')||a.id.localeCompare(b.id));
}
function sitemap(jobs,extraPaths=[]){
  const paths=[...new Set(['/','/vacancies',...Object.keys(roles).map(r=>'/vacancies/'+r),...extraPaths,...jobs.map(x=>'/jobs/'+x.id)])];
  if(paths.length>50000)throw Error('Sitemap requires partitioning');
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
    paths.map(p=>'<url><loc>'+esc(ROOT+p)+'</loc></url>').join('\n')+'\n</urlset>\n';
}
function jsonLd(value){
  return JSON.stringify(value).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');
}
function posting(job,description,now=Date.now()){
  // Only publish markup for a dated, current, non-agency advert with a known hiring employer
  // and complete source text, not a truncated summary or inferred job posting date.
  if(!eligible(job,now)||!job.publishedAt||!job.legalEmployer||job.agency||job.crawler==='PortalKit'||job.platform==='Workday'||
    typeof job.feedText!=='string'||job.feedText.trim()!==description||description.length<150||description.length>=12000||
    !dateDay(job.publishedAt))return null;
  // Avoid guessing a physical locality for remote, multi-location or unspecified adverts.
  const loc=job.location.trim();
  if(/remote|hybrid|multiple|various|locations? not|^\d|[;/|]|\bor\b|^UK$|^United Kingdom$|^Great Britain$|^GBR?$/i.test(loc))return null;
  const parts=loc.split(',').map(x=>x.trim()).filter(x=>x&&!/^(UK|GBR?|United Kingdom|Great Britain|England|Scotland|Wales|Northern Ireland)$/i.test(x));
  if(!parts.length||parts.length>2||!/^[\p{L}\p{M} .'-]+$/u.test(parts[0])||/\b(?:USA|Canada|Australia|Massachusetts)\b/i.test(loc))return null;
  const schema={'@context':'https://schema.org','@type':'JobPosting',title:job.title,description:esc(description),datePosted:dateDay(job.publishedAt),
    hiringOrganization:{'@type':'Organization',name:job.employer},
    jobLocation:{'@type':'Place',address:{'@type':'PostalAddress',addressLocality:parts[0],addressCountry:'GB'}}};
  if(job.closing&&!dateDay(job.closing))return null;
  if(job.closing)schema.validThrough=job.closing.replace(' ','T');
  if(job.platform==='Lever'&&job.dateEvidence!=='advert')return null;
  if(job.reqId&&/^[a-z0-9._-]{1,100}$/i.test(String(job.reqId)))
    schema.identifier={'@type':'PropertyValue',name:job.employer,value:String(job.reqId)};
  const type=String(job.employmentType||'').trim().toUpperCase().replace(/[ -]+/g,'_');
  if(['FULL_TIME','PART_TIME','CONTRACTOR','TEMPORARY','INTERN','VOLUNTEER','PER_DIEM'].includes(type))schema.employmentType=type;
  schema.description='<p>'+esc(description).replace(/\n+/g,'</p><p>')+'</p>';
  return schema;
}
function directory(jobs,role){
  const selected=role?roles[role]:null;
  const matches=selected?jobs.filter(x=>selected.match.test(x.job.title)):jobs;
  const title=selected?selected.title+' jobs in the UK':'Latest UK job vacancies';
  const path='/vacancies'+(role?'/'+role:'');
  const desc=selected?'Browse current '+selected.title+' vacancies from UK employer career pages. Check each advert for sponsorship and eligibility.':'Browse current UK vacancies from original employer career pages. Check sponsorship evidence and apply directly.';
  const links=Object.entries(roles).map(([slug,r])=>'<li><a href="/vacancies/'+slug+'">'+esc(r.title)+' jobs</a></li>').join('');
  const entries=matches.slice(0,100).map(({id,job})=>'<li><a href="/jobs/'+id+'">'+esc(job.title)+'</a><p class="company">'+esc(job.employer)+' · '+esc(job.location)+(dateDay(job.publishedAt)?' · Posted '+esc(dateDay(job.publishedAt)):'')+'</p></li>').join('');
  return '<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(title)+' | UK Sponsored Jobs</title><meta name="description" content="'+esc(desc)+'"><link rel="canonical" href="'+ROOT+path+'"><link rel="stylesheet" href="/share-job.css"><link rel="stylesheet" href="/analytics-consent.css"><script defer src="/analytics-consent.js"></script></head><body><header><a href="/"><img src="/uk-sponsored-jobs.jpg" alt="UK Sponsored Jobs" width="187" height="62"></a></header><main><a class="back" href="/">← Search all jobs</a><article><h1>'+esc(title)+'</h1><p>'+esc(desc)+'</p><p>Employer sponsor licence status does not guarantee visa sponsorship for an individual job.</p><nav aria-label="Job categories"><ul><li><a href="/vacancies">Latest vacancies</a></li>'+links+'</ul></nav><h2>'+matches.length+' matching vacancies</h2>'+(entries?'<p>Showing '+Math.min(100,matches.length)+' most recently posted or currently closing vacancies.</p><ul class="directory-list">'+entries+'</ul>':'<p>No matching vacancies in the current snapshot. Check the full job search for updates.</p>')+'<a class="related" href="/'+(selected?'?q='+encodeURIComponent(selected.title):'')+'">Search the full job feed →</a></article></main></body></html>';
}
module.exports={ROOT,roles,eligible,catalogJobs,sitemap,jsonLd,posting,directory};
