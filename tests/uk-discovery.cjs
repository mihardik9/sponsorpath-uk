'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {boards,parseBoard,jobKey,novelJobs,booleanQuery,choose,scan,discover,day}=require('../lib/uk-discovery.cjs');
const {makeExtraVacancy}=require('../api/jobs.js');
const {roleWeight}=require('../lib/extra-uk-employers.cjs');
const {mergeArchive}=require('../lib/job-archive.cjs');
const text='An opportunity to work on the analytics team with stakeholders in the United Kingdom. Please submit your application directly through this employer portal. ';
const date=new Date(Date.now()-86400000).toISOString().slice(0,10);
const wd='https://invisors.wd503.myworkdayjobs.com/External/job/Derry/Data-Analyst_JR100320';
const ora='https://fa-evxn-saasfaukgovprod1.fa.ocs.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1/job/5884';
const ic='https://careers-rws.icims.com/jobs/771/data-analyst/job';
const helpers={clean:v=>String(v||''),liveRegister:async()=>null,makeExtraVacancy,
  jobSchema:JSON.parse,inUk:v=>/London|Edinburgh/.test(v),matches:(title,q)=>roleWeight({title},q)>0};
const query='Data Analyst';
function stub(t,fn){const before=global.fetch;global.fetch=fn;t.after(()=>{global.fetch=before})}
test('known public tenants, alternate Workday domains, links and search terms',()=>{
  assert.equal(choose([],[],0).length,56);
  assert.equal(choose([],[wd,wd+'?referrer=x'],1).length,1);
  assert.equal(parseBoard(wd).tenant,'invisors.wd503');
  assert.equal(parseBoard(ora).site,'CX_1');
  assert.equal(parseBoard(ic).kind,'icims');
  assert.equal(jobKey(wd),jobKey('https://wd503.myworkdaysite.com/recruiting/invisors/External/job/Derry/Other_JR100320/apply'));
  assert.match(booleanQuery('oraclecloud.com',query,'UK'),/site:oraclecloud.com "Data Analyst"/);
  for(const u of [wd.replace('https:', 'http:'),wd.replace('.com/', '.com.attacker.example/'),wd.replace('External','Internal'),wd.replace('.com/', '.com:8443/'),wd.replace('invisors','user@invisors'),'https://example.org','http://localhost',ic.replace('careers-rws','internal')])assert.equal(parseBoard(u),undefined);
});
test('dedupe ignores tracking and locale while retaining original records and distinct tenants',()=>{
 const old=Object.freeze([{applyUrl:wd},{applyUrl:ora}]);
 const other={applyUrl:wd.replace('invisors','another')};
 assert.deepEqual(novelJobs(old,[{applyUrl:wd.replace('/External','/en-US/External')+'?utm_source=test'},{applyUrl:ora.replace('CX_1','CX_1001')},other,other]),[other]);
 assert.equal(day('Posted today'),undefined);assert.equal(day('2026-02-30'),undefined);
});
test('Workday pagination survives duplicates, expired jobs, failed employers and non-UK listings',async t=>{
 let pages=0;
 stub(t,(url,opts)=>{
  assert.equal(opts.redirect,'error');
  if(!url.includes('invisors.'))throw Error('limited');
  pages++;
  const job={title:query,locationsText:'Derry',externalPath:'/job/Derry/Data-Analyst_JR100320'};
  return Response.json({total:21,jobPostings:JSON.parse(opts.body).offset?[{...job,externalPath:'/job/Derry/Analyst_JR77'}]:
   [...Array(17).fill(job),{...job,externalPath:'/job/Derry/Expired_R1',endDate:'2020-01-01'},{...job,externalPath:'/job/New-York/Analyst_R2',locationsText:'New York, United States'},{...job,canApply:false}]});
 });
 const r=await scan(query,'UK',choose([],[],0).filter(b=>b.kind==='workday'),helpers,AbortSignal.timeout(5000));
 assert.equal(r.failed,boards.workday.length-1);assert.equal(pages,2);assert.equal(r.rows.length,2);
});
test('Oracle secondary UK location, re-verification and learned board persistence through saved adverts',async t=>{
 const link=ora.replace('fa-evxn-saasfaukgovprod1','example');
 stub(t,url=>{
   assert(url.startsWith('https://example.fa.ocs.oraclecloud.com/hcmRestApi/'));
   if(url.includes('RequisitionDetails'))return Response.json({items:[{Id:111,LegalEmployerName:'Sample Ltd',ExternalDescriptionStr:text}]});
   const job={Id:111,Title:query,PrimaryLocation:'Paris',PrimaryLocationCountry:'FR',PostedDate:date,secondaryLocations:[{LocationName:'London',CountryCode:'GB'}]};
   return Response.json({items:[{TotalJobsCount:2,requisitionList:[job,{...job,Id:112,IsExpired:true}]}]});
 });
 const r=await discover({query,links:[link]},helpers);assert.equal(r.jobs.length,1);assert.equal(r.registered,1);
 const j=r.jobs[0];assert.equal(j.location,'London');assert.equal(j.employer,'Sample Ltd');
 assert.equal(j.evidence,'silent');assert.equal(j.publishedAt,date);
 const saved=mergeArchive({jobs:[],closed:{}},[j]);
 assert(choose(saved.jobs,[],0).some(b=>b.name==='Sample Ltd'));
 const again=await discover({query,base:[j],links:[link]},helpers);assert.equal(again.jobs.length,0);
});
test('iCIMS next page, public detail and expiry checks',async t=>{
 let pages=0;
 stub(t,url=>{
  if(url.includes('/jobs/search?')){
   pages++;const n=pages===1?'771':'772';
   return new Response('<div class="iCIMS_JobsTable_Job"><a href="/jobs/'+n+'/data-analyst/job">Role</a><div>UK-London</div></div>'+(pages===1?'Next page':''));
  }
  return Response.json({title:query,description:text,datePosted:date,validThrough:url.includes('772')?'2020-01-01':undefined});
 });
 const r=await discover({query,links:[ic]},helpers);
 assert.equal(pages,2);assert.equal(r.jobs.length,1);assert.equal(r.jobs[0].reqId,'771');
});
test('unknown dates stay unknown and existing legal evidence is preserved',async t=>{
 stub(t,url=>url.endsWith('/jobs')?Response.json({total:1,jobPostings:[{title:query,locationsText:'Derry',externalPath:'/job/Derry/Data-Analyst_JR100320',postedOn:'Posted Yesterday'}]}):Response.json({jobPostingInfo:{country:{alpha2Code:"GB"},jobDescription:text,title:query,jobReqId:'JR100320'}}));
 const r=await discover({query,links:[wd]},helpers);
 assert.equal(r.jobs.length,1);assert.equal(r.jobs[0].publishedAt,null);
 const original={...r.jobs[0],extraMethod:undefined,evidence:'no',sponsorEntity:'Prior employer'};
 const start=mergeArchive({jobs:[],closed:{}},[original]);
 const end=mergeArchive(start,r.jobs);
 assert.equal(end.jobs.length,1);assert.equal(end.jobs[0].evidence,'no');assert.equal(end.jobs[0].sponsorEntity,'Prior employer');
});

