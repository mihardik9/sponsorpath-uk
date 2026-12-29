const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../analytics-consent.js'),'utf8');
const stamp=()=>Math.floor(Date.now()/1000);
function setup({url='https://uksponsoredjobs.online/jobs/Abcd1234Efgh5678?q=private#fragment',cookies={},gpc=false,referrer='https://www.google.com/search?q=private'}={}){
  const jar=new Map(Object.entries(cookies)), scripts=[], handlers={};
  const document={title:'Data Analyst | UK Sponsored Jobs',referrer,hidden:false,
    get cookie(){return [...jar].map(([k,v])=>k+'='+v).join('; ');},
    set cookie(value){const [pair,...flags]=value.split(';');const i=pair.indexOf('=');const k=pair.slice(0,i);if(flags.some(f=>f.trim()==='Max-Age=0'))jar.delete(k);else jar.set(k,pair.slice(i+1));},
    getElementById(id){return id==='privacy-banner'?{}:scripts.find(s=>s.id===id);},
    createElement(){return {};},head:{append(s){scripts.push(s);}},
    addEventListener(n,callback){handlers[n]=callback;}
  };
  const window={navigator:{globalPrivacyControl:gpc}};
  vm.runInNewContext(code,{document,window,location:new URL(url),URL,Date});
  const calls=()=>Array.from(window.dataLayer||[],a=>Array.from(a));
  return {window,document,jar,scripts,calls,handlers,ga:window.sponsorpathAnalytics};
}
test('new visitors and existing job-view consent do not load Google before separate consent',()=>{
  for(const cookies of [{},{'__Host-uk-storage':'v1.analytics.'+stamp()}]){
    const x=setup({cookies});assert.equal(x.ga.preference(),null);assert.equal(x.scripts.length,0);assert.equal(x.window.gtag,undefined);
  }
});
test('explicit Google opt-in loads once, logs sanitized page view, denies advertising',()=>{
  const x=setup();x.ga.setPreference(true);x.ga.setPreference(true);
  assert.equal(x.ga.preference(),'allow');assert.equal(x.scripts.length,1);assert.equal(x.scripts[0].src,'https://www.googletagmanager.com/gtag/js?id=G-8WTKDDJ1CP');
  const calls=x.calls(), events=calls.filter(a=>a[0]==='event');
  assert.equal(events.length,1);assert.equal(events[0][1],'page_view');
  assert.equal(events[0][2].page_location,'https://uksponsoredjobs.online/jobs/Abcd1234Efgh5678');assert.equal(events[0][2].page_referrer,'https://www.google.com/');
  assert.equal(calls.find(a=>a[0]==='consent'&&a[1]==='default')[2].analytics_storage,'denied');
  const consent=calls.find(a=>a[0]==='consent'&&a[1]==='update')[2];assert.equal(consent.analytics_storage,'granted');assert.equal(consent.ad_storage,'denied');assert.equal(consent.ad_user_data,'denied');assert.equal(consent.ad_personalization,'denied');
  const config=calls.find(a=>a[0]==='config')[2];assert.equal(config.send_page_view,false);assert.equal(config.allow_google_signals,false);assert.equal(config.allow_ad_personalization_signals,false);assert.equal(config.cookie_expires,15552000);
  assert.doesNotMatch(JSON.stringify(calls),/q=private|fragment/);
});
test('denial, expiration, GPC and preview hosts do not send tracking',()=>{
  for(const input of [{cookies:{'__Host-uk-ga-consent':'v1.deny.'+stamp()}},{cookies:{'__Host-uk-ga-consent':'v1.allow.'+(stamp()-15552001)}}]){
    const x=setup(input);assert.equal(x.scripts.length,0);assert.equal(x.window.gtag,undefined);
  }
  for(const opt of [{gpc:true},{url:'https://preview.vercel.app/?q=private'},{url:'http://uksponsoredjobs.online/'}]){
    const x=setup({...opt,cookies:{'__Host-uk-ga-consent':'v1.allow.'+stamp()}});x.ga.setPreference(true);assert.equal(x.scripts.length,0);assert.equal(x.window.gtag,undefined);
  }
});
test('persisted consent resumes, withdrawing stops and leaves unrelated job data alone',()=>{
  const x=setup({cookies:{'__Host-uk-ga-consent':'v1.allow.'+stamp(),'__Host-uk-storage':'v1.analytics.'+stamp(),'_ga':'test','_ga_8WTKDDJ1CP':'test','bookmark':'test'}});
  assert.equal(x.scripts.length,1);x.ga.setPreference(false);
  assert.equal(x.window['ga-disable-G-8WTKDDJ1CP'],true);assert.equal(x.ga.preference(),'deny');
  assert.equal(x.jar.has('_ga'),false);assert.equal(x.jar.has('_ga_8WTKDDJ1CP'),false);assert.equal(x.jar.has('bookmark'),true);assert.equal(x.jar.has('__Host-uk-storage'),true);
});
test('revocation in another tab is checked on focus and stops measurement',()=>{
  const x=setup({cookies:{'__Host-uk-ga-consent':'v1.allow.'+stamp()}});x.jar.set('__Host-uk-ga-consent','v1.deny.'+stamp());x.handlers.visibilitychange();
  assert.equal(x.window['ga-disable-G-8WTKDDJ1CP'],true);
});
test('unknown addresses are minimized and supported directory pages retained',()=>{
  for(const [p,expected] of [['/unknown?private=1','/'],['/vacancies/data-engineer?private=1','/vacancies/data-engineer'],['/?q=software','/']]){
    const x=setup({url:'https://uksponsoredjobs.online'+p});x.ga.setPreference(true);assert.equal(x.calls().find(a=>a[0]==='event')[2].page_location,'https://uksponsoredjobs.online'+expected);
  }
});
test('all public entry templates include local consent integration and home offers independent choices',()=>{
  const read=p=>fs.readFileSync(path.join(__dirname,'../'+p),'utf8');
  for(const p of ['index.html','lib/share-page.cjs','lib/seo.cjs'])assert.match(read(p),/src="\/analytics-consent.js"/);
  for(const id of ['privacy-essential','privacy-analytics','privacy-google-only','privacy-traffic','privacy-all']){assert.match(read('index.html'),new RegExp('id="'+id+'"'));assert.match(read('job-privacy.js'),new RegExp(id));}
  assert.match(read('api/share-job.js'),/script-src 'self' https:\/\/www.googletagmanager.com/);assert.match(read('analytics-privacy.html'),/Withdrawing consent/);
});

