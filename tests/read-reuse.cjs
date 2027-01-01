const {test}=require('node:test'),a=require('node:assert/strict');
const {reuse,cacheableSearch}=require('../lib/read-reuse.cjs');
test('bounded reuse, expiry, invalidation and error recovery',async t=>{
 let now=1,n=0; t.mock.method(Date,'now',()=>now);
 const get=reuse(20,1),load=()=>++n;
 a.deepEqual(await Promise.all([get('x',load),get('x',load)]),[1,1]);
 now=21;a.equal(await get('x',load),2);
 await get('y',load);a.equal(await get('x',load),4);
 get.clear();await a.rejects(get('x',()=>{throw Error()}));
 a.equal(await get('x',load),5);
});
test('exclude incomplete, empty, oversized and deadline-sensitive responses',()=>{
 const ok={jobs:[{title:'Developer'}]};
 a.ok(cacheableSearch(ok));
 for(const change of [{jobs:[]},{limited:1},{pending:1},{failed:['source']},{jobs:[{closing:'2027-01-01'}]},{jobs:[{text:'a'.repeat(512001)}]}])
 a.ok(!cacheableSearch({...ok,...change}));
});
test('browser filters reuse tokens and detect updated jobs',()=>{
 const html=require('node:fs').readFileSync(require.resolve('../index.html'),'utf8');
 const code=html.slice(html.indexOf('const filterTokens='),html.indexOf('function filterJobs('));
 const words=new Function('words',code+';return jobWords')(s=>s.split(' '));
 const j={title:'Data Analyst',employer:'A',description:'SQL'};
 const first=words(j,'details');a.equal(words(j,'details'),first);
 j.description='Java';a.deepEqual(words(j,'details'),['Data','Analyst','Java']);
});
test('repeated home reads coalesce and fresh reads bypass',async()=>{
 const {readHomeSnapshot}=require('../api/jobs.js');
 let calls=0;
 const cache={get:async()=>require('node:zlib').gzipSync(JSON.stringify({jobs:[{id:++calls}],checkedAt:new Date().toISOString()})).toString('base64')};
 const data=await Promise.all(Array.from({length:10},()=>readHomeSnapshot(cache)));
 a.equal(calls,1);a.ok(data.every(d=>d.jobs[0].id===1));
 a.equal((await readHomeSnapshot(cache,true)).jobs[0].id,2);
});
