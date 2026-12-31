const {createHash}=require('node:crypto');
const {ROOT,roles,jsonLd}=require('./seo.cjs');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const register='https://www.gov.uk/government/publications/register-of-licensed-sponsors-workers';
const worker='https://www.gov.uk/skilled-worker-visa';
const technology=require('./it.cjs');
const expandedRoles={...roles,
  'business-analyst':{title:'Business Analyst',match:/\b(?:business|systems?|technical business) analyst\b/i},
  'data-scientist':{title:'Data Scientist',match:/\b(?:data scientist|machine learning engineer|ml engineer|ai engineer)\b/i},
  'cyber-security':{title:'Cyber Security',match:/\b(?:cyber ?security|soc analyst|information security|security engineer)\b/i},
  'mechanical-engineer':{title:'Mechanical Engineer',match:/\bmechanical (?:design )?engineer\b/i},
  'sap-consultant':{title:'SAP Consultant',match:/\bsap\b.*\bconsultant\b/i},
  'servicenow':{title:'ServiceNow',match:/\bservice ?now\b/i},
  'finance-risk-analyst':{title:'Finance & Risk Analyst',match:/\b(?:financial|finance|credit risk|risk) analyst\b/i},
  'robotics-engineer':{title:'Robotics Engineer',match:/\b(?:robotics|robotic|automation and robotics) engineer\b/i}
,...technology.roles};
const cities={
  london:'London',manchester:'Manchester',birmingham:'Birmingham',bristol:'Bristol',
  leeds:'Leeds',edinburgh:'Edinburgh',glasgow:'Glasgow',belfast:'Belfast',
  cardiff:'Cardiff',reading:'Reading',cambridge:'Cambridge',oxford:'Oxford',
  newcastle:'Newcastle upon Tyne',nottingham:'Nottingham',sheffield:'Sheffield',
  liverpool:'Liverpool'
};
const locationMatchers=Object.fromEntries(Object.entries(cities).map(([key,name])=>[key,new RegExp('\\b'+name.replace(/ /g,'\\s+')+'\\b','i')]));
// Some city names are shared with overseas places. Never infer UK scope for ambiguous Cambridge/Oxford/Reading
// unless the advert location itself includes UK/England/Great Britain evidence.
function cityMatch(job,key){
  const loc=String(job.location||'');
  if(!locationMatchers[key]?.test(loc)||/\b(?:USA|United States|Massachusetts|Ontario|Canada|Australia|New Zealand|India|Pakistan|South Africa)\b/i.test(loc)||/\b(?:MA|ON|NY|CA|TX|IL|NJ|PA|WA|AL)\b/.test(loc))return false;
  if(['cambridge','oxford','reading'].includes(key)&&!/\b(?:UK|GB|GBR|United Kingdom|England|Great Britain|Cambridgeshire|Oxfordshire|Berkshire)\b/i.test(loc))return false;
  return true;
}
const employerKey=v=>String(v||'').trim().replace(/\s+/g,' ').toLowerCase();
function employerSlug(name){
  const key=employerKey(name);
  return (key.normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,64)||'employer')+'-'+createHash('sha256').update(key).digest('hex').slice(0,10);
}
function matched(job){
  // An exact legal entity + register match is distinct from a possible parent-brand match.
  return !job.agency&&job.registerChecked===true&&job.licence==='matched'&&Boolean(job.sponsorEntity&&job.legalEmployer)&&employerKey(job.sponsorEntity)===employerKey(job.legalEmployer);
}
function advertStated(job){return job.evidence==='stated'&&Boolean(String(job.evidenceQuote||'').trim());}
function evidenceLabel(job){
  if(advertStated(job))return 'Sponsorship stated in advert';
  if(job.evidence==='considered'&&job.evidenceQuote)return 'Sponsorship may be considered';
  if(job.evidence==='no')return 'No sponsorship offered';
  if(job.evidence==='check')return 'Check advert restrictions';
  return 'Sponsorship unspecified or unverified';
}
function countBy(items,fn){
  const out=new Map();
  for(const it of items){let k=fn(it);if(!k)continue;out.set(k,(out.get(k)||0)+1)}
  return [...out].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
}
function day(value){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}(?:T| |$)/.test(value)||!Number.isFinite(Date.parse(value)))return '';
  const d=value.slice(0,10);return new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d?d:'';
}
function formatDate(value){return day(value)||''}
function dataFor(jobs){
  const rolePages=new Map(),cityPages=new Map(),employers=new Map(),combinations=new Map();
  for(const [key,role] of Object.entries(expandedRoles)){
    const rows=jobs.filter(x=>role.match.test(x.job.title));
    if(Object.hasOwn(technology.roles,key)&&[...rolePages.values()].some(p=>
      p.rows.length===rows.length&&rows.every((row,i)=>p.rows[i]===row)))continue;
    // Preserve the existing four directory routes even during a quiet hiring period.
    if(Object.hasOwn(roles,key)||rows.length>=8)rolePages.set(key,{title:role.title,rows});
  }
  for(const [key,title] of Object.entries(cities)){
    const rows=jobs.filter(x=>cityMatch(x.job,key));
    if(rows.length>=12)cityPages.set(key,{title,rows});
  }
  // Use populated role and city pairs only. Avoid combinatorial doorway pages.
  for(const [roleKey,role] of rolePages){
    if(!Object.hasOwn(roles,roleKey)&&!Object.hasOwn(technology.roles,roleKey))continue;
    for(const [cityKey,city] of cityPages){
      const rows=role.rows.filter(x=>cityMatch(x.job,cityKey));
      if(rows.length>=8&&(Object.hasOwn(roles,roleKey)||rows.length<role.rows.length))combinations.set(roleKey+'/'+cityKey,{roleKey,cityKey,title:role.title+' jobs in '+city.title,rows});
    }
  }
  const groups=new Map();
  for(const row of jobs){
    if(row.job.agency)continue;
    const key=employerKey(row.job.employer);if(!key)continue;
    let g=groups.get(key);if(!g){g={title:row.job.employer.trim(),rows:[]};groups.set(key,g)}g.rows.push(row);
  }
  // A useful employer profile has substantial current listings. Limit to 100 highest-volume profiles.
  for(const g of [...groups.values()].filter(g=>g.rows.length>=8).sort((a,b)=>b.rows.length-a.rows.length||a.title.localeCompare(b.title)).slice(0,100)){
    employers.set(employerSlug(g.title),g);
  }
  const sponsors=new Map(),signatures=new Set();
  const evidence=x=>advertStated(x.job)&&!x.job.agency;
  function add(key,title,rows){
    const selected=rows.filter(evidence);
    const signature=selected.map(x=>x.id).sort().join(',');
    if(selected.length<(key==='sponsorship'?1:3)||signatures.has(signature))return;
    signatures.add(signature);
    sponsors.set(key,{title,rows:selected});
  }
  add('sponsorship','UK jobs with sponsorship stated in the advert',jobs);
  for(const [k,r] of rolePages)if(Object.hasOwn(roles,k)||Object.hasOwn(technology.roles,k)||['business-analyst','data-scientist','cyber-security','servicenow','sap-consultant','robotics-engineer'].includes(k))
    add('sponsorship-role-'+k,r.title+' jobs with UK visa sponsorship',r.rows);
  for(const [k,r] of cityPages)add('sponsorship-city-'+k,'Visa sponsorship jobs in '+r.title,r.rows);
  for(const [k,r] of employers)add('sponsorship-employer-'+k,'UK sponsorship jobs at '+r.title,r.rows);
  return {sponsors,rolePages,cityPages,employers,combinations,total:jobs.length};
}
const pageSize=100;
const pageUrl=(path,n)=>n===1?path:path+'?page='+n;
function extraPaths(data){
  const pages=[];
  function add(path,count){
    for(let n=2;n<=Math.ceil(count/pageSize);n++)pages.push(pageUrl(path,n));
  }
  add('/vacancies',data.total);
  for(const [slug,r] of data.sponsors){
    pages.push('/vacancies/'+slug);
    add('/vacancies/'+slug,r.rows.length);
  }
  for(const [prefix,group] of [['vacancies',data.rolePages],['vacancies',data.combinations],['locations',data.cityPages],['employers',data.employers]]){
    for(const [key,r] of group)add('/'+prefix+'/'+key,r.rows.length);
  }
  return [...pages,'/locations','/employers','/insights','/guides/visa-sponsorship',...([...data.rolePages.keys()].filter(k=>!Object.hasOwn(roles,k)).map(k=>'/vacancies/'+k)),
    ...[...data.cityPages.keys()].map(k=>'/locations/'+k),...[...data.combinations.keys()].map(k=>'/vacancies/'+k),...[...data.employers.keys()].map(k=>'/employers/'+k)];
}
function link(path,label){return '<a href="'+esc(path)+'">'+esc(label)+'</a>'}
function links(items){return '<ul class="seo-links">'+items.map(([path,label])=>'<li>'+link(path,label)+'</li>').join('')+'</ul>'}
function nav(data){
  return '<nav class="seo-nav" aria-label="Explore UK jobs">'+[link('/vacancies','Roles'),...(data.sponsors.size?[link('/vacancies/sponsorship','Sponsorship stated')]:[]),link('/locations','Locations'),link('/employers','Employers'),link('/insights','Hiring insights'),link('/guides/visa-sponsorship','Sponsorship guide')].join('')+'</nav>';
}
function entry({id,job}){
  return '<li>'+link('/jobs/'+id,job.title)+'<p class="company">'+esc(job.employer)+' · '+esc(job.location)+(formatDate(job.publishedAt)?' · Posted '+esc(formatDate(job.publishedAt)):' · Posting date not stated')+'</p><p class="seo-evidence">'+esc(evidenceLabel(job))+(matched(job)?' · Worker sponsor register match':'')+'</p></li>';
}
function listing(rows,page,path){
  // Show explicit statements first, but retain current jobs that have other evidence statuses.
  const arranged=[...rows].sort((a,b)=>Number(advertStated(b.job))-Number(advertStated(a.job))||(b.job.publishedAt||'').localeCompare(a.job.publishedAt||'')||a.id.localeCompare(b.id));
  if(!rows.length)return '<h2>0 matching vacancies</h2><p>No matching vacancies in this snapshot. Try the full job feed.</p>';
  const start=(page-1)*pageSize,end=Math.min(rows.length,start+pageSize);
  const last=Math.ceil(rows.length/pageSize);
  const controls=[];
  if(page>1)controls.push(link(pageUrl(path,page-1),'Previous page'));
  for(let n=1;n<=last;n++){
    if(n===page)controls.push('<span aria-current="page">'+n+'</span>');
    else if(n===1||n===last||Math.abs(n-page)<=2)controls.push(link(pageUrl(path,n),n));
    else if(Math.abs(n-page)===3)controls.push('…');
  }
  if(page<last)controls.push(link(pageUrl(path,page+1),'Next page'));
  const visible=arranged.slice(start,end);
  const list={'@context':'https://schema.org','@type':'ItemList',numberOfItems:rows.length,
    itemListElement:visible.map(({id,job},i)=>({'@type':'ListItem',position:start+i+1,
      url:ROOT+'/jobs/'+id,name:job.title}))};
  return '<script type="application/ld+json">'+jsonLd(list)+'</script><h2>'+rows.length+' matching vacancies</h2><p>Showing '+(start+1)+'–'+end+' of '+rows.length+', with stated sponsorship first.</p><ul class="directory-list">'+visible.map(entry).join('')+'</ul>'+
    (last>1?'<nav aria-label="Vacancy pages" class="seo-crumbs">'+controls.join(' · ')+'</nav>':'');
}
function evidenceSummary(rows){
  const stated=rows.filter(x=>advertStated(x.job)).length,checked=rows.filter(x=>matched(x.job)).length,consider=rows.filter(x=>x.job.evidence==='considered'&&x.job.evidenceQuote).length;
  return '<dl class="facts seo-facts"><div><dt>Current vacancies in this index</dt><dd>'+rows.length+'</dd></div><div><dt>Advert explicitly states sponsorship</dt><dd>'+stated+'</dd></div><div><dt>Employer legal entity register match</dt><dd>'+checked+'</dd></div><div><dt>Sponsorship may be considered</dt><dd>'+consider+'</dd></div></dl>';
}
function topCompanies(rows,data){
  const counts=countBy(rows.filter(x=>advertStated(x.job)),x=>x.job.employer).slice(0,8);
  if(!counts.length)return '<p>No adverts explicitly stating sponsorship are recorded for this selection. This does not establish that no employers sponsor.</p>';
  const result=counts.map(([name,n])=>'<li>'+(data.employers.has(employerSlug(name))?link('/employers/'+employerSlug(name),name):esc(name))+' — '+n+' '+(n===1?'advert':'adverts')+'</li>').join('');
  return '<p>These employers have adverts with explicit sponsorship wording in the selected snapshot. A specific job may still have eligibility conditions.</p><ul>'+result+'</ul>';
}
function questionBlock(subject,rows,data){
  return '<section class="seo-answer"><h2>Which employers have '+esc(subject)+' adverts that state sponsorship?</h2>'+topCompanies(rows,data)+'<h2>Does a sponsor licence guarantee sponsorship?</h2><p>No. A match for a legal employer in the official worker sponsor register is different from sponsorship of an individual vacancy. Check the wording, employer and application requirements before applying.</p><p>'+link(register,'Check the official sponsor register')+' · '+link(worker,'Skilled Worker visa guidance')+'</p></section>';
}
function note(checkedAt){
  const parsed=typeof checkedAt==='string'&&Number.isFinite(Date.parse(checkedAt))?new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/London'}).format(new Date(checkedAt))+' UK time':null;
  return '<p class="seo-note">Based on SponsorPath’s existing public vacancy snapshot'+(parsed?' (home feed checked '+esc(parsed)+')':'')+'. This is a subset of the full job feed: expired, stale and insufficiently dated vacancies are excluded. An undated advert is included only with a valid closing date. Counts are not a full UK market census, are not proof of visa eligibility and are not daily new-posting counts.</p>';
}
function renderHtml(path,title,description,content,data,crumbs,checkedAt,opts={}){
  const trail=[['/','Home'],...crumbs,[path,title]];
  const breadcrumb={'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:trail.map(([p,n],i)=>({'@type':'ListItem',position:i+1,name:n,item:ROOT+p}))};
  return '<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(title)+' | UK Sponsored Jobs</title><meta name="description" content="'+esc(description)+'"><link rel="canonical" href="'+ROOT+esc(path)+'"><meta property="og:type" content="website"><meta property="og:locale" content="en_GB"><meta property="og:image" content="'+ROOT+'/uk-sponsored-jobs.jpg"><meta property="og:title" content="'+esc(title)+'"><meta property="og:description" content="'+esc(description)+'"><meta property="og:url" content="'+ROOT+esc(path)+'"><link rel="stylesheet" href="/share-job.css"><link rel="stylesheet" href="/analytics-consent.css"><link rel="stylesheet" href="/seo-discovery.css"><script type="application/ld+json">'+jsonLd(breadcrumb)+'</script><script defer src="/analytics-consent.js"></script></head><body><header><a href="/"><img src="/uk-sponsored-jobs.jpg" alt="UK Sponsored Jobs" width="187" height="62" fetchpriority="high"></a></header><main><a class="back" href="/">← Search all jobs</a><article><nav aria-label="Breadcrumb" class="seo-crumbs">'+trail.slice(0,-1).map(([p,n])=>link(p,n)).join(' <span aria-hidden="true">›</span> ')+' <span aria-current="page">› '+esc(title)+'</span></nav><h1>'+esc(title)+'</h1><p>'+esc(description)+'</p>'+nav(data)+content+(opts.guide?'':note(checkedAt))+'</article></main></body></html>';
}
function pageFor(jobs,data,view,role='',city='',employer='',checkedAt,page=1){
  if(!Number.isSafeInteger(page)||page<1)return null;
  const selection=view==='directory'?(city?data.combinations.get(role+'/'+city)?.rows:role?(data.sponsors.get(role)||data.rolePages.get(role))?.rows:jobs):
    view==='locations'?data.cityPages.get(city)?.rows:view==='employers'?data.employers.get(employer)?.rows:null;
  if(page>1&&(!selection||(page-1)*pageSize>=selection.length))return null;
  function render(path,title,description,content,...args){
    const suffix=page===1?'':' – Page '+page;
    return renderHtml(pageUrl(path,page),title+suffix,description+(page===1?'':' Page '+page+' of '+Math.ceil(selection.length/pageSize)+'.'),content,...args);
  }
  if(view==='directory'&&data.sponsors.has(role)){
    if(city)return null;
    const {title,rows}=data.sponsors.get(role),path='/vacancies/'+role;
    const related=[...data.sponsors].filter(([k])=>k!==role).map(([k,r])=>['/vacancies/'+k,r.title+' ('+r.rows.length+')']);
    const desc='These employers mention sponsorship in the vacancy advert. Check the conditions for your role before applying. A sponsor licence alone does not qualify a listing.';
    return render(path,title,desc,(related.length?'<h2>Explore sponsorship vacancies</h2>'+links(related):'')+
      listing(rows,page,path),data,[['/vacancies','Vacancies']],checkedAt);
  }
  if(view==='directory'){
    if(!role){
      const content='<h2>Browse jobs by role</h2>'+links([...data.rolePages].map(([key,r])=>['/vacancies/'+key,r.title+' ('+r.rows.length+')']))+evidenceSummary(jobs)+listing(jobs,page,'/vacancies');
      return render('/vacancies','Latest UK job vacancies','Browse current UK vacancies from original employer career pages. Check sponsorship evidence and apply directly.',content,data,[],checkedAt);
    }
    const selected=data.rolePages.get(role);if(!selected)return null;
    const cityPage=city?data.combinations.get(role+'/'+city):null;if(city&&!cityPage)return null;
    const rows=cityPage?cityPage.rows:selected.rows;
    const title=cityPage?cityPage.title:selected.title+' jobs in the UK';
    const path='/vacancies/'+role+(city?'/'+city:'');
    const related=[...data.combinations].filter(([k])=>k.startsWith(role+'/')).map(([k,r])=>['/vacancies/'+k,r.title+' ('+r.rows.length+')']);
    const desc='Browse '+selected.title+' vacancies '+(city?'in '+data.cityPages.get(city).title:'in the UK')+'. Compare employer licence matches and vacancy-level sponsorship wording.';
    const body=evidenceSummary(rows)+questionBlock(selected.title,rows,data)+(!city&&related.length?'<h2>Explore locations</h2>'+links(related):'')+listing(rows,page,path)+'<a class="related" href="/?q='+encodeURIComponent(selected.title)+(city?'&amp;location='+encodeURIComponent(data.cityPages.get(city).title):'')+'">Search the full job feed →</a>';
    return render(path,title,desc,body,data,[['/vacancies','Vacancies'],...(city?[['/vacancies/'+role,selected.title]]:[])],checkedAt);
  }
  if(view==='locations'){
    if(!city)return render('/locations','UK job vacancies by city','Compare current vacancies in selected UK cities; see licence and individual advert evidence.',links([...data.cityPages].sort((a,b)=>b[1].rows.length-a[1].rows.length).map(([k,r])=>['/locations/'+k,r.title+' ('+r.rows.length+')'])),data,[],checkedAt);
    const selected=data.cityPages.get(city);if(!selected)return null;
    const related=[...data.combinations].filter(([k])=>k.endsWith('/'+city)).map(([k,r])=>['/vacancies/'+k,r.title+' ('+r.rows.length+')']);
    const body=evidenceSummary(selected.rows)+questionBlock('UK',selected.rows,data)+(related.length?'<h2>Popular roles in '+esc(selected.title)+'</h2>'+links(related):'')+listing(selected.rows,page,'/locations/'+city);
    return render('/locations/'+city,'Jobs in '+selected.title,'Browse current job vacancies in '+selected.title+' with sponsorship evidence and direct employer applications.',body,data,[['/locations','Locations']],checkedAt);
  }
  if(view==='employers'){
    if(!employer)return render('/employers','UK employers and current vacancies','Explore employer profiles based on the most active hiring sources in our indexed vacancy snapshot. A sponsor licence is not a guarantee of sponsorship.',links([...data.employers].map(([k,r])=>['/employers/'+k,r.title+' ('+r.rows.length+')'])),data,[],checkedAt);
    const selected=data.employers.get(employer);if(!selected)return null;
    const entities=countBy(selected.rows.filter(x=>matched(x.job)),x=>x.job.legalEmployer);
    const sources=[...new Set(selected.rows.map(x=>x.job.sourceUrl).filter(s=>{try{let u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash}catch{return false}}))].slice(0,5);
    const body=evidenceSummary(selected.rows)+'<h2>Does '+esc(selected.title)+' have a sponsor licence?</h2>'+(entities.length?'<p>These legal hiring entities have a register match in our stored vacancy evidence. The employer display name may represent multiple legal entities.</p><ul>'+entities.map(([name,n])=>'<li>'+esc(name)+' — '+n+' '+(n===1?'vacancy':'vacancies')+'</li>').join('')+'</ul>':'<p>No exact legal-entity match is recorded for these vacancies. This does not establish that the employer has no licence.</p>')+'<p>'+link(register,'Verify legal entities in the official register')+'.</p><h2>Does '+esc(selected.title)+' sponsor these jobs?</h2><p>'+selected.rows.filter(x=>advertStated(x.job)).length+' current vacancy adverts explicitly state sponsorship in our snapshot. Review each vacancy for conditions; other adverts may be silent, uncertain or explicitly exclude sponsorship.</p>'+(sources.length?'<h2>Career sources</h2><ul>'+sources.map(s=>'<li><a rel="noopener noreferrer" href="'+esc(s)+'">'+esc(new URL(s).hostname)+'</a></li>').join('')+'</ul>':'')+listing(selected.rows,page,'/employers/'+employer);
    return render('/employers/'+employer,selected.title+' UK vacancies and sponsorship evidence','View current '+selected.title+' vacancies, recorded legal-employer licence evidence and individual sponsorship wording.',body,data,[['/employers','Employers']],checkedAt);
  }
  if(view==='insights'){
    const topRoles=[...data.rolePages].sort((a,b)=>b[1].rows.length-a[1].rows.length).map(([k,r])=>['/vacancies/'+k,r.title+' — '+r.rows.length]);
    const topCities=[...data.cityPages].sort((a,b)=>b[1].rows.length-a[1].rows.length).map(([k,r])=>['/locations/'+k,r.title+' — '+r.rows.length]);
    const report=require('./coverage.cjs').daily(jobs.map(x=>x.job));
    const daily='<h2>UK technology jobs posted on '+esc(report.day)+'</h2><p>Open listings in this directory with a posting date from yesterday in the UK. Each vacancy counts once under its first matching category. The four original searches continue separately.</p><ul>'+
      Object.entries(report.categories).map(([title,count])=>'<li>'+esc(title)+' — '+count+'</li>').join('')+'</ul>';
    const body=evidenceSummary(jobs)+daily+'<h2>Which roles have the most current vacancies?</h2>'+links(topRoles)+'<h2>Which cities have the most current vacancies?</h2>'+links(topCities)+'<h2>Which employers explicitly mention sponsorship?</h2>'+topCompanies(jobs,data)+'<h2>How are these counts calculated?</h2><p>Each indexed application is deduplicated by vacancy identity. Jobs with multiple locations may count in more than one city and role; these breakdowns should not be added together. We distinguish original advert dates from discovery dates and do not treat the latter as postings. Counts reflect the current snapshot, not all hiring in the UK.</p>';
    return render('/insights','UK job market and sponsorship insights','Current vacancy and sponsorship evidence from the SponsorPath job index.',body,data,[],checkedAt);
  }
  if(view==='guide'){
    const body='<section class="seo-answer"><h2>What is the difference between a licence and visa sponsorship?</h2><p>The official register lists licensed legal organisations. A licence does not mean every job is suitable for sponsorship. Check the actual employer and vacancy requirements against the '+link(worker,'official Skilled Worker guidance')+'.</p><h2>How do I find jobs with sponsorship stated?</h2><p>On the job portal, use the Sponsorship in advert filter to select sponsorship stated. Open the source advert and check conditions, the role, location and legal hiring entity before applying. We also show jobs with unspecified sponsorship so you can review them yourself.</p><h2>What does an unverified employer mean?</h2><p>It means our collected evidence is insufficient to establish an exact register match for the legal hiring entity. It does not mean the organisation cannot sponsor. Use the '+link(register,'official worker sponsor register')+' to check the legal name.</p><h2>Where should I start?</h2>'+links([...data.rolePages].slice(0,4).map(([k,r])=>['/vacancies/'+k,r.title+' jobs']))+'</section>';
    return render('/guides/visa-sponsorship','How to find UK visa sponsorship jobs','Understand the sponsorship labels on UK Sponsored Jobs and verify individual adverts before applying.',body,data,[],checkedAt,{guide:true});
  }
  return null;
}
module.exports={dataFor,extraPaths,pageFor,cityMatch,matched,advertStated,employerSlug,expandedRoles,cities};
