const {test}=require('node:test');
const assert=require('node:assert/strict');
const {catalogJobs,sitemap,roles}=require('../lib/seo.cjs');
const {dataFor,extraPaths,pageFor,cityMatch,matched,advertStated,employerSlug}=require('../lib/seo-discovery.cjs');
const now=Date.now(),publishedAt=new Date(now-86400000).toISOString().slice(0,10);
const job=(i,extra={})=>({title:'Data Analyst',employer:'Test Company',location:'London, United Kingdom',applyUrl:'https://example.com/jobs/'+i,publishedAt,evidence:'silent',...extra});
const rows=(n,extra)=>Array.from({length:n},(_,i)=>({id:'Abcd1234'+String(i).padStart(8,'0'),job:job(i,extra)}));
test('all existing role paths and job URLs preserved; new paths only for populated selections',()=>{
  const jobs=rows(12);const data=dataFor(jobs),p=extraPaths(data);
  assert.equal(data.rolePages.size,4);assert.equal(data.cityPages.size,1);assert.equal(data.combinations.size,1);assert.equal(data.employers.size,1);
  const base=[...sitemap(jobs).matchAll(/<loc>(.*?)<\/loc>/g)].map(x=>x[1]),extended=[...sitemap(jobs,p).matchAll(/<loc>(.*?)<\/loc>/g)].map(x=>x[1]);
  assert.ok(base.every(x=>extended.includes(x)));assert.equal(new Set(extended).size,extended.length);
  assert.ok(p.includes('/vacancies/data-analyst/london'));assert.ok(!p.includes('/vacancies/robotics-engineer'));
  for(const path of p)assert.match(path,/^\/(?:locations|employers|insights|guides|vacancies)/);
});
test('cities use word boundaries and disambiguate UK locations',()=>{
  for(const loc of ['Cambridge, Massachusetts','Cambridge, MA','Cambridge, MA, UK','Cambridge','Cambridge, MA, United Kingdom'])assert.equal(cityMatch({location:loc},'cambridge'),false,loc);
  for(const loc of ['Cambridge, Cambridgeshire','Cambridge, UK','Cambridge, United Kingdom'])assert.equal(cityMatch({location:loc},'cambridge'),true,loc);
  assert.equal(cityMatch({location:'London, Ontario'},'london'),false);
  assert.equal(cityMatch({location:'London, ON'},'london'),false);
  assert.equal(cityMatch({location:'Londonderry, UK'},'london'),false);
  assert.equal(cityMatch({location:'London, UK'},'london'),true);
});
test('brand names do not imply exact legal entity register status; explicit advert evidence only',()=>{
  const good=job(1,{legalEmployer:'Example UK Ltd',sponsorEntity:'Example UK Ltd',registerChecked:true,licence:'matched',evidence:'stated',evidenceQuote:'Skilled Worker sponsorship is available for eligible candidates.'});
  assert.equal(matched(good),true);assert.equal(advertStated(good),true);
  for(const bad of [{legalEmployer:null},{sponsorEntity:'Example parent group'},{agency:true},{registerChecked:false},{licence:'unknown'}])assert.equal(matched({...good,...bad}),false);
  assert.equal(advertStated({...good,evidenceQuote:''}),false);assert.equal(advertStated({...good,evidence:'considered'}),false);
});
test('employer aliases are case normalized but different names have separate stable profile IDs',()=>{
  assert.equal(employerSlug(' Test Company '),employerSlug('test company'));
  assert.notEqual(employerSlug('Test-Company'),employerSlug('Test Company'));
  const jobs=rows(12).map((x,i)=>({...x,job:{...x.job,employer:i%2?'TEST COMPANY':'Test Company'}}));
  assert.equal(dataFor(jobs).employers.size,1);
  assert.equal(dataFor(rows(12,{agency:true})).employers.size,0);
});
test('answer pages render real evidence, canonical and breadcrumbs without false JobPosting metadata',()=>{
  const jobs=rows(12).map((x,i)=>({...x,job:{...x.job,...(i===0?{evidence:'stated',evidenceQuote:'Sponsorship is available',legalEmployer:'Test Legal Ltd',sponsorEntity:'Test Legal Ltd',registerChecked:true,licence:'matched'}:{})}}));
  const d=dataFor(jobs),slug=employerSlug('Test Company');
  const pages=[pageFor(jobs,d,'directory','data-analyst','london'),pageFor(jobs,d,'locations','','london'),pageFor(jobs,d,'employers','','',slug),pageFor(jobs,d,'insights'),pageFor(jobs,d,'guide')];
  for(const html of pages){assert.match(html,/rel="canonical"/);assert.match(html,/BreadcrumbList/);assert.match(html,/analytics-consent.js/);assert.doesNotMatch(html,/"@type":"JobPosting"/);}
  assert.match(pages[2],/Test Legal Ltd/);assert.match(pages[2],/1 current vacancy adverts explicitly state sponsorship/);assert.match(pages[2],/gov\.uk/);
  assert.match(pages[0],/Test Company<\/a> — 1 advert/);assert.match(pages[3],/not all hiring in the UK/);
  assert.equal(pageFor(jobs,d,'directory','robotics-engineer'),null);assert.equal(pageFor(jobs,d,'directory','data-analyst','belfast'),null);assert.equal(pageFor(jobs,d,'employers','','','nonexistent'),null);
});
test('new pages escape all employer and title strings; no invented posting dates',()=>{
  const jobs=rows(12,{employer:'<script>alert(1)</script>',title:'Data Analyst <img src=x>',publishedAt:null,closing:'2027-01-20'});
  const d=dataFor(jobs);const html=pageFor(jobs,d,'directory','data-analyst');
  assert.doesNotMatch(html,/<script>alert|<img src=x/);assert.match(html,/&lt;img src=x&gt;/);assert.match(html,/Posting date not stated/);
});
test('only eligible deduplicated vacancy rows reach expanded sitemap',()=>{
  const a=job(1),old=job(2,{publishedAt:'2020-01-01'}),unknown=job(3,{publishedAt:null,firstDiscoveredAt:publishedAt});
  const jobs=catalogJobs({jobs:[a,a,old,unknown]},{jobs:[]},now);
  assert.equal(jobs.length,1);
  const d=dataFor(jobs);assert.equal(d.employers.size,0);assert.equal(d.cityPages.size,0);
});
test('employer profile count is capped and pages are not generated for thin city or role combinations',()=>{
  const jobs=Array.from({length:101},(_,i)=>rows(8,{employer:'Employer '+i}).map((x,j)=>({...x,id:i+'-'+j}))).flat();
  const data=dataFor(jobs);assert.equal(data.employers.size,100);assert.equal(extraPaths(data).filter(p=>p.startsWith('/employers/')).length,100);
});
test('all vacancy directories expose distinct crawlable pages and sitemap entries',()=>{
 const jobs=rows(201),data=dataFor(jobs);
 const slug=[...data.employers.keys()][0];
 for(const [view,r,c,e,path] of [['directory','','','','/vacancies'],['directory','data-analyst','','','/vacancies/data-analyst'],['directory','data-analyst','london','','/vacancies/data-analyst/london'],['locations','','london','','/locations/london'],['employers','','',slug,'/employers/'+slug]]){
  const get=n=>pageFor(jobs,data,view,r,c,e,undefined,n);
  const pages=[1,2,3].map(get);
  assert.ok(pages[0].includes('href="'+path+'?page=2"'));
  assert.ok(pages[1].includes('rel="canonical" href="https://uksponsoredjobs.online'+path+'?page=2"'));
  assert.ok(pages[1].includes('href="'+path+'">Previous page'));
  assert.ok(extraPaths(data).includes(path+'?page=3'));
  assert.equal(new Set(pages.join('').match(/href="\/jobs\/[^"]+/g)).size,201);
  assert.equal(get(4),null);
 }
 assert.equal(pageFor(jobs,data,'guide','','','',undefined,2),null);
});

test('schema matches visible links and positions on the last page',()=>{
 const jobs=rows(101),html=pageFor(jobs,dataFor(jobs),'directory','','','',undefined,2);
 const list=html.split('<script type="application/ld+json">').slice(1).map(x=>JSON.parse(x.split('</script>')[0])).find(x=>x['@type']==='ItemList');
 assert.equal(list.numberOfItems,101);
 assert.equal(list.itemListElement.length,1);
 assert.equal(list.itemListElement[0].position,101);
 assert.ok(html.includes('href="'+new URL(list.itemListElement[0].url).pathname+'"'));
});
