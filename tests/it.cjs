const {test}=require('node:test'),assert=require('node:assert/strict');
const it=require('../lib/it.cjs'),d=require('../lib/uk-discovery.cjs');
const {dataFor,pageFor,extraPaths}=require('../lib/seo-discovery.cjs');
const {daily}=require('../lib/coverage.cjs');
test('retains original schedule and includes all additional searches',()=>{
 assert.deepEqual(d.tracked,['Data Analyst','Software Engineer','DevOps Engineer','Data Engineer']);
 for(const [i,f] of it.families.entries()){
  const p=d.itPlan(i);
  assert.equal(p.query,f[2]);assert.equal(d.choose([],[],i,p.ids).length,6);
 }
});
test('new terms require independent employers',()=>{
 const a={title:'Zig Developer',employer:'A'};
 assert.deepEqual(it.emerging([a,a]),[]);
 assert.equal(d.itPlan(it.families.length,[a,{...a,employer:'B'}]).query,'zig developer');
});
test('role diversity and negative controls',()=>{
 for(const title of ['Junior QA Engineer','IT Service Desk Analyst','Senior Database Administrator','Salesforce Administrator','SAP ABAP Developer','iOS Developer','Embedded Systems Engineer','Lead UX Designer','IT Project Manager','AI Engineer','C# Developer','Network Engineer','Head of Technology','IT Auditor'])assert.ok(it.classify(title),title);
 for(const title of ['Nurse','Mechanical Engineer','Retail Manager','Sales Assistant'])assert.ok(!it.classify(title));
});
test('dated IT report deduplicates, preserves existing and non-IT listings',()=>{
 const now=Date.parse('2026-12-31T11:00Z');
 const rows=Array.from({length:12},(_,i)=>({id:'job'+i,job:{employer:'ABC',title:i===11?'Nurse':'IT Support Engineer',publishedAt:'2026-12-30',location:'London',applyUrl:'https://example.org/job/'+i}}));
 const sample=rows[0].job;
 const report=daily([sample,sample,{...sample,publishedAt:null,applyUrl:'https://example.org/no'}],now);
 assert.equal(report.categories['IT support & service desk'],1);
 const data=dataFor(rows);
 assert.ok(extraPaths(data).includes('/vacancies/it-support'));
 assert.match(pageFor(rows,data,'directory'),/Nurse/);
 assert.match(pageFor(rows,data,'insights'),/UK technology jobs posted/);
});