test('expired, old and future adverts are never written to the UK feed',()=>{
 const base={title:query,url:wd,description:text,employer:'Invisors',method:'employer-discovery',location:'Derry',id:'test'};
 for(const publishedAt of ['2002-01-01','2099-01-01'])assert.equal(makeExtraVacancy({...base,publishedAt},null,new Date().toISOString()),null);
 assert.equal(makeExtraVacancy({...base,publishedAt:date,closing:'2020-02-03'},null,new Date().toISOString()),null);
});
test('unsupported links stop at the request boundary with no outgoing requests',async t=>{
 let called=false;
 stub(t,()=>{called=true;throw Error()});
 const handler=require('../api/jobs.js');
 const res={setHeader(){},status(status){this.code=status;return this},json(body){return body}};
 const request={method:'POST',headers:{'content-type':'application/json'},body:{part:'employers',query,links:['https://example.com/job/1']}};
 await handler(request,res);
 assert.equal(res.code,400);assert.equal(called,false);
});
test('browser scripts remain valid with automatic employer search',()=>{
 const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
 for(const [,attrs,s] of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)){
   if(/application\/ld\+json/i.test(attrs))JSON.parse(s);else new Function(s);
 }
 assert(!html.includes('id="board-search"'));
 assert(html.includes('void runNativeSearch(query,location)'));
 assert(html.includes("batch('direct'),batch('supplement')"));
});

