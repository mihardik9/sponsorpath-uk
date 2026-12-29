(function(factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else window.SponsorMatch=api;})(function(){
'use strict';
const toolTests={'C#':/\bc#/,'C++':/\bc\+\+/,'R':/\b(?:r programming|rstudio|r language)\b/,'.NET':/\.net\b/,'Spring Boot':/\bspring ?boot\b/,'Angular':/\bangular\b/,'Vue':/\bvue(?:js)?\b/,'Go':/\bgolang\b/,'Git':/\bgit\b/,'GitHub Actions':/\bgithub actions\b/,'GitLab':/\bgitlab\b/,'Linux':/\blinux\b/,'Bash':/\bbash\b/,'Ansible':/\bansible\b/,'Prometheus':/\bprometheus\b/,'Grafana':/\bgrafana\b/,'Helm':/\bhelm\b/,'Kafka':/\bkafka\b/,'Redshift':/\bredshift\b/,'BigQuery':/\bbigquery\b/,'Synapse':/\bsynapse\b/,'Data Factory':/\b(?:adf|azure data factory)\b/,'SSIS':/\bssis\b/,'SSRS':/\bssrs\b/,'Power Query':/\bpower query\b/,'Pandas':/\bpandas\b/,'Oracle':/\boracle (?:sql|database|db)\b/,'MongoDB':/\bmongodb\b/,'MySQL':/\bmysql\b/,'Scala':/\bscala\b/,'SAP':/\bsap\b/,'Salesforce':/\bsalesforce\b/,'Cypress':/\bcypress\b/,'Playwright':/\bplaywright\b/,'Jira':/\bjira\b/,'AWS Lambda':/\b(?:aws )?lambda\b/,'Power BI':/\bpower ?bi\b/,'Tableau':/\btableau\b/,'DAX':/\bdax\b/,'Looker':/\blooker\b/,'Excel':/\bexcel\b/,'Python':/\bpython\b/,'SQL':/\bsql\b/,'dbt':/\bdbt\b/,'Airflow':/\bairflow\b/,'Spark':/\b(?:py)?spark\b/,'Snowflake':/\bsnowflake\b/,'Databricks':/\bdatabricks\b/,'Azure':/\bazure\b/,'AWS':/\baws\b/,'GCP':/\b(gcp|google cloud)\b/,'Terraform':/\bterraform\b/,'Kubernetes':/\b(kubernetes|k8s)\b/,'Docker':/\bdocker\b/,'Jenkins':/\bjenkins\b/,'React':/\breact(?:js|\.js)?\b/,'Java':/\bjava\b/,'JavaScript':/\bjavascript\b/,'TypeScript':/\btypescript\b/,'Node.js':/\bnode\.?js\b/,'Django':/\bdjango\b/,'PostgreSQL':/\bpostgres(?:ql)?\b/,'PyTorch':/\bpytorch\b/,'TensorFlow':/\btensorflow\b/,'ServiceNow':/\bservicenow\b/,'Selenium':/\bselenium\b/};
function cvProfile(input,jobTitle){
 const norm=s=>String(s||'').toLowerCase().replace(/https?:\/\/\S+|\S+@\S+/g,' ').replace(/[–—-]/g,' ').replace(/\s+/g,' ').replace(/\b(?:no experience (?:with|in)|never used|unfamiliar with|no knowledge of)\b[^.;]{0,85}/g,' ');
 const text=norm(input).replace(/\b(?:built|developed|created|maintained|designed|implemented) (?:interactive |executive |monthly )?(?:reports? and dashboards?|reporting dashboard(?:s|ing)?)\b/g,'built dashboards').replace(/\b(?:business performance indicators|key metrics|operational metrics)\b/g,'business metrics').replace(/\b(?:data transformation workflows|ingestion workflows|batch processing pipelines)\b/g,'data pipelines').replace(/\b(?:automated releases|release automation|build pipelines)\b/g,'deployment pipelines').replace(/\b(?:provisioned cloud resources|iac)\b/g,'infrastructure as code').replace(/\b(?:http endpoints|web services|rest endpoints)\b/g,'rest apis').replace(/\bamazon web services\b/g,'aws').replace(/\bstructured query language\b/g,'sql').replace(/\bcontinuous integration and continuous delivery\b/g,'ci/cd'),title=jobTitle===undefined?text:norm(jobTitle);
 const take=(s,tests)=>Object.entries(tests).filter(([,r])=>r.test(s)).map(([k])=>k);
 const roles=take(title,{'Data analysis':/\b(data|bi|insights?|reporting|business intelligence|mi|performance|analytics|information|product|power bi|business data|data insights|business intelligence reporting) (analysts?|developers?)\b/, 'Data engineering':/\b(data|analytics|etl|big data|data platform|data warehouse) (engineer\w*|developer\w*)\b/,'DevOps':/\b(dev ?ops|sre|site reliability|platform engineer|cloud engineer|infrastructure engineer)/,'Software development':/\b(software|full stack|front ?end|back ?end|c#|\.net|spring boot|web|java|python|application|mobile|react|android|ios) (development )?(developer|engineer)/,'Business analysis':/\b(business|systems?|technical business) analyst/,'Machine learning':/\b(machine learning|ai engineer|ml engineer|data scien(tist|ce))/,'Security':/\b(soc analyst|cyber ?security|security engineer|information security)/,'IT support':/\b(it support|application support|desktop support|helpdesk|service desk)/,'Testing':/\b(qa engineer|test engineer|software tester|quality assurance)/,'Recruitment':/\b(recruiter|recruitment consultant|talent acquisition)/,'Finance':/\b(accountant|financial analyst|finance analyst|financial controller)/,'Marketing':/\b(marketing (manager|executive|specialist)|seo specialist)/});
 const tasks={'Visual reporting':/\b(?:data visuali[sz]ations?|visuali[sz](?:e|ed|ing) data|interactive reports?|visuali[sz]ations?|dashboard(?:s|ing)?)\b/,'Query development':/\b(?:sql quer\w+|stored procedures?|query optimi[sz]ation)\b/,'Stakeholder reporting':/\b(?:stakeholder reporting|present\w* insights|communicat\w* findings)\b/,'Streaming':/\b(?:stream processing|real time (?:pipelines|processing)|event streaming)\b/,'Code review':/\b(?:code reviews?|review\w* code)\b/,'Reliability':/\b(?:disaster recovery|high availability|fault toleran\w*)\b/,'KPI reporting':/\b(kpis?|business metrics|performance metrics|key performance indicators?|management reports?|performance report\w*|financial report\w*)\b/,'Data quality':/\b(data (quality|validation|cleansing|cleaning)|clean(?:ed|ing)? (?:raw )?data|validate[sd]? data)\b/,'Data analysis':/\b(data analysis|analy[sz](?:e|ed|ing) (?:complex |large |customer |sales |school |business |operational )?data(?:sets?)?|trend analysis|customer insights?)\b/,'Experiments':/\b(a\/b test\w*|hypothesis testing|experiments?)\b/,'Pipelines':/\b(etl|elt|extract transform (?:and )?load|data integration|data pipelines?|data ingestion|data orchestration)\b/,'Data modelling':/\b(data model\w*|dimensional model\w*|star schema|data warehous\w*)\b/,'API development':/\b(rest(?:ful)? (?:apis?|services?|endpoints?)|microservices?|api development|graphql apis?)\b/,'Web interfaces':/\b(user interfaces?|web applications?|front end components?|react components?)\b/,'Test automation':/\b(unit tests?|automated tests?|test automation|integration tests?)\b/,'Deployment':/\b(ci[ /]cd|build and release|deployment pipelines?|continuous integration|continuous delivery)\b/,'Infrastructure':/\b(infrastructure as code|cloud infrastructure|kubernetes clusters?|container orchestration)\b/,'Operations':/\b(incident response|production monitoring|observability|on call|root cause analysis)\b/,'Security operations':/\b(threat detection|threat hunting|security incidents?|security monitoring|vulnerability management)\b/,'Requirements':/\b(requirements gathering|business requirements|user stories|process maps?|process mapping|acceptance criteria)\b/,'ML models':/\b(predictive models?|machine learning models?|model training|model deployment|classification models?|neural networks?)\b/,'Service support':/\b(service requests?|support tickets?|application incidents?|technical support)\b/,'Recruiting':/\b(candidate sourcing|sourc\w* candidates|screen\w* candidates|interview scheduling)\b/,'Accounting':/\b(month end|reconciliations?|general ledger|financial statements?)\b/};
 const action=/\b(track\w*|visuali[sz]\w*|engineer(?:ed|ing)|build|built|building|design\w*|deliver\w*|maintain\w*|develop\w*|creat\w*|produc\w*|implement\w*|led|manage\w*|deploy\w*|automate\w*|automat\w+|optimi[sz]\w*|investigat\w*|support\w*|operat\w+|monitor\w*|wrote|trained|train|evaluat\w*|analy[sz]\w+|cleaned|resolved|performed|conducted|gathered|documented|tested|prepared|reduced|improved)\b/;
 const work=jobTitle===undefined?text.split(/[.;•]/).flatMap(s=>{const found=[];for(const m of s.matchAll(new RegExp(action,'g')))found.push(...take(s.slice(m.index,m.index+170),tasks));return found}):take(title+' '+text,tasks);
 const tools=take(title+' '+text,toolTests);
 return {roles,work:[...new Set(work)],tools,senior:/\b(senior|snr|sr|principal|lead engineer|head of|staff (?:platform |software |data )?engineer|director)\b/.test(title),junior:/\b(junior|graduate|entry level|trainee|intern)\b/.test(title)};
}

const intersects=(a,b)=>a.some(x=>b.includes(x));
const clean=s=>String(s||'').replace(/<[^>]{1,500}>/g,' ').replace(/&nbsp;/gi,' ').replace(/[–—]/g,'-');
const sentences=s=>s.split(/[\n;•]|[.!?]\s+/).map(x=>x.trim()).filter(Boolean);
const domains={Finance:/\b(banking|fintech|financial services|investment banking)\b/i,Health:/\b(nhs|clinical|healthcare)\b/i,Retail:/\b(retail|e.?commerce)\b/i,Insurance:/\binsurance\b/i,Telecom:/\btelecom\w*/i};
const credentials={Degree:/\b(degree|bachelor\w*|bsc|beng|ba honours|msc|master'?s|phd)\b/i,Masters:/\b(master'?s|msc|phd)\b/i,PhD:/\bph\.?d\b/i,ITIL:/\bitil\b/i,'PL-300':/\bpl-?300\b/i,ISTQB:/\bistqb\b/i,PMP:/\bpmp\b/i,'AWS certification':/\baws certif/i};
const tags=(s,map)=>Object.keys(map).filter(k=>map[k].test(s));
// Month intervals are half-open so simultaneous projects cannot double-count time.
const dateRange=/\b(?:([a-z]{3,9})\s+)?((?:19|20)\d{2})\s*(?:-|to)\s*(?:(?:([a-z]{3,9})\s+)?((?:19|20)\d{2})|(present|current|now))\b/gi;
const month=s=>s?['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'].indexOf(s.slice(0,3).toLowerCase()):-1;
const yearsPattern=/\b(\d{1,2})(?:\s*(?:-|to)\s*\d+)?\+?\s*(?:years?|yrs?)\b/ig;
function candidate(raw,now=new Date()){
 const text=clean(raw).slice(0,150000),cv=cvProfile(text);
 cv.lead=/\b(?:principal|staff|lead|head of|director|architect)\s+(?:of |[\w-]+ ){0,3}(?:engineer|developer|analyst|architect|engineering)\b/i.test(text);
 cv.domains=tags(text,domains);cv.credentials=tags(text,credentials);
 cv.proven=new Set();cv.ranges=[];cv.stated=[];
 const today=now.getFullYear()*12+now.getMonth()+1;
 for(const line of sentences(text)){
   if(/\b(?:built|developed|created|delivered|implemented|designed|deployed|automated|analysed|analyzed|maintained|wrote|used|managed|optimised|optimized|tested|migrated|produced)\b/i.test(line)){
     for(const tool of cvProfile(line,'').tools)cv.proven.add(tool);
   }
 }
 for(const m of text.matchAll(dateRange)){
   const start=+m[2]*12+Math.max(0,month(m[1])),end=m[5]?today:Math.min(today,+m[4]*12+month(m[3])+1);
   const before=text.slice(Math.max(0,m.index-120),m.index).trim().split(/[;•\n]/).pop();
   const after=text.slice(m.index+m[0].length,m.index+m[0].length+100).split(/[.;•]/)[0];
   const roles=cvProfile(before,before).roles;
   const linked=roles.length?roles:cvProfile(after,after).roles;
   if(linked.length&&end>start&&end-start<720)cv.ranges.push({roles:linked,start,end});
 }
 for(const line of sentences(text)){
   for(const m of line.matchAll(yearsPattern)){
     if(!/experience|worked|working|as (?:an? )?|spent/i.test(line)||/\bage\b|years? old|residen|visa|study|degree/i.test(line))continue;
     const roles=cvProfile(line,line).roles;
     if(roles.length||cv.roles.length===1)cv.stated.push({roles:roles.length?roles:cv.roles,years:+m[1]});
   }
 }
 return cv;
}
function experience(cv,roles){
 const periods=cv.ranges.filter(r=>intersects(roles,r.roles)).sort((a,b)=>a.start-b.start);
 let last=0,months=0;
 for(const p of periods){months+=Math.max(0,p.end-Math.max(last,p.start));last=Math.max(last,p.end)}
 if(months)return Math.floor(months/12*10)/10;
 const stated=cv.stated.filter(r=>intersects(roles,r.roles));
 return stated.length?Math.max(...stated.map(x=>x.years)):null;
}
const optional=/\b(?:preferred|desirable|bonus|nice.to.have|advantageous|optional|a plus|ideally)\b/i;
const mandatory=/\b(?:required|must|essential|mandatory|minimum|need to have|you will need|at least)\b/i;
function vacancy(job){
 const text=clean(job.description).slice(0,24000),title=job.title||'',p=cvProfile(text,title);
 p.domains=tags(text,domains);p.credentials=tags(sentences(text).filter(x=>!optional.test(x)&&!/equivalent (?:practical )?experience|degree and\/or experience|no degree required/i.test(x)).join(' '),credentials);
 p.must=[];p.extra=[];p.core=[];p.min=null;
 // A technology called out in the title is stronger evidence than a passing mention.
 const headline=cvProfile('',title).tools;
 if(headline.length){
   if(headline.length>1&&/\bor\b|\//i.test(title))p.must.push(headline.join(' / '));
   else p.must.push(...headline);
 }
 p.lead=/\b(?:principal|staff|director|head of|lead|vice president|vp|architect)\b/i.test(title);
 p.senior=p.senior||p.lead||job.level==='Senior title';
 p.short=text.trim().length<50;
 if(/\b(?:graduate|apprentice|entry.level|trainee)\b/i.test(title))p.junior=true;
 let mode='';
 for(const line of sentences(text.replace(/,\s*(?=(?:but |and )?(?:ideally|preferred|desirable|nice to have)\b)/ig,';'))){
   const opt=optional.test(line),req=mandatory.test(line);
   if(line.length<48&&/^(?:essential|mandatory|required|preferred|desirable|nice.to.have|requirements|responsibilities|benefits|qualifications)(?: skills| requirements| qualifications| experience)?[: ]*$/i.test(line)){
     mode=opt?'extra':req?'must':'';continue;
   }
   const bucket=opt?'extra':req?'must':mode||'core';
   if(bucket!=='extra'&&!/residen|clearance|history in the uk|leave to remain|years? old|annual leave|company has|established/i.test(line)){
     for(const m of line.matchAll(yearsPattern)){
       if(/experience|at least|minimum|years?\s+(?:of\s+)?(?:in|as|working|using)|required/i.test(line)&&+m[1]<50)p.min=Math.max(p.min||0,+m[1]);
     }
   }
   if(!p.tools.length||/\b(?:not required|no experience (?:of|with)|not essential)\b/i.test(line))continue;
   const normalized=line.toLowerCase().replace(/[–—-]/g,' ').replace(/amazon web services/g,'aws').replace(/structured query language/g,'sql');
   const tools=p.tools.filter(t=>toolTests[t].test(normalized));
   if(tools.length===2&&/\bor\b/i.test(line))p[bucket].push(tools.join(' / '));
   else p[bucket].push(...tools);
 }
 if(p.min===null&&job.minimum>0&&!optional.test(text)&&!/residen|clearance/i.test(text))p.min=Number(job.minimum);
 for(const k of ['must','core','extra'])p[k]=[...new Set(p[k])];
 p.core=p.core.filter(t=>!p.must.includes(t)&&!p.extra.includes(t));
 p.extra=p.extra.filter(t=>!p.must.includes(t));
 return p;
}

function compare(cv,p){
 // Use only observed categories in the denominator. Apply evidence ceilings afterwards.
 const same=intersects(cv.roles,p.roles),different=cv.roles.length&&p.roles.length&&!same;
 const work=p.work.filter(x=>cv.work.includes(x)),years=experience(cv,p.roles);
 const value=t=>Math.max(...t.split(' / ').map(x=>cv.proven.has(x)?1:cv.tools.includes(x) ? 0.65 : 0));
 const tools=[...p.must,...p.core],missing=p.must.filter(t=>!value(t));
 const fits=years!==null&&p.min!==null?years>=p.min:null;
 const shortfall=fits===false?p.min-years:0;
 const leadershipGap=p.lead&&!cv.lead;
 const level=leadershipGap||(p.senior&&!cv.senior&&(years===null||years<5));
 const reason=[],checks=[];
 if(p.short)checks.push('Short advert');
 if(same)reason.push('Role: '+p.roles.find(r=>cv.roles.includes(r)));
 let total=0,weight=0;
 function add(w,v){total+=w*v;weight+=w}
 if(p.roles.length)add(10,same?1:0);
 if(p.work.length)add(30,work.length/p.work.length);
 if(tools.length)add(25,tools.reduce((sum,t)=>sum+value(t),0)/tools.length);
 if(p.extra.length)add(5,p.extra.reduce((sum,t)=>sum+value(t),0)/p.extra.length);
 if(fits!==null)add(20,fits?1:years/p.min);
 if(p.domains.length)add(5,intersects(cv.domains,p.domains)?1:0);
 if(p.credentials.length)add(5,p.credentials.filter(x=>cv.credentials.includes(x)).length/p.credentials.length);
 if(work.length)reason.push(work.slice(0,3).join(', '));
 const demonstrated=tools.filter(t=>value(t)===1);
 if(demonstrated.length)reason.push('Used '+demonstrated.slice(0,3).join(', '));
 if(missing.length)checks.push('Required, not found in CV: '+missing.slice(0,4).join(', '));
 if(p.min!==null)(fits?reason:checks).push((years===null?'Experience unclear':years+(years===1?' yr relevant':' yrs relevant'))+' / '+p.min+' requested');
 if(level)checks.push(leadershipGap?'Leadership level not demonstrated':'Check seniority');
 if(different)checks.push('Different role family');
 if(!same&&!different)checks.push('Role alignment unclear');
 if(!work.length&&p.work.length)checks.push('Duties not demonstrated');
 const unconfirmed=p.core.filter(t=>!value(t));
 if(unconfirmed.length)checks.push('Check '+unconfirmed.slice(0,3).join(', '));
 const qual=p.credentials.filter(x=>!cv.credentials.includes(x));
 if(qual.length)checks.push('Check qualifications: '+qual.join(', '));
 if(p.work.length>work.length)checks.push('Not evidenced: '+p.work.filter(x=>!work.includes(x)).slice(0,2).join(', '));
 const nice=p.extra.filter(x=>!value(x));
 if(nice.length)checks.push('Preferred: '+nice.slice(0,3).join(', '));
 let score=Math.round(100*total/(weight||1));
 // One widely shared duty does not establish an occupational match.
 if(different)score=Math.min(score,work.length>=2&&demonstrated.length?49:24);
 if(!p.roles.length||!cv.roles.length){
   score=Math.min(score,work.length>=2&&demonstrated.length?64:work.length>=2||work.length&&demonstrated.length?39:19);
 }
 if(same&&p.work.length===1&&!tools.length&&fits===null)score=Math.min(score,64);
 if(same&&!work.length&&demonstrated.length===1&&!p.work.length&&fits===null)score=Math.min(score,54);
 if(missing.length)score=Math.min(score,missing.length>1?39:54);
 if(shortfall>0)score=Math.min(score,shortfall>=3?29:shortfall>=2?49:69);
 if(level)score=Math.min(score,leadershipGap?39:54);
 // Do not present a perfect fit based on a partial advert or a single shared task.
 if(p.min===null&&p.work.length<2)score=Math.min(score,demonstrated.length?79:69);
 if(p.min===null||!p.must.length)score=Math.min(score,89);
 if(p.senior&&years!==null&&years<2)score=Math.min(score,39);
 if(!work.length&&!demonstrated.length&&!same)score=Math.min(score,24);
 if(!work.length)score=Math.min(score,demonstrated.length?64:39);
 if(!tools.length&&work.length===1&&fits===null)score=Math.min(score,49);
 if(tools.length&&!tools.some(value)&&fits===null)score=Math.min(score,49);
 if(!same||!p.work.length||p.short||qual.length||p.min&&years===null)score=Math.min(score,79);
 if((!cv.work.length&&!cv.roles.length)||(!p.work.length&&!tools.length)||!weight||(p.short&&!p.work.length))score=null;
 const label=score===null?'Insufficient evidence':score+'% · '+(score>=85?'Excellent fit':score>=70?'Strong fit':score>=55?'Potential fit':score>=40?'Stretch':'Low fit');
 const rank=score===null?(same&&!level&&!shortfall?35:0):score+Math.min(0.9,demonstrated.length*0.2+work.length*0.05);
 return {score,rank,label,detail:[...checks,...reason].join(' · '),fits,essentials:p.must.length>0&&!missing.length};
}
return {candidate,vacancy,compare,experience};
});
