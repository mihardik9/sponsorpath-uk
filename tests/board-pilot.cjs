const test=require('node:test'),assert=require('node:assert/strict');
const pilot=require('../lib/board-pilot.cjs'),d=require('../lib/uk-discovery.cjs');
test('independent pilot reaches every evidence board with no replacement of existing Workday tenants',()=>{
 const old=new Set([...d.boards.workday.map(x=>x[1]),...require('../lib/rotation.json').filter(b=>b.kind==='workday').map(b=>b.tenant)]);
 assert.equal(old.size,118);
 const seen=new Set(),oracle=new Set();
 for(let t=0;t<26;t++){
  const ids=d.pilotPlan(t),boards=d.choose([],[],t,ids);
  assert.equal(boards.length,7);
  for(const b of boards){
   assert.equal(b.unverified,true);
   assert.ok(!old.has(b.tenant));
   (b.kind==='workday'?seen:oracle).add(b.tenant);
  }
 }
 assert.equal(seen.size,151);assert.equal(oracle.size,2);
 assert.equal(pilot.candidates(()=>null).length,0);
});
test('registry checks use normalized whole names and bounded distinct slugs',()=>{
 assert.equal(pilot.exactEntity('Employer: Example Systems Limited.','Example Systems Ltd'),true);
 for(const text of ['Example Systems','OtherExample Systems Ltd','Example Systems Ltdx'])assert.equal(pilot.exactEntity(text,'Example Systems Ltd'),false);
 const pool=['digital','payments','clouds','servers'].map(x=>[x,x+' Limited']);
 assert.equal(pilot.registerSlice(pool,0).length,3);
 assert.equal(pilot.registerSlice(pool,1)[0][0],'servers');
 assert.deepEqual(pilot.registerSlice([['../slug','A Ltd'],['notlegal','Example']],0),[]);
});
test('registration is never inferred solely from an indexed URL',async t=>{
 const b=d.choose([],[],0,d.pilotPlan(0))[0];
 t.mock.method(global,'fetch',async()=>Response.json({jobPostingInfo:{title:'IT Support',country:'GB',jobDescription:'example '.repeat(25)}}));
 assert.equal(await d.verify({applyUrl:require('../lib/board-evidence.json')[0],location:'London, UK',title:'IT Support'},b,{clean:s=>s},AbortSignal.timeout(3000)),undefined);
});
test('preview progress excludes retries and separates scheduled and completed boards',async()=>{
 const p=require('../lib/pilot-progress.cjs'),store=new Map(),ids=d.pilotPlan(0);
 const stats={boardOutcomes:ids.map((board,i)=>({board,status:i?'cooldown':'matches',matches:i?0:1}))};
 const job={applyUrl:require('../lib/board-evidence.json')[0]};
 for(let i=0;i<2;i++)await p.record(store,0,'software',stats,[job],[job]);
 const r=await p.report(store);
 assert.equal(r.runs,1);assert.equal(r.scheduled,7);assert.equal(r.completed,1);assert.equal(r.withVerified,1);
 assert.equal(r.history[0].rows[0].added,0);
 assert.equal(p.enabled(),false);
});
