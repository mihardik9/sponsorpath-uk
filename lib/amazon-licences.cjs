'use strict';

const { licenceFor } = require('./employer-licence.cjs');
const officialHost='www.amazon.jobs';
const maxAge=48*60*60*1000;
const refreshInterval=6*60*60*1000;

function reqId(raw){
  if(!URL.canParse(raw))return '';
  const url=new URL(raw);
  if(url.protocol!=='https:'||url.port||url.username||url.password)return '';
  if([officialHost,'amazon.jobs'].includes(url.hostname))
    return url.pathname.match(/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?jobs\/(\d+)(?:\/|$)/i)?.[1]||'';
  if(url.hostname==='atoz.amazon')
    return url.pathname.match(/^\/en-gb\/jobs\/job\/(\d+)\/?$/i)?.[1]||'';
  return '';
}

function companyName(row){
  const name=String(row.legal_employer||row.company_name||'').replace(/\s+/g,' ').trim();
  return name.length<=160&&/\b(?:limited|ltd\.?|plc|llp|llc|sarl|uk branch)\b/i.test(name)?name:'';
}

async function page(offset){
  const query=new URLSearchParams({
    'normalized_country_code[]':'GBR',base_query:'',loc_query:'',offset:String(offset),result_limit:'100',sort:'recent'
  });
  const res=await fetch('https://'+officialHost+'/en/search.json?'+query,{
    redirect:'error',signal:AbortSignal.timeout(6500),headers:{Accept:'application/json'}
  });
  if(!res.ok)throw Error('Amazon Jobs HTTP '+res.status);
  const data=await res.json();
  if(!Array.isArray(data.jobs))throw Error('Invalid Amazon Jobs data');
  return data;
}

async function refresh(previous,register,now=Date.now()){
  if(!register?.legalSponsors)return null;
  const first=await page(0);
  if(!first.jobs.length)return null;
  const total=Number(first.hits);
  const offsets=Array.from({length:7},(_,i)=>(i+1)*100).filter(offset=>!Number.isFinite(total)||total>offset);
  const jobs=[...first.jobs];
  for(let i=0;i<offsets.length;i+=2){
    const responses=await Promise.allSettled(offsets.slice(i,i+2).map(page));
    const count=jobs.length;
    for(const r of responses)if(r.status==='fulfilled')jobs.push(...r.value.jobs);
    if(jobs.length===count&&responses.every(r=>r.status==='fulfilled'))break;
  }
  const entries=new Map();
  for(const row of jobs){
    if(!/^(?:GBR?|United Kingdom|UK)$/i.test(row.country_code||row.country||''))continue;
    if(!row.job_path||!URL.canParse(row.job_path,'https://'+officialHost))continue;
    const id=reqId(new URL(row.job_path,'https://'+officialHost).href);
    const entity=companyName(row);
    if(!id||!entity)continue;
    if(entries.has(id)&&entries.get(id)!==entity)entries.set(id,null);
    else if(!entries.has(id))entries.set(id,entity);
  }
  const records={};
  for(const [id,record] of Object.entries(previous?.records||{})){
    if(!entries.has(id)&&now-record.observedAt<maxAge){
      records[id]={...licenceFor({legalEmployer:record.legalEmployer},register.legalSponsors,true),observedAt:record.observedAt};
    }
  }
  for(const [id,entity] of entries)if(entity){
    records[id]={...licenceFor({legalEmployer:entity},register.legalSponsors,true),observedAt:now};
  }
  return {checkedAt:new Date(now).toISOString(),records};
}

function exactLicence(raw,snapshot,now=Date.now()){
  if(!snapshot||now-Date.parse(snapshot.checkedAt)>=maxAge)return null;
  const id=reqId(raw);
  const r=id&&snapshot.records?.[id];
  return r&&now-r.observedAt<maxAge?r:null;
}

function apply(job,snapshot){
  const match=exactLicence(job.applyUrl,snapshot);
  if(!match)return job;
  const {observedAt,...licence}=match;
  return {...job,...licence,possibleSponsorEntity:null};
}

module.exports={refresh,refreshInterval,exactLicence,apply,reqId};
