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
