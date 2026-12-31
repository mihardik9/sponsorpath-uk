'use strict';

const enterpriseSources=require('./enterprise-portal-sources.cjs');

const greenhouse = [
  ['Datadog', 'datadog', ['careers.datadoghq.com']],
  ['Databricks', 'databricks', ['www.databricks.com','databricks.com']],
  ['Cloudflare', 'cloudflare', ['www.cloudflare.com']],
  ['MongoDB', 'mongodb', ['www.mongodb.com']],
  ['Stripe', 'stripe', ['stripe.com']],
  ['Anthropic', 'anthropic', []],
  ['Reddit', 'reddit', []],
  ['Grafana Labs', 'grafanalabs', []],
  ['Elastic', 'elastic', ['jobs.elastic.co']],
  ['Rubrik', 'rubrik', ['www.rubrik.com']],
  ['Klaviyo', 'klaviyo', ['www.klaviyo.com']],
  ['Toast', 'toast', ['careers.toasttab.com']],
  ['GitLab', 'gitlab', []],
  ['Robinhood', 'robinhood', []],
  ['Contentful', 'contentful', []],
  ['Workato', 'workato', ['www.workato.com']],
  ['Airbnb', 'airbnb', ['careers.airbnb.com']],
  ['Anduril', 'andurilindustries', []],
  ['Canonical', 'canonical', []],
  ['Scale AI', 'scaleai', []],
  ['Qube Research & Technologies', 'quberesearchandtechnologies', []],
  ['Braze', 'braze', []],
  ['Samsara', 'samsara', ['www.samsara.com']],
  ['Man Group', 'mangroup', ['job-boards.eu.greenhouse.io']],
  ['Jump Trading', 'jumptrading', ['www.jumptrading.com']],
  ['Ping Identity', 'pingidentity', []],
  ['Tower Research Capital', 'towerresearchcapital', ['www.tower-research.com']],
  ['Optiver', 'optiverus', ['www.optiver.com']],
  ['Capco', 'capco', []],
  ['Pure Storage', 'purestorage', []],
  ['Ebury', 'ebury', ['job-boards.eu.greenhouse.io']],
  ['Nebius', 'nebius', ['careers.nebius.com']],
  ['Capital on Tap', 'capitalontap', []],
  ['GoCardless', 'gocardless', []],
  ['Dataiku', 'dataiku', []],
  ['Global Relay', 'globalrelay', ['www.globalrelay.com']]
];
const ashby=[
  ['Cohere','cohere'],
  ['Lovable','lovable'],
  ['Helsing','Helsing'],
  ['Snowflake','snowflake'],
  ['Pleo','pleo'],
  ['DeepL','DeepL'],
  ['n8n','n8n'],
  ['Ashby','Ashby'],
  ['Attio','attio'],
  ['Baseten','baseten']
];
const workday = [
  ['Broadridge', 'broadridge.wd5.myworkdayjobs.com', 'Careers'],
  ['S&P Global', 'spgi.wd5.myworkdayjobs.com', 'SPGI_Careers'],
  ['FactSet', 'factset.wd108.myworkdayjobs.com', 'FactSetCareers'],
  ['AIG', 'aig.wd1.myworkdayjobs.com', 'aig'],
  ['T. Rowe Price', 'troweprice.wd5.myworkdayjobs.com', 'TRowePrice'],
  ['Trimble', 'trimble.wd1.myworkdayjobs.com', 'TrimbleCareers'],
  ['JLL', 'jll.wd1.myworkdayjobs.com', 'jllcareers'],
  ['State Street', 'statestreet.wd1.myworkdayjobs.com', 'Global'],
  ['Marsh', 'mmc.wd1.myworkdayjobs.com', 'MMC'],
  ['Morningstar', 'morningstar.wd5.myworkdayjobs.com', 'Morningstar'],
  ['IQVIA', 'iqvia.wd1.myworkdayjobs.com', 'IQVIA'],
  ['Stryker', 'stryker.wd1.myworkdayjobs.com', 'StrykerCareers']
];
const hclOrigin = 'https://careers.hcltech.com';
const hclBoard = hclOrigin+'/go/Great-Britain/9557655/';
const hclKnownPaths = [
  '/job/Support-Engineer/200336-en_US/',
  '/job/Engagement-Team-Lead/91576-en_US/',
  '/job/Administrator-%28Support-%26-Operations%29/176517-en_US/',
  '/job/Account-Manager/84082-en_US/',
  '/job/Global-Client-Partner/206726-en_US/'
];
const refreshMs = 6 * 60 * 60 * 1000;
const maxUnverifiedMs = 2 * 24 * 60 * 60 * 1000;
const british = /\b(?:united kingdom|great britain|uk|england|scotland|wales|northern ireland|london|edinburgh|manchester|glasgow|bristol|cardiff|belfast|leeds|cambridge|birmingham|reading|southampton|oxford)\b/i;

