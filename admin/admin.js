'use strict';
const $=id=>document.getElementById(id);
const views={
  jobs:'Jobs',
  sources:'Sources & refreshes',
  views:'Job views',
  history:'Change history'
};

function node(tag,text,cls){
  const el=document.createElement(tag);
  if(text!=null)el.textContent=text;
  if(cls)el.className=cls;
  return el;
}

function say(id,text,error=false){
  const el=$(id);
  el.textContent=text;
  el.classList.toggle('error',error);
}

async function json(url,body){
  const response=await fetch(url,{
    cache:'no-store',
    ...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
  });
  if(response.status===204)return {};
  const data=await response.json();
  if(!response.ok)throw Error(data.error||'Request unavailable.');
  return data;
}

const admin=(action,params={})=>json('/api/admin?'+new URLSearchParams({action,...params}));
const dateText=iso=>iso&&Number.isFinite(Date.parse(iso))
  ?new Date(iso).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:iso.includes('T')?'short':undefined,timeZone:'Europe/London'}):'Unknown';
const pretty=value=>String(value??'').replace(/^./,letter=>letter.toUpperCase());
const button=(label,callback,cls)=>{const el=node('button',label,cls);el.type='button';el.onclick=callback;return el};
const count=value=>Number(value||0).toLocaleString('en-GB');
const flags=new URLSearchParams(location.hash.slice(1));
const setupCode=flags.get('setup');
if(setupCode)history.replaceState(null,'',location.pathname);

let activeView='jobs',page=1,query='',statusFilter='',renderSeq=0;

function openDashboard(identity){
  $('account-name').textContent=identity.email;
  $('account').hidden=false;
  $('sign-in').hidden=true;
  $('dashboard').hidden=false;
  switchView('jobs');
}
async function initialise(){
  if(setupCode){
    $('auth-note').textContent='Create a passkey with your device to finish setting up your admin account.';
    $('sign-in-button').textContent='Create passkey';
  }
  try{
    const status=await json('/api/auth');
    if(status.signedIn){openDashboard(status);return}
    $('sign-in-button').disabled=false;
  }catch(error){say('auth-status',error.message,true)}
}

$('sign-in-button').onclick=async()=>{
  const btn=$('sign-in-button');
  btn.disabled=true;say('auth-status','Waiting for your device…');
  try{
    const wa=window.SimpleWebAuthnBrowser;
    if(!wa?.browserSupportsWebAuthn())throw Error('Open this site in a current browser that supports passkeys.');
    const auth=setupCode?{
      action:'setup-verify',code:setupCode,
      credential:await wa.startRegistration({optionsJSON:await json('/api/auth',{action:'setup-options',code:setupCode})})
    }:{
      action:'sign-in-verify',
      credential:await wa.startAuthentication({optionsJSON:await json('/api/auth',{action:'sign-in-options'})})
    };
    openDashboard(await json('/api/auth',auth));
  }catch(error){say('auth-status',error.message,true)}
  finally{btn.disabled=false}
};
$('sign-out').onclick=async()=>{
  try{await json('/api/auth',{action:'logout'});location.replace('/')}
  catch(error){say('section-status',error.message,true)}
};
for(const tab of document.querySelectorAll('[data-view]'))tab.onclick=()=>switchView(tab.dataset.view);
$('close-role').onclick=()=>$('role-dialog').close();

function switchView(view){
  activeView=view;
  for(const tab of document.querySelectorAll('[data-view]')){
    if(tab.dataset.view===view)tab.setAttribute('aria-current','page');
    else tab.removeAttribute('aria-current');
  }
  $('heading').textContent=views[view];
  $('action').replaceChildren();
  $('content').replaceChildren();
  say('section-status','Loading…');
  return renderView(view);
}

function table(columns,rows){
  const wrap=node('div',null,'table-wrap'), t=node('table'), top=node('tr');
  for(const col of columns)top.append(node('th',col));
  const head=node('thead');head.append(top);t.append(head);
  const body=node('tbody');
  for(const cells of rows){
    const row=node('tr');
    for(const cell of cells){
      const td=node('td');
      if(cell instanceof Node)td.append(cell);else td.textContent=cell;
      row.append(td);
    }
    body.append(row);
  }
  t.append(body);wrap.append(t);return wrap;
}

function statusLabel(value){
  return node('span',pretty(value),'badge '+value);
}

function jobTable(data){
  const jobs=data.jobs.map(job=>{
    const title=node('div');
    title.append(button(job.title,()=>showJob(job,data.readOnly),'title'),node('small',job.employer+' · '+(job.location||'Location unknown')));
    return [title,job.platform||'Unknown',statusLabel(job.status),dateText(job.closing)];
  });
  const form=node('form',null,'filters');
  const label=node('label','Search jobs');
  const input=node('input');input.type='search';input.placeholder='Title, employer or location';input.value=query;
  label.append(input);
  const state=node('label','Status'),select=node('select');
  for(const [key,text] of [['','All vacancies'],['active','Active'],['hidden','Hidden'],['closed','Closed']]){
    select.add(new Option(text,key,false,key===statusFilter));
  }
  state.append(select);
  const submit=node('button','Search');submit.type='submit';
  form.append(label,state,submit);
  form.onsubmit=event=>{event.preventDefault();query=input.value.trim();statusFilter=select.value;page=1;renderView('jobs')};
  const nav=node('div',null,'pagination');
  const prev=button('Previous',()=>{page=data.page-1;renderView('jobs')});
  const next=button('Next',()=>{page=data.page+1;renderView('jobs')});
  prev.disabled=data.page<=1;next.disabled=data.page>=data.pages;
  nav.append(prev,node('span',data.page+' / '+data.pages),next);
  $('content').replaceChildren(form,jobs.length?table(['Vacancy','Source','Status','Closes'],jobs):node('p','No vacancies match this view.','note'),nav);
  say('section-status',count(data.total)+' vacancies'+(data.readOnly?' · Read-only connection':''));
}

