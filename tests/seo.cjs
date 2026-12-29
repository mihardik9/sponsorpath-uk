const {test}=require('node:test');
const assert=require('node:assert/strict');
const {eligible,catalogJobs,sitemap,posting,directory,jsonLd}=require('../lib/seo.cjs');
const {render}=require('../lib/share-page.cjs');
const {archiveKey}=require('../lib/job-archive.cjs');
const {viewIdentity}=require('../lib/view-token.cjs');
const now=Date.now(), date=days=>new Date(now+days*86400000).toISOString().slice(0,10);
const text='A full employer advert describing the role, responsibilities, qualifications, experience, skills, the application process and the benefits offered by the employer. Work in the UK in the analytics team. ';
const sample=(n=1,extra={})=>({title:'Data Analyst',employer:'Example Ltd',legalEmployer:'Example Ltd',location:'London, United Kingdom',publishedAt:date(-1),applyUrl:'https://example.com/job/'+n,description:'Short summary',feedText:text.trim(),platform:'Greenhouse',...extra});
test('eligible dates follow the rolling two-month window; unknown closing and future posting excluded',()=>{
  assert.equal(eligible(sample(),now),true);
  for(const job of [sample(2,{publishedAt:date(-100)}),sample(3,{publishedAt:date(1)}),sample(4,{publishedAt:null,firstDiscoveredAt:date(-1)}),sample(5,{closing:date(-1)}),sample(6,{publishedAt:'2026-02-30'}),sample(7,{applyUrl:'http://example.com/job/7'}),sample(8,{platform:'Workday',extraMethod:'employer-discovery',extraObservedAt:new Date(now).toISOString()})])assert.equal(eligible(job,now),false);
  assert.equal(eligible(sample(9,{publishedAt:null,closing:date(3)}),now),true);
});
test('catalog matches share identity, excludes closed and stale jobs, deduplicates and prefers local',()=>{
  const a=sample(),b=sample(2),c=sample(3,{publishedAt:date(-100)}),d=sample(4,{reviewUntil:new Date(now-1000).toISOString()});
  const jobs=catalogJobs({jobs:[a,c]},{jobs:[a,b,{...c,publishedAt:date(-1)},d],closed:{[archiveKey(b)]:now}},now);
  assert.deepEqual(jobs.map(x=>x.id),[viewIdentity(a)]);
});
test('sitemap uses canonical HTTPS URLs only, no fake lastmod and no duplicate URL',()=>{
  const xml=sitemap(catalogJobs({jobs:[sample(),sample()]},{jobs:[]},now));
  assert.equal((xml.match(/<loc>/g)||[]).length,7);
  assert.ok(xml.includes('https://uksponsoredjobs.online/jobs/'+viewIdentity(sample())));
  assert.ok(xml.includes('/vacancies/data-engineer'));
  assert.ok(!xml.includes('lastmod'));
});
test('complete original advert can create JobPosting; uncertain or incomplete records cannot',()=>{
  const j=sample(),schema=posting(j,j.feedText,now);
  assert.equal(schema['@type'],'JobPosting');assert.equal(schema.datePosted,j.publishedAt);assert.equal(schema.jobLocation.address.addressCountry,'GB');assert.equal(schema.hiringOrganization.name,j.employer);
  for(const bad of [sample(2,{publishedAt:null,closing:date(3)}),sample(3,{feedText:''}),sample(4,{agency:true}),sample(5,{location:'Remote, UK'}),sample(6,{crawler:'PortalKit'}),sample(7,{platform:'Workday'}),sample(8,{feedText:'x'.repeat(12000)}),sample(9,{legalEmployer:null})])assert.equal(posting(bad,bad.feedText,now),null);
});
test('share page server-rendered markup, escaping, canonical and expired noindex',()=>{
  const job=sample(1,{title:'</script><b>Data Analyst</b>'});
  const html=render({id:viewIdentity(job),job,status:'open'});
  const data=html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s);
  assert.equal(JSON.parse(data[1]).title,job.title);assert.ok(!data[1].includes('</script>'));
  assert.ok(html.includes('rel="canonical"'));assert.ok(html.includes('Apply on employer site'));
  const closed=render({id:viewIdentity(job),job,status:'closed'});
  assert.match(closed,/noindex/);assert.doesNotMatch(closed,/application\/ld\+json/);
  assert.doesNotMatch(render({id:viewIdentity(job),job:{...job,feedText:null},status:'open'}),/application\/ld\+json/);
});
test('role landing pages contain ordinary HTML links and no JobPosting list markup',()=>{
  const jobs=catalogJobs({jobs:[sample(),sample(2,{title:'DevOps Engineer'})]},{jobs:[]},now);
  const page=directory(jobs,'data-analyst');
  assert.match(page,/Data Analyst jobs in the UK/);assert.match(page,new RegExp('/jobs/'+viewIdentity(sample())));
  assert.ok(!page.includes('/jobs/'+viewIdentity(sample(2))));
  assert.doesNotMatch(page,/JobPosting/);assert.match(page,/does not guarantee visa sponsorship/);
});
