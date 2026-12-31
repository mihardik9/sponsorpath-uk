const { applySnapshotLicences, hiringEmployer, legalName, licenceFor, registerIndex } = require('../lib/employer-licence.cjs');

const amazonLicences = require('../lib/amazon-licences.cjs');
const extraEmployers = require('../lib/extra-uk-employers.cjs');

const REGISTER_PAGE = "https://www.gov.uk/government/publications/register-of-licensed-sponsors-workers";
const ALLOWED_HOSTS = new Set(["job-boards.greenhouse.io", "boards.greenhouse.io", "jobs.ashbyhq.com", "jobs.lever.co"]);

// These are public job boards operated by the employers themselves. Add a board only
// after checking its official careers page. Registry matches are optional.

// Jobright is used only to identify employers and leads. Never publish an aggregator URL.
const reviewedBoards=[
 ['ashby','freetrade','Freetrade','finance','Freetrade Limited',/junior ios engineer/i],
 ['ashby','corgi','Corgi','finance','',/full[ -]stack (software )?engineer/i],
 ['lever','nominal','Nominal','tech','',/graduate software engineer/i],
 ['lever','prima','Prima','finance','',/quantitative analyst/i],
 ['smart','RadiusLimited','Radius','tech','',/graduate c# developer/i]
].map(([kind,board,employer,sector,legal,initial])=>({kind,board,employer,sector,initial:kind==='lever'?undefined:initial,agency:false,legalNames:legal?[legal,legal.replace('Limited','Ltd')]:[],eu:board==='prima',careerUrl:'https://'+(kind==='ashby'?'jobs.ashbyhq.com':kind==='smart'?'careers.smartrecruiters.com':board==='prima'?'jobs.eu.lever.co':'jobs.lever.co')+'/'+board}));
// December 2026 manual review. Only return these advert IDs while listed on the employer feed.
const selectedBoards=[
  ["greenhouse","t2earlycareers","Take-Two Interactive","media",["8494557","8494555","8494547","8494545","8494551","8494541","8494543","8494553","8494549"]],
  ["ashby","immersivelabs","Immersive Labs","tech",["0f0748dc-78b0-4499-9797-3676570d9d5a"]],
  ["greenhouse","deliveroo","Deliveroo","tech",["8202627"]],
  ["greenhouse","fosphamarketing","Fospha","tech",["8207846"]],
  ["lever","mytos","Mytos","engineering",["bbb558c0-d769-4b5f-a3a7-025642c2626d","9cf46861-0c6b-44d7-b089-820aff6a8819"]],
  ["ashby","isembard","Isembard","engineering",["64ea098a-84fa-470f-9e3a-2514d8bf2dc5"]],
  ["ashby","edited","EDITED","tech",["0c669cd9-57fb-4021-bb86-628b04ab4da7"]],
  ["greenhouse","wheely","Wheely","travel",["7655292003"]],
  ["ashby","marshmallow","Marshmallow","finance",["99c302d4-2772-4e23-bc03-55bfea905f66"]],
  ["greenhouse","liberis","Liberis","finance",["8349067","8382530","8378630","8419260","8331071","8419272","8349025"]],
  ["ashby","xero","Xero","tech",["44e21041-d052-4543-b924-c27eef4cc9ec"]]
].map(([kind,board,employer,sector,ids])=>({
  kind,board,employer,sector,ids:new Set(ids),agency:false,legalNames:[employer],
  careerUrl:'https://'+({ashby:'jobs.ashbyhq.com',greenhouse:'job-boards.greenhouse.io',lever:'jobs.lever.co'})[kind]+'/'+board
}));
const reviewedPages=[
 ["LAING O'ROURKE SERVICES LIMITED","engineering","GOV.UK Apprenticeships","2027 Data Analyst Apprentice (Level 4)","Kent, UK","https://www.findapprenticeship.service.gov.uk/apprenticeship/VAC2000069273","2026-12-18","2027-01-10T23:59:00","Level 4 training in reporting, Power BI and automation for business teams.","Competitive","2027 Data Analyst Apprentice (Level 4)"],
 ["NAVIGATOR INSIGHT LIMITED","consulting","GOV.UK Apprenticeships","Data Analyst Apprentice (Navigator Insight Ltd)","York, UK","https://www.findapprenticeship.service.gov.uk/apprenticeship/VAC2000069035","2026-12-17","2026-12-31T23:59:00","Work with business data to produce analysis and insights at Navigator Insight in York.","£22,000 a year","Data Analyst Apprentice (Navigator Insight Ltd)"],
 ["THE BATH AND WELLS DIOCESAN ACADEMIES TRUST","education","GOV.UK Apprenticeships","Data Analyst Apprenticeship","Bath, UK","https://www.findapprenticeship.service.gov.uk/apprenticeship/VAC2000066694","2026-12-02","2027-01-02T23:59:00","Analyse school data and support reporting across the Bath and Wells academy trust.","£20,000 a year","Data Analyst Apprenticeship"],
 ["Cogent Ssc Limited","tech","GOV.UK Apprenticeships","Marketing & Data Analyst Apprentice (ABM) - Refeyn","Oxford, UK","https://www.findapprenticeship.service.gov.uk/apprenticeship/VAC2000068190","2026-12-11","2027-01-15T23:59:00","Support Refeyn’s marketing team with account-based marketing and data analysis.","£22,000 a year","Marketing & Data Analyst Apprentice (ABM) - Refeyn"],
 ["Arcadis","engineering","GOV.UK Apprenticeships","Apprentice Mechanical Building Services Engineer","Manchester, UK","https://www.findapprenticeship.service.gov.uk/apprenticeship/VAC2000064874","2026-11-18","2027-01-15T23:59:00","Join the Manchester building services team to design mechanical systems for buildings.","£24,800 a year","Apprentice Mechanical Building Services Engineer"],
 ["DEVONPORT ROYAL DOCKYARD LIMITED","engineering","GOV.UK Apprenticeships","Electro-Mechanical Degree Apprenticeship","Plymouth, UK","https://www.findapprenticeship.service.gov.uk/apprenticeship/VAC2000068917","2026-12-17","2027-01-07T23:59:00","Five-year mechanical and electrical programme in naval engineering. Security clearance and trade controls may apply.","£27,381 a year","Electro-Mechanical Degree Apprenticeship"],
 ["ASSURE TECHNICAL LIMITED","tech","GOV.UK Apprenticeships","Cyber Security & Digital Solutions Degree Apprentice","Malvern, UK","https://www.findapprenticeship.service.gov.uk/apprenticeship/VAC2000069610","2026-12-23","2027-01-22T23:59:00","Help clients resolve IT issues and deliver cyber security projects while studying for a degree.","£15,600 for your first year","Cyber Security & Digital Solutions Degree Apprentice"],
 ["ST.JAMES'S PLACE MANAGEMENT SERVICES LIMITED","finance","GOV.UK Apprenticeships","Cyber Security Apprentice","Cirencester, UK","https://www.findapprenticeship.service.gov.uk/apprenticeship/VAC2000065742","2026-11-25","2027-01-08T23:59:00","Support secure systems and business operations at St. James’s Place.","£22,330 a year","Cyber Security Apprentice"],
 ["ONE CALL INSURANCE SERVICES LIMITED","finance","GOV.UK Apprenticeships","Cybersecurity Analyst Apprenticeship","Doncaster, UK","https://www.findapprenticeship.service.gov.uk/apprenticeship/VAC2000068591","2026-12-15","2027-01-15T23:59:00","Train in security operations, SIEM monitoring and incident triage. Requires UK right to work and three years of UK or EEA residence.","£15,600 for your first year","Cybersecurity Analyst Apprenticeship"],
 ["TKMS ATLAS UK LIMITED","engineering","GOV.UK Apprenticeships","IT & Cyber Operations Apprentice","Dorchester, UK","https://www.findapprenticeship.service.gov.uk/apprenticeship/VAC2000062893","2026-11-05","2027-02-19T23:59:00","Entry route into cyber operations and IT security support at TKMS ATLAS UK.","Competitive","IT & Cyber Operations Apprentice"],
 ["PHYSITRACK PLC","health","GOV.UK Apprenticeships","Information Security Apprentice (London)","London, UK","https://www.findapprenticeship.service.gov.uk/apprenticeship/VAC2000067918","2026-12-22","2027-01-15T23:59:00","Join a SaaS security team and study towards a Level 4 Cyber Security Technologist qualification.","£24,000 a year","Information Security Apprentice (London)"],
 ["E.ON UK PLC","engineering","GOV.UK Apprenticeships","Data Scientist Degree Apprenticeship","Nottingham, UK","https://www.findapprenticeship.service.gov.uk/apprenticeship/VAC2000068344","2026-12-14","2027-01-31T23:59:00","Combine data science work at E.ON with degree study through block release.","£21,500 a year","Data Scientist Degree Apprenticeship"],
 ["Invuse Ltd","tech","GOV.UK Apprenticeships","DevOps Engineer Apprentice","Woking, UK","https://www.findapprenticeship.service.gov.uk/apprenticeship/reference/2000068503","2026-12-15","2027-01-09T23:59:00","Build and secure hosting systems with the TechOps team while studying Level 4 DevOps.","£15,600 for your first year","DevOps Engineer Apprentice"],
 ["Department for Work and Pensions","public","GOV.UK Apprenticeships","Apprentice DevOps Engineer","Recruiting nationally, UK","https://www.findapprenticeship.service.gov.uk/apprenticeship/VAC2000069615","2026-12-23","2027-01-04T23:59:00","Nine Civil Service positions across Blackpool, Leeds, Manchester, Newcastle upon Tyne and Sheffield. Two-year DevOps apprenticeship.","£32,700 a year","Apprentice DevOps Engineer"],
 ["Capgemini","consulting","Capgemini Careers","SAP Graduate Technology Consultant Programme September 2027","Telford or Hove, UK","https://careers.capgemini.com/job/Worthing-SAP-Graduate-Technology-Consultant-Programme-September-2027/1447967333/","2026-12-12",null,"Join the September 2027 graduate intake to deliver SAP technology consulting projects. SC clearance requires five years of continuous UK residence. Check nationality requirements.","£35,000","568971"],
 ["Capgemini","consulting","Capgemini Careers","SAP - Digital and Technology Solutions Degree Apprenticeship 2027","Hove, UK","https://careers.capgemini.com/job/Hove-SAP-Digital-and-Technology-Solutions-Degree-Apprenticeship-2027/1447968233/","2026-12-12",null,"Develop SAP skills through a paid degree apprenticeship with Sheffield Hallam University. SC clearance requires five years of continuous UK residence. Check nationality requirements.","£26,500","558602"],
 ["Capgemini","tech","Capgemini Careers","Graduate Software Engineering Programme 2027","Telford or Hove, UK","https://careers.capgemini.com/job/Telford-Graduate-Software-Engineering-Programme-September-2027/1443172033/","2026-11-28",null,"Graduate software engineering programme covering full-stack development and client delivery. SC clearance requires five years of continuous UK residence. Check nationality requirements.","£35,000","568972"],
 ["Capgemini","tech","Capgemini Careers","Engineering - Digital and Technology Solutions Degree Apprenticeship 2027","Telford, UK","https://careers.capgemini.com/job/Telford-Engineering-Digital-and-Technology-Solutions-Degree-Apprenticeship-2027/1447967833/","2026-12-12",null,"Study software development and systems design while working on client services. SC clearance requires five years of continuous UK residence. Check nationality requirements.","£26,500","557794"],
 ["Capgemini","consulting","Capgemini Careers","ServiceNow Developer","Multiple cities including London and Leeds, UK","https://careers.capgemini.com/job/London-ServiceNow-Developer/1467273733/","2026-12-17",null,"Experienced professionals only, configuring ServiceNow workflows with senior consultants. SC clearance requires five years of continuous UK residence. Check nationality requirements.","","617395"],
 ["Société Générale","finance","Société Générale Careers","Technical Risk Trainee – Metric Monitoring Group – Risk & Performance Analysis (fixed-term)","London, UK","https://careers.societegenerale.com/en/job-offers/technical-risk-trainee-metric-monitoring-group-risk-performance-analysis-fixed-term-26000O4K-en","2026-12-08",null,"Fixed-term financial risk trainee in capital markets. Analyse risk metrics and build reporting tools with trading and risk teams.","","26000O4K"],
 ["Citi","finance","Citi Careers","Client - Citi Institutional Credit Management, Full Time Analyst, London, UK 2027","London, UK","https://jobs.citi.com/job/london/client-citi-institutional-credit-management-full-time-analyst-london-uk-2027/287/104173339504","2026-12-04",null,"Graduate credit risk analysis in corporate and leveraged finance underwriting. Hybrid role with rolling applications. Check June 2027 degree and grade requirements.","","261014346"],
 ['Belfast Health and Social Care Trust','health','HSCNI','BHSCT - Data Analyst - Band 4','Belfast, Northern Ireland','https://jobs.hscni.net/Job/51792/bhsct--data-analyst--band-4','2026-12-21','2027-01-05T16:30:00','Temporary data analyst position in Unscheduled & Acute Care at Royal Victoria Hospital, Belfast. Reference 56064526.','£27,485 – £30,162',/56064526/],
 ['Belfast Health and Social Care Trust','health','HSCNI','BHSCT Data Validation Officer/MDT Co-ordinator Band 4','Belfast, Northern Ireland','https://jobs.hscni.net/Job/49446/bhsct-data-validation-officermdt-coordinator-band-4','2026-12-16','2026-12-30T16:30:00','Permanent data validation and multidisciplinary team coordination role at the Tower Block in Belfast. Reference 55936459.','£27,485 – £30,162',/55936459/],
 ['Cogent SSC Limited','health','GOV.UK Apprenticeships','Data Scientist apprentice (Access & Value) - Pfizer','Tadworth, Surrey, UK','https://www.findapprenticeship.service.gov.uk/apprenticeship/VAC2000069464','2026-12-22','2027-03-05T23:59:59','Degree apprenticeship with Pfizer UK using research and real-world data to evaluate medicines and vaccines for NHS patients.','£21,200 a year',/Data Scientist apprentice/i],
 ['Hastings Direct','finance','Workday','Data Science Graduate','Leicester, UK','https://hastingsdirect.wd3.myworkdayjobs.com/External_Careers/job/Leicester/Data-Science-Graduate_60014334'],
 ['Hastings Direct','finance','Workday','Data Science Graduate','Bexhill, UK','https://hastingsdirect.wd3.myworkdayjobs.com/en-US/external_careers/job/Bexhill/Data-Science-Graduate_60014333'],
 ['UK Centre for Ecology & Hydrology','public','Workday','Environmental Data Analyst','Edinburgh, Scotland','https://ceh.wd3.myworkdayjobs.com/en-US/ceh_careers/job/Edinburgh/Environmental-Data-Analyst_JR1620'],
 ['Whitbread','travel','Whitbread Careers','Data Science Analyst','Dunstable, UK','https://www.premierinncareers.com/job/232677/technologydata-whitbread/dunstable/data_science_analyst'],
 ['Gemba Advantage','tech','Pinpoint','Software Engineer','Cheltenham, UK','https://gembaadvantage.pinpointhq.com/en/postings/d4882846-33ec-4f55-ad0e-da85f29d6ee3']
];
const leadKey=s=>String(s).toLowerCase().replace(/[^a-z0-9+#]/g,'');
async function recentLeads(){
 const keys=new Set();
 await Promise.allSettled(['Data-Analysis-New-Grad','Software-Engineer-New-Grad','Data-Analysis-Internship','Software-Engineer-Internship'].map(async feed=>{
   const md=await fetchText('https://raw.githubusercontent.com/jobright-ai/2026-'+feed+'/master/README.md',3500);
   let name='';
   for(const line of md.slice(0,1000000).split(/\r?\n/)){
     if(!line.startsWith('|')){name='';continue}
     const [,company,job,place]=line.split('|');
     if(!company?.includes('↳'))name=company?.match(/\[([^\]]+)\]/)?.[1]||'';
     const title=job?.match(/\[([^\]]+)\]\(https:\/\/jobright\.ai\/jobs\/info\//)?.[1];
     if(name&&title&&/\bUnited Kingdom\s*$/i.test(place))keys.add(leadKey(name)+'|'+leadKey(title));
   }
 }));return keys;
}
async function reviewedJob(row,sponsors){
 let [employer,sector,platform,title,location,url,publishedAt,closing,description,salary,marker]=row;
 const uk=new Date().toLocaleString('sv-SE',{timeZone:'Europe/London'}).replace(' ','T');
 if((closing&&closing<=uk)||(publishedAt&&!postingWindow()({publishedAt})))return null;
 const response=await fetch(url,{signal:AbortSignal.timeout(6500)});
 if(!response.ok||new URL(response.url).hostname!==new URL(url).hostname)return null;
 const html=await response.text();
 if(marker){
   const text=clean(html);
   if(!(typeof marker==="string"?leadKey(text).includes(leadKey(marker)):marker.test(text))||/you can no longer apply|this (job|vacancy|apprenticeship) (has |is )?closed/i.test(text))return null;
   const action=platform==='HSCNI'?/job details and apply/i:platform==='Citi Careers'||platform==='Société Générale Careers'?/\bapply\b/i:/apply now/i;
   if(!action.test(text)||/no longer (?:available|accepting applications)|position has been filled|applications (?:have )?closed|job has expired/i.test(text))return null;
   if(typeof marker==='string'&&!closing&&!leadKey(text).includes(leadKey(title)))return null;
 }else{
   const data=[];
   for(const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)){
     try{const o=JSON.parse(m[1]);data.push(...[].concat(o['@graph']||o))}catch{}
   }
   const post=data.find(x=>x?.['@type']==='JobPosting'&&leadKey(x.title).includes(leadKey(title)));
   if(!post?.description)return null;
   publishedAt=post.datePosted;description=post.description;
   closing=deadlineFor(post,clean(description))||closing;
   if(closing&&closing<=uk)return null;
 }
 const source={kind:'reviewed',board:new URL(url).hostname,employer,sector,careerUrl:url,agency:false,legalNames:[employer]};
 const post=jobSchema(html);
 const verifiedText=advertText(html);
 const job=baseJob(source,findSponsor(source,sponsors),post,{id:url.replace(/\/$/,'').split('/').pop(),url,title,location,publishedAt,description,salary});
 if(!job)return null;
 if(!verifiedText){
   delete job.longText;
   Object.assign(job,advertEvidence(''));
 }else{
   job.longText=verifiedText;
   Object.assign(job,advertEvidence(verifiedText));
 }
 return {...job,platform,closing:closing||job.closing};
}
function mergeDirect(existing,extra){
 const key=j=>[j.employer,j.title,j.location.split(',')[0]].map(leadKey).join('|');
 const canonical=j=>j.platform==='Oracle Taleo'?j.applyUrl:j.applyUrl.split(/[?#]/)[0].replace(/\/apply\/?$|\/$/i,'').toLowerCase();
 const seen=new Set(existing.flatMap(j=>[canonical(j),key(j)]));
 for(const j of extra){if(seen.has(canonical(j))||seen.has(key(j)))continue;seen.add(canonical(j));seen.add(key(j));existing.push(j)}
 return existing;
}

const SOURCES = [
  ...reviewedBoards,
  ...selectedBoards,
  // UK technology employers identified through LinkedIn, collected directly from employer boards.
  ...[
    ["rightmovecareers","Rightmove","tech","Rightmove Group Limited","greenhouse"],
    ["prolific","Prolific","tech","Prolific Academic Ltd","greenhouse"],
    ["butternutbox","Butternut Box","retail","Dogmates Ltd","greenhouse"],
    ["dwelly","Dwelly","tech","Dwelly Ltd","greenhouse"],
    ["transficc","TransFICC","finance","TransFICC Limited"],
    ["hozah","Hozah","travel","Hozah Ltd"],
    ["taptapsend","Taptap Send","finance","Taptap Send UK Limited"],
    ["lendable","Lendable","finance","Lendable Ltd"],
    ["checkout.com","Checkout.com","finance","Checkout Ltd"],
    ["relay","Relay Technologies","travel","Relay Technologies Limited"],
    ["CUBE","CUBE","tech","CUBE Content Governance Global Limited"],
    ["lawhive","Lawhive","tech","Lawhive Ltd"],
    ["montu-uk","Montu UK","health","Montu Pharmaceutical Ltd"],
    ["airapps","Air Apps","tech",null],
    ["everway","Everway","education",null,"greenhouse"],
    ["quince","Quince","retail","Last Brand Trading Co Ltd","greenhouse"],
    ["smarkets","Smarkets","gaming","Smarkets Limited"],
    ["faculty","Faculty","tech","Faculty Science Limited"],
    ["getground","GetGround","finance","Terranova.Network Limited"],
    ["abound","Abound","finance","Fintern Ltd"],
    ["cuspai","CuspAI","tech","Cusp AI Limited"],
    ["sparta-global","Sparta Global","consulting","Sparta Global Limited"],
    ["encord","Encord","tech",null],
    ["wayve","Wayve","tech","Wayve Technologies Ltd"],
    ["sensor-tower","Sensor Tower","tech","Sensor Tower UK Ltd"],
    ["ameba","Ameba","tech","Ameba Systems Ltd"],
  ].map(([board,employer,sector,legal,kind='ashby'])=>({
    kind,board,employer,sector,agency:false,
    legalNames:legal?[legal,legal.replace(/ Limited$/i,' Ltd'),legal.replace(/ Ltd$/i,' Limited')]:[],
    careerUrl:(kind==='ashby'?'https://jobs.ashbyhq.com/':'https://job-boards.greenhouse.io/')+board
  })),
  ...[
    ["workable","kroo","Kroo Bank","Kroo Bank Ltd"],
    ["workable","ifast-global-bank-ltd","iFAST Global Bank","iFAST Global Bank Limited"],
    ["smart","CrownAgentsBank","Crown Agents Bank","Crown Agents Bank Limited"],
    ["smart","StandardBankGroup","Standard Bank Group","Standard Advisory London Limited"],
    ["greenhouse","tide","Tide","Tide Platform Limited"],
    ["greenhouse","capstoneinvestmentadvisors","Capstone Investment Advisors","Capstone Investment Advisors (UK) LLP"],
    ["smart","ASOS","ASOS","ASOS.com Limited"],
    ["smart","FrasersGroup","Frasers Group","Frasers Group plc"],
    ["workable","charlotte-tilbury","Charlotte Tilbury","Charlotte Tilbury Beauty Limited"],
    ["workable","jaded-london-2","Jaded London","Jaded London Limited"],
    ["workable","lyst","Lyst","Lyst Ltd"],
    ["workable","kurtgeiger","Kurt Geiger","Kurt Geiger Limited"],
    ["workable","koothjobs","Kooth","Kooth Digital Health Limited"],
    ["workable","islacare","Isla","Isla Care Ltd"],
    ["workable","our-future-health","Our Future Health","Our Future Health"],
    ["workable","healthhero","HealthHero","HealthHero Solutions Ltd"],
    ["workable","doctor-care-anywhere","Doctor Care Anywhere","Doctor Care Anywhere Limited"],
    ["workable","umed","uMed","uMed Ltd"],
    ["greenhouse","catapultsports","Catapult Sports","Catapult Sports Ltd"],
    ["greenhouse","fanaticsfbg","Fanatics Betting & Gaming","Fanatics Betting and Gaming UK Limited"],
    ["greenhouse","2k","2K","2K Games UK Limited"],
    ["greenhouse","zyngacareers","Zynga","Zynga UK Limited"],
    ["greenhouse","gramgamescareers","Gram Games","Gram Games Limited"],
    ["ashby","motorway","Motorway","Motorway Online Ltd"],
    ["ashby","trainline","Trainline","Trainline.com Limited"],
    ["ashby","loveholidays","loveholidays","We Love Holidays Limited"],
    ["ashby","lottie","Lottie","Lottie Organisation Ltd"],
    ["ashby","fundingcircle","Funding Circle","Funding Circle Limited"],
    ["ashby","iwoca.co.uk","iwoca","iwoca Limited"],
    ["ashby","GoHenry","GoHenry","GoHenry Limited"],
    ["ashby","perplexity","Perplexity","Perplexity AI UK Limited"],
    ["lever","intropic","Intropic","Intropic Limited"],
    ["lever","wintermute-trading","Wintermute","Wintermute Trading Limited"],
    ["lever","wisdomtree-2","WisdomTree","WisdomTree UK Limited"],
    ["lever","ion","ION","ION"],
    ["lever","binance","Binance","Binance"],
    ["lever","margo-group","Margo","Margo"],
    ["lever","octoenergy","Octopus Energy Group","Octopus Energy Group"],
    ["lever","zopa","Zopa","Zopa Bank Limited"],
    ["lever","moonpay","MoonPay","MoonPay (UK) Limited"],
    ["lever","kpler","Kpler","Kpler Ltd"],
    ["lever","bazaarvoice","Bazaarvoice","Bazaarvoice Limited"],
    ["workable","rail-delivery-group","Rail Delivery Group","Rail Delivery Group Limited"],
    ["workable","quickrelease","Quick Release","Quick Release (Automotive) Limited"],
    ["workable","ki-insurance","Ki Insurance","Ki Digital Services Limited"],
    ["greenhouse","whalar","Whalar","Whalar Limited"],
    ["greenhouse","wpp","WPP","WPP 2005 Limited"],
    ["greenhouse","eucalyptus","Eucalyptus","Eucalyptus Healthcare UK Limited"],
    ["greenhouse","addepar1","Addepar","Addepar UK Limited"],
    ["greenhouse","tripledotstudios","Tripledot Studios","Tripledot Studios Limited"],
    ["greenhouse","blockchain","Blockchain.com","Blockchain (GB) Limited"],
    ["greenhouse","point72","Point72","Point72 Europe (London) LLP"],
    ["smart","Visa","Visa","Visa Europe Limited"],
    ["smart","PAConsulting","PA Consulting","PA Consulting Services Limited"],
    ["smart","SopraSteria","Sopra Steria","Sopra Steria Limited"],
    ["smart","CulinaGroup","Culina","Culina Logistics Limited"],
    ["smart","NECSWS","NEC","NEC Software Solutions UK Limited"],
    ["smart","Sportradar","Sportradar","Sportradar UK Limited"],
    ["smart","ThirdBridge","Third Bridge","Third Bridge Group Limited"],
    ["smart","Version1","Version 1","Version 1 Solutions Limited"],
    ["smart","Entain","Entain","Entain Marketing (UK) Limited"],
    ["smart","Playtech","Playtech","Playtech Software Limited"],
    ["smart","LegalAndGeneral","Legal & General","Legal & General Resources Limited"],
    ["smart","Endava","Endava","Endava (UK) Limited"],
    ["workable","iwoca","iwoca","iwoca Limited"],
    ["greenhouse","wise","Wise","Wise Payments Limited"],
    ["ashby","multiverse","Multiverse","Multiverse Group Limited"],
    ["ashby","quantexa","Quantexa","Quantexa Limited"],
    ["workable","quantexa","Quantexa","Quantexa Limited"],
    ["workable","q5-partners","Q5 Partners","Q5 Partners LLP"],
    ["workable","solirius-consulting-1","Solirius","Solirius Limited"],
    ["workable","grayce","Grayce","Grayce Group Limited"],
    ["workable","civic","Civic Engineers","Civic Engineers Limited"],
    ["workable","sewell-group","Sewell Group","Sewell Group Limited"],
    ["workable","starling-bank","Starling Bank","Starling Bank Limited"],
    ["workable","rentokil-initial","Rentokil Initial","Rentokil Initial UK Limited"],
    ["workable","zopa","Zopa","Zopa Bank Limited"],
    ["workable","twinkl","Twinkl","Twinkl Limited"],
    ["workable","target","Target Group","Target Group Limited"],
    ["workable","forest","Forest","Human Forest Limited"],
    ["smart","ASSYSTEM","Assystem","Assystem Energy & Infrastructure Limited"],
    ["greenhouse","monzo","Monzo","Monzo Bank Limited"],
    ["greenhouse","graphcore","Graphcore","Graphcore Limited"],
    ["greenhouse","cloudflare","Cloudflare","Cloudflare Limited"],
    ["greenhouse","janestreet","Jane Street","Jane Street Europe Limited"],
    ["greenhouse","twilio","Twilio","Twilio UK Limited"],
    ["greenhouse","mongodb","MongoDB","MongoDB UK Limited"],
    ["ashby","openai","OpenAI","OpenAI UK Ltd"],
    ["ashby","linear","Linear","Linear Orbit UK Limited"],
    ["ashby","synthesia","Synthesia","Synthesia Limited"],
    ["ashby","elevenlabs","ElevenLabs","Eleven Labs Ltd"],
    ["lever","palantir","Palantir","Palantir Technologies UK Ltd"],
    ["lever","veeva","Veeva","Veeva Systems UK Limited"],
    ["smart","AECOM2","AECOM","AECOM Limited"],
    ["smart","Ramboll3","Ramboll","Ramboll UK Limited"],
    ["smart","Wise","Wise","Wise Payments Limited"],
    ["workable","digital-waffle","Digital Waffle","Digital Waffle Limited",true],
    ["workable","hireful","hireful","hireful Limited",true],
    ["workable","lafosse","La Fosse","La Fosse Associates Limited",true],
    ["workable","job-bridge-global-1","Job Bridge Global","Job Bridge Global",true],
    ["workable","huzzle","Huzzle","Huzzle",true],
    ["workable","methods","Methods Business and Digital Technology","Methods Business and Digital Technology Limited"],
    ["workable","validus-risk-management","Validus Risk Management","Validus Risk Management Limited"],
    ["workable","eventogy","Eventogy","Eventogy Limited"],
    ["workable","universal-business-team","Universal Business Team","Universal Business Team Limited",true],
    ["smart","Experian","Experian","Experian Limited"]
  ].map(([kind,board,employer,name,agency=false])=>({kind,board,employer,legalNames:[name,name.replace(/Limited$/i,"Ltd"),name.replace(/Ltd$/i,"Limited")],agency,
    careerUrl:({workable:"https://apply.workable.com/",greenhouse:"https://job-boards.greenhouse.io/",ashby:"https://jobs.ashbyhq.com/",lever:"https://jobs.lever.co/",smart:"https://careers.smartrecruiters.com/"})[kind]+board})),
  {
    kind: "greenhouse",
    board: "intercom",
    employer: "Intercom",
    legalNames: ["INTERCOM SOFTWARE UK LIMITED", "INTERCOM R&D UNLIMITED COMPANY"],
    careerUrl: "https://job-boards.greenhouse.io/intercom",
    agency: false,
  },
  {
    kind: "ashby",
    board: "ramp",
    employer: "Ramp",
    legalNames: ["RAMP BUSINESS UK LTD", "RAMP BUSINESS UK LIMITED", "RAMP PLATFORM UK LIMITED", "RAMP BUSINESS CORPORATION"],
    careerUrl: "https://jobs.ashbyhq.com/ramp",
    agency: false,
  },
  {
    kind: "greenhouse",
    board: "figma",
    employer: "Figma",
    legalNames: ["FIGMA UK LTD", "FIGMA UK LIMITED"],
    careerUrl: "https://job-boards.greenhouse.io/figma",
    agency: false,
  },
  {
    kind: "lever",
    board: "spotify",
    employer: "Spotify",
    legalNames: ["SPOTIFY LIMITED", "SPOTIFY UK LIMITED"],
    careerUrl: "https://jobs.lever.co/spotify",
    agency: false,
  },
];

function clean(value = "") {
  return String(value)
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(Math.min(1114111,parseInt(hex, 16))))
    .replace(/&#(\d+);/g, (_, decimal) => String.fromCodePoint(Math.min(1114111,parseInt(decimal, 10))))
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]*>/g, " ").replace(/\s+([,.;!?])/g,"$1")
    .replace(/\s+/g, " ")
    .trim();
}

function csvRows(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"' && quoted && text[i + 1] === '"') { cell += '"'; i++; }
    else if (ch === '"') quoted = !quoted;
    else if (ch === "," && !quoted) { row.push(cell); cell = ""; }
    else if ((ch === "\n" || ch === "\r") && !quoted) {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((v) => v.trim())) rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

async function fetchText(url, timeoutMs = 14000) {
  const response = await fetch(url, {
    headers: { "user-agent": "SponsorPathUK/1.0 (+direct public careers feeds)" },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error(`Source returned ${response.status}`);
  return response.text();
}

async function getRegister() {
  const page = await fetchText(REGISTER_PAGE);
  const links = [...page.matchAll(/href="([^"]+\.csv(?:\?[^"]*)?)"/gi)]
    .map((m) => m[1].replace(/&amp;/g, "&"))
    .filter((href) => href.includes("publishing.service.gov.uk") || href.startsWith("/"));
  const csvUrl = links.find((href) => /Worker_and_Temporary_Worker_Web_Register/i.test(href)) || links[0];
  if (!csvUrl) throw new Error("Could not find the current Home Office register CSV");
  const fullUrl = csvUrl.startsWith("http") ? csvUrl : new URL(csvUrl, "https://www.gov.uk").toString();
  const rows = csvRows(await fetchText(fullUrl, 24000));
  if (rows.length < 2) throw new Error("Home Office register was empty or unreadable");
  const headers = rows[0].map((h) => h.toLowerCase().trim());
  const nameIndex = headers.findIndex((h) => h.includes("organisation name"));
  const ratingIndex = headers.findIndex((h) => h.includes("type") || h.includes("rating"));
  const routeIndex = headers.findIndex((h) => h === "route" || h.includes("visa route"));
  if (nameIndex < 0 || routeIndex < 0 || ratingIndex < 0) throw new Error("Home Office register format changed");
  const sponsors = new Map();
  for (const row of rows.slice(1)) {
    const name = (row[nameIndex] || "").trim();
    if (!name) continue;
    const rating = ratingIndex >= 0 ? (row[ratingIndex] || "").trim() : "";
    const route = routeIndex >= 0 ? (row[routeIndex] || "").trim() : "";
    if(route !== "Skilled Worker") continue;
    const key = normaliseName(name);
    const existing = sponsors.get(key);
    if (existing) {
      if (route && !existing.routes.includes(route)) existing.routes.push(route);
      if (rating && !existing.ratings.includes(rating)) existing.ratings.push(rating);
    } else sponsors.set(key, { name, routes: route ? [route] : [], ratings: rating ? [rating] : [] });
  }
  if(!sponsors.size)throw Error('No Skilled Worker records');
  return { sponsors, legalSponsors: registerIndex(sponsors.values()), registerUrl: fullUrl };
}

function normaliseName(value) {
  return value.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").trim();
}

function findSponsor(source, sponsors) {
  for (const legalName of source.legalNames) {
    const match = sponsors.get(normaliseName(legalName));
    if (match) return match;
  }
  return null;
}

function inUk(location = "") {
  return /\b(united kingdom|uk|england|scotland|wales|northern ireland|london|manchester|birmingham|glasgow|edinburgh|bristol|leeds|cambridge|oxford|liverpool|cardiff|belfast|newcastle|nottingham|sheffield|reading|remote - uk|uk remote)\b/i.test(location);
}

function linkIsFromSource(value, source) {
  if(source.kind==='reviewed')return value===source.careerUrl&&value.startsWith('https://');
  if(source.eu)return value.startsWith(source.careerUrl+'/');
  if(source.discovered)return directLink(value,source);
  try {
    const u=new URL(value);
    if(source.kind==="greenhouse"&&u.protocol==="https:"&&({"www.janestreet.com":"janestreet","www.mongodb.com":"mongodb","www.cloudflare.com":"cloudflare"})[u.hostname]===source.board)return true;
    return u.protocol==="https:" && !u.username && !u.password &&
      (source.kind==="workable"?u.hostname==="apply.workable.com":source.kind==="smart" ? u.hostname==="jobs.smartrecruiters.com" :
      ALLOWED_HOSTS.has(u.hostname)) && u.pathname.toLowerCase().startsWith("/"+source.board.toLowerCase()+"/");
  } catch {return false}
}

const refusal=/\b(?:visa |skilled worker )?sponsorship (?:is |will be )?(?:not possible|not available|not being offered|not an option|not on offer|not provided|not supported)\b|\b(?:this (?:role|post|position)|the vacancy) (?:is not eligible|does not qualify) for (?:a |uk |skilled worker |visa )*sponsorship\b|\b(?:cannot|can't|not able to|unable to|will not|do not|does not|won't|don't|doesn't|not eligible (?:for|to)|not in a position to)\s+(?:currently |be able to |offer |provide |support |arrange |facilitate |obtain |any |uk |a |work |skilled worker |visa )*(?:sponsor\b|sponsorship\b)|\b(?:no|without(?: the need for)?) (?:uk |work |visa |skilled worker )*sponsorship\b|\bsponsorship (?:for this (?:role|post) )?(?:(?:is |will be )?(?:unavailable|not (?:available|provided|possible|offered|supported|permitted))|cannot be|will not be|isn't available)/i;
const conditional=/\b(?:visa |skilled worker )?sponsorship (?:is |will be )?(?:available |offered |provided )?(?:only |if |for eligible |subject to |depending on |not guaranteed|cannot be guaranteed)|\b(?:may|might|can consider|open to|consider(?:ing)?|subject to)\b[^.!?]{0,60}\b(?:visa sponsorship|sponsoring|sponsorship)\b|\bsponsorship\b[^.!?]{0,65}\b(?:may|eligible candidates|subject to|case.by.case|considered|welcome|depending on|where applicable)\b/i;
const restrictions=/visa sponsorship|work visa|sponsor.{0,16}visa|skilled worker visa|certificate of sponsorship|right to work|unrestricted (?:uk )?work|sponsorship/i;
function sponsorshipEvidence(text) {
  const t=text.replace(/[’]/g,"'");
  if(/\bsponsorship (?:(?:is |can |will )?(?:not |never |cannot be )|can never be )guaranteed\b/i.test(t)&&!refusal.test(t.replace(/sponsorship cannot be guaranteed/ig,'')))return 'check';
  if(refusal.test(t))return 'no';
  if(/(?:cannot|unable to|do not|not able to|won't)[^.!?]{0,65}\bsponsor(?:ship)?\b|sponsorship[^.!?]{0,35}\b(?:not|unavailable|ineligible)\b/i.test(t))return 'check';
  if(conditional.test(t))return 'considered';
  if(positive.test(t))return 'stated';
  return restrictions.test(t)?'check':'silent';
}
function details(title,description,location,salary,workplace){
  const text=title+' '+description;
  const req=[...text.matchAll(/\b(\d{1,2})(?:\s*(?:-|–|to)\s*\d+)?\+?\s*years?['’]?\s+(?:of )?(?:[a-z-]+ ){0,4}experience\b/gi)].map(m=>Number(m[1]));
  const minimum=req.length?Math.max(...req):/no (?:prior |previous )?experience (?:is )?(?:required|necessary)/i.test(text)?0:null;
  const where=[title,location,workplace,description.slice(0,800)].join(' ');
  const mode=/\bhybrid\b/i.test(where)?'Hybrid':/\bon[- ]?site\b|office.based|no remote/i.test(where)?'On-site':/\bremote\b|work from home/i.test(where)?'Remote':'';
  const pay=String(salary||'').match(/(?:£|GBP)\s*(\d{2,3}(?:,?\d{3}|\s?k\b))/i);
  const annual=pay&&!/month|hour|daily|per day|pro rata/i.test(salary)?Number(pay[1].replace(/,|\s/g,'').replace(/k/i,'000')):null;
  return {minimum,mode,annual};
}
const positive=/\b(?:uk |skilled worker )visa sponsorship (?:is |will be )?(?:available|offered|provided)\b|\b(?:(?:we |company )(?:can|will|do|are able to) (?:also )?(?:offer |provide |support )?(?:visa sponsorship|sponsor (?:your |a |work |skilled worker )*visas?)|visa sponsorship (?:is |will be )?(?:available|offered|provided)|we (?:offer|provide) (?:uk )?visa sponsorship)\b/i;

function employmentType(raw="", title="", description="") {
  const t=raw+" "+title+" "+description.slice(0,2200);
  if (/\b(ftc|fixed[- ]term|temporary role|\d+[- ]months? contract)\b/i.test(t)||/\b(contract|contractor|temporary|interim)\b/i.test(raw+" "+title)) return "Contract / temporary";
  if (/\b(intern|internship|placement year)\b/i.test(raw+" "+title)) return "Internship";
  if (/\bpermanent\b/i.test(t)) return "Permanent";
  if (/part[- ]?time/i.test(t)) return "Part-time";
  return /full[- ]?time/i.test(t)?"Full-time":"Type unspecified";
}

function level(title,text) {
  if(/early careers? (partner|recruiter|advisor|specialist|coordinator)|graduate recruitment/i.test(title))return "Unclear";
  const req=[...text.matchAll(/\b(\d{1,2})(?:\s*[-–to]+\s*\d+)?\+?\s*years?['’]?\s+(?:of )?(?:[a-z-]+ ){0,4}experience\b/gi)].map(m=>Number(m[1]));
  if (/\b(senior|sr\.?|principal|staff|director|head of|lead|chief|vp|manager|architect)\b/i.test(title)&&!/assistant manager|junior|graduate/i.test(title)) return "Senior title";
  if(req.length) return Math.max(...req)>2?"3+ years indicated":"Minimum 0–2 years";
  if(/\b(graduate|junior|jr|trainee|apprentice\w*|intern\w*|placement|entry[- ]level|early careers?|school leaver)\b/i.test(title)||/no (?:prior |previous )?experience (?:is )?(?:required|necessary)/i.test(text)) return "Entry route";
  return "Unclear";
}

function summary(text){
  const requirement=text.search(/\b\d{1,2}(?:\s*(?:-|–|to)\s*\d+)?\+?\s*years?['’]?\s+(?:of )?(?:[a-z-]+ ){0,4}experience\b/i);
  const role=text.search(/\b(?:as (?:an?|our) |you will |you.ll |we.re looking for |we are looking for |in this role|your responsibilities|what you.ll do|your role|the opportunity|about the role)\b/i);
  const start=requirement>=0?requirement:Math.max(0,role);
  return text.slice(start,start+2600);
}

// Store wall-clock UK deadlines. Date-only adverts stay open through their last day.
const ukTime=ms=>new Date(ms).toLocaleString('sv-SE',{timeZone:'Europe/London'}).replace(' ','T');
function parseDeadline(raw){
  if(typeof raw==='number'&&Number.isFinite(raw)&&raw>1e9&&raw<1e14)return ukTime(raw<1e11?raw*1000:raw);
  let s=String(raw||'').trim().replace(/(\d)(st|nd|rd|th)\b/gi,'$1').replace(/,?\s+at\s+/i,' ');
  const local=s.match(/^(\d{1,2})[\s./-]+([a-z]+|\d{1,2})[\s./-]+(20\d\d)(.*)$/i);
  if(local){
    const month=Number(local[2])||1+'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ').indexOf(local[2].slice(0,3).toLowerCase());
    s=local[3]+'-'+String(month).padStart(2,'0')+'-'+local[1].padStart(2,'0')+local[4];
  }
  const m=s.match(/^(20\d\d-\d\d-\d\d)(?:[T ,]+(\d{1,2})(?::(\d\d))?(?::(\d\d)(?:\.\d+)?)?\s*(am|pm)?\s*(Z|[+-]\d\d:?\d\d|GMT|BST|UTC)?)?$/i);
  if(!m||!Number.isFinite(Date.parse(m[1]))||new Date(m[1]).toISOString().slice(0,10)!==m[1])return null;
  let h=Number(m[2]??23);
  if(m[5]){if(h<1||h>12)return null;h=h%12+(/pm/i.test(m[5])?12:0)}
  if(h>23||+m[3]>59||+m[4]>59)return null;
  const wall=m[1]+'T'+String(h).padStart(2,'0')+':'+(m[3]||(m[2]?'00':'59'))+':'+(m[4]||(m[2]?'00':'59'));
  if(!m[6])return wall;
  const ms=Date.parse(wall+m[6].toUpperCase().replace(/GMT|UTC/,'Z').replace('BST','+01:00'));
  return Number.isFinite(ms)?ukTime(ms):null;
}
function deadlineFor(item,text=''){
  const fields=['validThrough','closingDate','closing_date','applicationDeadline','application_deadline','applyBy','apply_by','expiresAt','expires_at','expiryDate','expiry_date','expirationDate','expiresOn','expires_on','applyByDate','applicationClosingDate','applicationEndDate','applicationDeadlineAt','deadline'];
  const dates=fields.map(k=>item[k]).filter(Boolean).map(parseDeadline).filter(Boolean);
  const match=text.match(/\b(?:apply by|application deadline|applications? close(?:s)?|closing date(?: for applications)?|expiry date|expires on|apply before)\s*(?:is |on )?[:–-]?\s*(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day,?\s+)?(\d{1,2}(?:st|nd|rd|th)?[ ./-]+(?:[a-z]+|\d{1,2})[ ./-]+20\d\d|20\d\d-\d\d-\d\d)(?:,?\s+(?:at )?(\d{1,2}:\d\d(?:\s*[ap]m)?|\d{1,2}\s*[ap]m)(?:\s+(BST|GMT|UTC))?)?/i);
  if(match){const d=parseDeadline(match.slice(1).filter(Boolean).join(' '));if(d)dates.push(d)}
  return dates.sort()[0]||null;
}

function baseJob(source, sponsor, item, fields) {
  const description = clean(clean(fields.description || "")).replace(/&(?:amp;)*lt;.*?&(?:amp;)*gt;/gi," ");
  const closing=deadlineFor(item,description);
  if(closing&&closing<=ukTime(Date.now()))return null;
  const info = advertEvidence(description);
  if (/talent pool|talent community|register your interest|expression of interest|speculative application|general application|future opportunities/i.test(fields.title)||!description || item.isListed===false) return null;
  if (!inUk(fields.location || "") || (/\b(?:USA|United States|Ontario|Massachusetts|Alabama|Australia|Canada|MA|AL|PA)\b/.test(fields.location)&&!/(England|United Kingdom|\bUK\b)/i.test(fields.location))) return null;
  if (!linkIsFromSource(fields.url || "", source)) return null;
  return {
    id: `${source.kind}:${source.board}:${fields.id}`,
    title: clean(fields.title || "Untitled role"),
    employer: source.employer,
    ...details(fields.title,description,fields.location,fields.salary,item.workplaceType||item.workplace_type||item.location?.workplaceType),
    legalEmployer: fields.legalEmployer || legalName(item.hiringOrganization?.legalName || item.hiringOrganization?.name) || (!source.agency && !source.group ? sponsor?.name : null),
    licence: sponsor ? "matched" : "unknown",
    sponsorEntity: sponsor?.name||null,
    sponsorRating: sponsor?.ratings.join("; ")||"",
    sponsorRoute: sponsor?.routes.join("; ")||"",
    location: clean(fields.location || "United Kingdom"),
    employmentType: employmentType(fields.type || "", fields.title || "", description),
    salary: clean(fields.salary || "") || "Not stated in the advert",
    ...info,
    level:level(fields.title,description),
    platform:({workable:"Workable",greenhouse:"Greenhouse",ashby:"Ashby",lever:"Lever",smart:"SmartRecruiters"})[source.kind],
    description: summary(description).slice(0,570), longText:description,
    closing,
    updatedAt: fields.updatedAt || null,
    publishedAt: fields.publishedAt || null,
    applyUrl: fields.url,
    sourceUrl: source.careerUrl,
    discovered:source.discovered,sector:source.sector,groupBoard:source.group,
    sourceName: source.agency ? `${source.employer} staffing advert` : `${source.employer} careers page`,
    agency: source.agency,
  };
}

function findEvidenceQuote(description,evidence){
  const hit=description.replace(/[’]/g,"'").search(({no:refusal,considered:conditional,stated:positive})[evidence]||restrictions);
  return hit<0?'':description.slice(Math.max(0,hit-50),hit+155);
}

function leverLocation(value){
  return String(value||'').replace(/\s*\(GB\)\s*$/i,', United Kingdom');
}
// Recheck one older UK posting per board per rotation. Do not use import time.
async function leverDate(source,items){
  if(!['intropic','ion','kpler','moonpay','octoenergy','palantir','bazaarvoice','pigment','sonarsource'].includes(source.board))return;
  const rows=items.filter(j=>inUk(leverLocation(j.categories?.location))&&
    (!j.createdAt||j.createdAt<Date.now()-60*86400000)&&/^[a-f0-9-]{36}$/i.test(j.id)&&
    j.hostedUrl==='https://jobs.lever.co/'+source.board+'/'+j.id);
  if(!rows.length)return;
  const item=rows[Math.floor(Date.now()/21600000)%rows.length];
  try{
    const res=await fetch(item.hostedUrl,{redirect:'error',signal:AbortSignal.timeout(2500)});
    if(!res.ok)return;
    const post=jobSchema(await res.text());
    if(!post.title||clean(post.title)!==clean(item.text)||!/^\d{4}-\d\d-\d\d(?:T|$)/.test(post.datePosted))return;
    const date=Date.parse(post.datePosted);
    if(!(date<=Date.now())||Date.parse(post.validThrough)<=Date.now())return;
    return {item,date:post.datePosted};
  }catch{}
}
async function pullSource(source, sponsor) {
  if(source.kind==="workable"){
    const data=JSON.parse(await fetchText("https://www.workable.com/api/accounts/"+source.board+"?details=true",9500));
    return data.jobs.filter(j=>j.shortcode&&/^[a-z0-9]+$/i.test(j.shortcode)&&/^(gb|uk|united kingdom)$/i.test(j.country||j.location?.country||j.country_code)).map(j=>baseJob(source,sponsor,j,{
      id:j.shortcode,title:j.title,location:[j.city||j.location?.city,"UK"].filter(Boolean).join(", "),description:[j.description,j.requirements,j.benefits].join(" "),type:j.employment_type,url:source.careerUrl+"/j/"+j.shortcode+"/",publishedAt:j.published_on||j.published_at||null,updatedAt:j.updated_at||j.updated_on||null
    })).filter(Boolean)
  }
  if(source.kind==="smart"){
    const root="https://api.smartrecruiters.com/v1/companies/"+source.board+"/postings";
    const pages=await Promise.allSettled((source.pilot?[""]:["&q=data%20analyst","&q=analyst","&q=data","&q=software","&q=graduate",""]).map(async q=>JSON.parse(await fetchText(root+"?country=gb&limit=100"+q,6500)).content));
    if(pages.every(x=>!x.value))throw Error("Board unavailable");
    const entries=[...new Map(pages.flatMap(x=>x.value||[]).map(j=>[j.id,j])).values()];
    const picks=entries.filter(j=>j.location?.country?.toLowerCase()==="gb").sort((a,b)=>Number(/data analyst|insight analyst|BI analyst/i.test(b.name))-Number(/data analyst|insight analyst|BI analyst/i.test(a.name))||Number(tech.test(b.name))-Number(tech.test(a.name))||Number(level(b.name,"")==="Entry route")-Number(level(a.name,"")==="Entry route")||(b.releasedDate||'').localeCompare(a.releasedDate||'')).slice(0,source.pilot?4:22);
    const results=await Promise.allSettled(picks.map(async j=>{
      const d=JSON.parse(await fetchText(root+"/"+encodeURIComponent(j.id),5500));
      const description=Object.values(d.jobAd?.sections||{}).map(x=>x?.text).join(" ");
      return baseJob(source,sponsor,{...j,...d},{id:j.id,title:j.name,description,location:[j.location.city,"UK"].join(", "),type:j.typeOfEmployment?.label,url:d.postingUrl||"https://jobs.smartrecruiters.com/"+source.board+"/"+j.id,publishedAt:j.releasedDate||d.releasedDate,updatedAt:d.dateModified||j.updatedDate});
    }));
    if(picks.length&&results.every(x=>x.status==="rejected"))throw Error("Details unavailable");
    return results.map(x=>x.value).filter(Boolean);
  }
  let url;
  if (source.kind === "greenhouse") url = `https://boards-api.greenhouse.io/v1/boards/${source.board}/jobs?content=true`;
  else if (source.kind === "ashby") url = `https://api.ashbyhq.com/posting-api/job-board/${source.board}?includeCompensation=true`;
  else url = `https://api.${source.eu?'eu.':''}lever.co/v0/postings/${source.board}?mode=json&limit=1000`;

  const response = await fetch(url, { headers: { "user-agent": "SponsorPathUK/1.0" }, signal: AbortSignal.timeout(14000) });
  if (!response.ok) throw new Error(`Public careers feed returned ${response.status}`);
  const payload = await response.json();
  let rawJobs;
  if (source.kind === "lever") rawJobs = Array.isArray(payload) ? payload : [];
  else rawJobs = payload.jobs || [];
  const verified=source.kind==='lever'?await leverDate(source,rawJobs):null;
  const jobs = [];
  for (const item of rawJobs) {
    if(source.ids&&!source.ids.has(String(item.id)))continue;
    const fields = source.kind === "greenhouse" ? {
      id: item.id,
      title: item.title,
      location: source.board==="capitalontap" && /^Brighton$/i.test(item.location?.name?.trim()||"") ? "Brighton, UK" : item.location?.name || "",
      url: item.absolute_url,
      description: item.content || "",
      publishedAt:item.first_published, updatedAt: item.updated_at,
      type: item.employment_type || "",
      salary: item.metadata?.find?.((m) => /salary|compensation/i.test(m.name || ""))?.value || "",
    } : source.kind === "ashby" ? {
      id: item.id,
      title: item.title,
      location: [item.location, ...(item.secondaryLocations || []).map((l) => l.location)].filter(Boolean).join(" · "),
      url: item.jobUrl || item.applyUrl,
      description: item.descriptionPlain || item.descriptionHtml || "",
      publishedAt: item.publishedAt, updatedAt:item.updatedAt,
      type: item.employmentType || "",
      salary: item.compensation?.scrapeableCompensationSalarySummary || item.compensation?.compensationTierSummary || "",
    } : {
      id: item.id,
      title: item.text,
      location: leverLocation(item.categories?.location),
      url: item.hostedUrl || item.applyUrl,
      description: [item.descriptionPlain||item.description,...(item.lists||[]).map(x=>x.content), item.additionalPlain||item.additional].join(" "),
      publishedAt: verified?.item===item ? verified.date : item.createdAt ? new Date(item.createdAt).toISOString() : null,
      type: item.categories?.commitment || "",
      salary: item.salaryRange?.currency ? `${item.salaryRange.currency} ${item.salaryRange.min}–${item.salaryRange.max}` : "",
    };
    const job = baseJob(source, sponsor, item, fields);
    if(job&&verified?.item===item)job.dateEvidence='advert';
    if(job&&source.requireEntity){
      const key=text=>' '+normaliseName(clean(clean(text))).replace(/\blimited\b/g,'ltd')+' ';
      if(!key(fields.description||'').includes(key(source.employer)))continue;
    }
    if (job) jobs.push(job);
  }
  return jobs;
}

const tech=/\b(analysts?|analytics|informatics|intelligence|software|developers?|devops|data engineer|platform engineer|site reliability|data scien|cloud engineer|SRE|full.stack|backend|frontend|IT support|cyber security|SQL|Power BI)\b/i;
// Individual Trac adverts reviewed 23 December 2026. Never infer posting date.
const reviewed=[
  {
    "title": "Senior BI Developer",
    "employer": "Chesterfield Royal Hospital NHS Foundation Trust",
    "location": "Chesterfield",
    "applyUrl": "https://www.healthjobsuk.com/job/UK/Derbyshire/Chesterfield/Chesterfield_Royal_Hospital_NHS_Foundation_Trust/Information_Services/Information_Services-v8480419",
    "closing": "2027-01-10T23:59",
    "salary": "£49,387 - £56,515 pa",
    "employmentType": "Contract / temporary",
    "description": "Rebuild data warehouse pipelines and reports during a two-year migration.",
    "evidence": "considered"
  },
  {
    "title": "Principal BI Developer",
    "employer": "Chesterfield Royal Hospital NHS Foundation Trust",
    "location": "Chesterfield",
    "applyUrl": "https://www.healthjobsuk.com/job/UK/Derbyshire/Chesterfield/Chesterfield_Royal_Hospital_NHS_Foundation_Trust/Information_Services/Information_Services-v8483003",
    "closing": "2027-01-10T23:59",
    "salary": "£57,528 - £64,750 pa",
    "employmentType": "Contract / temporary",
    "description": "Lead the reporting workstream and supervise developers as the trust moves to a new data platform.",
    "evidence": "considered"
  },
  {
    "title": "Application Support Analyst",
    "employer": "Sherwood Forest Hospitals NHS Foundation Trust",
    "location": "Sutton-in-Ashfield",
    "applyUrl": "https://www.healthjobsuk.com/job/UK/Nottinghamshire/SuttoninAshfield/Sherwood_Forest_Hospitals_NHS_Foundation_Trust/Digital_Data_IT_Operations/Digital_Data_IT_Operations-v8519356",
    "closing": "2027-01-03T23:59",
    "salary": "£28,392 - £31,157 per annum",
    "employmentType": "Contract / temporary",
    "description": "Support clinical applications across Nottinghamshire. The trust asks applicants to check eligibility for this fixed-term post.",
    "evidence": "licensed-silent"
  },
  {
    "title": "Clinical Applications Architect",
    "employer": "Surrey and Sussex Healthcare NHS Trust",
    "location": "Redhill",
    "applyUrl": "https://www.healthjobsuk.com/job/UK/Surrey/Redhill/Surrey_Sussex_Healthcare_NHS_Trust/Information_Management_Technology/Information_Management_Technology-v8374282",
    "closing": "2026-12-27T23:59",
    "salary": "£57,528 - £64,750 per annum plus high cost allowances",
    "employmentType": "Permanent",
    "description": "Support the Oracle Cerner electronic patient record service.",
    "evidence": "licensed-silent"
  },
  {
    "title": "TCD Clinical Systems Senior Configuration Analyst",
    "employer": "Gloucestershire Health and Care NHS Foundation Trust",
    "location": "Gloucester",
    "applyUrl": "https://www.healthjobsuk.com/job/UK/Gloucestershire/Gloucester/Gloucestershire_Health_Care_NHS_Foundation_Trust/Clinical_Systems/Clinical_Systems-v8479873",
    "closing": "2027-01-03T23:59",
    "salary": "£39,959 - £48,117 per annum",
    "employmentType": "Contract / temporary",
    "description": "Configure clinical systems for mental health services. Experience with RiO is relevant.",
    "evidence": "licensed-silent"
  },
  {
    "title": "People Reporting Analyst",
    "employer": "Cheshire and Wirral Partnership NHS Foundation Trust",
    "location": "Chester",
    "applyUrl": "https://www.healthjobsuk.com/job/UK/Cheshire/Chester/Cheshire_Wirral_Partnership_NHS_FoundationTrust/People_Reporting_Analyst/People_Reporting_Analyst-v8475392",
    "closing": "2026-12-27T23:59",
    "salary": "£28,392 - £31,157 per annum",
    "employmentType": "Permanent",
    "description": "Produce workforce information and reports for the trust’s people team.",
    "evidence": "licensed-silent"
  },
  {
    "title": "Information Analyst",
    "employer": "Liverpool University Hospitals NHS Foundation Trust",
    "location": "Liverpool",
    "applyUrl": "https://www.healthjobsuk.com/job/UK/Merseyside/Liverpool/Liverpool_University_Hospitals_NHS_Foundation_Trust/Analytics/Analytics-v8465993",
    "closing": "2027-01-17T23:59",
    "salary": "£32,073 - £39,043 per annum",
    "employmentType": "Permanent",
    "description": "Analyse screening data and visualise results for the lung cancer screening programme. The advert asks applicants to assess sponsorship eligibility.",
    "evidence": "licensed-silent"
  },
  {
    "title": "Senior Information Analyst",
    "employer": "Cornwall Partnership NHS Foundation Trust",
    "location": "St Blazey",
    "applyUrl": "https://www.healthjobsuk.com/job/UK/Cornwall/St_Blazey/Cornwall_Partnership_NHS_Foundation_Trust/Senior_Information_Analyst/Senior_Information_Analyst-v8409926",
    "closing": "2027-01-03T23:59",
    "salary": "£39,959 - £48,117 Per Annum",
    "employmentType": "Permanent",
    "description": "Use statistical tools to analyse and visualise data for clinical and operational teams.",
    "evidence": "licensed-silent"
  },
  {
    "title": "Patient Safety System and Data Officer",
    "employer": "Harrogate and District NHS Foundation Trust",
    "location": "Harrogate",
    "applyUrl": "https://www.healthjobsuk.com/job/UK/North_Yorkshire/Harrogate/Harrogate_District_NHS_Foundation_Trust/Quality_Team/Quality_Team-v8402793",
    "closing": "2027-01-13T23:59",
    "salary": "£32,073 - £39,043 per annum pro rata",
    "employmentType": "Permanent",
    "description": "Manage patient safety information and systems. The planned start is April 2027.",
    "evidence": "licensed-silent"
  }
]
;
// HealthJobsUK IT category. Only follow original Trac adverts for monitored trusts.
async function trustDirectory(sponsors){
  const root='https://www.healthjobsuk.com';
  const html=await fetchText(root+'/job_list/Administrative_Services/s7/Information_Management_Technology/d504?set-locale=en-gb',5300);
  const key=s=>s.toLowerCase().replace(/&/g,'and').replace(/[^a-z0-9]/g,'');
  const refs=new Set(reviewed.map(j=>j.applyUrl.split('-v').pop()));
  const links=new Map();
  for(const a of html.matchAll(/href=["'](?:https:\/\/www\.healthjobsuk\.com)?(\/job\/UK\/[^"'?#]+-v(\d+))[^"']*["']/gi)){
    if(refs.has(a[2]))continue;
    const org=watchGroups.Healthcare.find(n=>key(a[1]).includes(key(n)));
    if(org)links.set(a[2],{org,id:a[2],url:root+a[1]});
  }
  return portalDetails([...links.values()].slice(0,12),async ({org,id,url})=>{
    const r=await fetch(url,{signal:AbortSignal.timeout(5200)});
    if(!r.ok||new URL(r.url).origin!==root||!r.url.includes('-v'+id))return null;
    const page=await r.text(),post=jobSchema(page),text=clean(page);
    if(!/Apply online now|Apply for this job/i.test(text)||/vacancy .*?is now closed|no longer accepting applications/i.test(text))return null;
    const title=clean(page.match(/<title[^>]*>\s*Job vacancy:\s*([^,]+)/i)?.[1]||post.title||'');
    const loc=text.match(/\bTown\s+(.{2,42}?)\s+(?:Salary|Postcode|Closing|Contract)/i)?.[1];
    const end=deadlineFor(post,text.replace(/\bClosing\s+(?=\d{1,2}\/)/i,'Closing date '));
    if(!end||end<=ukTime(Date.now())||!key(text).includes(key(org)))return null;
    const description=text.split(/Job overview/i)[1]?.split(/Applicant requirements|Documents to download/i)[0];
    const j=portalJob(['NHS trusts',org,'health',root,org],sponsors,url,post,{title,description,location:loc?loc+', UK':'United Kingdom',end});
    return j?{...j,id:'trac:'+id}:null;
  });
}

async function trusts(sponsors){
  const directory=trustDirectory(sponsors).catch(()=>null);
  const key=x=>x.toLowerCase().replace(/&/g," and ").replace(/[^a-z0-9]/g,"").replace(/^the/,"");
  const lookup=new Map([...sponsors.values()].filter(s=>/nhs.*trust/i.test(s.name)).map(s=>[key(s.name),s]));
  const now=new Date().toLocaleString("sv-SE",{timeZone:"Europe/London"}).replace(" ","T");
  const jobs=reviewed.flatMap(j=>{
    const sponsor=lookup.get(key(j.employer));
    if(now>=j.closing)return [];
    return [{...j,id:"trac:"+j.applyUrl.split("-v").pop(),platform:"NHS trusts",level:level(j.title,j.description),...details(j.title,j.description,j.location,j.salary),sponsorEntity:sponsor?.name||null,reviewed:"2026-12-24",evidence:['8465993','8402793'].includes(j.applyUrl.split('-v').pop())?'check':j.evidence,evidenceQuote:j.evidence==="considered"?"Applications from job seekers who require sponsorship to work in the United Kingdom (UK) are welcome":"",publishedAt:null}];
  });
  // Original vacancy and Apply links independently checked on 24 December. Never extend this fallback on refresh.
  const reviewedIds=new Set(['8480419','8483003','8374282','8479873','8475392','8465993','8409926','8402793']);
  const reviewUntil='2026-12-25T00:00:00Z';
  const live=await Promise.allSettled(jobs.map(async j=>{
    const ref=j.id.slice(5);
    if(!reviewedIds.has(ref))return null;
    const verifiedCopy=Date.now()<Date.parse(reviewUntil)?{...j,reviewUntil}:null;
    let response;
    try{response=await fetch(j.applyUrl,{signal:AbortSignal.timeout(7000)})}catch{return verifiedCopy}
    if([403,429,500,502,503,504].includes(response.status))return verifiedCopy;
    if(!response.ok||new URL(response.url).hostname!=='www.healthjobsuk.com')return null;
    const html=await response.text(),text=clean(html);
    if(/vacancy (?:you tried to view )?(?:has |is )?(?:now )?closed|no longer accepting applications|applications (?:have )?closed|vacancy is no longer available/i.test(text))return null;
    if(!response.url.includes(ref)||!leadKey(text).includes(leadKey(j.title)))return null;
    if(!/apply (?:now|online|for this job|for this post|for this vacancy)/i.test(text)&&!/apps\.trac\.jobs/i.test(html))return null;
    const publishedAt=html.match(/"datePosted"\s*:\s*"([^"]+)"/i)?.[1]||null;
    const closing=deadlineFor({},text.replace(/\bClosing\s+(?=\d{1,2}\/)/i,'Closing date '))||j.closing;
    if(!publishedAt&&/\b(?:posted on|date posted|publication date)\b/i.test(text))return null;
    return {...j,publishedAt,closing};
  }));
  const verified=live.map(r=>r.value).filter(Boolean);
  const extra=await directory;
  return {jobs:verified.concat(extra||[]),stats:{reviewed:reviewed.length,included:verified.length+(extra?.length||0),directoryRead:extra!==null}};
}

// Only public IT listings with an original advert and a current closing date.
const publicReview=[
  {
    "title": "Application Development and Support Consultant",
    "applyUrl": "https://www.jobsgopublic.com/job/application-development-and-support-consultant-141830",
    "employer": "Hampshire County Council",
    "location": "Winchester",
    "mode": "Hybrid",
    "salary": "£41,985 - £46,565 per year",
    "employmentType": "Permanent",
    "description": "Maintain and develop SAP Service Cloud CRM and customer-facing digital services.",
    "evidence": "silent",
    "evidenceQuote": "",
    "closing": "2027-01-24T23:59:59",
    "reviewUntil": null
  },
  {
    "title": "Teams & Sharepoint Specialist",
    "applyUrl": "https://www.jobsgopublic.com/job/teams-sharepoint-specialist-103978",
    "employer": "Liverpool City Council",
    "location": "Liverpool",
    "mode": "On-site",
    "salary": "£53,051 - £58,543 per year",
    "employmentType": "Full-time",
    "description": "Support Liverpool City Council’s Microsoft Teams and SharePoint platforms.",
    "evidence": "check",
    "evidenceQuote": "Candidates who require sponsorship should evaluate the Home Office eligibility criteria for a Skilled Worker visa before applying.",
    "closing": "2027-01-24T23:59:59",
    "reviewUntil": null
  },
  {
    "title": "Solutions Specialist Smart Ticketing",
    "applyUrl": "https://www.jobsgopublic.com/job/solutions-specialist-smart-ticketing-49634",
    "employer": "Liverpool City Region Combined Authority",
    "location": "Liverpool",
    "mode": "Hybrid",
    "salary": "£48,980 - £53,031 per year",
    "employmentType": "Full-time",
    "description": "Develop and implement digital smart ticketing services with the solutions architecture team.",
    "evidence": "check",
    "evidenceQuote": "this role is unlikely to meet the eligibility requirements for sponsorship",
    "closing": null,
    "reviewUntil": "2026-12-26T00:00:00Z"
  },
  {
    "title": "Developer",
    "applyUrl": "https://www.jobsgopublic.com/job/developer-144306",
    "employer": "Advisory, Conciliation and Arbitration Service",
    "location": "UK · multiple locations",
    "mode": "",
    "salary": "£48,479 - £55,474 per year",
    "employmentType": "Type unspecified",
    "description": "Develop digital services and lead releases, security and accessibility for Acas product teams.",
    "evidence": "no",
    "evidenceQuote": "Acas does not hold a UKVI Sponsorship Licence",
    "closing": null,
    "reviewUntil": "2026-12-26T00:00:00Z"
  },
  {
    "title": "BSMI Application Development Officer",
    "applyUrl": "https://www.jobsgopublic.com/job/bsmi-application-development-officer-142811",
    "employer": "London Borough of Newham",
    "location": "London Borough of Newham",
    "mode": "On-site",
    "salary": "£53,919 - £57,150 per year",
    "employmentType": "Contract / temporary",
    "description": "Design and maintain housing systems for Newham in a 12-month fixed-term role.",
    "evidence": "silent",
    "evidenceQuote": "",
    "closing": "2027-01-17T23:59:59",
    "reviewUntil": null
  },
  {
    "title": "ITSM (ServiceNow) Administrator - 12 Months FTC",
    "applyUrl": "https://www.jobsgopublic.com/job/itsm-servicenow-administrator-12-months-ftc-141866",
    "employer": "Barnet Council",
    "location": "London Borough of Barnet",
    "mode": "Hybrid",
    "salary": "£58,239 - £63,690 per year",
    "employmentType": "Contract / temporary",
    "description": "Administer and improve Barnet Council’s ServiceNow platform and IT service processes.",
    "evidence": "silent",
    "evidenceQuote": "",
    "closing": null,
    "reviewUntil": "2026-12-26T00:00:00Z"
  },
  {
    "title": "IT Application Support Analyst",
    "applyUrl": "https://www.jobsgopublic.com/job/it-application-support-analyst-139530",
    "employer": "DHU Healthcare",
    "location": "Derby",
    "mode": "On-site",
    "salary": "£28,392 per year",
    "employmentType": "Full-time",
    "description": "Investigate application incidents and resolve service requests for DHU Healthcare.",
    "evidence": "silent",
    "evidenceQuote": "",
    "closing": null,
    "reviewUntil": "2026-12-26T00:00:00Z"
  },
  {
    "title": "Systems Management Analyst",
    "applyUrl": "https://www.jobsgopublic.com/job/systems-management-analyst-137594",
    "employer": "Coventry City Council",
    "location": "Coventry",
    "mode": "On-site",
    "salary": "£30,023 - £35,570 per year",
    "employmentType": "Type unspecified",
    "description": "Support Coventry City Council’s business applications across schools, libraries and other services.",
    "evidence": "no",
    "evidenceQuote": "We are currently not offering sponsorship for this role.",
    "closing": null,
    "reviewUntil": "2026-12-26T00:00:00Z"
  }
];
function checkedPublicJobs(sponsors){
  return publicReview.filter(j=>Date.parse(j.reviewUntil||j.closing+'Z')>Date.now()).map(j=>{
    const sponsor=sponsors.get(normaliseName(j.employer));
    return {...details(j.title,j.description,j.location,j.salary),...j,id:'jgp:'+j.applyUrl.split('-').pop(),platform:'Jobs Go Public',agency:false,reviewed:'2026-12-23',level:level(j.title,j.description),sponsorEntity:sponsor?.name||null,sponsorRating:sponsor?.ratings.join('; ')||''};
  });
}
async function publicJobs(sponsors){
  const host='https://www.jobsgopublic.com';
  const page=await fetchText(host+'/jobs/it',8500);
  const paths=[...new Set([...page.matchAll(/href=["'](?:https:\/\/www\.jobsgopublic\.com)?(\/job\/[a-z0-9_-]+-\d+)\/?(?:\?[^"']*)?["']/gi)].map(m=>m[1]))];
  for(const item of publicReview.filter(j=>j.closing)){
    const path=new URL(item.applyUrl).pathname;
    if(!paths.includes(path))paths.push(path);
  }
  const jobs=[];let parsed=0,read=0;
  async function detail(path){
    const url=host+path;
    const html=await fetchText(url,5500);read++;
    const entries=[];
    for(const block of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)){
      try{const obj=JSON.parse(block[1]);entries.push(...[].concat(obj['@graph']||obj))}catch{}
    }
    const j=entries.find(o=>o?.['@type']==='JobPosting');if(!j)return;parsed++;
    const closing=deadlineFor(j,clean(j.description||'')+' '+clean(html));
    if(!closing||closing<=ukTime(Date.now())||/this (?:job|vacancy|advert) (?:has (?:expired|closed)|is no longer available)/i.test(clean(html)))return;
    const employer=clean(j.hiringOrganization?.name||''),title=clean(j.title||''),description=clean(clean(j.description||''));
    if(!employer||!title||!description)return;
    const address=[].concat(j.jobLocation||[])[0]?.address;
    const location=clean(address?.addressLocality||address?.addressRegion||'UK');
    const sponsor=sponsors.get(normaliseName(employer));
    const evidence=sponsorshipEvidence(description),pay=j.baseSalary?.value;
    const salary=j.baseSalary?.currency==='GBP'&&pay?.unitText==='YEAR'&&Number(pay.minValue||pay.value)?'£'+Number(pay.minValue||pay.value).toLocaleString('en-GB')+(Number(pay.maxValue)?' – £'+Number(pay.maxValue).toLocaleString('en-GB'):'')+' per year':'';
    jobs.push({id:'jgp:'+path.split('-').pop(),platform:'Jobs Go Public',employer,title,description:summary(description).slice(0,800),longText:description,location,applyUrl:url,agency:false,
      ...details(title,description,location,salary,j.jobLocationType),salary,employmentType:employmentType(String(j.employmentType||'').replace(/_/g,' '),title,description),
      sponsorEntity:sponsor?.name||null,sponsorRating:sponsor?.ratings.join('; ')||'',evidence,evidenceQuote:findEvidenceQuote(description,evidence),level:level(title,description),
      publishedAt:j.datePosted||null,updatedAt:j.dateModified||null,closing});
  }
  for(let i=0;i<Math.min(paths.length,18);i+=6)await Promise.allSettled(paths.slice(i,i+6).map(detail));
  if(!jobs.length)throw Error('IT links '+paths.length+', read '+read+', structured '+parsed+', open 0');
  return jobs;
}
// Public reads share one feed snapshot per 30-minute UTC window.
// Store compressed JSON to stay below the runtime cache item limit.
const {gzipSync,gunzipSync}=require('node:zlib');
const windowMs=30*60*1000;
function postingWindow(now=Date.now()){
 const calendar=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'});
 const [year,month,day]=calendar.format(now).split('-').map(Number);
 const last=new Date(Date.UTC(year,month-2,0)).getUTCDate();
 const date=new Date(Date.UTC(year,month-3,Math.min(day,last))).toISOString().slice(0,10);
 const midnight=Date.parse(date+'T00:00:00Z');
 const offset=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',hour:'2-digit',hourCycle:'h23'}).format(midnight));
 const lower=midnight-offset*3600000;
 const currentUK=new Date(now).toLocaleString('sv-SE',{timeZone:'Europe/London'}).replace(' ','T');
 return j=>{
   if(j.closing&&j.closing<=currentUK)return false;
   if(!j.publishedAt)return Boolean(j.closing&&/^20\d\d-\d\d-\d\dT\d\d:\d\d/.test(j.closing)&&Number.isFinite(Date.parse(j.closing)));
 if(typeof j.publishedAt!=='string'||!/^\d{4}-\d{2}-\d{2}(?:T| |$)/.test(j.publishedAt))return false;
 const stamp=Date.parse(j.publishedAt);return stamp>=lower&&stamp<=now};
}
const cacheKey='sponsorpath-uk50-v5';
const collectorVersion='portalkit-5c6ef68-v3';
let inflight;
// Cache the text separately so opening a listing never triggers another board crawl.
async function splitDescriptions(result,cache){
  const groups=new Map(), batch=Date.parse(result.checkedAt);
  result.jobs.forEach((job,i)=>{
    const text=job.longText;
    delete job.longText;
    if(!cache||!text||text===job.description)return;
    const group=Math.floor(i/100);
    if(!groups.has(group))groups.set(group,{});
    groups.get(group)[i]=text.slice(0,24000);
  });
  await Promise.allSettled([...groups].map(async ([group,items])=>{
    const packed=gzipSync(JSON.stringify(items)).toString('base64');
    if(packed.length>1900000)return;
    await cache.set('job-text-'+batch+'-'+group,packed,{ttl:28800});
    for(const i of Object.keys(items))result.jobs[i].detailKey=batch+'-'+i;
  }));
}
async function readDescription(key,res){
  const m=/^(\d{13})-(\d{1,4})$/.exec(key);
  if(m&&Number(m[2])<2300){
    try{
      const cache=(await import('@vercel/functions')).getCache();
      const packed=await cache.get('job-text-'+m[1]+'-'+Math.floor(Number(m[2])/100));
      const description=packed&&JSON.parse(gunzipSync(Buffer.from(packed,'base64')).toString())[m[2]];
      if(description){
        res.setHeader('Cache-Control','public, max-age=1800, s-maxage=3600');
        return res.status(200).json({description,...advertEvidence(description)});
      }
    }catch{}
  }
  return res.status(404).json({error:'Description unavailable'});
}
const jobArchive = require('../lib/job-archive.cjs');
const { withViewToken } = require('../lib/view-token.cjs');
const REFRESH_INTERVAL = jobArchive.RECENT_MS;
let nextRefreshAttempt = 0;
const due = checkedAt => Math.floor(Date.parse(checkedAt)/REFRESH_INTERVAL) !== Math.floor(Date.now()/REFRESH_INTERVAL);

async function readHomeSnapshot(cache){
  try {
    const packed=await cache.get(cacheKey)||await cache.get('sponsorpath-uk50-v4');
    if(packed){
      const candidate=JSON.parse(gunzipSync(Buffer.from(packed,'base64')).toString());
      if(candidate.jobs?.length&&Number.isFinite(Date.parse(candidate.checkedAt)))return candidate;
    }
  }catch(error){console.warn('Local snapshot cache read failed',error.name)}
  return jobArchive.readSnapshot().catch(error=>{console.warn('Persistent snapshot unavailable',error.name);return null});
}

function keepJobsFromFailedSources(result,previous){
  if(!previous?.jobs)return;
  const failed=new Set(result.issues.map(issue=>normaliseName(issue.source)));
  const index=jobArchive.indexJobs(result.jobs);
  const recent=postingWindow();
  for(const job of previous.jobs){
    if(!failed.has(normaliseName(job.employer))||!recent(job))continue;
    const keys=jobArchive.jobKeys(job);
    if(keys.some(key=>index.has(key)))continue;
    const retained={...job};
    if(retained.detailKey&&Date.now()-Date.parse(previous.checkedAt)>25200000)delete retained.detailKey;
    result.jobs.push(retained);
    keys.forEach(key=>index.set(key,retained));
  }
}

function refreshJobs(previous,cache){
  if(inflight)return inflight;
  if(previous&&Date.now()<nextRefreshAttempt)return Promise.resolve(previous);
  nextRefreshAttempt=Date.now()+10*60000;
  inflight=(async()=>{
    try {
      const result=await collect(previous);
      await splitDescriptions(result,cache);
      if(result.jobs.length<100||result.healthySourceCount<result.sourceCount*0.75||!result.registerAvailable){
        if(previous)throw Error('Incomplete employer or sponsor-register refresh');
        return {...result,snapshot:'partial'};
      }
      keepJobsFromFailedSources(result,previous);
      const packed=gzipSync(JSON.stringify(result)).toString('base64');
      const writes=await Promise.allSettled([
        packed.length<1950000?cache.set(cacheKey,packed,{ttl:172800}):Promise.resolve(),
        jobArchive.writeSnapshot(result)
      ]);
      for(const write of writes)if(write.status==='rejected')console.warn('Snapshot write failed',write.reason?.name);
      return {...result,snapshot:'refreshed'};
    }catch(error){
      if(!previous)throw error;
      return {...previous,snapshot:'fallback'};
    }
  })().finally(()=>{inflight=null});
  return inflight;
}

function validDiscoveryRecord(job){
  return job.extraMethod!=='employer-discovery'||job.platform!=='Workday'||job.boardCountryVerified===true;
}
function combineSavedJobs(base,saved){
  const index=jobArchive.indexJobs(base);
  const now=Date.now(),uk=ukTime(now);
  for(const stored of saved.jobs){
    const {feedText,...job}=stored;
    if(!validDiscoveryRecord(job)||!jobArchive.isOpen(job,now,uk)||!extraEmployers.recentlyObserved(job,now))continue;
    if(!job.evidenceSource)Object.assign(job,advertEvidence(feedText||''));
    const keys=jobArchive.jobKeys(job);
    const match=keys.map(key=>index.get(key)).find(Boolean);
    if(match){
      if(job.description?.length>match.description?.length&&!match.detailKey)match.description=job.description;
      continue;
    }
    base.push(job);
    keys.forEach(key=>index.set(key,job));
  }
  return base;
}

// The only external discovery inputs are GOV.UK and fixed official careers pages.
// A link can select a tenant on a supported application host, never a fetch host.
const companyPages=[
  ['Cleo','https://web.meetcleo.com/uk/careers','cleo','Cleo AI Limited','finance'],
  ['LHV Bank','https://www.lhv.com/about/careers','lhvuk|lhvbank','LHV Bank Limited','finance'],
  ['GoCardless','https://gocardless.com/careers/','gocardless','GoCardless Ltd','finance'],
  ['Capital on Tap','https://www.capitalontap.com/en/careers/','capitalontap','New Wave Capital Limited','finance'],
  ['Ebury','https://ebury.com/company/careers/job-board','ebury','Ebury Partners UK Limited','finance'],
  ['Marshmallow','https://www.marshmallow.com/careers','marshmallow','Marshmallow Financial Services Limited','finance'],
  ['Monument Bank','https://www.monument.co/careers','monument|monumentbank','Monument Bank Limited','finance'],
  ['TrueLayer','https://www.truelayer.com/careers/','truelayer','TrueLayer Limited','finance'],
  ['Freetrade','https://www.freetrade.io/careers','freetrade','Freetrade Limited','finance'],
  ['Deliveroo','https://careers.deliveroo.co.uk/join-the-team/','deliveroo','Roofoods Ltd','retail'],
  ['Octopus Energy Group','https://octopus.energy/careers/','octopusenergy|octoenergy','Octopus Energy Limited','engineering']
];
const tenants={greenhouse:['job-boards.greenhouse.io','boards.greenhouse.io','job-boards.eu.greenhouse.io'],ashby:['jobs.ashbyhq.com'],lever:['jobs.lever.co'],workable:['apply.workable.com']};
function directLink(value,source){
  try{
    const u=new URL(value),parts=u.pathname.split('/');
    if(u.protocol!=='https:'||u.username||u.password||u.port||!tenants[source.kind]?.includes(u.hostname)||parts[1]?.toLowerCase()!==source.board.toLowerCase())return false;
    const path=parts.slice(2).join('/');
    return source.kind==='greenhouse'?/^jobs\/\d+\/?$/.test(path):source.kind==='workable'?/^j\/[a-z0-9]+\/?$/i.test(path):/^[a-f0-9-]{32,36}\/?$/i.test(path);
  }catch{return false}
}
const boardKey=s=>s.kind+':'+s.board.toLowerCase();
async function officialBoard([employer,careerUrl,allowed,legal,sector]){
  const res=await fetch(careerUrl,{redirect:'error',signal:AbortSignal.timeout(4200)});
  if(!res.ok||!res.headers.get('content-type')?.includes('text/html'))return;
  const html=(await res.text()).slice(0,1800000);
  for(const m of html.matchAll(/<(?:a|iframe)\b[^>]*?\s(?:href|src)=["']https:\/\/([a-z0-9.-]+)\/([a-z0-9._-]{2,64})(?=[/?#"'])/gi)){
    const host=m[1].toLowerCase(),board=m[2];
    const kind=Object.keys(tenants).find(k=>tenants[k].includes(host));
    if(!kind||!allowed.split('|').includes(board.toLowerCase()))continue;
    return {kind,board,employer,careerUrl,legalNames:[legal,legal.replace(/ Ltd$/,' Limited'),legal.replace(/ Limited$/,' Ltd')],sector,agency:false,group:employer==='Octopus Energy Group',discovered:'careers'};
  }
}
function sponsorCandidates(sponsors){
  const candidates=new Map();
  for(const {name} of sponsors.values()){
    if(!/^[a-z0-9 &.-]{5,52}$/i.test(name)||!/(software|technolog|digital|fintech|analytics|payments|games|gaming|cyber|robotics|cloud|biotech|bank |data |healthtech|insurance|ecommerce|semiconductor|renewable|aerospace|telecom|logistics|engineering|pharmaceutical|energy systems)/i.test(name)||/recruit|staffing|hiring|jobs|portal|careers|talent|employment|placement|agency|resourc|outsourc|headhunt|sponsor|manpower|personnel|selection/i.test(name))continue;
    const board=name.toLowerCase().replace(/ (limited|ltd\.?|plc)$/,'').replace(/[^a-z0-9]/g,'');
    if(board.length<6||board.length>30)continue;
    candidates.set(board,candidates.has(board)?null:name);
  }
  return [...candidates].filter(x=>x[1]);
}
async function discover(sponsors){
  const slot=Math.floor(Date.now()/windowMs),key='employer-discovery-2';
  let store,previous;
  try{store=(await import('@vercel/functions')).getCache();previous=await store.get(key)}catch{}
  if(previous?.slot===slot&&Array.isArray(previous.sources))return previous;
  const known=new Set(SOURCES.map(boardKey)),found=[];
  function add(s){if(!s||known.has(boardKey(s)))return;known.add(boardKey(s));found.push(s)}
  const pages=Promise.allSettled(companyPages.map(officialBoard));
  const pool=sponsorCandidates(sponsors),batch=24;
  // Preserve the seven-day discovery history across the old three-hour slot format.
  const prior=(previous?.sources||[])
    .map(s=>({...s,slot:Math.floor(s.slot*(previous.windowMs||10800000)/windowMs)}))
    .filter(s=>s.discovered==='register'&&sponsors.has(normaliseName(s.employer))&&(slot-s.slot)*windowMs<7*86400000);
  const start=(previous?.cursor||0)%Math.max(1,pool.length);
  const sample=pool.slice(start,start+batch);
    // Look for public Lever boards alongside Greenhouse. Require the registered company name in the advert.
  const leverChecks=Promise.allSettled(sample.slice(0,8).map(async ([board,name])=>{
    if(known.has('lever:'+board))return;
    const response=await fetch('https://api.lever.co/v0/postings/'+board+'?mode=json&limit=10',{redirect:'error',signal:AbortSignal.timeout(2300)});
    if(!response.ok)return;
    const rows=await response.json();
    const legal=x=>' '+normaliseName(clean(x)).replace(/\blimited\b/g,'ltd')+' ';
    if(!Array.isArray(rows)||!rows.some(j=>legal(j.descriptionPlain||j.description||'').includes(legal(name))))return;
    add({kind:'lever',board,employer:name,legalNames:[name],careerUrl:'https://jobs.lever.co/'+board,agency:false,discovered:'register',requireEntity:true,slot});
  }));
  const stop=Date.now()+4800;
  let checked=0,visited=0;
  for(let i=0;i<sample.length&&Date.now()<stop;i+=4){
    await Promise.allSettled(sample.slice(i,i+4).map(async ([board,name])=>{
      visited++;if(known.has('greenhouse:'+board))return;
      checked++;
      const url='https://boards-api.greenhouse.io/v1/boards/'+board;
      const res=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(1400)});
      if(!res.ok)return;
      const data=await res.json();
      // Never infer the registered entity from a similar trading name.
      const legal=x=>normaliseName(x).replace(/ limited$/,' ltd');
      if(typeof data.name!=='string')return;
      const same=legal(data.name)===legal(name);
      // A short brand is insufficient on its own. Require the full legal name in each advert.
      const brand=legal(name).replace(/ (ltd|plc)$/,'');
      if(!same&&(brand.length<7||legal(data.name)!==brand))return;
      add({kind:'greenhouse',board,employer:name,legalNames:[name],careerUrl:'https://job-boards.greenhouse.io/'+board,agency:false,discovered:'register',requireEntity:!same,slot});
    }));
  }
  for(const result of await pages)add(result.value);
  await leverChecks;
  prior.forEach(add);
  const result={slot,windowMs,cursor:pool.length?(start+visited)%pool.length:previous?.cursor||0,checked,pages:companyPages.length,sources:found.slice(0,56)};
  if(sponsors.size&&store)try{await store.set(key,result,{ttl:604800})}catch{}
  return result;
}

// Compare complete direct feeds only. A new board or expired baseline never counts as a new job.
async function markRecentActivity(outcomes){
  const now=Date.now(),week=7*86400000,key='sp-direct-observations-v1';
  let store,prior;
  try{store=(await import('@vercel/functions')).getCache();const packed=await store.get(key);if(packed)prior=JSON.parse(gunzipSync(Buffer.from(packed,'base64')).toString())}catch{}
  const boards=new Map(prior?.boards||[]), ids=new Map(prior?.ids||[]);
  for(const {source,jobs,error} of outcomes){
    if(error||!jobs.length||!['greenhouse','ashby','workable','lever','smart','public'].includes(source.kind))continue;
    const board=source.kind+':'+source.board;
    const comparable=!['smart','public'].includes(source.kind)&&now-(boards.get(board)||0)<6*3600000;
    for(const j of jobs){
      if(!j)continue;
      const known=ids.get(j.id);
      const first=known?known[0]:comparable?now:0;
      const dated=Boolean(j.publishedAt||known?.[2]);
      ids.set(j.id,[first,now,dated]);
      if(!j.publishedAt&&(dated||(first&&now-first>62*86400000)))j.wasDated=true;
      if(dated)continue;
      const update=Date.parse(j.updatedAt);
      if(j.updatedAt&&!(update<=now&&now-update<=week))continue;
      if(first&&now-first>62*86400000)continue;
      if(update||first&&first<=now&&now-first<=week){
        j.activityAt=new Date(update||first).toISOString();
        j.activityKind=update?'Updated':'First seen';
      }
    }
    boards.set(board,now);
  }
  try{
    const state={boards:[...boards],ids:[...ids].filter(([,v])=>now-v[1]<62*86400000)};
    if(store)await store.set(key,gzipSync(JSON.stringify(state)).toString('base64'),{ttl:604800});
  }catch{console.warn('First-seen history unavailable')}
}
// Public, employer-specific career sites. Never accept an arbitrary host from a request.
// UK IT hiring watchlist, selected by sector. Coverage is measured from each checked snapshot.
const watchGroups={
  "Banking & finance": [
    "Lloyds Banking Group",
    "JPMorgan Chase",
    "HSBC",
    "LSEG",
    "Barclays",
    "Starling Bank",
    "Monzo",
    "Wise",
    "Legal & General",
    "Santander",
    "MUFG",
    "Hargreaves Lansdown"
  ],
  "Technology": [
    "Microsoft",
    "OpenAI",
    "MongoDB",
    "Palantir",
    "Twilio",
    "Synthesia",
    "AVEVA",
    "Graphcore",
    "Wayve",
    "Quantexa"
  ],
  "Consulting & services": [
    "Deloitte",
    "EY",
    "Capgemini",
    "PA Consulting",
    "Version 1",
    "Experian",
    "Endava",
    "NEC"
  ],
  "Retail & digital commerce": [
    "Amazon",
    "ASOS",
    "Frasers Group",
    "Trainline",
    "loveholidays",
    "Procter & Gamble"
  ],
  "Healthcare": [
    "Chesterfield Royal Hospital NHS Foundation Trust",
    "Gloucestershire Health and Care NHS Foundation Trust",
    "Liverpool University Hospitals NHS Foundation Trust",
    "Cornwall Partnership NHS Foundation Trust",
    "Cheshire and Wirral Partnership NHS Foundation Trust",
    "Harrogate and District NHS Foundation Trust"
  ],
  "Telecom & engineering": [
    "BT Group",
    "AECOM",
    "Saab",
    "Assystem"
  ],
  "Sports & gaming": [
    "Entain",
    "Playtech",
    "Fanatics Betting & Gaming",
    "Sportradar"
  ]
};
const watchNames=new Set(Object.values(watchGroups).flat());
const focusBoards=[
 ['Amazon Jobs','Amazon','retail','https://atoz.amazon/en-gb/jobs/search'],
 ['Avature','Deloitte','consulting','https://apply.deloitte.co.uk/UKCareers/','Deloitte LLP'],
 ['Barclays Careers','Barclays','finance','https://search.jobs.barclays/search-jobs/data%2520analyst/22545/1'],
 ['Microsoft Careers','Microsoft','tech','https://apply.careers.microsoft.com/careers']
];
function checkWatchlist(outcomes,trust){
  return Object.entries(watchGroups).flatMap(([sector,names])=>names.map(name=>{
    const rows=outcomes.filter(o=>o.source.employer===name);
    const trustBoard=sector==='Healthcare';
    const attempted=trustBoard?reviewed.some(j=>j.employer===name):rows.length>0;
    const problem=trustBoard?Boolean(trust.stats.errors?.length):rows.length>0&&rows.every(o=>o.error);
    const boards=trustBoard?['HealthJobsUK advert checks']:[...new Set(rows.map(o=>o.source.kind))];
    return {name,sector,boards,attempted,problem};
  }));
}

async function directUK(site,register){
  const [,employer,,home]=site,origin=new URL(home).origin;
  const entries=new Map(),slot=Math.floor(Date.now()/windowMs);
  const put=(path,title,loc,posted)=>{
    if(!path||!title||!portalIT.test(title))return;
    const u=new URL(path,home);if(u.origin!==origin||u.username||u.password)return;
    if(!/^\/(?:en-gb\/jobs\/job\/\d+|UKCareers\/JobDetail\/[^/]+\/\d+|job\/[^/]+\/[^/]+\/\d+\/\d+|careers\/job\/\d+)\/?$/i.test(u.pathname))return;
    entries.set(u.pathname,{url:u.origin+u.pathname,title:clean(title),location:loc,posted});
  };
  const query=['data analyst','software engineer','data engineer','devops'][slot%4];
  const search=async url=>fetchText(url,5200).catch(()=>'');
  const json=async url=>{try{return JSON.parse(await search(url))}catch{return null}};
  if(employer==='Deloitte'){
    const pages=await Promise.all([search(home),search(home+'SearchJobs/?jobRecordsPerPage=20&jobOffset='+(1+slot%26)*20),search(home+'SearchJobs/?jobRecordsPerPage=20&search='+encodeURIComponent(query))]);
    for(const html of pages){
      const links=[...html.matchAll(/href=["']([^"']*\/UKCareers\/JobDetail\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/ig)];
      for(const [i,a] of links.entries()){
        const text=clean(html.slice(a.index,links[i+1]?.index||html.length).slice(0,4300));
        const posted=parseDeadline(text.match(/Posted\s*:\s*(\d{1,2}[ -][a-z]+[ -]20\d\d)/i)?.[1])?.slice(0,10);
        const label=clean(a[2]),place=text.split('|')[0].split(label).pop().trim();
        if(posted&&!postingWindow()({publishedAt:posted}))continue;
        put(a[1],label,place&&place.length<170?place:null,posted);
      }
    }
  }else if(employer==='Barclays'){
    const pages=await Promise.all([search(home),search(origin+'/search-jobs?acm=ALL&alrpm=2635167&ascf='),search(origin+'/search-jobs/'+encodeURIComponent(encodeURIComponent(query))+'/13015/1')]);
    for(const html of pages)for(const a of html.matchAll(/href=["']([^"']*\/job\/([^/"']+)\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/ig)){
      if(/^(glasgow|london|knutsford|northampton|birmingham|manchester|leeds|bournemouth|edinburgh|sunderland|liverpool|cardiff|stirling|poole|radbroke|milton-keynes)$/i.test(a[2]))put(a[1],clean(a[3]),a[2]+', UK');
    }
  }else if(employer==='Microsoft'){
    const pages=await Promise.all(['',query].map(q=>json(origin+'/api/pcsx/search?'+new URLSearchParams({domain:'microsoft.com',query:q,location:'United Kingdom',start:'0',num:'20',sort_by:'recent'}))));
    for(const page of pages)for(const x of page?.data?.positions||[]){
      const loc=[x.location,...(Array.isArray(x.locations)?x.locations:[])].find(v=>typeof v==='string'&&portalUK(v));
      if(loc&&/^\d+$/.test(x.id))put('/careers/job/'+x.id,x.name||x.title,loc,parseDeadline(x.postedTs)?.slice(0,10));
    }
  }else{
    const pages=await Promise.all(['',query].map(q=>json('https://www.amazon.jobs/en/search.json?'+new URLSearchParams({'country[]':'GBR',base_query:q,offset:'0',result_limit:'50',sort:'recent'}))));
    for(const page of pages)for(const x of page?.jobs||[]){
      const id=String(x.id_icims||x.id||'');
      if(/^\d+$/.test(id)&&/^(?:GBR?|UK|United Kingdom)$/i.test(x.country_code||x.country||''))put('/en-gb/jobs/job/'+id,x.title,(x.city||'')+', UK',x.posted_date);
    }
    const html=await search(home+'?filters='+encodeURIComponent(JSON.stringify([{filterName:'country',filterValues:['GBR']}])));
    for(const a of html.matchAll(/href=["']([^"']*\/jobs\/job\/\d+)["'][^>]*>([\s\S]*?)<\/a>/ig))put(a[1],clean(a[2]));
  }
  if(!entries.size)throw Error('No readable IT advert links in the current search');
  return portalDetails([...entries.values()].sort(portalOrder).slice(0,9),async row=>{
    const response=await fetch(row.url,{signal:AbortSignal.timeout(5000)});
    if(!response.ok||new URL(response.url).origin!==origin||new URL(response.url).pathname.replace(/\/$/,'')!==new URL(row.url).pathname.replace(/\/$/,''))throw Error('Advert unavailable');
    const html=await response.text(),text=clean(html),post=jobSchema(html);
    if(/no longer (?:accepting applications|available)|vacancy has closed|job has expired|position has been filled/i.test(text))return null;
    if(employer==='Deloitte'){
      const loc=text.match(/Location\s*:\s*(.{2,180}?)\s+Business Line\s*:/i)?.[1]||row.location;
      const id=row.url.split('/').filter(Boolean).pop();
      if(!loc||!text.toLowerCase().includes('job description')||!html.includes(id)||!/\bapply\b/i.test(text))return null;
      if(!/belfast|london|bristol|edinburgh|glasgow|leeds|birmingham|manchester|cardiff|newcastle|reading|cambridge|nottingham|aberdeen|milton keynes|united kingdom|ipswich|liverpool|sheffield|southampton|nationwide/i.test(loc))return null;
      const published=parseDeadline(text.match(/Date published\s*:\s*(\d{1,2}[ -][a-z]+[ -]20\d\d)/i)?.[1])?.slice(0,10)||row.posted;
      const description=text.split(/Job description/i)[1]?.split(/Share this job|Back to jobs/i)[0];
      return portalJob(site,register,row.url,{datePosted:published||post.datePosted,validThrough:post.validThrough},{title:row.title,location:loc+', UK',description});
    }
    if(employer==='Microsoft'&&!post.description){
      const detail=await json(origin+'/api/pcsx/position_details?domain=microsoft.com&position_id='+row.url.split('/').pop());
      const p=detail?.data?.position||detail?.data;
      if(!p?.description||p.isClosed||p.isActive===false)return null;
      row.description=p.description;
    }
    if(!post.description&&!row.description)return null;
    return portalJob(site,register,row.url,post,row);
  });
}

const enterpriseBoards=[
  ...focusBoards,
  ...[
    ['lbg.wd3','LBG_Careers','Lloyds Banking Group','finance'],['lseg.wd3','Careers','LSEG','finance'],
    ['hastingsdirect.wd3','External_Careers','Hastings Direct','finance'],['ceh.wd3','ceh_careers','UK Centre for Ecology & Hydrology','public'],
    ['hl.wd1','Corporate','Hargreaves Lansdown','finance'],['mufgub.wd3','mufg-careers','MUFG','finance'],
    ['santander.wd3','SantanderCareers','Santander','finance'],['ing.wd3','ICSGBLCOR','ING','finance'],
    ['gresearch.wd103','G-Research','G-Research','finance'],['ig.wd103','ext_ig','IG Group','finance'],
    ['rsmuk.wd103','RSM','RSM UK','consulting'],['aveva.wd3','AVEVA_careers','AVEVA','tech'],
    ['boeing.wd1','EXTERNAL_CAREERS','Boeing','engineering'],['pg.wd5','1000','Procter & Gamble','retail'],
    ['ncratleos.wd1','ext_intern_EMEA','NCR Atleos','tech'],['issgovernance.wd1','ISScareers','ISS Governance','finance'],
    ['saabgroup.wd116','Saab_careers','Saab','engineering']
  ].map(([host,board,name,sector])=>['Workday',name,sector,'https://'+host+'.myworkdayjobs.com/'+board]),
  ...[
    ['jpmc.fa','CX_1001','JPMorgan Chase','finance'],['ejqe.fa.em2','CX_1','Canon','tech'],
    ['hccz.fa.em3','CX_2','Pearson','education'],['fa-euup-saasfaprod1.fa.ocs','CX_1','ITV','media'],
    ['fa-evad-saasfaprod1.fa.ocs','ef','EF / Hult','education'],['fa-ertb-saasfaprod1.fa.ocs','CX_2001','Photon','tech'],
    ['geduglobal-iabmbn.fa.ocs','GEDU','GEDU','education'],['hdga.fa.em3','lucygroup','Lucy Group','engineering']
  ].map(([host,site,name,sector])=>['Oracle Cloud HCM',name,sector,'https://'+host+'.oraclecloud.com/hcmUI/CandidateExperience/en/sites/'+site]),
  ['SAP SuccessFactors','BT Group','tech','https://jobs.bt.com/BT/search/','British Telecommunications plc'],
  ['SAP SuccessFactors','Capgemini','consulting','https://careers.capgemini.com/search/','Capgemini UK plc'],
  ['SAP SuccessFactors','EY','consulting','https://careers.ey.com/ey/search/','Ernst & Young LLP'],
  ['SAP SuccessFactors','HSBC','finance','https://apply.careers.hsbc.com/search/'],
  ...[['kingfisher2','Kingfisher'],['bandq','B&Q'],['odgers','Odgers'],['consilio','Consilio'],['rws','RWS'],['changegrowlive','Change Grow Live'],['uk-merlinentertainments','Merlin Entertainments']].map(([key,name])=>['iCIMS',name,'other','https://careers-'+key+'.icims.com/jobs/search']),
  ['iCIMS','URBN','retail','https://homeoffice-eu-urbn.icims.com/jobs/search'],
  ['Oracle Taleo','easyJet','travel','https://easyjet.taleo.net/careersection/2/jobsearch.ftl'],
  ['Oracle Taleo','BAE Systems','engineering','https://baesystems.taleo.net/careersection/bae_external_mobile/jobsearch.ftl'],
  ['Oracle Taleo','UnitedHealth Group','health','https://uhg.taleo.net/careersection/10640/jobsearch.ftl'],
  ['PageUp','Flight Centre','travel','https://careers.pageuppeople.com/889/cw/en/search/'],
  ['Avature','TotalEnergies','engineering','https://totalenergies.avature.net/en_US/careers/SearchJobs'],
  ['Avature','Bloomberg','finance','https://careers.bloomberg.com/careers/SearchJobs'],
  ['Avature','Macquarie','finance','https://careers.macquarie.com/en_US/careers/SearchJobs']
];

const portalIT=/robotics|mechanical engineer|service ?now|solution design|analyst|analytics|informatics|data|developer|software|devops|platform engineer|architect|technolog|cloud|cyber|systems? engineer|security engineer|machine learning|business intelligence|IT support|Power BI|QA engineer|programmer|full.stack|front.end|back.end|site reliability|test engineer|digital|SAP |Python|Java |graduate engineer/i;
const portalUK=s=>/\b(?:United Kingdom|Great Britain|GBR?|UK|England|Scotland|Wales|Northern Ireland)\b/i.test(s)||(!/\b(?:USA|Canada|Ontario|Australia|MA|TX|US|India|Ireland|Singapore|France|Germany|Poland|Spain|Romania|China|Philippines)\b/i.test(s)&&inUk(s));
const portalOrder=(a,b)=>Number(/data analyst|graduate|junior|early career|apprentice|entry.level|intern\b/i.test(b.title))-Number(/data analyst|graduate|junior|early career|apprentice|entry.level|intern\b/i.test(a.title));
function jobSchema(html){
  for(const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)){
    try{const root=JSON.parse(m[1]);const job=[].concat(root['@graph']||root).find(j=>[].concat(j?.['@type']).includes('JobPosting'));if(job)return job}catch{}
  }
  return {};
}
function portalJob(site,register,url,job,fallback={}){
  const [platform,employer,sector,home,legal]=site;
  const u=new URL(url);
  if(u.origin!==new URL(home).origin||u.username||u.password)return null;
  const title=clean(job.title||fallback.title||'').replace(/^Job Title:\s*/i,''),description=clean(clean(job.description||fallback.description||''));
  if(!portalIT.test(title)||description.length<60||/this (?:job|vacancy|position) (?:is (?:no longer available|closed)|has (?:expired|closed))|no longer accepting applications/i.test(description))return null;
  const places=[].concat(job.jobLocation||[]).map(x=>{
    const a=x?.address||x||{},country=a.addressCountry?.name||a.addressCountry||'';
    if(country&&!/^(?:GBR?|United Kingdom|UK|Great Britain|England|Scotland|Wales|Northern Ireland)$/i.test(country))return '';
    return [a.addressLocality,a.addressRegion,/^GBR?$/i.test(country)?'UK':country].filter(Boolean).join(', ');
  });
  let location=clean(places.find(portalUK)||(!places.length&&fallback.location)||'');
  location=location.replace(/\s+Other locations:.*$/i,'').replace(/,\s*(?:UK|GBR?),\s*UK$/i,', UK').replace(/,\s*,/g,',');
  if(!portalUK(location))return null;
  if(!inUk(location))location+=', UK';
  const entity=legalName(job.hiringOrganization?.legalName || job.hiringOrganization?.name || fallback.entity);
  const identified=entity||legalName(legal)||hiringEmployer({employer,applyUrl:url,location});
  const names=[identified].filter(Boolean);
  const source={kind:'reviewed',board:u.hostname,careerUrl:url,employer,sector,agency:false,legalNames:names};
  const sponsor=findSponsor(source,register);
  const j=baseJob(source,sponsor,job,{id:url,url,title,location,description,publishedAt:job.datePosted||fallback.posted||null,updatedAt:job.dateModified||null,type:[].concat(job.employmentType||fallback.type||'').join(' ').replace(/_/g,' '),legalEmployer:identified});
  if(!j)return null;
  if(fallback.end)j.closing=[j.closing,parseDeadline(fallback.end)].filter(Boolean).sort()[0]||null;
  return {...j,platform,sourceUrl:home,groupBoard:!sponsor&&!legal&&!entity};
}
async function boardRequest(url,options={}){
  const r=await fetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(4400)});
  if(!r.ok)throw Error('Career board HTTP '+r.status);
  return r;
}
async function fromWorkday(site,register){
  const home=new URL(site[3]);const root=home.origin+'/wday/cxs/'+home.hostname.split('.')[0]+home.pathname;
  const load=async(searchText,appliedFacets={},offset=0)=>(await boardRequest(root+'/jobs',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({appliedFacets,limit:20,offset,searchText})})).json();
  const kitBoard=crawlerSites.includes(site);
  let list=await load(kitBoard?'United Kingdom':'');
  const facets=(list.facets||[]).flatMap(f=>[f,...(f.values||[])]);
  const country=facets.find(f=>f.facetParameter==='locationCountry');
  const uk=country?.values?.find(v=>/United Kingdom/i.test(v.descriptor));
  if(!kitBoard&&list.total>20)list=uk?await load('',{locationCountry:[uk.id]}):await load('United Kingdom');
  const rows=list.jobPostings||[];
  if(!kitBoard&&uk&&list.total>20){const page=1+Math.floor(Date.now()/windowMs)%Math.ceil((list.total-20)/20);try{rows.push(...(await load('',{locationCountry:[uk.id]},page*20)).jobPostings)}catch{}}
  if(site[1]==='Santander'){
    const local=await Promise.allSettled(['Milton Keynes','Santander UK','London','Redhill'].map(q=>load(q)));
    const ids=new Set(rows.map(x=>x.externalPath));
    for(const p of local)for(const x of p.value?.jobPostings||[])if(!ids.has(x.externalPath)){rows.push(x);ids.add(x.externalPath)}
  }
  const candidates=rows.filter(x=>(!kitBoard||portalUK(x.locationsText)||/united.kingdom|london|manchester|UK-|GBR-|reading-|edinburgh|cambridge-|nottingham|bristol/i.test(x.externalPath))&&portalIT.test(x.title)&&/^\/job\//.test(x.externalPath)).sort(portalOrder);
  if(site[1]==='Santander')candidates.sort((a,b)=>Number(/milton.keynes|redhill|london|united kingdom/i.test(b.externalPath+' '+b.locationsText))-Number(/milton.keynes|redhill|london|united kingdom/i.test(a.externalPath+' '+a.locationsText)));
  return portalDetails(candidates.slice(0,kitBoard?4:6),async row=>{
    const data=await (await boardRequest(root+row.externalPath)).json(),d=data.jobPostingInfo;
    if(!d||d.canApply===false||d.isActive===false)return null;
    const location=[d.location,...(d.additionalLocations||[]),row.locationsText].filter(Boolean).find(portalUK)||d.location;
    const countryName=d.country?.descriptor||d.country?.name;
    if(countryName&&!/United Kingdom|Great Britain|^GBR?$/i.test(countryName)&&!d.additionalLocations?.some(portalUK))return null;
    const loc=(countryName&&/United Kingdom/i.test(countryName)||site[1]==='Santander'&&/milton keynes|redhill|united kingdom/i.test(location))?location+', UK':location;
    const url=home.href+row.externalPath;
    return portalJob(site,register,url,{}, {title:d.title,location:loc,description:d.jobDescription,posted:d.startDate,end:d.endDate,type:d.timeType,entity:d.legalEmployer?.name||d.legalEmployerName});
  });
}
async function portalDetails(rows,one){
  const all=await Promise.allSettled(rows.map(one));
  if(rows.length&&all.every(x=>x.status==='rejected'))throw Error('Advert details unavailable');
  return all.map(x=>x.value).filter(Boolean);
}
async function fromOracle(site,register){
  const home=new URL(site[3]),code=home.pathname.split('/').pop();
  const root=home.origin+'/hcmRestApi/resources/latest/';
  const headers={'Accept-Language':'en',Accept:'application/json'};
  const read=async (name,finder,expand='')=>(await boardRequest(root+name+'?onlyData=true&finder='+encodeURIComponent(finder)+expand,{headers})).json();
  const term=['analyst','software','data','engineer'][Math.floor(Date.now()/windowMs)%4];
  const geographic=site[1]==='JPMorgan Chase'?',locationId=300000000289276,locationLevel=country':'';
  const search=async k=>{
    const request='findReqs;siteNumber='+code+',facetsList=LOCATIONS;CATEGORIES'+geographic+(k?',keyword='+k:'')+',limit=50,offset=0,sortBy=POSTING_DATES_DESC';
    const data=await read('recruitingCEJobRequisitions',request,'&expand=requisitionList');
    return data.items?.[0]?.requisitionList;
  };
  const pages=await Promise.allSettled([search(''),search(crawlerSites.includes(site)?'United Kingdom':term)]);
  const lists=pages.map(p=>p.value).filter(Array.isArray);
  if(!lists.length&&site[1]!=='JPMorgan Chase')throw Error('No public requisition list');
  const rows=[...new Map(lists.flat().map(j=>[j.Id,j])).values()];
  const chosen=rows.filter(x=>portalIT.test(x.Title)&&/^[\w-]+$/.test(x.Id)&&portalUK(x.PrimaryLocation));
  if(site[1]==='JPMorgan Chase'&&!chosen.length){
    for(const Id of ['210817442','210797892','210809912','210751873','210765078','210817432','210795852','210779500'])chosen.push({Id});
  }
  return portalDetails(chosen.slice(0,8),async x=>{
    const url=home.href+'/job/'+x.Id;
    const data=await read('recruitingCEJobRequisitionDetails','ById;Id='+x.Id+',siteNumber='+code).catch(()=>null);
    const d=data?.items?.[0]||{};
    if(d.Id&&String(d.Id)!==String(x.Id))return null;
    const description=d.ExternalDescriptionStr||d.ExternalDescription;
    const details=description?{}:jobSchema(await fetchText(url,4000));
    if(!description&&!details.description)throw Error('No current Oracle advert');
    return portalJob(site,register,url,details,{title:d.Title||x.Title,description,location:d.PrimaryLocation||x.PrimaryLocation,posted:d.PostedDate||x.PostedDate||d.ExternalPublishedDate,end:d.ExternalEndDate||x.ExternalEndDate,type:d.JobSchedule});
  });
}

const portalPaths={
  'SAP SuccessFactors':/\/job\/[^/]+\/[a-z0-9_-]+/i,
  'Oracle Taleo':/\/jobdetail\.ftl\?[^#]*job=/i,
  iCIMS:/\/jobs\/\d+\/(?:[^/]+\/)?job/i,
  Avature:/\/JobDetail\//i,
  PageUp:/\/job\/\d+/i
};
const btAds=['London-Data-Analysis-%26-Insight-Specialist-E1-8EP/65553-en_GB','London-MLOps-Engineering-Specialist-E1-8EP/65962-en_GB','Cyber-Threat-Intelligence-Analyst/65914-en_GB','Financial-Control-Analyst/65362-en_GB','Contract-Assurance-Analyst/65067-en_GB'];
async function fromPortal(site,register){
  const [platform,employer,,home]=site;
  const url=new URL(home),search=new URL(home),paths=portalPaths[platform];
  const term=['analyst','data','engineer','developer'][Math.floor(Date.now()/windowMs)%4];
  if(platform==='SAP SuccessFactors')search.search=new URLSearchParams({q:term,locationsearch:'United Kingdom'});
  if(platform==='iCIMS')search.search=new URLSearchParams({ss:'1',searchKeyword:term,in_iframe:'1'});
  if(platform==='PageUp')search.search=new URLSearchParams({'search-keyword':term,location:'United Kingdom'});
  if(platform==='Avature')search.search=new URLSearchParams({search:term});
  const ads=new Map();
  function add(href,title){
    try{
      const link=new URL(href.replace(/&amp;/g,'&'),url);
      if(link.origin!==url.origin||link.username||link.password||!paths.test(link.pathname+link.search))return;
      link.hash='';
      if(platform==='Oracle Taleo'){
        const ref=link.searchParams.get('job');if(!ref||!/^[\w-]+$/.test(ref))return;
        link.search='?job='+ref+'&lang=en';
      }else link.search='';
      ads.set(link.href,{url:link.href,title:clean(title)});
    }catch{}
  }
  if(employer==='Capgemini')for(const p of ['London-FullStack-DataOps-Engineer/1379537733','London-DataOps-Engineer/1388238033','London-Forward-Deployed-AI-Engineer-Databricks/1467662533','London-Senior-Data-Engineer/1461723533','London-Secure-Data-Engineer/1367427033'])add('/job/'+p+'/',p);
  if(employer==='BT Group')for(const p of btAds)add('/BT/job/'+p+'/',p);
  const searches=[search.href];
  if(platform==='PageUp')searches.push(home+'?search-keyword=','https://careers.pageuppeople.com/889/cw/en/listing/');
  if(platform==='iCIMS')searches.push(home+'?ss=1&in_iframe=1');
  if(platform==='Oracle Taleo')searches.push(new URL('default.ftl',home).href);
  if(platform==='Avature')searches.push(home);
  const listings=await Promise.allSettled(searches.map(link=>fetchText(link,4500)));
  for(const p of listings){
    const listing=p.value||'';
    for(const m of listing.matchAll(/<a\b[^>]*?\bhref\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi))add(m[1],m[2]);
    if(platform==='iCIMS')for(const m of listing.matchAll(/\/jobs\/\d+\/(?:[\w%-]+\/)?job\b/gi))add(m[0],m[0]);
    if(platform==='Oracle Taleo')for(const m of listing.matchAll(/jobdetail\.ftl\?job=[\w-]+/gi))add(m[0],m[0]);
  }
  const verifiedPaths={Kingfisher:['169503/pam-platform-engineer','162523/group-reward-analyst'],Odgers:['1908/2026-1908'],URBN:['41929/urbn-junior-analyst','52918/urban-outfitters-marketing-analyst'],Consilio:['4293/analyst'],RWS:['8883/vendor-data-analyst'],'B&Q':['166969/data-insights-analyst'],'Change Grow Live':['22766/senior-data-analyst']};
  if(platform==='iCIMS')for(const p of verifiedPaths[employer]||[])add('/jobs/'+p+'/job',p);
  if(platform==='PageUp')add('/889/cw/en/job/532347/solution-design-consultantspecialist-london-united-kingdom','Solution Design Consultant');
  if(employer==='easyJet')for(const ref of ['17423','17449','17485','17474','17166'])add('jobdetail.ftl?job='+ref,ref);
  if(!ads.size)throw Error('No readable public vacancy links');
  const priority=x=>Number(portalIT.test(x.title+' '+x.url))+Number(portalUK(x.title+' '+x.url.replace(/-/g,' ')));
  const picks=[...ads.values()].sort((a,b)=>priority(b)-priority(a)||portalOrder(a,b));
  return portalDetails(picks.slice(0,employer==='BT Group'?10:5),async row=>{
    const r=await fetch(row.url+(platform==='iCIMS'?'?in_iframe=1':''),{signal:AbortSignal.timeout(5100)});
    if(!r.ok||new URL(r.url).origin!==url.origin||!paths.test(r.url))throw Error('Advert unavailable');
    const html=await r.text(),job=jobSchema(html),text=clean(html);
    if(!job.title&&!/<h1\b/i.test(html))return null;
    if(/position has been filled|job is no longer|vacancy has closed|position is no longer|no longer available|job has expired|no longer accepting applications/i.test(text))return null;
    const extract=regex=>clean(html.match(regex)?.[1]||'');
    const title=job.title||extract(/<[^>]*data-careersite-property=["']title["'][^>]*>([\s\S]*?)<\//i)||extract(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)||row.title;
    const location=(employer==='Capgemini'&&/London, GB/i.test(text)?'London, UK':'')||text.match(/(?:Job Location|Location|Primary Location)\s*:\s*(.{2,74}?)(?=\s+(?:Company|Salary|Closing|Recruiter|Full|Job |About |Why |Contract|What |Business |Department|Category|Brand|Work type|Posting )|$)/i)?.[1]||extract(/<[^>]*data-careersite-property=["']location["'][^>]*>([\s\S]*?)<\//i)||text.match(/Job Location:\s*(GBR[-\w ]{2,45})/i)?.[1]||'';
    const description=extract(/<[^>]*data-careersite-property=["']description["'][^>]*>([\s\S]*?)<\/(?:div|span)>/i)||extract(/<main\b[^>]*>([\s\S]*?)<\/main>/i)||text.split(/Posting Start Date:|Job Location:/i).at(-1);
    const posted=text.match(/(?:posting start date|date posted|posted on|advertised|posting date|date)\s*:\s*(\d{1,2}[\/ .-](?:\d\d|[a-z]+)[\/ .-]20\d\d)/i)?.[1];
    const deadline=deadlineFor(job,text.replace(/Posting End Date:/i,'Closing date:'));
    if(!job.description&&!/apply (now|online|for this|here)|apply today/i.test(text))return null;
    return portalJob(site,register,row.url,job,{title,location,description,posted:parseDeadline(posted)?.slice(0,10),end:deadline});
  });
}
async function publicPortals(register){
  // Interleave platforms so that a slow site cannot prevent another portal from running.
  const byPlatform=new Map();
  for(const site of enterpriseBoards){if(!byPlatform.has(site[0]))byPlatform.set(site[0],[]);byPlatform.get(site[0]).push(site)}
  const work=[],out=[];
  while(work.length<enterpriseBoards.length)for(const group of byPlatform.values())if(group.length)work.push(group.shift());
  work.sort((a,b)=>Number(watchNames.has(b[1]))-Number(watchNames.has(a[1])));
  const started=Date.now();
  async function worker(){
    while(work.length&&Date.now()-started<17000){
      const site=work.shift(),[platform,employer]=site;
      const source={kind:platform,employer,board:site[3],portal:true};
      try{
        const pull=focusBoards.includes(site)?directUK:platform==='Workday'?fromWorkday:platform==='Oracle Cloud HCM'?fromOracle:fromPortal;
        const jobs=await pull(site,register);
        out.push({source,jobs});
      }catch(e){out.push({source,jobs:[],error:e.message.slice(0,80)})}
    }
  }
  await Promise.all(Array.from({length:12},worker));
  return out;
}


// Adapted from mihardik9/uk-job-crawler- @ 5c6ef68, server.ts and seedSources.ts.
// These are fixed employer feeds. Microsoft and JPMorgan already run in publicPortals.
const crawlerSites=[
  ["Workday","Salesforce","tech","https://salesforce.wd12.myworkdayjobs.com/External_Career_Site"],
  ["Workday","Capital One","finance","https://capitalone.wd12.myworkdayjobs.com/Capital_One"],
  ["Workday","Pfizer","health","https://pfizer.wd1.myworkdayjobs.com/PfizerCareers"],
  ["Workday","Workday Inc","tech","https://workday.wd5.myworkdayjobs.com/Workday"],
  ["Workday","Adobe","tech","https://adobe.wd5.myworkdayjobs.com/external_experienced"],
  ["Workday","NVIDIA","tech","https://nvidia.wd5.myworkdayjobs.com/NVIDIAExternalCareerSite"],
  ["Workday","Thermo Fisher","health","https://thermofisher.wd5.myworkdayjobs.com/ThermoFisherCareers"],
  ["Workday","Accenture","consulting","https://accenture.wd103.myworkdayjobs.com/AccentureCareers"],
  ["Oracle Cloud HCM","BNY Mellon","finance","https://eofe.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1001"],
  ["Oracle Cloud HCM","Oracle Corp","tech","https://eeho.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_45001"],
  ["Oracle Cloud HCM","Honeywell","engineering","https://ibqbjb.fa.ocs.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1"],
  ["Oracle Cloud HCM","Emerson","engineering","https://hdjq.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1"],
  ["Eightfold","Citi","finance","https://citi.eightfold.ai/careers",null,"citi.com"],
  ["Eightfold","Morgan Stanley","finance","https://morganstanley.eightfold.ai/careers",null,"morganstanley.com"],
  ["Eightfold","Qualcomm","tech","https://careers.qualcomm.com/careers",null,"qualcomm.com"],
  ["Eightfold","PayPal","finance","https://paypal.eightfold.ai/careers",null,"paypal.com"],
  ["Eightfold","Eaton","engineering","https://eaton.eightfold.ai/careers",null,"eaton.com"],
  ["Eightfold","SLB","engineering","https://slb.eightfold.ai/careers",null,"slb.com"],
  ["Eightfold","Dexcom","health","https://dexcom.eightfold.ai/careers",null,"dexcom.com"],
  ["SmartRecruiters","Western Digital","tech","https://jobs.smartrecruiters.com/WesternDigital"],
  ["SmartRecruiters","Avery Dennison","engineering","https://jobs.smartrecruiters.com/AveryDennison"],
  ["Amazon Jobs","Amazon","retail","https://www.amazon.jobs/en/locations/united-kingdom"],
  ["Goldman Sachs Careers","Goldman Sachs","finance","https://higher.gs.com/roles"],
  ["Google Careers","Google","tech","https://www.google.com/about/careers/applications/jobs/"],
  ["Netflix Careers","Netflix","media","https://explore.jobs.netflix.net/careers"]
];
function crawlerDate(value){
  if(!value)return null;
  if(typeof value==='number')return parseDeadline(value)?.slice(0,10);
  const raw=String(value).replace(/^posted:\s*/i,'');
  if(!/\b20\d{2}(?:\b|T)/.test(raw))return null;
  const ms=Date.parse(raw);
  return Number.isFinite(ms)?new Date(ms).toISOString().slice(0,10):null;
}
async function crawlerFeed(site,register){
  const [platform,name,sector,home,,domain]=site, origin=new URL(home).origin;
  if(platform==='Workday')return fromWorkday(site,register);
  if(platform==='Oracle Cloud HCM')return fromOracle(site,register);
  if(platform==='SmartRecruiters'){
    const source={kind:'smart',board:home.split('/').pop(),sector,employer:name,careerUrl:home,agency:false,legalNames:[name]};
    return (await pullSource(source,findSponsor(source,register))).filter(j=>j.description&&portalIT.test(j.title));
  }
  const json=async(url,options)=> (await boardRequest(url,options)).json();
  const rows=[];
  function add(path,pattern,row){
    if(!path||!row.title||!portalIT.test(row.title)||!row.location||!portalUK(row.location))return;
    let u;try{u=new URL(path,origin)}catch{return}
    if(u.origin!==origin||u.username||u.password||!pattern.test(u.pathname))return;
    rows.push({...row,url:origin+u.pathname});
  }
  if(name==='Amazon'){
    const params=new URLSearchParams({'normalized_country_code[]':'GBR',base_query:'',loc_query:'',offset:'0',result_limit:'100',sort:'recent'});
    const data=await json(origin+'/en/search.json?'+params);
    for(const x of data.jobs||[]){
      if(!/^(GBR?|United Kingdom|UK)$/i.test(x.country_code||x.country))continue;
      add(x.job_path,/^\/en\/jobs\/\d+(?:\/|$)/,{title:x.title,location:[x.city,'UK'].filter(Boolean).join(', '),posted:crawlerDate(x.posted_date),
        entity:x.legal_employer||x.company_name,description:[x.description||x.description_short,x.basic_qualifications,x.preferred_qualifications].filter(Boolean).join(' ')});
    }
  }else if(name==='Goldman Sachs'){
    const body={operationName:'GetRoles',variables:{searchQueryInput:{page:{pageSize:50,pageNumber:0},sort:{sortStrategy:'POSTED_DATE',sortOrder:'DESC'},
      filters:[{filterCategoryType:'LOCATION',filters:[{filter:'United Kingdom'}]}],experiences:['PROFESSIONAL']}},query:'query GetRoles($searchQueryInput: RoleSearchQueryInput!) { roleSearch(searchQueryInput: $searchQueryInput) { totalCount items { roleId corporateTitle jobTitle jobFunction lastPostedDate createdDate shortDescription locations { primary city country } division } } }'};
    const data=await json('https://api-higher.gs.com/gateway/api/v1/graphql',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    if(!data.data?.roleSearch)throw Error('No role search response');
    for(const x of data.data.roleSearch.items||[]){
      const loc=x.locations?.find(l=>/^United Kingdom$/i.test(l.country));
      if(loc)add('/roles/'+String(x.roleId).split('_')[0],/^\/roles\/\d+$/,{title:x.jobTitle,location:[loc.city,'UK'].filter(Boolean).join(', '),description:x.shortDescription?.replace(/â\u0080\u0093/g,'–').replace(/â\u0080\u0099/g,"'"),posted:crawlerDate(x.createdDate||x.lastPostedDate)});
    }
  }else if(name==='Google'){
    const xml=await fetchText(home+'feed.xml',12000);
    const tag=(s,t)=>clean((s.match(new RegExp('<'+t+'>([\\s\\S]*?)</'+t+'>','i'))?.[1]||'').replace(/<!\[CDATA\[|\]\]>/g,''));
    for(const block of xml.split('<job>').slice(1)){
      const loc=[...block.matchAll(/<location>([\s\S]*?)<\/location>/gi)].find(m=>/^(UK|GBR?|United Kingdom|England|Scotland|Northern Ireland|Wales)$/i.test(tag(m[1],'country')));
      if(!loc)continue;
      add(tag(block,'url'),/^\/(?:about\/)?careers\/applications\/jobs\/results\/\d+/,{title:tag(block,'title'),location:[tag(loc[1],'city'),'UK'].filter(Boolean).join(', '),
        description:tag(block,'description'),posted:crawlerDate(tag(block,'published').slice(0,10)),type:tag(block,'jobtype')});
    }
  }else{
    const netflix=name==='Netflix';
    const params=new URLSearchParams({domain:domain||'netflix.com',location:'United Kingdom',query:'',start:'0',num:'25'});
    const data=await json(origin+(netflix?'/api/apply/v2/jobs?':'/api/pcsx/search?')+params);
    for(const x of (netflix?data.positions:data.data?.positions)||[]){
      const location=[x.location].concat(x.locations||[],x.standardizedLocations||[]).find(l=>typeof l==='string'&&/\b(?:United Kingdom|UK|England|Scotland|Wales|Northern Ireland|GBR?)\b/i.test(l));
      add((!netflix&&/^\d+$/.test(x.id)?"/careers/job/"+x.id:null)||x.positionUrl||x.canonicalPositionUrl||('/careers/job/'+x.id),/^\/(?:careers|jobs)\/(?:job\/)?\d+(?:\/|$)/,
        {title:x.name,location,posted:crawlerDate(x.postedTs),description:x.description,position:x.id});
    }
  }
  const picked=rows.sort(portalOrder).slice(0,36);
  return portalDetails(picked,async row=>{
    let post={};
    if(domain||!row.description||!row.posted){
      if(domain&&/^\d+$/.test(row.position)){
        const data=await json(origin+'/api/pcsx/position_details?'+new URLSearchParams({domain,position_id:row.position}));
        const p=data.data?.position||data.data;
        if(!p||p.isClosed||p.isActive===false||(p.id&&String(p.id)!==String(row.position)))return null;
        row.description=p.description;
        row.posted=row.posted||crawlerDate(p.postedTs);
      }else{
        post=jobSchema(await (await boardRequest(row.url)).text());
        if(!post.description)return null;
      }
    }
    return portalJob(site,register,row.url,post,row);
  });
}
async function crawlEmployers(register,originalFeeds){
  // Keep Workday calls out of the initial burst. Limit work to the client refresh budget.
  const outcomes=[],started=Date.now();
  const queue=crawlerSites.filter(s=>s[0]!=='Workday');
  const workday=crawlerSites.filter(s=>s[0]==='Workday');
  const offset=Math.floor(started/windowMs)%workday.length;
  workday.push(...workday.splice(0,offset));
  const worker=async pending=>{
    while(pending.length){
      const site=pending.shift();
      const source={kind:site[0],employer:site[1],board:site[3],portal:true};
      try{
        if(Date.now()-started>30000)throw Error('Deferred until next refresh');
        const jobs=await crawlerFeed(site,register);
        outcomes.push({source,jobs:jobs.filter(j=>!/talent acquisition|account executive|recruit(?:ment|er)/i.test(j.title)).map(j=>({...j,crawler:'PortalKit'}))});
      }catch(e){outcomes.push({source,jobs:[],error:e.message.slice(0,90)})}
    }
  };
  await Promise.all([
    ...Array.from({length:6},()=>worker(queue)),
    originalFeeds.then(()=>Promise.all([worker(workday),worker(workday)]))
  ]);
  return outcomes;
}

// Preserve only recently checked Workday adverts on 429, never renew their age on a failed check.
function restoreLimitedBoards(entries,previous,register){
  if(!previous?.jobs||register.unavailable)return;
  const recent=postingWindow();
  for(const entry of entries){
    if(entry.source.kind!=='Workday'||entry.error!=='Career board HTTP 429')continue;
    for(const job of previous.jobs){
      if(job.platform!=='Workday'||job.employer!==entry.source.employer||!recent(job))continue;
      const checked=job.lastVerified||previous.checkedAt;
      if(!(Date.now()-Date.parse(checked)<3600000))continue;
      const sponsor=job.sponsorEntity&&register.sponsors.get(normaliseName(job.sponsorEntity));
      entry.jobs.push({...job,lastVerified:checked,sponsorEntity:sponsor?.name||null,
        sponsorRating:sponsor?.ratings.join('; ')||'',sponsorRoute:sponsor?.routes.join('; ')||''});
    }
  }
}
async function collect(previous){
    const register = await getRegister().catch(()=>({sponsors:new Map(),unavailable:true}));
    const portalResults=publicPortals(register.sponsors).catch(()=>[]);
    const kitResults=crawlEmployers(register.sponsors,portalResults);
    const nhs=trusts(register.sponsors).catch(e=>({jobs:[],stats:{errors:[e.message]}}));
    const extra=discover(register.sponsors).catch(()=>({sources:[],checked:0,pages:0}));
    const sources=[...SOURCES,{kind:"public",employer:"Jobs Go Public"}];
    const leads=recentLeads().catch(()=>new Set());
    const pages=Promise.allSettled(reviewedPages.map(row=>reviewedJob(row,register.sponsors)));
    const regular = Promise.all(sources.map(async (source) => {
      if(source.kind==='public'){
        const checked=checkedPublicJobs(register.sponsors).filter(postingWindow());
        try{return {source,jobs:[...checked,...await publicJobs(register.sponsors)]}}catch(error){return {source,jobs:checked,error:'Using reviewed listings only. '+error.message}}
      }
      if(source.kind==='lever'&&['octoenergy','binance','ion','margo-group'].includes(source.board))source.group=true;
      const sponsor = source.agency||source.group?null:findSponsor(source, register.sponsors);
      try { return { source, jobs: await pullSource(source, sponsor), error: null }; }
      catch (error) { return { source, jobs: [], error: error.message || "Source unavailable" }; }
    }));
    const discovery=await extra;
    const added=await Promise.all(discovery.sources.map(async source=>{
      try{
        const jobs=await pullSource(source,source.group?null:findSponsor(source,register.sponsors));
        return {source,jobs:jobs.filter(j=>j&&directLink(j.applyUrl,source)&&!/on behalf of (our|a) client|our client is (hiring|seeking|looking)/i.test(j.description))};
      }catch{return {source,jobs:[],error:'Employer feed unavailable'}}
    }));
    const outcomes=await regular;
    sources.push(...discovery.sources);outcomes.push(...added);
    const extended=await portalResults;
    restoreLimitedBoards(extended,previous,register);
    const portalHealth={};
    for(const [platform] of enterpriseBoards){
      const matching=extended.filter(o=>o.source.kind===platform);
      portalHealth[platform]={configured:enterpriseBoards.filter(b=>b[0]===platform).length,checked:matching.length,readable:matching.filter(o=>!o.error).length};
    }
    outcomes.push(...extended);
    const trust=await nhs;
    const recent=postingWindow();
    await markRecentActivity(outcomes);
    for(const entry of outcomes)entry.jobs=entry.jobs.filter(j=>j&&recent(j));
    const matches=await leads;
    const checkedPages=(await pages).map(r=>r.value).filter(j=>j&&recent(j));
    const additions=checkedPages.slice();
    for(const o of outcomes)if(o.source.initial){
      o.jobs=o.jobs.filter(j=>o.source.initial.test(j.title)||matches.has(leadKey(j.employer)+'|'+leadKey(j.title)));
      additions.push(...o.jobs);
    }
    const jobs=mergeDirect(trust.jobs.filter(recent).concat(outcomes.filter(o=>!o.source.initial).flatMap(o=>o.jobs)),additions);
    const kit=await kitResults;
    restoreLimitedBoards(kit,previous,register);
    const knownIds=new Set(jobs.filter(j=>j.employer==='Amazon').map(j=>j.applyUrl.match(/\/job\/(\d+)/)?.[1]).filter(Boolean));
    for(const row of kit){
      row.jobs=row.jobs.filter(j=>j&&recent(j)&&!(j.employer==='Amazon'&&knownIds.has(j.applyUrl.match(/\/jobs\/(\d+)/)?.[1])));
      const start=jobs.length;
      mergeDirect(jobs,row.jobs);
      row.jobs=jobs.slice(start);
    }
    outcomes.push(...kit);
    const unique = [...new Map(jobs.map((job) => [job.platform==='Oracle Taleo'?job.applyUrl:job.applyUrl.split(/[?#]/)[0].replace(/\/$/,''), job])).values()]
      .sort((a, b) => (b.publishedAt || b.updatedAt || "").localeCompare(a.publishedAt || a.updatedAt || ""));
    const issues = outcomes.filter((item) => item.error).map((item) => ({
      source: item.source.employer,
      message: item.error,
    }));
    return {
      collectorVersion,crawler:{sources:kit.length,readable:kit.filter(o=>!o.error).length},watchlist:checkWatchlist(outcomes,trust),portalHealth,
      sampledSources:[...new Set([...crawlerSites.map(site=>site[1]),...enterpriseBoards.map(site=>site[1]),...outcomes.filter(o=>['smart','public'].includes(o.source.kind)||o.source.initial).map(o=>o.source.employer)])],
      truncated:unique.length>2300,
      discovery:{checked:discovery.checked,pages:discovery.pages,boards:added.length},
      registerAvailable:!register.unavailable,nhs:trust.stats,jobs: unique.sort((a,b)=>Number(b.platform==="Jobs Go Public")-Number(a.platform==="Jobs Go Public")||Number(tech.test(b.title))-Number(tech.test(a.title))||Number(/^(Entry route|Minimum)/.test(b.level))-Number(/^(Entry route|Minimum)/.test(a.level))).slice(0,2300),
      feeds:outcomes.map(o=>[o.source.employer,o.source.kind,o.jobs.length,o.error]).concat([...new Set(checkedPages.map(j=>j.employer))].map(name=>[name,'reviewed',checkedPages.filter(j=>j.employer===name).length,null])),
      checkedAt: new Date().toISOString(),
      registerSource: REGISTER_PAGE,
      sourceCount: sources.length,
      healthySourceCount: outcomes.filter((item) => !item.source.portal&&!item.error).length,
      issues,
    };
}

// Use the same employer adapters as PortalKit. Never forward CVs, cookies or local filters.
const liveSearches=new Map();
const portalHosts=new Set(['jobs.atos.net','careers.qinetiq.com','jobs.tuigroup.com','jobs.schaeffler.com','careers.hcltech.com','careers.datadoghq.com','databricks.com','www.databricks.com','boards.greenhouse.io','atoz.amazon','www.healthjobsuk.com','www.findapprenticeship.service.gov.uk','careers.smartrecruiters.com','jobs.smartrecruiters.com','www.workable.com','apply.workable.com',...ALLOWED_HOSTS,"lbg.wd3.myworkdayjobs.com","aviva.wd1.myworkdayjobs.com","gsk.wd5.myworkdayjobs.com","shell.wd3.myworkdayjobs.com","unilever.wd3.myworkdayjobs.com","relx.wd3.myworkdayjobs.com","rollsroyce.wd3.myworkdayjobs.com","centrica.wd3.myworkdayjobs.com","gsknch.wd3.myworkdayjobs.com","abrdn.wd3.myworkdayjobs.com","mgpru.wd3.myworkdayjobs.com","hiscox.wd3.myworkdayjobs.com","halma.wd3.myworkdayjobs.com","riotinto.wd3.myworkdayjobs.com","howdenjoinerylimited.wd103.myworkdayjobs.com","convatec.wd1.myworkdayjobs.com","smithnephew.wd5.myworkdayjobs.com","iaggbs.wd103.myworkdayjobs.com","icg.wd3.myworkdayjobs.com","landsecurities.wd3.myworkdayjobs.com","weir.wd3.myworkdayjobs.com","prudential.wd3.myworkdayjobs.com","3i.wd103.myworkdayjobs.com","ekeq.fa.em2.oraclecloud.com","fa-eqid-saasfaprod1.fa.ocs.oraclecloud.com","hdhe.fa.em3.oraclecloud.com","hcog.fa.em2.oraclecloud.com","fa-enor-saasfaprod1.fa.ocs.oraclecloud.com","hccz.fa.em3.oraclecloud.com","fa-evax-saasfaprod1.fa.ocs.oraclecloud.com","erey.fa.em3.oraclecloud.com","invisors.wd503.myworkdayjobs.com","mufgub.wd3.myworkdayjobs.com","umusic.wd5.myworkdayjobs.com","dxctechnology.wd1.myworkdayjobs.com","brambles.wd5.myworkdayjobs.com","interpublic.wd5.myworkdayjobs.com","leonardocompany.wd3.myworkdayjobs.com","firstcentral.wd3.myworkdayjobs.com","capgroup.wd1.myworkdayjobs.com","cw.wd1.myworkdayjobs.com","tsys.wd1.myworkdayjobs.com","mearsgroup.wd3.myworkdayjobs.com","matthey.wd3.myworkdayjobs.com","frontiereconomics.wd3.myworkdayjobs.com","ceh.wd3.myworkdayjobs.com","nexperia.wd3.myworkdayjobs.com","clearwateranalytics.wd1.myworkdayjobs.com","southernwater.wd3.myworkdayjobs.com","visa.wd5.myworkdayjobs.com","livenation.wd503.myworkdayjobs.com","bbinsurance.wd1.myworkdayjobs.com","corpay.wd103.myworkdayjobs.com","worldpay.wd5.myworkdayjobs.com","edenpeople.wd3.myworkdayjobs.com","nttlimited.wd3.myworkdayjobs.com","ig.wd103.myworkdayjobs.com","cdw.wd5.myworkdayjobs.com","slihrms.wd3.myworkdayjobs.com","medtronic.wd1.myworkdayjobs.com","nasdaq.wd1.myworkdayjobs.com","thomsonreuters.wd5.myworkdayjobs.com","stagecoach.wd3.myworkdayjobs.com","boeing.wd1.myworkdayjobs.com","globalhr.wd5.myworkdayjobs.com","genpact.wd108.myworkdayjobs.com","entrust.wd1.myworkdayjobs.com","brunswick.wd1.myworkdayjobs.com","fa-evxn-saasfaukgovprod1.fa.ocs.oraclecloud.com","fa-evad-saasfaprod1.fa.ocs.oraclecloud.com","fa-euxy-saasfaprod1.fa.ocs.oraclecloud.com","jpmc.fa.oraclecloud.com","cun.fa.em2.oraclecloud.com","dnn.fa.em2.oraclecloud.com","hcnq.fa.em2.oraclecloud.com","brindley-iamgme.fa.ocs.oraclecloud.com","fa-ewmy-saasfaprod1.fa.ocs.oraclecloud.com","fa-ertb-saasfaprod1.fa.ocs.oraclecloud.com","ejqe.fa.em2.oraclecloud.com","geduglobal-iabmbn.fa.ocs.oraclecloud.com","fa-ewjt-saasfaprod1.fa.ocs.oraclecloud.com","fa-evdq-saasfaprod1.fa.ocs.oraclecloud.com","ecqf.fa.em2.oraclecloud.com","eofe.fa.us2.oraclecloud.com","eeho.fa.us2.oraclecloud.com","hdpc.fa.us2.oraclecloud.com","ibqbjb.fa.ocs.oraclecloud.com","hdjq.fa.us2.oraclecloud.com","salesforce.wd12.myworkdayjobs.com","capitalone.wd12.myworkdayjobs.com","pfizer.wd1.myworkdayjobs.com","workday.wd5.myworkdayjobs.com","adobe.wd5.myworkdayjobs.com","nvidia.wd5.myworkdayjobs.com","thermofisher.wd5.myworkdayjobs.com","lseg.wd3.myworkdayjobs.com","astrazeneca.wd3.myworkdayjobs.com","diageo.wd3.myworkdayjobs.com","novartis.wd3.myworkdayjobs.com","sanofi.wd3.myworkdayjobs.com","bpinternational.wd3.myworkdayjobs.com","pwc.wd3.myworkdayjobs.com","accenture.wd103.myworkdayjobs.com","lloyds.wd3.myworkdayjobs.com","jobs.nationalgrid.com","careers.computacenter.com","www.admiraljobs.co.uk","www.careers.severntrent.com","careers.unitedutilities.com","apply.britishsugar.co.uk","careers.dcc.ie","careers.bat.com","www.ccep.jobs","careers.metlen.com","careers.sse.com","jobs.impbrands.com","www.britishland.com","www.balfourbeatty.com","apply.tesco-careers.com","www.compass-careers.co.uk","jobs.games-workshop.com","www.ithacaenergy.com","www.endeavourmining.com","imicriticalengineering.hire.trakstar.com","careers.coca-colahellenic.com","jobs.natwestgroup.com","careers-kingfisher2.icims.com","careers.investec.co.uk","www.premierinncareers.com","careers.ba.com","careers.abagri.com","jobsearch.baesystems.com","jobs.barrattcareers.co.uk","careers.jdplc.com","careers-rws.icims.com","careers-uk-merlinentertainments.icims.com","careers-nomadfoods.icims.com","careers-changegrowlive.icims.com","citi.eightfold.ai","morganstanley.eightfold.ai","careers.qualcomm.com","paypal.eightfold.ai","eaton.eightfold.ai","slb.eightfold.ai","dexcom.eightfold.ai","apply.careers.microsoft.com","jobs.vodafone.com","jobs.ericsson.com","jobs.standardchartered.com","jobs.bt.com","careers.reckitt.com","burberrycareers.com","careers.capgemini.com","jobdetails.nestle.com","jobs.babcockinternational.com","careers.qinetiq.com","careers.gknaerospace.com","careers.bureauveritas.com","careers.mondigroup.com","careers.magairports.com","careers.g4s.com","jobs.coop.co.uk","careers.tuigroup.com","careers.bdo.co.uk","search.jobs.barclays","careers.nttdata.com","careers.thalesgroup.com","careers.dhl.com","careers.mastercard.com","careers.geaerospace.com","careers.abb","jobs.kuehne-nagel.com","www.careers.philips.com","careers.wipro.com","jobs.atos.net","careers.arm.com","apply.hp.com","portal.careers.hsbc.com","careers.haleon.com","apply.deloitte.co.uk","careers.ey.com","careers.loreal.com","careers.unilever.com","jobs.gsk.com","careers.convatec.com","wd3.myworkdaysite.com","accenture.wd103.myworkdayjobs.com","adobe.wd5.myworkdayjobs.com","amazon.jobs","api-higher.gs.com","api.smartrecruiters.com","apply.careers.microsoft.com","apply.deloitte.co.uk","apply.hp.com","astrazeneca.wd3.myworkdayjobs.com","beta.jobs.nhs.uk","bpinternational.wd3.myworkdayjobs.com","burberrycareers.com","capitalone.wd12.myworkdayjobs.com","careers.abb","careers.arm.com","careers.bdo.co.uk","careers.bureauveritas.com","careers.capgemini.com","careers.cognizant.com","careers.dhl.com","careers.ey.com","careers.g4s.com","careers.geaerospace.com","careers.gknaerospace.com","careers.google.com","careers.loreal.com","careers.magairports.com","careers.mastercard.com","careers.mondigroup.com","careers.nttdata.com","careers.qinetiq.com","careers.qualcomm.com","careers.reckitt.com","careers.ryanair.com","careers.thalesgroup.com","careers.tuigroup.com","careers.wipro.com","citi.com","citi.eightfold.ai","dexcom.com","dexcom.eightfold.ai","diageo.wd3.myworkdayjobs.com","eaton.com","eaton.eightfold.ai","eeho.fa.us2.oraclecloud.com","eofe.fa.us2.oraclecloud.com","ericsson.com","explore.jobs.netflix.net","geaerospace.wd5.myworkdayjobs.com","greenhouse.io","hdjq.fa.us2.oraclecloud.com","hdpc.fa.us2.oraclecloud.com","higher.gs.com","hp.com","ibqbjb.fa.ocs.oraclecloud.com","icims.com","jobdetails.nestle.com","jobs.atos.net","jobs.babcockinternational.com","jobs.bt.com","jobs.coop.co.uk","jobs.ericsson.com","jobs.kuehne-nagel.com","jobs.smartrecruiters.com","jobs.standardchartered.com","jobs.vodafone.com","lever.co","lloyds.wd3.myworkdayjobs.com","lseg.wd3.myworkdayjobs.com","mastercard.wd1.myworkdayjobs.com","microsoft.com","morganstanley.com","morganstanley.eightfold.ai","myworkdayjobs.com","netflix.com","novartis.wd3.myworkdayjobs.com","nttdata.jobs","nttlimited.wd3.myworkdayjobs.com","nvidia.wd5.myworkdayjobs.com","oraclecloud.com","paypal.com","paypal.eightfold.ai","pfizer.wd1.myworkdayjobs.com","philips.wd3.myworkdayjobs.com","pwc.wd3.myworkdayjobs.com","qualcomm.com","salesforce.wd12.myworkdayjobs.com","sanofi.wd3.myworkdayjobs.com","search.jobs.barclays","slb.com","slb.eightfold.ai","thales.wd3.myworkdayjobs.com","thermofisher.wd5.myworkdayjobs.com","vodafone.com","workable.com","workday.wd5.myworkdayjobs.com","www.amazon.jobs","www.careers.philips.com","www.google.com","www.jaguarlandrovercareers.com","www.jobs.nhs.uk"]);

function advertEvidence(text){
  if(!text)return {evidence:'check',evidenceQuote:'',evidenceSource:'unconfirmed'};
  const nhs=text.match(/(?:applicants|applications)[^.!?]{0,150}(?:skilled worker|certificate of sponsorship)[^.!?]{0,110}(?:welcome|will be considered)/i);
  const evidence=sponsorshipEvidence(text);
  if(nhs&&!['no','check'].includes(evidence))return {evidence:'considered',evidenceQuote:nhs[0],evidenceSource:'advert'};
  return {evidence,evidenceQuote:evidence==='silent'?'':findEvidenceQuote(text,evidence),evidenceSource:'advert'};
}
// Only resolve adverts from a server-created search batch. No client-supplied fetch URLs.
async function saveAdverts(jobs,rows){
  try{
    const cache=(await import('@vercel/functions')).getCache();
    const id=require('node:crypto').randomUUID();
    for(let i=0;i<rows.length;i+=100){
      const batch=rows.slice(i,i+100);
      const data=gzipSync(JSON.stringify(batch)).toString('base64');
      await cache.set('pk-list-'+id+'-'+Math.floor(i/100),data,{ttl:28800});
      batch.forEach((_,n)=>jobs[i+n].advertKey=id+'-'+(i+n));
    }
  }catch(err){console.warn('Advert cache unavailable',err.message)}
}
function advertText(html){
  const schema=jobSchema(html);
  const structured=clean(clean([schema.description,schema.responsibilities,schema.qualifications,schema.skills].filter(Boolean).join(' ')));
  if(structured.length>180)return structured;
  const parts=[];
  for(const m of html.matchAll(/<(div|section|article|span)\b[^>]*(?:id|class|itemprop|data-test)=["'][^"']*(?:job[-_ ]?description|job[-_ ]?details[-_ ]?description|job[-_ ]?summary|job[-_ ]?responsibilities|person-specification|jobDescriptionText|ats-description|vacancy-description|job-detail-description|descriptionWrapper|about-the-job|jobPostingDescription|field--name-body|jobsearch-JobComponent-description|description\b)[^"']*["'][^>]*>/gi)){
    const tags=new RegExp('</?'+m[1]+'\\b[^>]*>','ig');
    const start=tags.lastIndex=m.index+m[0].length;
    let depth=1,tag;
    while((tag=tags.exec(html))&&tag.index-start<150000){
      depth+=tag[0][1]==='/'?-1:1;
      if(!depth){
        const t=clean(html.slice(start,tag.index));
        if(t.length>100&&!parts.some(x=>x.includes(t)))parts.push(t);
        break;
      }
    }
    if(parts.length>=12)break;
  }
  return parts.join(' ');
}
function workdayEmployer(post){
  return legalName(post?.legalEmployer?.name||post?.legalEmployerName);
}

function htmlAdvert(html,description=advertText(html)){
  const employer=jobSchema(html).hiringOrganization;
  return {description,legalEmployer:legalName(employer?.legalName||employer?.name)};
}

async function fetchAdvert(raw){
  const u=new URL(raw),host=u.hostname,path=u.pathname;
  if(u.protocol!=='https:'||u.username||u.password||u.port||(!portalHosts.has(host)&&!/(?:^|\.)(?:myworkdayjobs\.com|myworkdaysite\.com|oraclecloud\.com|icims\.com|successfactors\.(?:com|eu)|eightfold\.ai|taleo\.net|avature\.net|dayforce(?:hcm)?\.com|csod\.com|phenom(?:people)?\.com)$/.test(host)))return null;
  const get=async url=>{
    const request=()=>fetch(url,{redirect:'error',signal:AbortSignal.timeout(5500),headers:{Accept:'application/json, text/html;q=0.9','Accept-Language':'en-GB,en;q=0.9'}});
    let r=await request();
    if(r.status===429){
      const retry=Number(r.headers.get('retry-after')||2);
      if(Number.isFinite(retry)&&retry<=4){await r.body?.cancel();await new Promise(resolve=>setTimeout(resolve,Math.max(retry,1)*1000));r=await request()}
    }
    if(!r.ok){
      const error=Error('Advert unavailable '+r.status);
      if(r.status===410&&url===raw)error.code='ADVERT_GONE';
      throw error;
    }
    return r;
  };
  try{
    let m;
    if(host==='jobs.smartrecruiters.com'&&(m=path.match(/^\/([\w.-]+)\/(\d+)/))){
      const data=await (await get('https://api.smartrecruiters.com/v1/companies/'+m[1]+'/postings/'+m[2])).json();
      const sections=data.jobAd?.sections;
      const text=clean(Object.values(sections||{}).map(s=>[s.title,s.text].filter(Boolean).join(' ')).join(' '));
      if(text.length>180)return {description:text,legalEmployer:legalName(data.company?.legalName||data.company?.name)};
    }
    if(host==='wd3.myworkdaysite.com'&&(m=path.match(/\/recruiting\/([\w-]+)\/([\w.-]+)(\/job\/.+)$/))){
      const data=await (await get('https://'+m[1]+'.wd3.myworkdayjobs.com/wday/cxs/'+m[1]+'/'+m[2]+m[3])).json();
      return {description:clean(data.jobPostingInfo?.jobDescription||''),legalEmployer:workdayEmployer(data.jobPostingInfo)};
    }
    if(host.endsWith('.myworkdayjobs.com')&&(m=path.match(/^\/(?:[a-z]{2}-[A-Z]{2}\/)?([^/]+)(\/job\/.+)$/))){
      const endpoint=u.origin+'/wday/cxs/'+host.split('.')[0]+'/'+m[1]+m[2].replace(/\/apply\/?$/,'');
      const data=await (await get(endpoint)).json();
      const text=clean(data.jobPostingInfo?.jobDescription||'');
      if(text.length>180)return {description:text,legalEmployer:workdayEmployer(data.jobPostingInfo)};
    }
    if(host.endsWith('.oraclecloud.com')&&(m=path.match(/\/job\/(\d+)/))){
      const data=await (await get(u.origin+'/hcmRestApi/resources/latest/recruitingCEJobRequisitionDetails?onlyData=true&finder=ById;Id='+m[1])).json();
      const j=data.items?.[0];
      const text=clean([j?.ExternalDescriptionStr,j?.ExternalResponsibilitiesStr,j?.ExternalQualificationsStr].filter(Boolean).join(' '));
      if(text.length>180)return {description:text,legalEmployer:legalName(j?.LegalEmployerName)};
    }
  }catch{}
  if(host==='beta.jobs.nhs.uk'||host==='www.jobs.nhs.uk'){
    const html=await (await get('https://www.jobs.nhs.uk'+path)).text();
    const body=clean(html).split(/Job summary/i)[1]?.split(/Employer details|Employer's website|For questions about the job/i)[0];
    return htmlAdvert(html,body?.length>300?body:undefined);
  }
  const html=await (await get(u.href)).text();
  if(host==='apply.deloitte.co.uk'){
    const body=clean(html).split(/Job description/i)[1]?.split(/Share this job|Back to jobs/i)[0];
    if(body?.length>300)return htmlAdvert(html,body);
  }
  return htmlAdvert(html);
}
async function completeAdvert(cache,key,url,feed){
  const cached=await cache.get(key).catch(()=>null);
  if(cached?.description)return cached;
  const original=await fetchAdvert(url).catch(error=>{
    if(error.code==='ADVERT_GONE')throw error;
    return null;
  });
  const description=(original?.description||feed||'').slice(0,36000);
  if(!description)return null;
  const advert={description,legalEmployer:original?.legalEmployer||null};
  // Retry an unreachable employer sooner than a verified page.
  await cache.set(key,advert,{ttl:original?.description?3600:120}).catch(()=>{});
  return advert;
}

async function verifiedAdvert(advert,url){
  const info={description:advert.description,...advertEvidence(advert.description)};
  if(amazonLicences.reqId(url)){
    const match=amazonLicences.exactLicence(url,await readAmazonLicences());
    if(match){
      const {observedAt,...licence}=match;
      return {...info,...licence,possibleSponsorEntity:null};
    }
  }
  if(!advert.legalEmployer)return info;
  const register=await liveRegister();
  if(!register?.legalSponsors)return info;
  return {...info,...licenceFor(advert,register.legalSponsors,true)};
}

async function readAdvert(key,res){
  try{
    const m=/^([a-f0-9-]{36})-(\d{1,4})$/.exec(key);
    if(!m)throw Error();
    const cache=(await import('@vercel/functions')).getCache();
    const data=await cache.get('pk-list-'+m[1]+'-'+Math.floor(+m[2]/100));
    const [url,feed]=JSON.parse(gunzipSync(Buffer.from(data,'base64')).toString())[+m[2]%100];
    const cacheKey='pk-verified-advert-'+require('node:crypto').createHash('sha256').update(url).digest('hex');
    const advert=await completeAdvert(cache,cacheKey,url,feed);
    if(!advert)return res.status(200).json({unavailable:true});
    res.setHeader('Cache-Control','private, max-age=120');
    return res.status(200).json(await verifiedAdvert(advert,url));
  }catch(error){
    if(error.code==='ADVERT_GONE')return res.status(410).json({closed:true});
    console.warn('Advert detail',error.message);
    return res.status(404).json({error:'Advert unavailable'});
  }
}

async function readSavedAdvert(key,res){
  if(!/^[a-f0-9]{64}$/.test(key))return res.status(404).json({error:'Advert unavailable'});
  const { getCache, waitUntil }=await import('@vercel/functions');
  const archive=await jobArchive.readArchive().catch(()=>({jobs:[]}));
  const job=archive.jobs.find(row=>row.archiveKey===key);
  if(!job||!jobArchive.isOpen(job))return res.status(404).json({error:'Advert unavailable'});
  try{
    const advert=await completeAdvert(getCache(),'uk-verified-archive-advert-'+key,job.applyUrl,job.feedText);
    if(!advert)return res.status(200).json({unavailable:true});
    res.setHeader('Cache-Control','private, max-age=120');
    return res.status(200).json(await verifiedAdvert(advert,job.applyUrl));
  }catch(error){
    if(error.code!=='ADVERT_GONE')throw error;
    waitUntil(jobArchive.updateArchive([],key).catch(()=>{}));
    return res.status(410).json({closed:true});
  }
}
let registerPromise,registerUntil=0;
function liveRegister(){
 if(!registerPromise||Date.now()>registerUntil){
  registerUntil=Date.now()+1800000;
  registerPromise=getRegister().catch(()=>{registerUntil=0;return null});
 }
 return registerPromise;
}
async function additional(query,location,part){
 const root='https://portalkit-uk-beige.vercel.app/api/';
 const base=part==='direct';
 const r=await fetch(root+(base?'search-jobs':'discover?'+new URLSearchParams({query,location,part})),{
  method:base?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(base?60000:31000),
  headers:{'Content-Type':'application/json',Accept:'application/json'},
  body:base?JSON.stringify({query,location,atsFilter:'all',tierFilter:'all',provider:'groq'}):undefined
 });
 if(!r.ok)throw Error('PortalKit HTTP '+r.status);
 return r.json();
}
async function queryPortalKit(query,location,part){
  const [response,register]=await Promise.all([
    part===undefined?require('../lib/portalkit.js')(query,location):additional(query,location,part),
    liveRegister()
  ]);
  if(!Array.isArray(response.jobs))throw Error('Invalid search response');
  const boards={workday:'Workday',amazon:'Amazon Jobs',oracle:'Oracle Cloud HCM',successfactors:'SAP SuccessFactors',icims:'iCIMS',playwright:'Employer careers'};
  const adverts=[],jobs=[],seen=new Set(),now=ukTime(Date.now());
  for(const row of response.jobs){
    if(!row?.title||!row.company||!row.applyUrl)continue;
    let url;
    try{url=new URL(row.applyUrl)}catch{continue}
    if(url.protocol!=='https:'||url.username||url.password||seen.has(url.href))continue;
    const title=clean(row.title),employer=clean(row.company),description=clean(row.snippet||'');
    const closing=deadlineFor(row,description);
    if(!title||!employer||(closing&&closing<=now))continue;
    seen.add(url.href);
    const feed=typeof row.fullText==='string'?clean(clean(row.fullText)).slice(0,36000):'';
    adverts.push([url.href,feed]);
    const info=advertEvidence(feed);
    const publishedAt=parseDeadline(row.postedDateIso)?.slice(0,10)||null;
    const platform=({eightfold:'Eightfold',phenom:'Phenom',taleo:'Oracle Taleo',dayforce:'Dayforce',cornerstone:'Cornerstone',avature:'Avature'})[row.platformName]|| (url.hostname==='jobs.smartrecruiters.com'?'SmartRecruiters':boards[row.ats]||'Employer careers');
    const locationText=clean(row.location||'Location not supplied');
    jobs.push({
      id:'live:'+url.href,live:true,crawler:'PortalKit',applyUrl:url.href,sourceUrl:url.href,
      title,employer,description,feedText:feed.slice(0,12000),platform,location:locationText,publishedAt,closing,
      ...(part!==undefined?{expanded:true}:{}),reqId:row.reqId,
      ...details(title,description,locationText,row.salary||''),level:level(title,description),
      employmentType:employmentType('',title,description),salary:clean(row.salary||'See original advert'),
      ...info,
      ...licenceFor({employer,applyUrl:url.href,location:locationText,
        legalEmployer:legalName(row.legalEmployerName||(typeof row.legalEmployer==='string'?row.legalEmployer:row.legalEmployer?.name)||row.hiringOrganization?.legalName||row.hiringOrganization?.name)},
        register?.legalSponsors||new Map(),Boolean(register?.legalSponsors))
    });
  }
  await saveAdverts(jobs,adverts);
  const feeds=response.sourceBreakdown||[];
  return {jobs,raw:response.raw??response.jobs.length,sources:response.sources?.length??feeds.length,limited:response.failed?.length??feeds.filter(f=>!f.ok).length,
    failed:response.failed||feeds.filter(f=>!f.ok).map(f=>f.company),duplicates:response.duplicates||0,next:response.next??null,indexed:response.indexed||null,pending:response.pending?.length||0};
}

// Native UK discovery is independent of the normal direct and PortalKit responses.
const activeDiscovery=new Map();
async function discoverEmployers(query,location,links,background=false,boardIds=[]){
  const discovery=require('../lib/uk-discovery.cjs');
  const {getCache}=await import('@vercel/functions');
  const cache=getCache();
  const scope=process.env.VERCEL_ENV==='preview'?'preview':'live';
  const key='uk-native-v6-'+scope+'-'+require('node:crypto').createHash('sha256')
    .update(JSON.stringify([query.toLowerCase(),location.toLowerCase(),links,background,boardIds])).digest('hex');
  if(activeDiscovery.has(key))return activeDiscovery.get(key);
  const task=(async()=>{
    const hit=await cache.get(key).catch(()=>null);
    if(hit&&background)return hit;
    const [home,saved]=await Promise.all([readHomeSnapshot(cache),jobArchive.readArchive()]);
    if(!home?.jobs||!saved?.jobs)throw Error('Feed unavailable');
    const base=home.jobs,archive=saved.jobs.filter(validDiscoveryRecord);
    if(hit){
      const wanted=new Set(hit.urls);
      return {...hit.stats,jobs:additionalSearchMatches(archive.filter(j=>wanted.has(j.applyUrl)&&jobArchive.isOpen(j)),[],query,location)};
    }
    const helpers={clean,inUk,jobSchema,liveRegister,makeExtraVacancy,
      matches:(title,q)=>background&&boardIds.length
        ? Boolean(require('../lib/it.cjs').classify(title)) || (q.endsWith(' developer')&&extraEmployers.roleWeight({title},q)>0)
        : extraEmployers.roleWeight({title},q)>0};
    // Share cooldowns between role and continuation requests; never share preview
    // cooldown state with live production. Cache persistence is best effort.
    const rateKey='uk-native-rate-v1-'+scope;
    const ratePolicy=discovery.createRatePolicy(await cache.get(rateKey).catch(()=>null));
    const queueKey=!links.length&&!boardIds.length?key+'-unfinished':null;
    const offsetKey=background&&queueKey?queueKey+'-oracle':null;
    if(offsetKey)helpers.offsets=(await cache.get(offsetKey).catch(()=>null))||{};
    const priority=queueKey?await cache.get(queueKey).catch(()=>[]):[];
    let result;
    try{result=await discovery.discover({query,location,links,archive,base,background,boardIds,ratePolicy,priority},helpers)}
    finally{
      if(ratePolicy.changed){
        const latest=await cache.get(rateKey).catch(()=>null);
        const state=discovery.mergeRateState(latest,ratePolicy.snapshot());
        const until=Math.max(Date.now(),...Object.values(state.boards),...Object.values(state.providers));
        await cache.set(rateKey,state,{ttl:Math.max(86400,Math.ceil((until-Date.now())/1000)+60)})
          .catch(error=>console.warn('Native employer cooldown cache unavailable',error.name));
      }
    }
    if(offsetKey)await cache.set(offsetKey,helpers.offsets,{ttl:7*86400}).catch(()=>{});
    if(queueKey&&Array.isArray(result.remainingBoards)){
      await cache.set(queueKey,discovery.carryQueue(priority,result.boardOutcomes),{ttl:172800}).catch(()=>{});
    }
    const {jobs,...stats}=result;
    const known=jobArchive.indexJobs([...base,...archive.filter(j=>j.extraMethod!=='employer-discovery')]);
    const accepted=[];
    for(const job of jobs){
      const keys=jobArchive.jobKeys(job);
      if(keys.some(k=>known.has(k))){stats.duplicates++;continue}
      accepted.push(job);
      keys.forEach(k=>known.set(k,job));
    }
    if(accepted.length)await jobArchive.updateArchive(accepted);
    if(background&&boardIds.length){
      const progress=require('../lib/pilot-progress.cjs');
      if(progress.enabled())await progress.record(cache,Math.floor(Date.now()/21600000),query,stats,accepted,[...base,...archive])
        .catch(()=>console.warn('Preview audit unavailable'));
    }
    const urls=accepted.map(j=>j.applyUrl);
    await cache.set(key,{stats,urls},{ttl:background?19800:600}).catch(()=>{});
    // Keep details short enough for runtime log limits; report even for a manual
    // scan so a rate-limited board never disappears into an aggregate count.
    console.info('UK employer discovery summary',JSON.stringify({query,background,boards:stats.boards,checked:stats.checked,failed:stats.failed,partial:stats.partial,deferredBoards:stats.deferredBoards,rateLimitedBoards:stats.rateLimitedBoards,cooldownBoards:stats.cooldownBoards,advertCooldown:stats.advertCooldown,advertFailures:stats.advertFailures,verified:urls.length}));
    for(let i=0;i<stats.boardOutcomes.length;i+=5)
      console.info('UK employer outcomes',JSON.stringify({query,background,offset:i,boards:stats.boardOutcomes.slice(i,i+5)}));
    if(background){
      const audit=require('../lib/coverage.cjs');
      if(offsetKey)console.info('UK dated vacancy totals',JSON.stringify(audit.daily([...base,...archive,...accepted])));
      const auditKey='uk-coverage-v1-'+scope+'-'+query+(boardIds.length?'-'+boardIds[0]:'');
      try{
        const summary=audit.history(await cache.get(auditKey),stats.boardOutcomes,accepted);
        await cache.set(auditKey,summary,{ttl:8*86400});
        console.info('UK employer coverage',JSON.stringify({query,...summary.totals}));
      }catch{console.warn('Coverage history unavailable')}
    }
    const persisted=background?[]:(await jobArchive.readArchive()).jobs.filter(j=>urls.includes(j.applyUrl));
    return {...stats,jobs:background?[]:additionalSearchMatches(persisted,[],query,location)};
  })();
  activeDiscovery.set(key,task);
  try{return await task}finally{activeDiscovery.delete(key)}
}
async function backgroundDiscovery(cache){
  const {tracked}=require('../lib/uk-discovery.cjs');
  const slot=Math.floor(Date.now()/21600000);
  const query=tracked[slot%tracked.length];
  const regular=discoverEmployers(query,'United Kingdom',[],true);
  // Run independently so an exhausted quota cannot stop normal discovery.
  const leads=require('../lib/google-leads.cjs');
  const supplemental=(async()=>{
    if(process.env.UK_FREE_SEARCH_VERIFIED!=='yes')return;
    const key=`uk-grounded-${process.env.VERCEL_ENV}-${slot}`;
    if(await cache.get(key))return;
    await cache.set(key,true,{ttl:21600});
    const links=await leads.collect(query,slot);
    if(links.length)return discoverEmployers(query,'United Kingdom',links,true);
  })().catch(()=>console.warn('Google discovery unavailable'));
  const [result]=await Promise.allSettled([regular,supplemental]);
  if(result.status==='rejected')throw result.reason;
  // Existing reads, verification and storage finish first. No Google dependency.
  try{
    const discovery=require('../lib/uk-discovery.cjs');
    const {query:term,ids}=discovery.itPlan(slot,(await jobArchive.readArchive()).jobs);
    await discoverEmployers(term,'United Kingdom',[],true,ids);
    // Additional candidates run only after the existing two scans finish.
    const pilotIds=discovery.pilotPlan(slot);
    if(pilotIds.length)await discoverEmployers(term,'United Kingdom',[],true,pilotIds);
  }catch(error){console.warn('Supplemental IT search deferred',error.name)}
  return result.value;
}
async function employerSearch(req,res,query,location){
  if(req.method!=='POST'||!/^application\/json\b/i.test(req.headers?.['content-type']||''))
    return res.status(400).json({error:'Use a JSON search request.'});
  const links=req.body.links??[],boardIds=req.body.boardIds??[];
  const {parseBoard}=require('../lib/uk-discovery.cjs');
  if(!Array.isArray(links)||links.length>25||links.some(link=>typeof link!=='string'||!parseBoard(link)))
    return res.status(400).json({error:'Enter up to 25 public Workday, Oracle or iCIMS vacancy URLs.'});
  if(!Array.isArray(boardIds)||boardIds.length>78||boardIds.some(id=>typeof id!=='string'||id.length>160||! /^(workday|oracle|icims)\/[a-z0-9.-]+\/[a-z0-9_-]+$/i.test(id)))
    return res.status(400).json({error:'Invalid continuation. Start a new employer search.'});
  try{
    const result=await discoverEmployers(query,location,links,false,boardIds);
    return res.status(200).json(result);
  }catch(error){
    console.warn('Native employer search unavailable',error.name);
    return res.status(503).json({error:'Employer search unavailable. Your existing results are unchanged.'});
  }
}

async function liveSearch(req,res){
  res.setHeader('Cache-Control','no-store');
  const query=typeof req.body?.query==='string'?req.body.query.trim():'';
  const location=(typeof req.body?.location==='string'?req.body.location.trim():'')||'United Kingdom';
  if(!query||query.length>250||location.length>150)return res.status(400).json({error:'Check search text and location.'});
  const part=req.body?.part;
  if(part==='employers')return employerSearch(req,res,query,location);
  if(part==='supplement'){
    try{
      const archive=await jobArchive.readArchive();
      const jobs=additionalSearchMatches(archive.jobs,[],query,location,true);
      return res.status(200).json({jobs,raw:jobs.length,duplicates:0,next:null});
    }catch(error){
      console.warn('Supplemental vacancy search unavailable',error.name);
      return res.status(200).json({jobs:[],raw:0,duplicates:0,next:null});
    }
  }
  if(part!==undefined&&part!=='direct'&&!/^\d{1,4}$/.test(String(part)))return res.status(400).json({error:'Invalid batch'});
  const key=JSON.stringify([query.toLowerCase(),location.toLowerCase(),part]);
  if(!liveSearches.has(key))liveSearches.set(key,queryPortalKit(query,location,part).finally(()=>liveSearches.delete(key)));
  try{
    const data=await liveSearches.get(key);
    const {getCache,waitUntil}=await import('@vercel/functions');
    const cache=getCache();
    const [archive,home,amazon]=await Promise.all([
      jobArchive.readArchive().catch(()=>({jobs:[]})),
      readHomeSnapshot(cache),readAmazonLicences()
    ]);
    const savedIndex=jobArchive.indexJobs(archive.jobs);
    const homeIndex=jobArchive.indexJobs(home?.jobs||[]);
    const stamp=new Date().toISOString();
    const scope=/^(uk|united kingdom|gbr)$/i.test(location)?'united kingdom':location.toLowerCase().replace(/\s+/g,' ');
    const searchKey=require('node:crypto').createHash('sha256')
      .update(JSON.stringify([query.toLowerCase().replace(/\s+/g,' '),scope])).digest('hex');
    const storedJobs=[];
    const jobs=data.jobs.map(row=>{
      const job=amazonLicences.apply(row,amazon);
      const {feedText,...publicJob}=job;
      const keys=jobArchive.jobKeys(job);
      const saved=keys.map(key=>savedIndex.get(key)).find(Boolean);
      if(!keys.some(key=>homeIndex.has(key))||saved)storedJobs.push({...job,matchedSearches:[searchKey]});
      const firstDiscoveredAt=saved?.firstDiscoveredAt||(!keys.some(key=>homeIndex.has(key))?stamp:null);
      return withViewToken(firstDiscoveredAt?{...publicJob,firstDiscoveredAt}:publicJob);
    });
    const persist=jobArchive.updateArchive(storedJobs).catch(error=>console.warn('Saving discovered vacancies failed',error.name));
    waitUntil(persist);
    let added=[];
    if(part==='direct'){
      try{added=additionalSearchMatches(archive.jobs,jobs,query,location)}
      catch(error){console.warn('Additional employer search unavailable',error.name)}
    }
    return res.status(200).json({...data,jobs:[...jobs,...added],...(added.length?{additionalEmployerJobs:added.length}:{})});
  }
  catch(error){console.error('PortalKit search failed',error.name,error.message);return res.status(502).json({error:'PortalKit is temporarily unavailable.'})}
}
module.exports=async function handler(req,res){
  if(req.query?.tracker==='1')return require('../lib/tracker.cjs')(req,res);
  if(req.method==='GET'&&req.query?.query!==undefined)return liveSearch({body:req.query},res);
  if(req.method==='POST')return liveSearch(req,res);
  if(req.method!=='GET'){res.setHeader('Allow','GET, POST');return res.status(405).json({error:'Method not allowed'})}
  try{
    if(req.query?.advert!==undefined)return readAdvert(String(req.query.advert),res);
    if(req.query?.detail!==undefined)return readDescription(String(req.query.detail),res);
    if(req.query?.savedAdvert!==undefined)return readSavedAdvert(String(req.query.savedAdvert),res);
    const {getCache,waitUntil}=await import('@vercel/functions');
    const cache=getCache();
    if(req.query?.pilotReport==='1'&&require('../lib/pilot-progress.cjs').enabled()){
      res.setHeader('Cache-Control','private, no-store');
      res.setHeader('X-Robots-Tag','noindex');
      return res.status(200).json(await require('../lib/pilot-progress.cjs').report(cache));
    }
    const [previous,saved,amazon]=await Promise.all([
      readHomeSnapshot(cache),
      jobArchive.readArchive().catch(error=>{console.warn('Archive read failed',error.name);return {jobs:[]}}),
      readAmazonLicences()
    ]);
    let data=previous?{...previous,snapshot:'shared'}:null;
    if(!previous||due(previous.checkedAt)){
      if(req.query?.warm==='1'||!previous&&!saved.jobs.length)data=await refreshJobs(previous,cache);
      else waitUntil(refreshJobs(previous,cache).catch(error=>console.warn('Background jobs refresh failed',error.name)));
    }
    const recent=postingWindow();
    const jobs=combineSavedJobs((data?.jobs||[]).filter(j=>recent(j)&&jobArchive.isOpen(j)).map(j=>({...j})),saved);
    if(req.query?.warm==='1'){
      waitUntil(backgroundDiscovery(cache).catch(error=>console.warn('UK discovery deferred',error.name)));
      waitUntil(Promise.resolve(refreshAmazonLicences(amazon)).catch(error=>console.warn('Amazon legal employer refresh failed',error.name)));
      waitUntil(refreshExtraEmployers(cache,data?.jobs||[],saved.jobs)
        .catch(error=>console.warn('Additional employer refresh failed',error.name)));
    }
    if(req.query?.warm==='1'&&data?.snapshot==='shared'){
      waitUntil(jobArchive.writeSnapshot(data).catch(error=>console.warn('Snapshot persistence failed',error.name)));
    }
    if(req.query?.warm==='1'&&data?.snapshot==='fallback')res.setHeader('X-UK-Refresh','fallback');
    res.setHeader('Cache-Control',req.query?.warm==='1'?'no-store':'s-maxage=45, stale-while-revalidate=120');
    const payload={...data,jobs:normaliseBrowseJobs(jobs,data).map(job=>withViewToken(amazonLicences.apply(job,amazon))),savedJobCount:saved.jobs.length};
    res.setHeader('Vary','Accept-Encoding');
    if(/\bgzip\b/i.test(req.headers?.['accept-encoding']||'')){
      const body=gzipSync(JSON.stringify(payload),{level:4});
      res.setHeader('Content-Type','application/json; charset=utf-8');
      res.setHeader('Content-Encoding','gzip');
      return res.status(200).end(body);
    }
    return res.status(200).json(payload);
  }catch{
    res.setHeader('Cache-Control','no-store');
    return res.status(503).json({error:'No recent vacancy snapshot available. Try again later.',jobs:[]});
  }
};

function readAmazonLicences(){
  return jobArchive.readAmazonLicences().catch(()=>null);
}

let amazonRefresh;
function refreshAmazonLicences(previous){
  if(amazonRefresh)return amazonRefresh;
  if(Date.now()-Date.parse(previous?.checkedAt)<amazonLicences.refreshInterval)return;
  amazonRefresh=(async()=>{
    const next=await amazonLicences.refresh(previous,await liveRegister());
    if(next)await jobArchive.writeAmazonLicences(next);
  })().finally(()=>{amazonRefresh=null});
  return amazonRefresh;
}

function makeExtraVacancy(row,register,stamp){
  const title=clean(row.title);
  const text=clean(clean(row.description));
  if(!title||!text||/talent pool|talent community|register your interest|speculative application/i.test(title))return null;
  const closing=deadlineFor({closingDate:row.closing},text);
  const publishedAt=row.publishedAt&&Number.isFinite(Date.parse(row.publishedAt))?row.publishedAt:null;
  const salary=typeof row.salary==='string'?clean(row.salary):'';
  const job={
    id:row.id,reqId:row.reqId,title,employer:row.employer,location:clean(row.location),
    applyUrl:row.url,sourceUrl:row.url,platform:row.platform,sourceName:row.employer+' careers page',
    description:summary(text).slice(0,570),feedText:text.slice(0,12000),publishedAt,closing,
    salary:salary||'Not stated in the advert',employmentType:employmentType('',title,text),
    level:level(title,text),extraMethod:row.method,extraObservedAt:stamp,
    ...details(title,text,row.location,salary),
    ...advertEvidence(text),
    ...licenceFor({employer:row.employer,legalEmployer:legalName(row.entity),location:row.location,applyUrl:row.url},
      register?.legalSponsors||new Map(),Boolean(register?.legalSponsors))
  };
  // Keep the current local date window. Verified direct/enterprise adverts
  // follow the PortalKit rules for a missing posting date.
  if(!jobArchive.isOpen(job))return null;
  if((publishedAt||row.method==='local')&&!postingWindow()(job))return null;
  return job;
}

let extraRefresh;
function refreshExtraEmployers(cache,base,previous){
  if(extraRefresh)return extraRefresh;
  extraRefresh=collectExtraEmployers(cache,base,previous).finally(()=>{extraRefresh=null});
  return extraRefresh;
}

async function collectExtraEmployers(cache,base,previous){
  const all=extraEmployers.sources(clean);
  const candidates=(await Promise.all(all.map(async source=>{
    const key='uk-extra-employer-v1-'+normaliseName(source.name)+(source.name==='Capital on Tap'?'-brighton':'');
    const checked=await cache.get(key).catch(()=>0);
    return Date.now()-Number(checked||0)>=extraEmployers.refreshMs?{...source,key}:null;
  }))).filter(Boolean);
  if(!candidates.length)return;
  const registered=liveRegister();
  const baseline=jobArchive.indexJobs([...base,...previous.filter(job=>!job.extraMethod)]);
  const fresh=new Map();
  const succeeded=[];
  const signal=AbortSignal.timeout(85000);
  // Let the browser index load alongside the original three workers.
  const boards=candidates.filter(source=>source.name==='BT and NG Bailey rendered boards');
  const regular=candidates.filter(source=>!boards.includes(source));
  async function worker(queue){
    for(let source;!signal.aborted&&(source=queue.shift());){
      try{
        const rows=await source.read(signal);
        const register=await registered;
        const stamp=new Date().toISOString();
        for(const row of rows){
          const job=makeExtraVacancy(row,register,stamp);
          if(!job)continue;
          const keys=jobArchive.jobKeys(job);
          if(keys.some(key=>baseline.has(key)||fresh.has(key)))continue;
          keys.forEach(key=>fresh.set(key,job));
        }
        succeeded.push(source.key);
      }catch(error){console.warn('Additional employer source unavailable',source.name,error.message);}
    }
  }
  await Promise.all([worker(boards),...Array.from({length:3},()=>worker(regular))]);
  const jobs=[...new Set(fresh.values())];
  if(jobs.length)await jobArchive.updateArchive(jobs);
  await Promise.allSettled(succeeded.map(key=>cache.set(key,Date.now(),{ttl:24*60*60})));
  // Run only after the ordinary archive commit. All new sources fail independently.
  if(!signal.aborted)await pilotFeeds(await registered,base,previous,jobs,signal).catch(e=>console.warn('Pilot deferred',e.name));
}

async function pilotFeeds(register,base,previous,jobs,signal){
  const {registerSlice,exactEntity}=require('../lib/board-pilot.cjs');
  const slot=Math.floor(Date.now()/21600000);
  const sources=[['lever','pigment','Pigment'],['lever','sonarsource','Sonar'],
    ['smart','netcompany1','Netcompany'],['smart','ZuhlkeEngineeringAG','Zühlke']];
  const sap=[['Atos','jobs.atos.net'],['QinetiQ','careers.qinetiq.com'],['TUI','jobs.tuigroup.com'],['Schaeffler','jobs.schaeffler.com']];
  const [company,host]=sap[slot%sap.length];
  const tasks=[()=>fromPortal(['SAP SuccessFactors',company,'tech','https://'+host+'/search/'],register?.sponsors||new Map())];
  for(const [kind,board,employer] of sources){
    const domain=kind==='smart'?'jobs.smartrecruiters.com':'jobs.lever.co';
    tasks.push(async()=> (await pullSource({kind,board,employer,pilot:true,group:true,legalNames:[],careerUrl:'https://'+domain+'/'+board},null))
      .filter(j=>new URL(j.applyUrl).hostname===domain&&new URL(j.applyUrl).pathname.split('/')[1].toLowerCase()===board.toLowerCase()));
  }
  if(register?.sponsors){
    for(const [slug,name] of registerSlice(sponsorCandidates(register.sponsors),slot)){
      tasks.push(async()=> (await extraEmployers.ashbyJobs([name,slug],signal))
        .filter(row=>exactEntity(clean(row.description),name))
        .map(row=>makeExtraVacancy(row,register,new Date().toISOString())).filter(Boolean));
    }
  }
  const known=jobArchive.indexJobs([...base,...previous.filter(j=>j.extraMethod!=='pilot'),...jobs]);
  const fresh=[],recent=postingWindow();
  const results=await Promise.allSettled(tasks.map(run=>run()));
  for(const result of results)for(const j of result.value||[]){
    if(!j?.publishedAt||!recent(j)||!jobArchive.isOpen(j))continue;
    const keys=jobArchive.jobKeys(j);
    if(keys.some(k=>known.has(k)))continue;
    keys.forEach(k=>known.set(k,j));
    fresh.push({...j,extraMethod:'pilot',extraObservedAt:new Date().toISOString()});
  }
  if(fresh.length)await jobArchive.updateArchive(fresh);
  console.info('UK pilot feeds',{attempted:tasks.length,failed:results.filter(x=>x.status==='rejected').length,accepted:fresh.length});
  if(succeeded.length)console.info('Additional employer refresh',succeeded.length,'sources',jobs.length,'vacancies');
}

function additionalSearchMatches(archive,jobs,query,location,includeLocal=false){
  const index=jobArchive.indexJobs(jobs);
  return extraEmployers.directMatches(archive,query,location,{includeLocal}).flatMap(job=>{
    if(!validDiscoveryRecord(job)||!jobArchive.isOpen(job)||jobArchive.jobKeys(job).some(key=>index.has(key)))return [];
    const {feedText,...publicJob}=job;
    return [withViewToken({...publicJob,extraSearchMatch:true})];
  });
}

// Use the exact legal name of a single-entity configured employer board for
// old cached adverts. Do not use the display name to infer a group subsidiary.
function normaliseBrowseJobs(jobs,snapshot){
  const sameBoard=(job,source)=>{
    if(!source.careerUrl||!URL.canParse(job.applyUrl))return false;
    const advert=new URL(job.applyUrl), board=new URL(source.careerUrl);
    return advert.origin===board.origin&&
      (advert.pathname===board.pathname.replace(/\/$/,'')||advert.pathname.startsWith(board.pathname.replace(/\/$/,'')+'/'));
  };
  const configured=SOURCES.filter(source=>!source.agency&&!source.group&&source.legalNames?.length);
  const byEmployer=new Map();
  for(const source of configured){
    const list=byEmployer.get(source.employer)||[];
    list.push(source);
    byEmployer.set(source.employer,list);
  }
  const identified=jobs.map(job=>{
    if(job.legalEmployer||!job.sponsorEntity)return job;
    const source=(byEmployer.get(job.employer)||[]).find(candidate=>sameBoard(job,candidate));
    if(!source)return job;
    return {...job,legalEmployer:job.sponsorEntity};
  });
  const extraRegisterMatches=identified.filter(job=>job.extraMethod&&job.registerChecked&&job.sponsorEntity&&job.legalEmployer);
  return applySnapshotLicences(identified,{...snapshot,jobs:[...(snapshot?.jobs||[]),...extraRegisterMatches]});
}

module.exports.readHomeSnapshot=readHomeSnapshot;
module.exports.readAmazonLicences=readAmazonLicences;
module.exports.normaliseBrowseJobs=normaliseBrowseJobs;
module.exports.advertEvidence=advertEvidence;
module.exports.makeExtraVacancy=makeExtraVacancy;
module.exports.leverDate=leverDate;
module.exports.leverLocation=leverLocation;
