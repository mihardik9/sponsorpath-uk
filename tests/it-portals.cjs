const {test}=require('node:test'),a=require('node:assert/strict');
const {plan,priority,scan}=require('../lib/it-portals.cjs');
test('additional searches rotate all IT terms per board',()=>{
 const terms=new Set(require('../lib/it.cjs').families.map(x=>x[2]));
 const by=new Map();
 for(let i=0;i<terms.size*3;i++)for(const {site,term} of plan([],i)){
  if(!by.has(site[1]))by.set(site[1],new Set());
  by.get(site[1]).add(term);
 }
 a.equal(by.size,6);for(const t of by.values())a.deepEqual(t,terms);
});
test('early and middle levels rank above unqualified and senior titles',()=>{
 for(const t of ['Junior SDET','Graduate developer','Mid-level software engineer','Developer II'])a.ok(priority(t)>priority('Software engineer'));
 a.ok(priority('Software engineer')>priority('Senior software engineer'));
});
test('failure stays isolated and undated or unrelated titles stay out',async()=>{
 const rows=await scan([],0,async site=>{
 if(site[0]==='iCIMS')throw Error('Timeout');
 return [{title:'SDET',publishedAt:'2026-12-25'},{title:'Service desk'},{title:'Cashier',publishedAt:'2026-12-25'}];
 });
 a.equal(rows[0].jobs.length,1);a.equal(rows[1].error,'Timeout');
});
test('candidate preview checks all six distinct portals',async()=>{
 const results=await scan([],1,async()=>[],true);
 a.equal(new Set(results.map(r=>r.employer)).size,6);
});