function ukLocation(value) {
  return String(value || '').split(/[;|·]/).map(item=>item.trim()).find(item=>
    british.test(item)&&!/\b(?:canada|ontario|united states|usa|ohio|kentucky|massachusetts|london on)\b/i.test(item)) || '';
}

function directUrl(value,hosts,queryJobId) {
  if(!URL.canParse(value))return '';
  const url=new URL(value);
  if(url.protocol!=='https:'||url.port||url.username||url.password||!hosts.includes(url.hostname))return '';
  if(url.pathname==='/'&&(!queryJobId||url.searchParams.get('gh_jid')!==queryJobId))return '';
  for(const key of [...url.searchParams.keys()])if(/^(?:utm_|gh_src$)/i.test(key))url.searchParams.delete(key);
  return url.href;
}

async function read(url,signal,body){
  const response=await fetch(url,{
    redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(6500)]),
    headers:{Accept:'application/json, text/html;q=0.9','Accept-Language':'en-GB,en;q=0.9',...(body?{'Content-Type':'application/json'}:{})},
    ...(body?{method:'POST',body:JSON.stringify(body)}:{})
  });
  if(!response.ok)throw Error('HTTP '+response.status);
  return response;
}

async function greenhouseJobs([employer,board,hosts],signal){
  const source='https://boards-api.greenhouse.io/v1/boards/'+board+'/jobs?content=true';
  const result=await (await read(source,signal)).json();
  if(!Array.isArray(result.jobs))throw Error('Invalid Greenhouse data');
  return result.jobs.flatMap(item=>{
    const geography=item.metadata?.find(entry=>/^job posting location$/i.test(entry.name))?.value;
    const location=[].concat(geography||[],item.location?.name||'').map(ukLocation).find(Boolean)
      || (board==='capitalontap' && /^Brighton(?:,? UK)?$/i.test(item.location?.name?.trim()||'') ? 'Brighton, UK' : '');
    // Nebius uses its official homepage with a requisition in gh_jid.
    const queryJobId=board==='nebius'&&item.id?String(item.id):undefined;
    const url=directUrl(item.absolute_url,[...hosts,'boards.greenhouse.io','job-boards.greenhouse.io'],queryJobId);
    if(!url||!location||!item.title||!item.content)return [];
    const entity=item.metadata?.find(entry=>/^company assignment$/i.test(entry.name))?.value;
    const platformHost=new URL(url);
    if(platformHost.hostname.endsWith('.greenhouse.io')&&platformHost.pathname.split('/')[1]!==board)return [];
    return [{
      employer,id:'greenhouse:'+board+':'+item.id,reqId:String(item.id),title:item.title,location,url,description:item.content,
      publishedAt:item.first_published,closing:item.application_deadline,entity,platform:'Greenhouse',method:'local',
      salary:item.metadata?.find(entry=>/^(?:salary|compensation)$/i.test(entry.name))?.value
    }];
  });
}

