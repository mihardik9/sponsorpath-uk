const {test}=require('node:test');
const assert=require('node:assert/strict');
const m=require('../cv-match.js');
const analyst='Data Analyst, 1 year experience. Built Power BI dashboards. Produced KPI reports. SQL and Excel.';
const fit=(description,title='Data Analyst',cv=analyst,extra={})=>m.compare(m.candidate(cv),m.vacancy({title,description,...extra}));
const suitable='1 year experience. Power BI, Excel and SQL required. Create monthly visualisations and track business metrics.';
test('the original senior false positive loses to equivalent responsibilities',()=>{
 const good=fit(suitable),bad=fit('7 years required. Built dashboards and KPI reports. Must have Tableau and Snowflake.','Senior Data Analyst');
 assert(good.score>=85);assert(bad.score<40);assert.match(bad.detail,/Tableau, Snowflake/);assert.equal(good.essentials,true);assert.equal(bad.fits,false);
});
test('overlapping dates count once and unrelated employment is excluded',()=>{
 const cv=m.candidate('Software Engineer Jan 2015 - Dec 2020\nData Analyst Jan 2021 - Dec 2022\nData Analyst Jul 2022 - Dec 2023');
 assert.equal(m.experience(cv,['Data analysis']),3);assert.equal(m.experience(cv,['Software development']),6);
});
test('unknown experience, location and bare tool lists cannot manufacture a strong match',()=>{
 assert.equal(fit(suitable,'Data Analyst','London, Power BI Excel SQL').score,null);
 assert.equal(fit('Apply today').score,null);
 assert.equal(fit(suitable,'Data Analyst','Data Analyst. Built Power BI dashboards.').fits,null);
});
test('mandatory and optional requirements differ, alternative tools are accepted',()=>{
 const d='Produce dashboards and report business metrics. ';
 assert(fit(d+'Tableau required.').score<fit(d+'Tableau preferred.').score);
 assert(fit(d+'Must use Power BI or Tableau.').essentials);
 assert.equal(fit(d+'No experience with Tableau required.').essentials,false);
});
test('sponsorship stays separate from technical fit',()=>{
 assert.equal(fit(suitable).score,fit(suitable+' Visa sponsorship is not available.').score);
});
test('DevOps, software and data engineering use role-specific work',()=>{
 for(const [role,duty,tool] of [['DevOps Engineer','CI/CD and infrastructure as code','Terraform'],['Software Engineer','REST services and unit tests','Java'],['Data Engineer','ETL pipelines and dimensional models','Spark']]){
  const d='Build '+duty+'. Must have '+tool+'.';
  assert(fit(d,role,role+'. Built '+duty+' using '+tool+'.').score>fit(d,role).score);
 }
});
test('explicitly negative tools do not count and residency is not work experience',()=>{
 assert(!m.candidate('Data Analyst. Never used Tableau.').tools.includes('Tableau'));
 assert.equal(m.vacancy({description:'Minimum 5 years UK residency required.',minimum:5}).min,null);
});
test('skills demonstrated in projects outweigh lists',()=>{
 const d='Build interactive dashboards. Must have Power BI in this role.';
 assert(fit(d).score>fit(d,'Data Analyst','Data Analyst. Built dashboards. Skills: Power BI.').score);
});
test('generic reporting duties cannot promote unrelated preview jobs',()=>{
 for(const role of ['Buyer - Topshop','Sales Development Representative','Vice President, Controller']){
   const bad=fit('Monitor KPI performance and deliver monthly KPI reporting for management.',role);
   assert(bad.score<25);
   assert(bad.rank<fit('See original advert').rank);
 }
 assert(fit('Build dashboards and publish performance metrics.','Project Controls Analytics Consultant').score<40);
});
test('dashboarding and alternative qualifications from real vacancy wording',()=>{
 const match=fit('1-2 years of experience in a data analyst role. Degree and/or experience in data analytics. Basic knowledge of dashboarding in Power BI.');
 assert(match.score>=85);
 assert(!match.detail.includes('Check qualifications'));
});

test('senior and principal openings do not outrank equivalent regular roles for three years of experience',()=>{
 const profile='Software Engineer, 3 years experience. Developed web applications using React. Wrote unit tests.';
 const text='Develop web applications and unit tests. React required.';
 const score=title=>fit(text,title,profile).score;
 assert(score('Principal Frontend Developer - React')<=39);
 assert(score('Senior Frontend Developer - React')<=54);
 assert(score('Frontend Developer - React')>score('Senior Frontend Developer - React'));
 assert(score('Frontend Developer - React')<100);
});

test('a technical title requires evidence of that stack, with alternatives supported',()=>{
 const profile='Software Engineer, 3 years experience. Developed REST APIs and web applications using Java and React. Wrote unit tests.';
 const text='Develop REST APIs and web applications. Write unit tests. 3 years required.';
 const python=fit(text,'Python Software Developer - Algos',profile);
 assert(python.score<55);assert.match(python.detail,/Required, not found in CV: Python/);
 assert(fit(text,'Frontend Developer - Angular / React',profile).essentials);
});