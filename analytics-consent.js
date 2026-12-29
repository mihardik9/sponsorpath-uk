(() => {
  'use strict';
  const id = 'G-8WTKDDJ1CP';
  const name = '__Host-uk-ga-consent';
  const trafficName = '__Host-uk-va-consent';
  const maxAge = 15552000;
  const production = location.protocol === 'https:' && location.hostname === 'uksponsoredjobs.online';
  const denied = {analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'};
  let started = false, measured = false;
  function readChoice(key) {
    const found = document.cookie.split(';').map(s => s.trim()).find(s => s.startsWith(key+'='));
    const match = /^v1\.(allow|deny)\.(\d{10})$/.exec(found?.slice(key.length+1)||'');
    const age = match ? Date.now()/1000-Number(match[2]) : Infinity;
    return match && age >= 0 && age < maxAge ? match[1] : null;
  }
  const preference = () => readChoice(name);
  const trafficPreference = () => readChoice(trafficName);
  function safePath(path) {
    return /^\/jobs\/[A-Za-z0-9_-]{16}$/.test(path) || /^\/vacancies(?:\/(?:data-analyst|software-engineer|devops-engineer|data-engineer|business-analyst|data-scientist|cyber-security|mechanical-engineer|sap-consultant|servicenow|finance-risk-analyst|robotics-engineer)(?:\/(?:london|manchester|birmingham|bristol|leeds|edinburgh|glasgow|belfast|cardiff|reading|cambridge|oxford|newcastle|nottingham|sheffield|liverpool))?)?$/.test(path) || /^\/locations(?:\/(?:london|manchester|birmingham|bristol|leeds|edinburgh|glasgow|belfast|cardiff|reading|cambridge|oxford|newcastle|nottingham|sheffield|liverpool))?$/.test(path) || /^\/employers(?:\/[a-z0-9-]{1,64}-[a-f0-9]{10})?$/.test(path) || /^\/(?:insights|guides\/visa-sponsorship)$/.test(path) ? path : '/';
  }
  function referrer() {
    try {
      const source = new URL(document.referrer);
      if (!['http:','https:'].includes(source.protocol)) return '';
      return source.origin+(source.origin===location.origin?safePath(source.pathname):'/');
    } catch { return ''; }
  }
  function start() {
    if (!production || preference() !== 'allow' || measured || window.navigator?.globalPrivacyControl === true) return;
    window['ga-disable-'+id] = false;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function(){ window.dataLayer.push(arguments); };
    if (!started) {
      window.gtag('consent','default',denied);
      window.gtag('js',new Date());
      started = true;
    }
    window.gtag('consent','update',{...denied,analytics_storage:'granted'});
    const page = {page_location:location.origin+safePath(location.pathname),page_referrer:referrer(),page_title:document.title};
    window.gtag('set',page);
    window.gtag('set','ads_data_redaction',true);
    window.gtag('config',id,{...page,send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,cookie_flags:'SameSite=Lax;Secure',cookie_expires:maxAge,cookie_update:false});
    window.gtag('event','page_view',{...page,send_to:id});
    measured = true;
    if (!document.getElementById('sponsorpath-google-tag')) {
      const script=document.createElement('script');
      script.id='sponsorpath-google-tag';script.async=true;
      script.src='https://www.googletagmanager.com/gtag/js?id='+id;
      document.head.append(script);
    }
  }
  function stop() {
    if(!production)return;
    window['ga-disable-'+id]=true;
    measured=false;
    // Remove only this property's analytics cookies. Never touch bookmarks or job-view storage.
    for(const key of ['_ga','_ga_'+id.slice(2)]) {
      document.cookie=key+'=; Path=/; Secure; SameSite=Lax; Max-Age=0';
      document.cookie=key+'=; Path=/; Domain=uksponsoredjobs.online; Secure; SameSite=Lax; Max-Age=0';
    }
  }
  function setPreference(allow) {
    document.cookie=name+'=v1.'+(allow?'allow':'deny')+'.'+Math.floor(Date.now()/1000)+'; Path=/; Secure; SameSite=Lax; Max-Age='+maxAge;
    if(allow)start();else stop();
  }
  // Independent, cookie-free page-view measurement. Only a short-lived preference
  // cookie is ours; it is never a visitor identifier. No preview or GPC traffic.
  function trafficAllowed() {
    return production && trafficPreference()==='allow' && window.navigator?.globalPrivacyControl!==true;
  }
  function publicPage(path) {
    return path==='/' || safePath(path)===path;
  }
  function cleanTrafficEvent(event) {
    if(!trafficAllowed() || !event || event.type!=='pageview')return null;
    try {
      const u=new URL(event.url,location.origin);
      // Avoid leaking typed searches or URL parameters in browser referrers.
      if(u.origin!==location.origin || !publicPage(u.pathname) || u.search || u.hash || location.search || location.hash)return null;
      if(document.referrer){
        const ref=new URL(document.referrer);
        if(ref.search || ref.hash || (ref.origin===location.origin ? !publicPage(ref.pathname) : ref.pathname!=='/'))return null;
      }
      return {...event,url:u.origin+u.pathname};
    }catch{return null;}
  }
  function startTraffic() {
    if(!trafficAllowed() || !publicPage(location.pathname) || location.search || location.hash || document.getElementById('sponsorpath-vercel-tag'))return;
    window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments);};
    window.va('beforeSend',cleanTrafficEvent);
    const script=document.createElement('script');
    script.id='sponsorpath-vercel-tag';script.async=true;script.src='/_vercel/insights/script.js';
    script.referrerPolicy='no-referrer';
    document.head.append(script);
  }
  function setTrafficPreference(allow) {
    document.cookie=trafficName+'=v1.'+(allow?'allow':'deny')+'.'+Math.floor(Date.now()/1000)+'; Path=/; Secure; SameSite=Lax; Max-Age='+maxAge;
    if(allow)startTraffic();
    // Revocation is checked by beforeSend on every subsequent event, including other tabs.
  }
  window.sponsorpathAnalytics={preference,setPreference,trafficPreference,setTrafficPreference};
  if(preference()==='allow')start();
  startTraffic();
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden && production){
      startTraffic();
      if(preference()==='allow' && window.navigator?.globalPrivacyControl!==true)start();
      else if(started)stop();
    }
  });
  // The main portal has its own existing privacy panel. Reuse it rather than adding a second banner.
  if(document.getElementById('privacy-banner'))return;
  const footer=document.createElement('footer');
  footer.className='ga-privacy-footer';
  footer.innerHTML='<button type="button" class="ga-settings" aria-controls="ga-consent-panel" aria-expanded="false">Privacy choices</button> <a href="/analytics-privacy">Analytics privacy notice</a>';
  const panel=document.createElement('section');
  panel.id='ga-consent-panel';panel.className='ga-consent-panel';panel.hidden=true;
  panel.setAttribute('aria-label','Optional analytics');
  panel.innerHTML='<h2>Optional analytics</h2><p>Choose which statistics to allow. Neither is required to view jobs or apply. <a href="/analytics-privacy">Privacy notice</a>.</p><div class="ga-options"><label><input type="checkbox" data-ga-choice> Google Analytics (optional cookies)</label><label><input type="checkbox" data-va-choice> Vercel traffic statistics (no analytics cookies)</label></div><div class="ga-actions"><button type="button" data-ga-deny>Essential only</button><button type="button" data-ga-save>Save choices</button></div><p class="ga-current" role="status"></p>';
  document.body.append(footer,panel);
  const button=footer.querySelector('button');
  function show(value) {
    panel.hidden=!value;button.setAttribute('aria-expanded',String(value));
    panel.querySelector('[data-ga-choice]').checked=preference()==='allow';
    panel.querySelector('[data-va-choice]').checked=trafficPreference()==='allow';
    panel.querySelector('.ga-current').textContent='Google Analytics: '+(preference()||'not selected')+'. Vercel statistics: '+(trafficPreference()||'not selected')+'.';
  }
  function choose(google,traffic){setPreference(google);setTrafficPreference(traffic);show(false);button.focus();}
  button.addEventListener('click',()=>show(panel.hidden));
  panel.querySelector('[data-ga-save]').addEventListener('click',()=>choose(panel.querySelector('[data-ga-choice]').checked,panel.querySelector('[data-va-choice]').checked));
  panel.querySelector('[data-ga-deny]').addEventListener('click',()=>choose(false,false));
  panel.addEventListener('keydown',e=>{if(e.key==='Escape'){show(false);button.focus();}});
  if(!preference() || !trafficPreference())show(true);
})();