test('Workday country evidence distinguishes Cambridge UK from Massachusetts',()=>{
 const {confirmedUK,foreignLocation}=require('../lib/uk-discovery.cjs');
 for(const location of ['Cambridge, MA','Cambridge MA','Cambridge-MA','London, ON','Manchester, NH','London, United States']){
   assert(foreignLocation(location));
   assert.equal(confirmedUK({location,ukFacet:true},{}),false);
 }
 assert.equal(confirmedUK({location:'Cambridge'},{}),false);
 assert.equal(confirmedUK({location:'Cambridge'},{country:{descriptor:'United States'}}),false);
 assert.equal(confirmedUK({location:'Cambridge'},{country:{alpha2Code:'GB'}}),true);
 assert.equal(confirmedUK({location:'Belfast, Northern Ireland'},{}),true);
});
test('the two US listings seen in preview cannot pass a board scan',async t=>{
 stub(t,()=>Response.json({total:2,jobPostings:['Cambridge, MA','Cambridge MA'].map((locationsText,i)=>({locationsText,externalPath:'/job/Cambridge-MA/Role_R100'+i,title:query}))}));
 const r=await scan(query,'UK',choose([],[wd],0),helpers,AbortSignal.timeout(1000));
 assert.equal(r.checked,1);assert.equal(r.rows.length,0);
});

test('source outcomes distinguish rate limit, access denial, invalid payload, timeout and verified empty',async t=>{
 const chosen=choose([],[],0).filter(b=>b.kind==='workday').slice(0,5);
 const byHost=new Map(chosen.map((b,i)=>[b.tenant+'.myworkdayjobs.com',i]));
 stub(t,url=>{
  const i=byHost.get(new URL(url).hostname);
  if(i===0)return new Response('',{status:429});
  if(i===1)return new Response('',{status:403});
  if(i===2)return Response.json({message:'not a board'});
  if(i===3)throw new DOMException('request timed out','TimeoutError');
  return Response.json({total:0,jobPostings:[]});
 });
 const r=await scan(query,'UK',chosen,helpers,AbortSignal.timeout(3000));
 assert.equal(r.checked,1);assert.equal(r.failed,4);assert.equal(r.deferredBoards,0);
 assert.deepEqual(r.boardOutcomes.map(x=>x.reason),['http_429','http_403','unsupported_response','timeout',undefined]);
 assert.equal(r.boardOutcomes[4].status,'empty');
});

test('global deadline distinguishes unstarted work from source failure',async t=>{
 const chosen=choose([],[],0).filter(b=>b.kind==='workday').slice(0,4);
 const controller=new AbortController();
 stub(t,()=>{controller.abort();throw new DOMException('scan deadline','AbortError')});
 const r=await scan(query,'UK',chosen,helpers,controller.signal);
 assert.equal(r.failed,0);assert.equal(r.checked,0);assert.equal(r.deferredBoards,4);
 assert(r.boardOutcomes.every(b=>b.status==='deferred'));
 assert(r.boardOutcomes.some(b=>b.reason==='scan_deadline'));
 assert(r.boardOutcomes.some(b=>b.reason==='not_started'));
});

test('valid first Oracle page followed by malformed page is incomplete, not empty',async t=>{
 let pages=0;
 stub(t,()=>++pages===1?Response.json({items:[{TotalJobsCount:50,requisitionList:Array.from({length:25},(_,i)=>({Id:i+1,Title:query,PrimaryLocation:'Edinburgh',PrimaryLocationCountry:'GB'}))}]}):Response.json({items:[{}]}));
 const r=await scan(query,'UK',choose([],[ora],0),helpers,AbortSignal.timeout(3000));
 assert.equal(r.checked,1);assert.equal(r.partial,1);assert.equal(r.failed,0);assert.equal(r.rows.length,25);
 assert.equal(r.boardOutcomes[0].reason,'unsupported_response');
});

test('Oracle requires country evidence instead of ambiguous city alone',async t=>{
 stub(t,()=>Response.json({items:[{TotalJobsCount:3,requisitionList:[
  {Id:1,Title:query,PrimaryLocation:'Cambridge'},
  {Id:2,Title:query,PrimaryLocation:'Cambridge, MA',PrimaryLocationCountry:'US'},
  {Id:3,Title:query,PrimaryLocation:'Cambridge, United Kingdom'}
 ]}]}));
 const r=await scan(query,'UK',choose([],[ora],0),helpers,AbortSignal.timeout(3000));
 assert.equal(r.rows.length,1);assert.match(r.rows[0].applyUrl,/\/3$/);
});