async function ashbyJobs([employer,board],signal){
  const api='https://api.ashbyhq.com/posting-api/job-board/'+encodeURIComponent(board);
  const data=await (await read(api,signal)).json();
  if(!Array.isArray(data.jobs))throw Error('Invalid Ashby data');
  return data.jobs.flatMap(row=>{
    if(row.isListed===false)return [];
    const location=[row.location,...(row.secondaryLocations||[]).map(item=>item.location)].map(ukLocation).find(Boolean);
    const url=directUrl(row.jobUrl,['jobs.ashbyhq.com']);
    const path=url&&new URL(url).pathname.split('/');
    const reqId=path?.[2];
    const description=row.descriptionPlain||row.descriptionHtml;
    if(!location||!url||path[1].toLowerCase()!==board.toLowerCase()||!reqId||!description||!row.title)return [];
    return [{employer,id:'ashby:'+board.toLowerCase()+':'+reqId,reqId,title:row.title,
      location,url,description,publishedAt:row.publishedAt,platform:'Ashby',method:'local'}];
  });
}

async function citadelJobs(signal,clean){
  const url='https://www.citadel.com/careers/details/software-engineer/';
  const html=await (await read(url,signal)).text();
  const heading=html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  const section=/<h[2-4]\b[^>]*>\s*Job Description\s*<\/h[2-4]>/i.exec(html);
  if(!heading||!section||section.index<=heading.index)return [];
  const locations=clean(html.slice(heading.index+heading[0].length,section.index));
  const body=html.slice(section.index+section[0].length);
  const application=/\bStart Application\b/i.exec(body);
  if(!/\bLondon\b/i.test(locations)||!application)return [];
  const title=clean(heading[1]);
  const description=clean(body.slice(0,application.index));
  if(title!=='Software Engineer'||description.length<120||
    /no longer accepting applications|(?:job|position) (?:is|has) (?:been filled|closed|no longer available)/i.test(description))return [];
  return [{employer:'Citadel',id:'extra-citadel:software-engineer',reqId:'software-engineer',title,
    location:'London, United Kingdom',url,description,platform:'Employer careers',method:'direct'}];
}

async function workdayJobs([employer,host,site],signal){
  const base='https://'+host,root=base+'/wday/cxs/'+host.split('.')[0]+'/'+site;
  const load=(offset,facets)=>read(root+'/jobs',signal,{
    appliedFacets:facets,limit:20,offset,searchText:Object.keys(facets).length?'':'United Kingdom'
  }).then(r=>r.json());
  const initial=await load(0,{});
  if(!Array.isArray(initial.jobPostings))throw Error('Invalid Workday data');
  const facet=initial.facets?.find(f=>/location.?country/i.test(f.facetParameter));
  const country=facet?.values?.find(v=>v.descriptor==='United Kingdom');
  const facets=country?{[facet.facetParameter]:[country.id]}:{};
  const first=country?await load(0,facets):initial;
  const listings=[...first.jobPostings];
  const seen=new Set(listings.map(row=>row.externalPath));
  // Keep the leading page from every scan and rotate the older pages so
  // large boards are covered across successive refreshes.
  const pagesPerScan=4;
  const blocks=Math.max(1,Math.ceil((first.total-20)/(20*pagesPerScan)));
  const start=20+20*pagesPerScan*(Math.floor(Date.now()/refreshMs)%blocks);
  const end=Math.min(start+20*pagesPerScan,first.total);
  for(let offset=start;offset<end;offset+=20){
    const page=await load(offset,facets);
    const unique=page.jobPostings.filter(row=>!seen.has(row.externalPath));
    if(!unique.length)break;
    for(const row of unique){seen.add(row.externalPath);listings.push(row);}
  }
  const results=[];
  const candidates=listings.filter(row=>row.externalPath?.startsWith('/job/')&&
    (country||ukLocation(row.locationsText)||ukLocation(row.externalPath.split('/')[2]?.replace(/-/g,' '))));
  for(let offset=0;offset<candidates.length&&!signal.aborted;offset+=4){
    const batch=await Promise.allSettled(candidates.slice(offset,offset+4).map(async row=>{
      const data=await (await read(root+row.externalPath,signal)).json();
      const post=data.jobPostingInfo;
      if(!post?.jobDescription||post.canApply===false||post.isActive===false)return null;
      const place=[post.location,...(post.additionalLocations||[]),row.locationsText].map(ukLocation).find(Boolean);
      const inCountry=/^United Kingdom$/i.test(post.country?.descriptor||post.country?.name||'');
      if(!place&&!country&&!inCountry)return null;
      const url=directUrl(base+'/'+site+row.externalPath,[host]);
      if(!url)return null;
      const reqId=String(post.jobReqId||row.bulletFields?.[0]||row.externalPath.split('/').pop());
      return {
        employer,id:'extra-workday:'+host+':'+reqId,reqId,title:post.title||row.title,location:place||'United Kingdom',
        url,description:post.jobDescription,publishedAt:post.startDate,closing:post.endDate,
        entity:post.legalEmployer?.name||post.legalEmployerName,platform:'Workday',method:'enterprise'
      };
    }));
    results.push(...batch.flatMap(row=>row.status==='fulfilled'&&row.value?[row.value]:[]));
  }
  if(candidates.length&&!results.length)throw Error('No UK advert details could be confirmed');
  return results;
}

