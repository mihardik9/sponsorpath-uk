const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const handler=require('../api/jobs.js');
const w=handler.worker;
test('rotating pages cover all remaining pages over a full cycle',()=>{
  const pages=new Set();
  for(let i=0;i<20;i++)for(const p of w.rotatingPages(11,3,i))pages.add(p);
  assert.deepEqual([...pages].sort((a,b)=>a-b),[1,2,3,4,5,6,7,8,9,10]);
});
test('bounded detail selection retains priority while rotating',()=>{
  const jobs=Array.from({length:40},(_,i)=>i), seen=new Set();
  for(let i=0;i<40;i++){const selected=w.rotatingDetails(jobs,8,i);assert.equal(selected.length,8);assert.deepEqual(selected.slice(0,2),[0,1]); selected.forEach(x=>seen.add(x));}
  assert.equal(seen.size,40);
});
test('partial detail failure preserves successful adverts',async()=>{
  assert.deepEqual(await w.portalDetails([1,2,3],async x=>{if(x===2)throw Error('timeout');return x;}),[1,3]);
  await assert.rejects(w.portalDetails([1],async()=>{throw Error('timeout')}));
});
test('sponsorship evidence is not inferred from employer licence',()=>{
  assert.equal(w.sponsorshipEvidence('We cannot offer visa sponsorship'),'no');
  assert.equal(w.sponsorshipEvidence('We offer UK visa sponsorship'),'stated');
  assert.equal(w.sponsorshipEvidence('Python and SQL'),'silent');
});
test('junior-first and UK checks',()=>{
  assert.equal(w.level('Junior Data Analyst','No experience required'),'Entry route');
  assert.equal(w.level('Senior Data Engineer',''),'Senior title');
  assert.equal(w.portalUK('London, UK'),true);
  assert.equal(w.portalUK('London, Ontario, Canada'),false);
});
test('snapshot validation rejects stale, partial, or unverified feeds',()=>{
  const good={checkedAt:new Date().toISOString(),registerAvailable:true,sourceCount:10,healthySourceCount:8,jobs:Array(100).fill({})};
  assert.equal(w.validateSnapshot(good),good);
  for(const bad of [{registerAvailable:false},{healthySourceCount:6},{snapshot:'fallback'},{checkedAt:new Date(Date.now()-7*3600000).toISOString()},{jobs:[]}])assert.throws(()=>w.validateSnapshot({...good,...bad}));
});
test('read-only API preserves no-query response, supports pagination and refuses bad snapshot',async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'sp-test-'));
  const file=path.join(dir,'feed.json');
  const previous=process.env.SPONSORPATH_SNAPSHOT_FILE;
  process.env.SPONSORPATH_SNAPSHOT_FILE=file;
  const jobs=Array.from({length:100},(_,id)=>({id,publishedAt:new Date().toISOString()}));
  const fixture={checkedAt:new Date().toISOString(),registerAvailable:true,sourceCount:10,healthySourceCount:9,jobs};
  const call=async(query={},method='GET')=>{
    const out={headers:{}}; await handler({method,query},{setHeader(k,v){out.headers[k]=v},status(n){out.status=n;return this},json(body){out.body=body;return this}});return out;
  };
  try{
    await fs.writeFile(file,JSON.stringify(fixture));
    const all=await call();assert.equal(all.status,200);assert.equal(all.body.jobs.length,100);
    const page=await call({page:'2',limit:'10'});assert.equal(page.body.total,100);assert.equal(page.body.jobs[0].id,10);
    assert.equal((await call({limit:'500'})).status,400);
    assert.equal((await call({},'POST')).status,405);
    await fs.writeFile(file,JSON.stringify({...fixture,registerAvailable:false}));
    assert.equal((await call()).status,503);
  }finally{if(previous===undefined)delete process.env.SPONSORPATH_SNAPSHOT_FILE;else process.env.SPONSORPATH_SNAPSHOT_FILE=previous;await fs.rm(dir,{recursive:true,force:true});}
});
test('target junior IT roles beat senior titles and unrelated entry roles',()=>{
  assert.ok(w.juniorScore({title:'Junior Data Engineer',level:'Entry route'})>w.juniorScore({title:'Senior Data Engineer',level:'Senior title'}));
  assert.ok(w.juniorScore({title:'Graduate ML Engineer',level:'Entry route'})>w.juniorScore({title:'Graduate Sales Associate',level:'Entry route'}));
  assert.ok(w.juniorScore({title:'Business Analyst',level:'Minimum 0–2 years'})>w.juniorScore({title:'Lead DevOps Engineer',level:'Senior title'}));
});
test('Amazon uses exact official job paths and explicit UK country',()=>{
  const row={country_code:'GBR',id_icims:'10635077',job_path:'/en/jobs/10635077/icqa-data-analyst'};
  assert.equal(w.amazonPath(row),'https://www.amazon.jobs/en/jobs/10635077/icqa-data-analyst');
  for(const bad of [{country_code:'USA'},{job_path:'https://other.example/en/jobs/10635077/icqa-data-analyst'},{job_path:'/en/jobs/42/icqa-data-analyst'}])assert.equal(w.amazonPath({...row,...bad}),null);
});
test('direct Greenhouse employer URLs with distinct requisition IDs stay distinct',()=>{
  const make=id=>({platform:'Greenhouse',applyUrl:'https://stripe.com/jobs/search?gh_jid='+id});
  assert.notEqual(w.vacancyKey(make(1)),w.vacancyKey(make(2)));
});
test('coverage report explicitly records failed sources and freshness',()=>{
  const now=new Date().toISOString();
  const report=w.coverageReport({checkedAt:now,registerAvailable:true,sourceCount:2,healthySourceCount:1,jobs:[{title:'Junior Data Analyst',level:'Entry route',publishedAt:now,employer:'Example'}],feeds:[['Example','Greenhouse',1,null],['Other','Workday',0,'Timeout']]});
  assert.equal(report.jobs,1);assert.equal(report.targetIT,1);assert.equal(report.postedLast24h,1);assert.equal(report.feeds[1].error,'Timeout');
});
test('bounded source scheduler preserves result order and concurrency',async()=>{
  let active=0,peak=0;
  const result=await w.boundedMap([1,2,3,4,5],2,async x=>{active++;peak=Math.max(active,peak);await new Promise(r=>setTimeout(r,5));active--;return x*2;});
  assert.deepEqual(result,[2,4,6,8,10]);assert.equal(peak,2);
});
test('Amazon accepts same-ID official redirect and normalizes posted date',()=>{
  assert.equal(w.amazonDetailUrl('https://atoz.amazon/en-us/jobs/job/10635077#origurl=anything','10635077'),true);
  assert.equal(w.amazonDetailUrl('https://atoz.amazon/en-gb/jobs/job/999','10635077'),false);
  assert.equal(w.amazonDetailUrl('https://example.com/en-us/jobs/job/10635077','10635077'),false);
  assert.equal(w.amazonPosted('December 22, 2026'),'2026-12-22');
  assert.equal(w.amazonPosted('yesterday'),null);
});