test('iCIMS continues through page with no matching UK rows',async t=>{
 let pages=0;
 stub(t,()=>new Response(++pages===1?'<div class="iCIMS_JobsTable_Job"><a href="/jobs/1/other/job">Other</a><div>US-Boston</div></div>Next page':'<div class="iCIMS_JobsTable_Job"><a href="/jobs/2/data-analyst/job">Data Analyst</a><div>UK-London</div></div>'));
 const r=await scan(query,'UK',choose([],[ic],0),helpers,AbortSignal.timeout(3000));
 assert.equal(pages,2);assert.equal(r.rows.length,1);
});

test('continuation selects only approved outstanding boards including learned boards',()=>{
 const learned={employer:'Example',applyUrl:ora.replace('fa-evxn-saasfaukgovprod1','example')};
 const x=choose([learned],[],0);
 const b=x.find(b=>b.name==='Example');
 const id=[b.kind,b.tenant,b.site].join('/').toLowerCase();
 assert.equal(choose([learned],[],99,[id]).length,1);
 assert.equal(choose([learned],[],99,['oracle/unknown.fa/cx_1']).length,0);
 assert.notDeepEqual(choose([],[],0),choose([],[],4));
});

test('advert verification uses consistent public reader headers and classifies failure',async t=>{
 stub(t,(url,opts)=>{
  if(url.endsWith('/jobs'))return Response.json({total:1,jobPostings:[{title:query,locationsText:'Derry',externalPath:'/job/Derry/Data-Analyst_JR100320'}]});
  assert.equal(opts.headers.Accept,'application/json');
  assert.equal(opts.headers['User-Agent'],'SponsorPath UK public vacancy reader');
  return new Response('',{status:429});
 });
 const r=await discover({query,links:[wd]},helpers);
 assert.equal(r.jobs.length,0);assert.equal(r.unavailable,1);assert.equal(r.advertFailures.http_429,1);
});

test('Retry-After seconds and HTTP date are honoured',()=>{
 const {retryAfterAt}=require('../lib/uk-discovery.cjs');
 const now=Date.UTC(2026,11,29,12);
 assert.equal(retryAfterAt('7200',now),now+7200000);
 assert.equal(retryAfterAt(new Date(now+10800000).toUTCString(),now),now+10800000);
 for(const v of [null,'','invalid','0','999999999999999999999'])assert.equal(retryAfterAt(v,now),undefined);
});

test('provider pressure pauses only that provider without falsely counting zero vacancies',async t=>{
 const {createRatePolicy}=require('../lib/uk-discovery.cjs');
 const chosen=[...choose([],[],0).filter(b=>b.kind==='workday').slice(0,12),...choose([],[ora],0)];
 let wdCalls=0,oraCalls=0;
 stub(t,url=>{
  if(url.includes('myworkdayjobs')){wdCalls++;return new Response('',{status:429,headers:{'Retry-After':'7200'}})}
  oraCalls++;return Response.json({items:[{TotalJobsCount:0,requisitionList:[]}]});
 });
 const policy=createRatePolicy();
 const r=await scan(query,'UK',chosen,helpers,AbortSignal.timeout(3000),policy);
 assert(wdCalls>=3&&wdCalls<=4);assert.equal(oraCalls,1);
 assert.equal(r.rateLimitedBoards,wdCalls);assert.equal(r.failed,wdCalls);
 assert.equal(r.cooldownBoards,12-wdCalls);assert.equal(r.checked,1);
 assert.equal(r.checked+r.failed+r.cooldownBoards+r.deferredBoards,chosen.length);
 assert(r.boardOutcomes.filter(o=>o.status==='cooldown').every(o=>o.retryAt&&o.reason==='provider_cooldown'));
});

test('shared cooldown blocks a different role and expires without losing observations',async t=>{
 const {createRatePolicy}=require('../lib/uk-discovery.cjs');
 let now=Date.now(),calls=0;
 const chosen=choose([],[wd],0),clock=()=>now;
 stub(t,()=>{calls++;return calls===1?new Response('',{status:429,headers:{'Retry-After':'7200'}}):Response.json({total:0,jobPostings:[]});});
 const first=createRatePolicy({},clock);
 const scan1=await scan(query,'UK',chosen,helpers,AbortSignal.timeout(3000),first);
 assert.equal(scan1.rateLimitedBoards,1);assert(first.changed);
 const second=createRatePolicy(first.snapshot(),clock);
 const scan2=await scan('Software Engineer','UK',chosen,helpers,AbortSignal.timeout(3000),second);
 assert.equal(calls,1);assert.equal(scan2.cooldownBoards,1);assert.equal(scan2.checked,0);
 now+=7201000;
 const scan3=await scan('Software Engineer','UK',chosen,helpers,AbortSignal.timeout(3000),second);
 assert(calls>1);assert.equal(scan3.checked,1);assert.equal(scan3.cooldownBoards,0);
});