function hclLinks(page){
  return [...page.matchAll(/href=["']([^"']*\/job\/[^"'<>]+)["']/ig)].flatMap(([,href])=>{
    try{
      const u=new URL(href,hclOrigin);
      return u.origin===hclOrigin&&/^\/job\/[^/]+\/\d+-[a-z_]+\/?$/i.test(u.pathname)?[u.pathname]:[];
    }catch{return [];}
  });
}

async function hclJobs(signal,clean){
  const pages=await Promise.allSettled([hclBoard,hclOrigin+'/search/?q=&locationsearch=London'].map(async url=>(await read(url,signal)).text()));
  const paths=[...new Set([...pages.flatMap(p=>p.status==='fulfilled'?hclLinks(p.value):[]),...hclKnownPaths])];
  const jobs=[];
  for(let i=0;i<paths.length&&i<48;i+=4){
    const batch=await Promise.allSettled(paths.slice(i,i+4).map(async path=>{
      const url=directUrl(hclOrigin+path,['careers.hcltech.com']);
      const html=await (await read(url,signal)).text();
      const title=clean(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]).replace(/\s*Job Details\s*\|\s*HCLTech\s*$/i,'');
      const text=clean(html);
      const desc=text.split(/\bJob Description\b/i).at(-1)?.split(/Follow this link|Find similar jobs|Join our talent community|You'll find your career/i)[0]?.trim();
      const location=text.match(/(?:City Of London|Greater London|London|Belfast|Manchester|Edinburgh|Birmingham|Bristol),\s*(?:England|Northern Ireland|United Kingdom|Scotland)/i)?.[0];
      if(!title||!location||!desc||desc.length<140||!/\bapply now\b/i.test(text)||
        /(?:job (?:is|has)|position (?:is|has)) (?:no longer available|closed|been filled)/i.test(text))return null;
      const reqId=path.match(/\/(\d+)-/)?.[1];
      return {employer:'HCLTech',id:'extra-hcltech:'+reqId,reqId,title,location,url,description:desc,
        publishedAt:html.match(/"datePosted"\s*:\s*"([^"]+)"/i)?.[1],platform:'SAP SuccessFactors',method:'direct'};
    }));
    jobs.push(...batch.flatMap(row=>row.status==='fulfilled'&&row.value?[row.value]:[]));
  }
  if(!jobs.length)throw Error('No open UK advert could be confirmed');
  return jobs;
}

const dynatraceOrigin='https://apply.careers.dynatrace.com';
const dynatraceSearch=dynatraceOrigin+'/search/?q=&locationsearch=United+Kingdom';

