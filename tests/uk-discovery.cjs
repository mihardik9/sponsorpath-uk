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
test('browser scripts remain valid after adding the optional employer search',()=>{
 const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
 for(const [,s] of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g))new Function(s);
 assert(html.includes('id="board-search"'));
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
