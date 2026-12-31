const {test}=require('node:test'),a=require('node:assert/strict');
const {advertEvidence,normaliseBrowseJobs}=require('../api/jobs.js');
const {dataFor}=require('../lib/seo-discovery.cjs');
const {check,excluded}=require('../lib/link-health.cjs');
const quote='We can sponsor visas to Germany; for any other country, you need to have existing right to work.';
test('country restriction applies to new and saved adverts',()=>{
 const old={employer:'n8n',evidence:'stated',evidenceQuote:quote};
 a.equal(advertEvidence(quote).evidence,'no');
 a.equal(normaliseBrowseJobs([old],{})[0].evidence,'no');
 a.equal(old.evidence,'stated');
});
test('distinct sponsored pages exclude agencies and silent ads',()=>{
 const rows=Array.from({length:24},(_,i)=>({id:String(i),job:{title:i%2?'Data Analyst':'Software Engineer',employer:i%3?'Alpha':'Beta',location:i<14?'London, UK':'Leeds, UK',agency:i===0,evidence:i===1?'silent':'stated',evidenceQuote:'UK visa sponsorship available'}}));
 const s=dataFor(rows).sponsors;
 a.equal(s.get('sponsorship').rows.length,22);
 for(const k of ['role','city','employer'])a.ok([...s.keys()].some(x=>x.startsWith('sponsorship-'+k+'-')));
});
test('only reliable posting fields',()=>{
 const feedText='Employer job description '.repeat(10).trim();
 const j={feedText,title:'Data Analyst',employer:'Alpha',legalEmployer:'Alpha',location:'London, UK',applyUrl:'https://example.org/job',publishedAt:new Date(Date.now()-86400000).toISOString().slice(0,10),platform:'Greenhouse',reqId:'UK-1',employmentType:'Full time'};
 const s=require('../lib/seo.cjs').posting(j,feedText);
 a.equal(s.identifier.value,'UK-1');a.equal(s.employmentType,'FULL_TIME');
});
test('temporary failures stay visible and confirmed removals expire',async t=>{
 const m=new Map(),cache={get:async k=>m.get(k),set:async(k,v)=>m.set(k,v)};
 const j={applyUrl:'https://jobs.lever.co/example/123'};
 let status=429;
 const f=t.mock.method(global,'fetch',async(_,o)=>{a.equal(o.redirect,'manual');if(!status)throw Error();return {status}});
 await check(cache,{applyUrl:'https://example.org/example/123'});a.equal(f.mock.callCount(),0);
 let n=1;
 for(status of [429,0,302,403,404]){a.equal(await check(cache,j,n),false);n+=3600000}
 a.equal(await check(cache,j,n),true);
 a.equal((await excluded(cache,n))(j),true);a.equal((await excluded(cache,n+86400000))(j),false);
});