test('Vercel traffic remains off by default including historical Google and essential choices',()=>{
  for(const cookies of [{},{'__Host-uk-storage':'v1.essential.'+stamp(),'__Host-uk-ga-consent':'v1.deny.'+stamp()},{'__Host-uk-ga-consent':'v1.allow.'+stamp()}]){
    const x=setup({url:'https://uksponsoredjobs.online/',cookies});assert.equal(x.ga.trafficPreference(),null);assert.equal(x.scripts.some(s=>s.id==='sponsorpath-vercel-tag'),false);assert.equal(x.window.va,undefined);
  }
});
test('Vercel-only choice loads one same-origin script without Google analytics',()=>{
  const x=setup({url:'https://uksponsoredjobs.online/',referrer:'https://www.google.com/'});
  x.ga.setPreference(false);x.ga.setTrafficPreference(true);x.ga.setTrafficPreference(true);
  assert.equal(x.ga.trafficPreference(),'allow');assert.equal(x.ga.preference(),'deny');assert.equal(x.window.gtag,undefined);assert.equal(x.scripts.length,1);
  assert.equal(x.scripts[0].src,'/_vercel/insights/script.js');assert.equal(x.window.vaq.length,1);
  const hook=x.window.vaq[0][1];assert.equal(x.window.vaq[0][0],'beforeSend');
  assert.equal(hook({type:'pageview',url:'https://uksponsoredjobs.online/'}).url,'https://uksponsoredjobs.online/');
  assert.equal(hook({type:'event',url:'https://uksponsoredjobs.online/'}),null);
  assert.equal(hook({type:'pageview',url:'https://uksponsoredjobs.online/?q=private'}),null);
  assert.equal(hook({type:'pageview',url:'https://uksponsoredjobs.online/admin'}),null);
  assert.equal(hook({type:'pageview',url:'https://other.example/'}),null);
  x.ga.setTrafficPreference(false);assert.equal(hook({type:'pageview',url:'https://uksponsoredjobs.online/'}),null);
});
test('Vercel opt-out, expiration and GPC are checked for every event',()=>{
  const x=setup({url:'https://uksponsoredjobs.online/vacancies/data-analyst',referrer:'',cookies:{'__Host-uk-va-consent':'v1.allow.'+stamp()}});
  const hook=x.window.vaq[0][1],event={type:'pageview',url:'https://uksponsoredjobs.online/vacancies/data-analyst'};
  assert.equal(hook(event).url,event.url);
  x.jar.set('__Host-uk-va-consent','v1.deny.'+stamp());assert.equal(hook(event),null);
  x.jar.set('__Host-uk-va-consent','v1.allow.'+(stamp()-15552001));assert.equal(hook(event),null);
  x.jar.set('__Host-uk-va-consent','v1.allow.'+stamp());x.window.navigator.globalPrivacyControl=true;assert.equal(hook(event),null);
});
test('Vercel never loads for previews, GPC, non-HTTPS, or sensitive page addresses',()=>{
  for(const opts of [{url:'https://preview.vercel.app/'},{url:'https://uksponsoredjobs.online/',gpc:true},{url:'http://uksponsoredjobs.online/'},{url:'https://uksponsoredjobs.online/?q=private'},{url:'https://uksponsoredjobs.online/#private'},{url:'https://uksponsoredjobs.online/private'}]){
    const x=setup({...opts,cookies:{'__Host-uk-va-consent':'v1.allow.'+stamp()}});assert.equal(x.scripts.length,0);assert.equal(x.window.va,undefined);
  }
});
test('Vercel filters potentially identifying referral URLs',()=>{
  for(const referrer of ['https://www.google.com/search?q=private','https://example.org/private/path','https://uksponsoredjobs.online/?q=private']){
    const x=setup({url:'https://uksponsoredjobs.online/jobs/Abcd1234Efgh5678',referrer,cookies:{'__Host-uk-va-consent':'v1.allow.'+stamp()}});
    assert.equal(x.window.vaq[0][1]({type:'pageview',url:'https://uksponsoredjobs.online/jobs/Abcd1234Efgh5678'}),null);
  }
});
test('Google and Vercel can both run, but withdrawing Vercel leaves Google consent intact',()=>{
  const x=setup({url:'https://uksponsoredjobs.online/',referrer:''});x.ga.setPreference(true);x.ga.setTrafficPreference(true);
  assert.equal(x.scripts.length,2);x.ga.setTrafficPreference(false);
  assert.equal(x.ga.preference(),'allow');assert.equal(x.window['ga-disable-G-8WTKDDJ1CP'],false);
  assert.equal(x.window.vaq[0][1]({type:'pageview',url:'https://uksponsoredjobs.online/'}),null);
});
