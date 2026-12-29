'use strict';

const council='https://careers.britishcouncil.org';
const advice='https://www.jobtrain.co.uk/citizensadvice';
const arcadis='https://ebcs.fa.em2.oraclecloud.com';
const bailey='https://jobs.dayforcehcm.com/en-GB/ngbailey/EngCareersSite/jobs/48218';
const gb=/^(?:GBR?|UK|United Kingdom|Great Britain|England|Scotland|Wales|Northern Ireland)$/i;

function postings(html){
  for(const [,attributes,body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
    if(!/application\/ld(?:\+|&#x2b;|&#43;)json/i.test(attributes))continue;
    try{
      const data=JSON.parse(body);
      const job=[].concat(data?.['@graph']||data).find(item=>[].concat(item?.['@type']).includes('JobPosting'));
      if(job)return job;
    }catch{}
  }
  return null;
}

function country(address){
  return address?.addressCountry?.name||address?.addressCountry||'';
}

function jobLocation(post,defaultLocation=''){
  const locations=[].concat(post.jobLocation||[],post.applicantLocationRequirements||[])
    .filter(Boolean).map(item=>item.address||item);
  const uk=locations.filter(item=>gb.test(country(item)||item.name));
  const detailed=uk.find(item=>item.addressLocality)||uk[0];
  if(!detailed)return locations.some(item=>country(item))?'':defaultLocation;
  return [detailed.addressLocality,'United Kingdom'].filter(Boolean).join(', ');
}

function schemaJob(post,{id,company,url,platform,defaultLocation},clean){
  if(!post?.title||!post?.description)return null;
  const location=jobLocation(post,defaultLocation);
  const description=clean(post.description);
  if(!location||!description||/no longer accepting applications|vacancy has closed/i.test(description))return null;
  return {id:platform.toLowerCase()+':'+id,reqId:id,employer:company,title:post.title,
    location,url,description,publishedAt:post.datePosted,closing:post.validThrough,
    entity:post.hiringOrganization?.legalName||post.hiringOrganization?.name,
    salary:typeof post.baseSalary==='string'?post.baseSalary:undefined,platform,method:'enterprise'};
}

async function collect(rows,signal,parse){
  const jobs=[];
  for(let offset=0;offset<rows.length&&!signal.aborted;offset+=4){
    const got=await Promise.allSettled(rows.slice(offset,offset+4).map(parse));
    jobs.push(...got.flatMap(row=>row.status==='fulfilled'&&row.value?[row.value]:[]));
  }
  if(rows.length&&!jobs.length)throw Error('No readable UK job details');
  return jobs;
}

async function britishCouncil(read,clean,signal){
  const ids=new Set(),seen=new Set();
  // Read the public career search in order, using the UK locations returned
  // by its own index. The detail page is the source for the advert text.
  for(let start=0;start<50&&!signal.aborted;start+=10){
    const u=council+'/api/pcsx/search?'+new URLSearchParams({
      domain:'britishcouncil.org',query:'',location:'United Kingdom',start:String(start),num:'10',sort_by:'recent'
    });
    const data=(await (await read(u,signal)).json()).data;
    if(!Array.isArray(data?.positions))throw Error('Invalid Eightfold board data');
    let unique=0;
    for(const row of data.positions){
      const id=String(row.id||'');
      if(!/^\d+$/.test(id)||seen.has(id))continue;
      seen.add(id);unique++;
      if([...(row.standardizedLocations||[]),...(row.locations||[])].some(loc=>/(?:^|,\s*)(?:GB|United Kingdom|UK)$/i.test(loc)))ids.add(id);
    }
    if(!unique||seen.size>=Number(data.count))break;
  }
  return collect([...ids],signal,async id=>{
    const url=council+'/careers/job/'+id+'?domain=britishcouncil.org';
    const post=postings(await (await read(url,signal)).text());
    return schemaJob(post,{id,company:'British Council',url,platform:'Eightfold',defaultLocation:'United Kingdom'},clean);
  });
}

async function citizensAdvice(read,clean,signal){
  const ids=new Set();
  for(let skip=0;skip<60&&!signal.aborted;skip+=12){
    const html=await (await read(advice+'/Home/_JobCard?Skip='+skip,signal)).text();
    const count=ids.size;
    for(const [,id] of html.matchAll(/href=["'][^"']*\/citizensadvice\/Job\/JobDetail\?JobId=(\d+)/gi))ids.add(id);
    const total=Number(html.match(/id="totalMatchRecords"\s+value="(\d+)"/i)?.[1]);
    if(ids.size===count||ids.size>=total)break;
  }
  return collect([...ids],signal,async id=>{
    const url=advice+'/Job/JobDetail?JobId='+id;
    const post=postings(await (await read(url,signal)).text());
    return schemaJob(post,{id,company:'Citizens Advice',url,platform:'Jobtrain',defaultLocation:'United Kingdom'},clean);
  });
}

async function arcadisJobs(read,clean,signal){
  const api=arcadis+'/hcmRestApi/resources/latest/';
  const ids=new Map();
  for(let offset=0;offset<75&&!signal.aborted;offset+=25){
    const url=api+'recruitingCEJobRequisitions?onlyData=true&expand=requisitionList.secondaryLocations&finder=findReqs;siteNumber=CX_1,limit=25,offset='+offset+',keyword=United%20Kingdom';
    const result=(await (await read(url,signal)).json()).items?.[0];
    if(!Array.isArray(result?.requisitionList))throw Error('Invalid Oracle careers index');
    const count=ids.size;
    for(const row of result.requisitionList){
      if(!/^\d+$/.test(String(row.Id)))continue;
      const uk=gb.test(row.PrimaryLocationCountry)?row.PrimaryLocation:
        row.secondaryLocations?.find(location=>gb.test(location.CountryCode))?.Name;
      if(uk)ids.set(row.Id,{...row,uk});
    }
    if(ids.size===count||offset+25>=Number(result.TotalJobsCount))break;
  }
  return collect([...ids],signal,async ([id,row])=>{
    const url=arcadis+'/hcmUI/CandidateExperience/en/sites/CX_1/job/'+id;
    const detail=(await (await read(api+'recruitingCEJobRequisitionDetails?onlyData=true&finder=ById;Id='+id,signal)).json()).items?.[0];
    const description=clean(detail?.ExternalDescriptionStr);
    if(!detail?.Title||!description)return null;
    return {id:'oracle:'+id,reqId:id,employer:'Arcadis',title:detail.Title,location:row.uk,url,description,
      publishedAt:row.PostedDate,closing:row.PostingEndDate,entity:detail.LegalEmployer,platform:'Oracle Cloud HCM',method:'enterprise'};
  });
}

async function ngBailey(read,clean,signal){
  const html=await (await read(bailey,signal)).text();
  const page=html.match(/<script\b[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i);
  const job=page&&JSON.parse(page[1]).props?.pageProps?.jobData;
  const place=job?.postingLocations?.find(row=>gb.test(row.isoCountryCode))?.formattedAddress;
  const description=clean(job?.jobPostingContent?.jobDescription);
  if(!job?.jobTitle||!place||!description||job.isInternal||job.isEvergreen)return [];
  const id=String(job.jobPostingId);
  return [{id:'dayforce:ngbailey:'+id,reqId:id,employer:'NG Bailey',title:job.jobTitle,location:place,
    url:bailey,description,publishedAt:job.postingStartTimestampUTC,closing:job.postingExpiryTimestampUTC,
    platform:'Dayforce',method:'enterprise'}];
}

function enterpriseSources(read,clean){
  return [
    {name:'British Council',read:signal=>britishCouncil(read,clean,signal)},
    {name:'Citizens Advice',read:signal=>citizensAdvice(read,clean,signal)},
    {name:'Arcadis Oracle careers',read:signal=>arcadisJobs(read,clean,signal)},
    {name:'NG Bailey',read:signal=>ngBailey(read,clean,signal)}
  ];
}

module.exports=enterpriseSources;
