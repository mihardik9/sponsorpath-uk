const {test}=require('node:test');
const assert=require('node:assert/strict');
const {collect}=require('../lib/google-leads.cjs');
const {advertEvidence}=require('../api/jobs.js');
test('free search fails closed and never uses a default key',async()=>{
  assert.deepEqual(await collect('Data Analyst',0,{GEMINI_API_KEY:'other'},()=>assert.fail()),[]);
});
test('only grounded, supported adverts pass; snippets and unrelated links are ignored',async()=>{
  const link='https://example.wd3.myworkdayjobs.com/External/job/London/Analyst_JR12345';
  const env={UK_FREE_SEARCH_VERIFIED:'yes',UK_FREE_SEARCH_MODEL:'gemini-test',UK_FREE_SEARCH_KEY:'test'};
  const request=async()=>({ok:true,json:async()=>({candidates:[{groundingMetadata:{groundingChunks:[link,link,'https://example.org/', 'http://example.wd3.myworkdayjobs.com/External/job/123'].map(uri=>({web:{uri}}))}}]})});
  assert.deepEqual(await collect('Data Analyst',0,env,request),[link]);
  assert.deepEqual(await collect('Data Analyst',0,env,async()=>({ok:false,status:429})),[]);
});
test('separate conditional offers, uncertain wording, refusal and sponsorship',()=>{
  for(const [text,expected] of [
    ['Visa sponsorship is available only for eligible candidates','considered'],
    ['Visa sponsorship cannot be guaranteed','check'],
    ['This position does not qualify for Skilled Worker sponsorship','no'],
    ['Skilled Worker visa sponsorship is provided','stated'],
    ['We hold a sponsor licence','silent']
  ])assert.equal(advertEvidence(text).evidence,expected,text);
});
test('tracking isolates browsers and handles aliases, pending, explicit confirmation and rollback',()=>{
  const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
  const slice=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
  const storage=new Map(),fields={};
  assert(!/candidate code|track-code|candidateCode/i.test(html));
  const ctx={state:{jobs:[]},window:{addEventListener(){}},URL,Date,crypto:require('node:crypto'),localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},$:id=>fields[id]??={},confirm:()=>true,render(){}};
  require('node:vm').runInNewContext(slice('    const discoveryTools=','    let expansion=')+slice('    let browserKey=', '    for(const area of [detail,list])'),ctx);
  const j={applyUrl:'https://example.org/jobs/12345?utm_source=x',employer:'Test',reqId:'ABC'};
  ctx.setTracker('A');
  ctx.trackChange(j,'In Progress');
  ctx.confirm=()=>false;
  assert.equal(ctx.trackChange(j,'Applied'),false);
  assert.equal(ctx.application(j).status,'In Progress');
  ctx.confirm=()=>true;
  ctx.trackChange(j,'Applied');
  ctx.setTracker('B');
  assert.equal(ctx.application(j).status,'Not Applied');
  ctx.setTracker('A');
  assert.equal(ctx.trackingMatch({...j,applyUrl:'https://example.org/jobs/new'}),false);
  assert.equal(ctx.application({...j,applyUrl:'https://example.org/jobs/12345',reqId:null}).status,'Applied');
  ctx.trackChange(j,'Not Applied');
  assert(ctx.trackingMatch(j));
});
test('first-party tracker requires verification, restores its cookie and clears history access',()=>{
  const tracker=require('../lib/tracker.cjs');
  const old=process.env.BLOB_READ_WRITE_TOKEN;
  process.env.BLOB_READ_WRITE_TOKEN='test-fixture';
  try{
    function call(action,cookie='',answer=''){
      const res={setHeader(k,v){this[k]=v},status(n){this.code=n;return this},json(data){this.data=data}};
      tracker({method:'POST',body:{action,answer},headers:{cookie,'x-sp-tracker':'1'}},res);
      return res;
    }
    assert.equal(call('session').data.browser,null);
    assert.equal(call('verify','','1').code,400);
    const start=call('start');
    const [a,b]=start.data.question.match(/\d+/g).map(Number);
    const checked=call('verify',start['Set-Cookie'].split(';')[0],String(a+b));
    const cookie=checked['Set-Cookie'][1];
    assert.match(cookie,/Secure; HttpOnly; SameSite=Strict/);
    assert.match(call('session',cookie.split(';')[0]).data.browser,/^[a-f0-9]{32}$/);
    assert.equal(call('session',cookie.split(';')[0]+'bad').data.browser,null);
    assert.match(call('clear')['Set-Cookie'][0],/Max-Age=0/);
  }finally{if(old===undefined)delete process.env.BLOB_READ_WRITE_TOKEN;else process.env.BLOB_READ_WRITE_TOKEN=old}
});
