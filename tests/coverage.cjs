const {test}=require('node:test'),assert=require('node:assert/strict');
const {freshFirst,history}=require('../lib/coverage.cjs');
const {jobKeys}=require('../lib/job-archive.cjs');
test('fresh listings first with capacity for undated adverts',()=>{
 const rows=[null,'2026-12-29','2026-12-30','2026-12-30','2026-12-29'].map(postedDateIso=>({postedDateIso}));
 const sorted=freshFirst(rows,Date.parse('2026-12-30T11:00Z'));
 assert.equal(sorted[0],rows[2]);assert.equal(sorted[3],rows[0]);assert.equal(new Set(sorted).size,5);
});
test('paused scans retain last successful observation',()=>{
 const row={board:'wd/a',employer:'A',status:'empty'};
 const t=Date.now(),first=history(null,[row],[],t);
 const second=history(first,[{...row,status:'cooldown'}],[],t+500);
 assert.equal(second.boards[row.board].lastOK,t);
 assert.equal(second.totals.completed24h,1);
});
test('same official ID across tracked links, different requisitions and tenants remain distinct',()=>{
 const equal=(a,b)=>jobKeys({applyUrl:a}).some(x=>jobKeys({applyUrl:b}).includes(x));
 assert(equal('https://a.wd3.myworkdayjobs.com/External/job/Analyst_JR12345','https://wd3.myworkdaysite.com/recruiting/a/External/job/Renamed_JR12345/apply?gclid=x'));
 assert(equal('https://boards.greenhouse.io/one/jobs/12345','https://job-boards.greenhouse.io/one/jobs/12345?gh_src=x'));
 assert(!equal('https://boards.greenhouse.io/one/jobs/12345','https://job-boards.greenhouse.io/two/jobs/12345'));
 assert(!equal('https://example.org/apply?job=1','https://example.org/apply?job=2'));
});