test('rate limiting on later page records partial rows and board cooldown',async t=>{
 const {createRatePolicy}=require('../lib/uk-discovery.cjs');
 const policy=createRatePolicy();let calls=0;
 stub(t,()=>++calls===1?Response.json({items:[{TotalJobsCount:50,requisitionList:Array.from({length:25},(_,i)=>({Id:i+1,Title:query,PrimaryLocation:'Edinburgh',PrimaryLocationCountry:'GB'}))}]}):new Response('',{status:429,headers:{'Retry-After':'7200'}}));
 const r=await scan(query,'UK',choose([],[ora],0),helpers,AbortSignal.timeout(3000),policy);
 assert.equal(r.partial,1);assert.equal(r.rows.length,25);assert.equal(r.rateLimitedBoards,1);
 assert.equal(r.boardOutcomes[0].reason,'http_429');
 assert(policy.blocked('oracle',r.boardOutcomes[0].board));
});

test('rate-limited advert suppresses subsequent same-board details',async t=>{
 const {createRatePolicy}=require('../lib/uk-discovery.cjs');let details=0;
 stub(t,(url)=>url.endsWith('/jobs')?Response.json({total:5,jobPostings:Array.from({length:5},(_,i)=>({title:query,locationsText:'Derry',externalPath:'/job/Derry/Data-Analyst_JR'+i}))}): (details++,new Response('',{status:429})));
 const r=await discover({query,links:[wd],ratePolicy:createRatePolicy()},helpers);
 assert(details>=1&&details<=4);assert.equal(r.jobs.length,0);assert.equal(r.advertFailures.http_429,details);
 assert.equal(r.advertCooldown,5-details);assert.equal(r.deferred,5-details);
});

test('cooldown state merge never shortens Retry-After or admits unknown providers',()=>{
 const {mergeRateState}=require('../lib/uk-discovery.cjs');const now=100000, id='workday/example.wd1/external';
 const result=mergeRateState({boards:{[id]:now+1000},providers:{workday:now+2000,bad:now+9999}},
  {boards:{[id]:now+3000,'bad':now+5000},providers:{workday:now+10,oracle:now-1}},now);
 assert.deepEqual(result,{boards:{[id]:now+3000},providers:{workday:now+2000}});
});

test('each daily role reaches all supplemental boards in a week and preserves default coverage',()=>{
  const extras=require('../lib/rotation.json');
  const key=b=>[b.kind,b.tenant,b.site].join('/').toLowerCase();
  for(let role=0;role<4;role++){
    const reached=new Set();
    for(let day=0;day<7;day++){
      const selected=choose([],[],day*4+role,[],true);
      assert.equal(selected.length,70);
      assert.equal(new Set(selected.map(key)).size,70);
      for(const b of selected)if(b.unverified)reached.add(key(b));
    }
    assert.deepEqual(reached,new Set(extras.map(key)));
  }
});
test('unfinished board is first even outside its rotation and unknown IDs are ignored',()=>{
  const b=require('../lib/rotation.json')[20];
  const id=[b.kind,b.tenant,b.site].join('/').toLowerCase();
  const chosen=choose([],[],0,[],true,['workday/unknown.wd1/external',id]);
  assert.equal(chosen.length,71);
  assert.equal(chosen[0].name,b.name);
  assert.equal(chosen[0].unverified,true);
});
test('503 respects Retry-After for this board only and expires',()=>{
  let now=Date.now();
  const policy=require('../lib/uk-discovery.cjs').createRatePolicy({},()=>now);
  const id='icims/careers-test/jobs';
  policy.limited('icims',id,{httpStatus:503,retryAt:now+1800000});
  assert.equal(policy.blocked('icims',id).retryAt,now+1800000);
  assert.equal(policy.blocked('icims','icims/another/jobs'),null);
  now+=1800001;
  assert.equal(policy.blocked('icims',id),null);
});