test('LLM extracts only exact, independently validated evidence',()=>{
  const job={title:'Junior Data Analyst'};
  const advert='No experience required. We offer UK visa sponsorship.';
  const raw={role:'data_analyst',role_quote:'Data Analyst',seniority:'junior',seniority_quote:'Junior Data Analyst',sponsorship:'stated',sponsorship_quote:'We offer UK visa sponsorship'};
  const accepted=w.validateAI(raw,job,advert);
  assert.equal(accepted.role,'data_analyst');
  assert.equal(accepted.juniorBoost,5);
  assert.equal(accepted.sponsorship,'stated');
  assert.equal(w.validateAI({...raw,sponsorship_quote:'We definitely offer a visa'},job,advert).sponsorship,null);
  assert.equal(w.validateAI(raw,job,advert+' We cannot offer visa sponsorship.').sponsorship,null);
  assert.equal(w.validateAI(raw,job,'No experience required.').sponsorship,null);
  assert.equal(w.validateAI(raw,{title:'Senior Data Analyst'},advert).juniorBoost,0);
});
test('local inference calls only loopback and rejects fabricated evidence',async()=>{
  const job={title:'Junior Data Engineer'};
  const advert='No experience required. We cannot offer visa sponsorship.';
  const result=await w.localInference('qwen2.5:1.5b',job,advert,async(url,options)=>{
    assert.equal(url,'http://127.0.0.1:11434/api/generate');
    assert.equal(options.redirect,'error');
    assert.equal(JSON.parse(options.body).stream,false);
    return {ok:true,json:async()=>({response:JSON.stringify({role:'data_engineer',role_quote:'Data Engineer',seniority:'junior',seniority_quote:'Junior Data Engineer',sponsorship:'stated',sponsorship_quote:'We cannot offer visa sponsorship'})})};
  });
  assert.equal(result.role,'data_engineer');
  assert.equal(result.sponsorship,null);
  await assert.rejects(w.localInference('qwen2.5:1.5b',job,advert,async()=>({ok:false,status:503})));
});
test('Pinpoint accepts only the verified tenant and a vacancy UUID',()=>{
  const source={kind:'pinpoint',board:'gembaadvantage'};
  const valid='https://gembaadvantage.pinpointhq.com/en/postings/30a54ce2-2a9b-4d14-b20d-bfd2073d338d';
  assert.equal(w.directLink(valid,source),true);
  assert.equal(w.directLink(valid.replace('gembaadvantage','other'),source),false);
  assert.equal(w.directLink(valid+'/anything',source),false);
});