const evidenceLabels={stated:'Sponsorship stated',considered:'Sponsorship considered',silent:'Sponsorship unspecified',no:'No sponsorship offered',check:'Check restrictions'};
function showJob(job,readOnly){
  $('role-title').textContent=job.title;
  const content=$('role-data');content.replaceChildren();
  const list=node('dl');
  for(const [label,value] of [
    ['Employer',job.employer],['Location',job.location],['Recruitment source',job.platform],
    ['Posted',dateText(job.posted)],['Closes',dateText(job.closing)],['Listing status',pretty(job.status)],
    ['Sponsor register',job.sponsor||'No confirmed match shown'],['Vacancy wording',evidenceLabels[job.evidence]||'Check original advert']
  ])list.append(node('dt',label),node('dd',value||'Unknown'));
  content.append(list);
  if(job.excerpt)content.append(node('p',job.excerpt,'note'));
  if(job.applyUrl){
    const a=node('a','Open original advert ↗');
    a.href=job.applyUrl;a.target='_blank';a.rel='noopener noreferrer';content.append(a);
  }
  if(job.viewToken){
    const countLine=node('p','Checking consenting browser views…','note');
    content.append(countLine);
    admin('job-view',{token:job.viewToken}).then(data=>{
      countLine.textContent=Number.isSafeInteger(data.views)?count(data.views)+' consenting browser views':'View count unavailable.';
    }).catch(()=>{countLine.textContent='View count unavailable.'});
  }
  if(readOnly){
    content.append(node('p','Live editing requires the data bridge.','note'));
    say('role-status','');$('role-dialog').showModal();return;
  }
  const reason=node('input');
  reason.maxLength=240;reason.placeholder='Optional reason for this change';reason.setAttribute('aria-label','Reason for change');
  const actions=node('div',null,'job-actions');
  actions.append(reason);
  for(const [status,label] of [['hidden','Hide listing'],['closed','Mark closed'],['active','Restore listing']]){
    if(job.status===status)continue;
    actions.append(button(label,async()=>{
      for(const b of actions.querySelectorAll('button'))b.disabled=true;
      try{
        await json('/api/admin',{action:'moderate',id:job.id,status,reason:reason.value});
        $('role-dialog').close();await renderView('jobs');
        say('section-status','Listing '+(status==='active'?'restored':status)+'. The public feed updates when its cache refreshes.');
      }catch(error){
        say('role-status',error.message,true);
        for(const b of actions.querySelectorAll('button'))b.disabled=false;
      }
    }));
  }
  content.append(actions);say('role-status','');$('role-dialog').showModal();
}

function sources(data){
  const metrics=node('div',null,'metrics');
  for(const [title,value] of [['Active jobs',count(data.active)],['Saved discoveries',count(data.archive)],['Moderated',count(data.moderated)]]){
    const el=node('div',null,'metric');el.append(node('span',title),node('strong',value));metrics.append(el);
  }
  const feeds=data.feeds.map(([name,platform,jobs,error])=>[name,platform,count(jobs),error||'Responding']);
  $('content').replaceChildren(metrics,
    node('p','Last collected '+dateText(data.checkedAt)+'. '+count(data.healthySourceCount)+' of '+count(data.sourceCount)+' primary sources responded.','note'),
    feeds.length?table(['Employer / feed','Platform','Vacancies','Latest check'],feeds):node('p','No feed diagnostics available yet.','note'));
  if(data.readOnly){say('section-status','Showing the latest public feed. Manual refresh requires the data bridge.');return}
  const refresh=button('Refresh employer feeds',async()=>{
    refresh.disabled=true;
    try{const result=await json('/api/admin',{action:'refresh'});say('section-status',result.message)}
    catch(error){say('section-status',error.message,true)}
    finally{refresh.disabled=false}
  },'primary');
  $('action').replaceChildren(refresh);
}

async function renderView(view,cursor=''){
  const seq=++renderSeq;
  try{
    const data=await admin(view,view==='jobs'?{q:query,status:statusFilter,page}:view==='views'?{cursor}:{});
    if(seq!==renderSeq)return;
    say('section-status','');
    if(view==='jobs')jobTable(data);
    if(view==='sources')sources(data);
    if(view==='history'){
      const changes=data.events.map(e=>[dateText(e.at),e.job.title,e.actor,pretty(e.from)+' → '+pretty(e.to),e.reason||'']);
      $('content').replaceChildren(data.readOnly?node('p','Change history is available when the live editing bridge is enabled.','note'):changes.length?table(['Time','Vacancy','Admin','Change','Reason'],changes):node('p','No moderation changes yet.','note'));
    }
    if(view==='views'){
      const rows=data.rows.map(({job,views:total})=>[job.title,job.employer||'—',count(total)]);
      $('content').replaceChildren(node('p','Views count consenting browsers that open a vacancy. Reopens in the same browser are grouped.','note'),
        rows.length?table(['Vacancy','Employer','Views'],rows):node('p',data.readOnly?'Open a vacancy under Jobs to see its current view count. The combined view report requires the data bridge.':'No consented views recorded yet.','note'));
      if(data.unavailable)say('section-status',count(data.unavailable)+' view totals were unavailable.',true);
      if(data.cursor)$('content').append(button('Next view totals',()=>renderView('views',data.cursor)));
      if(cursor)$('content').append(button('Back to first page',()=>renderView('views')));
    }
  }catch(error){if(seq===renderSeq)say('section-status',error.message,true)}
}

initialise();