test('cooldown backlog precedes recent transient failures without retrying denials',()=>{
 const {retryQueue}=require('../lib/uk-discovery.cjs');
 const q=retryQueue([{board:'a',status:'failed',reason:'http_429'},{board:'b',status:'cooldown'},{board:'c',status:'deferred'},{board:'d',status:'failed',reason:'http_403'}]);
 assert.deepEqual(q,['b','c','a']);
 const ids=choose([],[],0).slice(1,3).map(b=>[b.kind,b.tenant,b.site].join('/').toLowerCase()).reverse();
 assert.deepEqual(choose([],[],0,[],true,ids).slice(0,2).map(b=>[b.kind,b.tenant,b.site].join('/').toLowerCase()),ids);
});
test('regular Workday coverage per role across four days with other providers intact',()=>{
  const {cycleBoards}=require('../lib/uk-discovery.cjs');
  const wd=b=>b.kind==='workday';
  for(let role=0;role<4;role++){
    const seen=new Set();
    for(let day=0;day<4;day++){
      const all=choose([],[],day*4+role);
      const batch=cycleBoards(all,day+role);
      assert.deepEqual(batch.filter(b=>!wd(b)),all.filter(b=>!wd(b)));
      assert.ok(batch.filter(wd).length<=Math.ceil(all.filter(wd).length/4));
      batch.filter(wd).forEach(b=>seen.add(b.name));
    }
    assert.deepEqual(seen,new Set(choose([],[],0).filter(wd).map(b=>b.name)));
  }
});
test('daily priority adds a recent board once and honours cooldown',()=>{
 const {dailyBoards}=require('../lib/uk-discovery.cjs');
 const jobs=[{title:query,applyUrl:wd,publishedAt:date}];
 assert.equal(dailyBoards([],jobs,query,helpers).length,1);
 assert.equal(dailyBoards([parseBoard(wd)],jobs,query,helpers).length,1);
 assert.equal(dailyBoards([],jobs,query,{...helpers,policy:{blocked:()=>true}}).length,0);
 assert.equal(dailyBoards([],jobs,'DevOps Engineer',helpers).length,0);
});
test('Oracle keeps first 100 and advances until last page',async t=>{
 const offsets={},visited=[];
 stub(t,url=>{
  const offset=Number(url.match(/offset=(\d+)/)[1]);visited.push(offset);
  return Response.json({items:[{TotalJobsCount:140,requisitionList:[{IsExpired:true}]}]});
 });
 for(let i=0;i<2;i++)await scan(query,'United Kingdom',[parseBoard(ora)],{...helpers,offsets},AbortSignal.timeout(2000));
 assert.deepEqual(visited,[0,25,50,75,100,0,25,50,75,125]);
 assert.deepEqual(offsets,{});
});
test('iCIMS accepts a same-board search redirect only',async t=>{
 let n=0;
 stub(t,url=>{
  n++;
  if(n===1)return Response.redirect('https://careers-rws.icims.com/jobs/search/?ss=1');
  if(n===2){assert.match(url,/searchKeyword=Data\+Analyst/);return new Response('No jobs found')}
  return Response.redirect('https://example.com/jobs/search');
 });
 const run=()=>scan(query,'United Kingdom',[parseBoard(ic)],helpers,AbortSignal.timeout(2000));
 assert.equal((await run()).failed,0);
 assert.equal((await run()).failed,1);assert.equal(n,3);
});
test('London day excludes Lever, expired, undated and duplicate requisitions',()=>{
 const {daily}=require('../lib/coverage.cjs');
 const job={employer:'Test',reqId:'11',applyUrl:'https://example.org/job/1',title:query,publishedAt:'2026-06-09T23:30:00Z'};
 const r=daily([job,{...job,applyUrl:job.applyUrl+'?ref=x'},...[
  {platform:'Lever'},{closing:'2026-05-03'},{publishedAt:null},{publishedAt:'2026-06-10T23:15:00Z'}
 ].map((x,i)=>({...job,applyUrl:job.applyUrl+i,reqId:String(i),...x}))],Date.parse('2026-06-11T08:00Z'));
 assert.equal(r.day,'2026-06-10');assert.equal(r.counts[query],1);
});
test('unselected retries survive a smaller cycle and successes leave the queue',()=>{
 const {carryQueue}=require('../lib/uk-discovery.cjs');
 assert.deepEqual(carryQueue(['a','b','c','d'],[{board:'a',status:'cooldown'},{board:'b',status:'empty'}]),['c','d','a']);
});
test('Capital on Tap accepts Brighton without admitting US cities',async t=>{
 const source=require('../lib/extra-uk-employers.cjs').sources(helpers.clean).find(s=>s.name==='Capital on Tap');
 stub(t,()=>Response.json({jobs:['Brighton','Brighton, Massachusetts'].map((name,id)=>({id:id+1,title:query,content:text,absolute_url:'https://job-boards.greenhouse.io/capitalontap/jobs/'+(id+1),location:{name}}))}));
 const rows=await source.read(AbortSignal.timeout(2000));
 assert.deepEqual(rows.map(r=>r.location),['Brighton, UK']);
});
test('Lever checks only matching official adverts and recognises GB',async t=>{
 const {leverLocation,leverDate}=require('../api/jobs.js');
 assert.equal(leverLocation('Leicester (GB)'),'Leicester, United Kingdom');
 assert.equal(leverLocation('Berlin (DE)'),'Berlin (DE)');
 const id='09941af3-d2fa-4584-9ec8-f839d1a4c8bd';
 const item={id,hostedUrl:'https://jobs.lever.co/octoenergy/'+id,categories:{location:'Leicester (GB)'},text:query};
 let calls=0;
 stub(t,()=>{calls++;return new Response('<script type="application/ld+json">'+JSON.stringify({'@type':'JobPosting',title:query,datePosted:date})+'</script>')});
 const check=j=>leverDate({board:'octoenergy'},[j]);
 assert.equal((await check(item)).date,date);
 assert.equal(await check({...item,text:'Different role'}),undefined);
 assert.equal(await check({...item,hostedUrl:'https://example.org/'+id}),undefined);
 assert.equal(calls,2);
});
test('iCIMS recognises explicit no matching positions response',async t=>{
 stub(t,()=>new Response('<div>No matching positions were found</div>'));
 const result=await scan(query,'United Kingdom',[parseBoard(ic)],helpers,AbortSignal.timeout(2000));
 assert.equal(result.boardOutcomes[0].status,'empty');
});
test('busy iCIMS connection retries once',async t=>{
 let calls=0;const old=global.fetch;t.after(()=>global.fetch=old);
 global.fetch=async()=>{if(!calls++)throw new TypeError('fetch failed',{cause:{code:'EBUSY'}});return new Response('No jobs found')};
 const result=await scan('Data Analyst','United Kingdom',[parseBoard('https://careers-rws.icims.com/jobs/771/data-analyst/job')],{},AbortSignal.timeout(4000));
 assert.equal(calls,2);assert.equal(result.failed,0);
});
test('every tracked role schedules 118 distinct Workday tenants in each rolling week',()=>{
 const {cycleBoards,tracked}=require('../lib/uk-discovery.cjs');
 for(let start=0;start<14;start++)for(let role=0;role<tracked.length;role++){
  const hosts=new Set();
  for(let d=start;d<start+7;d++){
   const batch=cycleBoards(choose([],[],d*4+role,[],true),d+role);
   const wd=batch.filter(b=>b.kind==='workday');
   assert.equal(wd.length,new Set(wd.map(b=>b.tenant)).size);
   for(const b of wd){
    assert.ok(parseBoard('https://'+b.tenant+'.myworkdayjobs.com/en-US/'+b.site+'/job/London/Example_R123'));
    hosts.add(b.tenant);
   }
  }
  assert.equal(hosts.size,118);
 }
});
test('Workday applies UK once even if the filtered response repeats the global facet',async t=>{
 const requests=[];
 stub(t,(url,options)=>{
  const body=JSON.parse(options.body);
  requests.push(body.offset);
  if(requests.length>3)throw Error('repeated page');
  const job={title:query,locationsText:'London, United Kingdom',externalPath:'/job/London/Analyst_R123'};
  return Response.json({total:40,facets:[{facetParameter:'locationCountry',values:[{id:'GB',descriptor:'United Kingdom',count:25}]}],jobPostings:Array(20).fill(job)});
 });
 const result=await scan(query,'UK',[parseBoard(wd)],helpers,AbortSignal.timeout(2000));
 assert.deepEqual(requests,[0,0,20]);assert.equal(result.failed,0);
});