function dynatraceLinks(markup){
  const links=new Map();
  for(const [,tile] of markup.matchAll(/(<li\b[^>]*\bclass="job-tile[^"]*"[^>]*>[\s\S]*?<\/li>)/gi)){
    if(!/-desktop-section-country-value"[^>]*>\s*(?:GBR?|United Kingdom)\s*</i.test(tile))continue;
    const href=tile.match(/\bdata-url="([^"]+)"/i)?.[1]?.replace(/&amp;/gi,'&');
    if(!href)continue;
    const u=new URL(href,dynatraceOrigin);
    const id=u.pathname.match(/^\/job\/[^/]+\/(\d+)\/?$/)?.[1];
    if(id&&u.origin===dynatraceOrigin)links.set(id,u.href);
  }
  return links;
}

function dynatraceAdvert(markup,id,url,clean){
  const meta=field=>markup.match(new RegExp('<meta\\s+itemprop="'+field+'"\\s+content="([^"]*)"', 'i'))?.[1];
  const country=meta('addressCountry');
  if(!/^(?:GBR?|United Kingdom)$/i.test(country||'')||!markup.includes('/talentcommunity/apply/'+id+'/'))return null;
  const title=clean(markup.match(/<span\b[^>]+itemprop="title"[^>]*>([\s\S]*?)<\/span>/i)?.[1]);
  const start=markup.match(/<span\b[^>]+itemprop="description"[^>]*>/i);
  if(!start||!title)return null;
  const descriptionStart=start.index+start[0].length;
  const tags=/<\/?span\b[^>]*>/gi;
  tags.lastIndex=descriptionStart;
  let depth=1,end;
  for(let tag;depth&&(tag=tags.exec(markup));){
    if(tag.index-descriptionStart>120000)break;
    if(tag[0][1]==='/')depth--;
    else depth++;
    if(!depth)end=tag.index;
  }
  const description=end===undefined?'':clean(markup.slice(descriptionStart,end));
  if(description.length<120||/no longer accepting applications|job (?:is|has) (?:been filled|closed|no longer available)/i.test(description))return null;
  const iso=value=>Number.isFinite(Date.parse(value))?new Date(value).toISOString():undefined;
  const city=clean(meta('addressLocality'));
  const location=city&&city.toLowerCase()!=='remote'?city+', United Kingdom':'United Kingdom · Remote';
  const salary=description.match(/£\s*[\d,]+\s*(?:to|[-–])\s*£?\s*[\d,]+/i)?.[0];
  return {employer:'Dynatrace',id:'extra-dynatrace:'+id,reqId:id,title,location,url,description,salary,
    publishedAt:iso(meta('datePosted')),closing:iso(meta('validThrough')),platform:'SAP SuccessFactors',method:'direct'};
}

async function dynatraceJobs(signal,clean){
  const first=await (await read(dynatraceSearch,signal)).text();
  const links=dynatraceLinks(first);
  const offsets=[...new Set([...first.matchAll(/\bstartrow=(\d+)/gi)].map(m=>Number(m[1])))].filter(n=>n>0).sort((a,b)=>a-b);
  for(const start of offsets.slice(0,2)){
    const page=await read(dynatraceSearch+'&startrow='+start,signal).then(res=>res.text()).catch(()=>null);
    if(page)for(const [id,url] of dynatraceLinks(page))links.set(id,url);
  }
  const rows=[...links],jobs=[];
  for(let i=0;i<rows.length&&!signal.aborted;i+=4){
    const page=await Promise.allSettled(rows.slice(i,i+4).map(async ([id,url])=>
      dynatraceAdvert(await (await read(url,signal)).text(),id,url,clean)));
    jobs.push(...page.flatMap(r=>r.status==='fulfilled'&&r.value?[r.value]:[]));
  }
  if(rows.length&&!jobs.length)throw Error('No active UK Dynatrace advert could be confirmed');
  return jobs;
}

function sources(clean){
  return [
    ...greenhouse.map(entry=>({name:entry[0],read:signal=>greenhouseJobs(entry,signal)})),
    ...ashby.map(entry=>({name:entry[0],read:signal=>ashbyJobs(entry,signal)})),
    ...workday.map(entry=>({name:entry[0],read:signal=>workdayJobs(entry,signal)})),
    ...enterpriseSources(read,clean),
    {name:'HCLTech',read:signal=>hclJobs(signal,clean)},
    {name:'Dynatrace',read:signal=>dynatraceJobs(signal,clean)},
    {name:'Citadel',read:signal=>citadelJobs(signal,clean)},
    ...[['XTX Markets','xtxmarketstechnologies',[]],['Winton','winton',[]]].map(entry=>({name:entry[0],read:signal=>greenhouseJobs(entry,signal)})),
    ...[['Investa','investa'],['Edra','edra']].map(entry=>({name:entry[0],read:signal=>ashbyJobs(entry,signal)}))
  ];
}

function recentlyObserved(job,now=Date.now()){
  return !job.extraMethod || now-Date.parse(job.extraObservedAt)<maxUnverifiedMs;
}

const roleFamilies=[
  ['software engineer','software developer','software development engineer','backend engineer','frontend engineer','full stack engineer','application developer'],
  ['data analyst','analytics analyst','insight analyst','insights analyst','reporting analyst','bi analyst','business intelligence analyst'],
  ['business analyst','business systems analyst','business process analyst'],
  ['data engineer','data platform engineer','etl developer','analytics engineer','big data engineer'],
  ['devops','devops engineer','dev ops','site reliability engineer','sre','platform engineer','cloud infrastructure engineer'],
  ['cloud engineer','cloud platform engineer','cloud infrastructure engineer','aws engineer','azure engineer'],
  ['cyber security analyst','cybersecurity analyst','information security analyst','security operations analyst','soc analyst','cyber analyst'],
  ['soc analyst','security operations center analyst','security operations centre analyst','security operations analyst'],
  ['data scientist','applied data scientist','data science specialist','research data scientist'],
  ['machine learning engineer','ml engineer','applied machine learning engineer'],
  ['mechanical engineer','mechanical design engineer','mechanical engineering specialist'],
  ['robotics engineer','robotics software engineer','robotics developer','robotics systems engineer'],
  ['risk analyst','credit risk analyst','operational risk analyst','market risk analyst','financial risk analyst'],
  ['financial analyst','finance analyst','fp a analyst','financial planning analyst'],
  ['qa engineer','test engineer','sdet','quality assurance engineer','software test engineer'],
  ['servicenow','service now','servicenow developer','service now developer'],
  ['sap consultant','sap functional consultant','sap technical consultant','sap specialist'],
  ['graduate','junior','entry level','apprentice','trainee','internship','intern']
];
const normaliseSearch=value=>String(value||'').toLowerCase().replace(/[^a-z0-9+#]+/g,' ').trim();
const phrase=(text,word)=>(' '+text+' ').includes(' '+word+' ');

function roleWeight(job,query){
  const role=normaliseSearch(query);
  if(!role)return 0;
  const title=normaliseSearch(job.title);
  const employer=normaliseSearch(job.employer);
  const terms=role.split(' ');
  if(title===role)return 4;
  if(phrase(title,role)||employer===role)return 3;
  const family=roleFamilies.find(group=>group.includes(role));
  if(family)return family.some(alias=>phrase(title,alias))?1:0;
  return terms.every(term=>phrase(title,term))?2:0;
}

function directMatches(jobs,query,location,{includeLocal=false}={}){
  const place=normaliseSearch(location);
  const anywhere=!place||/^(?:united kingdom|uk|gbr|great britain)$/.test(place);
  return jobs.flatMap(job=>{
    if(!job.extraMethod||(!includeLocal&&job.extraMethod==='local')||!recentlyObserved(job))return [];
    if(!anywhere&&!place.split(' ').every(term=>phrase(normaliseSearch(job.location),term)))return [];
    const weight=roleWeight(job,query);
    return weight?[{job,weight}]:[];
  }).sort((a,b)=>b.weight-a.weight||(Date.parse(b.job.publishedAt)||0)-(Date.parse(a.job.publishedAt)||0)).map(item=>item.job);
}

module.exports={ashbyJobs,sources,recentlyObserved,directMatches,roleWeight,refreshMs};
