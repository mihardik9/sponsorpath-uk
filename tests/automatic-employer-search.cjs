'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const pick=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const code=pick('    function mergeVerification','    let saved=')+
  pick('    const discoveryTools=','    $(\'query\').addEventListener(\'input\',()=>{activeRole=')+
  '\n globalThis.app={runSearch,resetSearch,stop:()=>stopExtra.onclick(),setBrowse:j=>{browseJobs=j;mergeResults()},jobs:()=>state.jobs,status:()=>liveStatus.textContent,hidden:()=>stopExtra.hidden};';
const job=(id,extra={})=>({title:'Data Analyst',employer:'Test employer',location:'London, UK',applyUrl:'https://example.com/jobs/'+id,reqId:String(id),...extra});
const tick=()=>new Promise(r=>setImmediate(r));
function harness(){
  const nodes=new Map(),calls=[];
  const $=id=>{if(!nodes.has(id))nodes.set(id,{value:'',textContent:'',after(){}});return nodes.get(id)};
  const ctx={AbortController,AbortSignal,URL,URLSearchParams,TextEncoder,console:{warn(){}},$,state:{jobs:[]},activeRole:'all',document:{createElement:()=>({})},populate(){},render(){},fetch:(url,opts={})=>new Promise((resolve,reject)=>calls.push({url,opts,resolve,reject,body:opts.body&&JSON.parse(opts.body)}))};
  vm.createContext(ctx);vm.runInContext(code,ctx);
  $('query').value='Data Analyst';$('location').value='London';ctx.app.setBrowse([job(1,{evidence:'stated',evidenceSource:'advert',evidenceQuote:'Sponsorship available'})]);
  const reply=(c,data,ok=true)=>c.resolve({ok,json:async()=>data});
  const finishPortalBatches=async()=>{await tick();for(const c of calls.filter(c=>c.url.includes('part=')&&!c.body))reply(c,{jobs:[],raw:0,next:null});await tick()};
  return {app:ctx.app,$,calls,reply,finishPortalBatches};
}
test('one regular search starts native official boards and existing PortalKit immediately; no manual UI',async()=>{
  assert(!/id="(?:employer-tools|board-google|board-links|board-search|board-continue)"/.test(html));
  const h=harness(),pending=h.app.runSearch();
  assert.equal(h.calls.length,2);
  const [native,portal]=h.calls;
  assert.equal(native.opts.method,'POST');assert.equal(native.body.part,'employers');
  assert.equal(native.body.query,'Data Analyst');assert.equal(native.body.location,'London');
  assert.deepEqual(native.body.links,[]);assert.deepEqual(native.body.boardIds,[]);
  assert.equal(portal.url,'/api/jobs?query=Data+Analyst&location=London');
  h.reply(native,{jobs:[job(2,{extraSearchMatch:true}),job(1,{extraSearchMatch:true,evidence:'silent'})],checked:2,boards:3,failed:1});
  await tick();assert.equal(h.app.jobs().length,2);
  assert.equal(h.app.jobs()[0].evidence,'stated');
  assert.match(h.app.status(),/Official boards: 2 of 3 checked · 1 added/);
  h.reply(portal,{jobs:[job(3,{live:true}),job(2,{live:true})],raw:2});
  await pending;await h.finishPortalBatches();
  assert.equal(h.app.jobs().length,3);
  assert(h.calls.some(c=>c.url.includes('part=direct')));
  assert(h.calls.some(c=>c.url.includes('part=supplement')));
  assert(h.calls.some(c=>c.url.includes('part=0')));
  assert.equal(h.app.hidden(),true);
});
test('native matches survive primary PortalKit failure',async()=>{
  const h=harness(),p=h.app.runSearch();
  h.reply(h.calls[0],{jobs:[job(2,{extraSearchMatch:true})],checked:1,boards:1});
  h.reply(h.calls[1],{},false);await p;await h.finishPortalBatches();
  assert.equal(h.app.jobs().length,2);
  assert.match(h.app.status(),/Official boards: 1 of 1 checked/);
});
test('native failure cannot erase normal results',async()=>{
  const h=harness(),p=h.app.runSearch();
  h.reply(h.calls[0],{},false);h.reply(h.calls[1],{jobs:[job(3)],raw:1});await p;await h.finishPortalBatches();
  assert.equal(h.app.jobs().length,2);assert.match(h.app.status(),/other results retained/);
});
test('new search aborts old request; late old rows are ignored',async()=>{
  const h=harness(),p=h.app.runSearch(),old=h.calls.slice();
  h.$('query').value='Software Engineer';const p2=h.app.runSearch(),next=h.calls.slice(2);
  assert(old.every(c=>c.opts.signal.aborted));
  h.reply(old[0],{jobs:[job(99)],checked:1,boards:1});h.reply(old[1],{jobs:[job(98)],raw:1});
  h.reply(next[0],{jobs:[job(4)],checked:1,boards:1});h.reply(next[1],{jobs:[],raw:0});await Promise.all([p,p2]);await h.finishPortalBatches();
  assert(!h.app.jobs().some(j=>j.reqId==='99'||j.reqId==='98'));
  assert(h.app.jobs().some(j=>j.reqId==='4'));
});
test('stop discovery aborts native and does not launch later PortalKit expansion',async()=>{
  const h=harness(),p=h.app.runSearch();h.app.stop();
  assert(h.calls[0].opts.signal.aborted);
  h.reply(h.calls[0],{jobs:[job(99)],checked:1,boards:1});h.reply(h.calls[1],{jobs:[job(3)],raw:1});await p;await tick();
  assert.equal(h.calls.length,2);assert.equal(h.app.jobs().length,2);assert.equal(h.app.hidden(),true);
  assert.match(h.app.status(),/Discovery stopped/);
});
test('empty regular query makes no live requests',async()=>{
  const h=harness();h.$('query').value='';await h.app.runSearch();assert.equal(h.calls.length,0);assert.equal(h.app.jobs().length,1);
});
