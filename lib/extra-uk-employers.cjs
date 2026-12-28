'use strict';

const greenhouse = [
  ['Datadog', 'datadog', ['careers.datadoghq.com']],
  ['Databricks', 'databricks', ['www.databricks.com','databricks.com']],
  ['Cloudflare', 'cloudflare', ['www.cloudflare.com']],
  ['MongoDB', 'mongodb', ['www.mongodb.com']]
];
const workday = [
  ['Broadridge', 'broadridge.wd5.myworkdayjobs.com', 'Careers'],
  ['S&P Global', 'spgi.wd5.myworkdayjobs.com', 'SPGI_Careers'],
  ['FactSet', 'factset.wd108.myworkdayjobs.com', 'FactSetCareers']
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

function directUrl(value,hosts) {
  if(!URL.canParse(value))return '';
  const url=new URL(value);
  if(url.protocol!=='https:'||url.port||url.username||url.password||url.pathname==='/'||!hosts.includes(url.hostname))return '';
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
    const location=[].concat(geography||[],item.location?.name||'').map(ukLocation).find(Boolean);
    const url=directUrl(item.absolute_url,[...hosts,'boards.greenhouse.io','job-boards.greenhouse.io']);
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
  for(let offset=20;offset<first.total&&offset<100;offset+=20){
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

function sources(clean){
  return [
    ...greenhouse.map(entry=>({name:entry[0],read:signal=>greenhouseJobs(entry,signal)})),
    ...workday.map(entry=>({name:entry[0],read:signal=>workdayJobs(entry,signal)})),
    {name:'HCLTech',read:signal=>hclJobs(signal,clean)}
  ];
}

function recentlyObserved(job,now=Date.now()){
  return !job.extraMethod || now-Date.parse(job.extraObservedAt)<maxUnverifiedMs;
}

function directMatches(jobs,query,location){
  const terms=(query.toLowerCase().match(/[\p{L}\p{N}+#.-]+/gu)||[]).filter(term=>term.length>1);
  const place=location.toLowerCase().trim();
  const anywhere=/^(?:united kingdom|uk|gbr|great britain)$/.test(place);
  return jobs.filter(job=>{
    if(!['enterprise','direct'].includes(job.extraMethod)||!recentlyObserved(job))return false;
    if(!anywhere&&!job.location.toLowerCase().includes(place))return false;
    const title=job.title.toLowerCase();
    return terms.length>0&&terms.every(term=>title.includes(term));
  });
}

module.exports={sources,recentlyObserved,directMatches,refreshMs};
