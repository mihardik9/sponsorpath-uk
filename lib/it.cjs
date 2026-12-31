'use strict';
// Titles only. Families can overlap in search. Daily totals use first match.
const families=[
 ['enterprise-apps','ERP & CRM','SAP',/\b(?:SAP|ERP|CRM developer|Salesforce|ServiceNow|Dynamics 365|Workday (?:developer|consultant|analyst)|Oracle (?:cloud|fusion|consultant))\b/i],
 ['it-testing','Software testing & QA','tester',/\b(?:SDET|software test\w*|test automation|automation test\w*|penetration tester|QA (?:automation|tester|engineer)|manual tester|performance tester)\b/i],
 ['ai-ml','AI & machine learning','machine learning',/\b(?:machine learning|artificial intelligence|ML engineer|MLOps|AI (?:engineer|researcher|developer|architect|specialist)|LLM|generative AI|NLP|computer vision|data scien\w*)\b/i],
 ['security-operations','Cyber & information security','cyber',/\b(?:cyber\w*|infosec|SOC analyst|information security|security (?:operations|architect|engineer|analyst)|IAM|DevSecOps|threat intelligence)\b/i],
 ['embedded-systems','Embedded systems & robotics','embedded',/\b(?:embedded|firmware|robotics|IoT|FPGA|mechatronics|RPA developer)\b/i],
 ['database','Database administration','database',/\b(?:database|DBA|SQL developer|PostgreSQL|Snowflake engineer)\b/i],
 ['it-support','IT support & service desk','support',/\b(?:IT support|IT service|IT technician|service desk|help ?desk|desktop support|technical support|application support|end user computing|IT operations)\b/i],
 ['networks','Networks & infrastructure','network',/\b(?:network|infrastructure|systems?|Linux|Windows|telecoms?) (?:administrator|engineer|specialist|architect|support)|\b(?:sysadmin|Cisco|VMware)\b/i],
 ['cloud-platform','Cloud & reliability','cloud',/\b(?:cloud|AWS|Azure|GCP|SRE|platform engineer\w*|site reliability|Kubernetes|dev[ -]?ops)\b/i],
 ['digital-design','UX & digital design','UX',/\b(?:UX|UI|user experience|interaction design\w*|web designer|digital product designer|user research\w*)\b/i],
 ['tech-management','IT delivery & management','technology',/\b(?:(?:IT|technology|digital|software|technical|agile) (?:project |programme |product |delivery |engineering )?(?:manager|director|lead|owner)|scrum master|CTO|CIO|head of (?:IT|technology|software|engineering)|product owner|engineering manager|agile coach)\b/i],
 ['architecture','Technology architecture','architect',/\b(?:solutions?|technical|software|enterprise|data|integration|IT) architect\w*\b/i],
 ['mobile-apps','Mobile development','mobile',/\b(?:Android|iOS|Flutter|React Native|mobile (?:app|developer|engineer))\b/i],
 ['web-development','Web & full stack','developer',/\b(?:full[ -]?stack|front[ -]?end|back[ -]?end|web developer|JavaScript|TypeScript|React developer|Angular developer)\b/i],
 ['data-platforms','Data engineering & governance','data',/\b(?:data (?:engineer\w*|platform|governance|quality|management|warehouse)|ETL|analytics engineer|big data)\b/i],
 ['business-intelligence','Analytics & BI','analytics',/\b(?:data analysts?|analytics|BI (?:analyst|developer)|power BI|business intelligence|Tableau|informatics|insights? analyst)\b/i],
 ['systems-analysis','Business & systems analysis','systems analyst',/\b(?:business|systems?|IT|technical|functional) analysts?\b/i],
 ['software-development','Software & programming','software',/\b(?:software|programmer|application developer|Java|Python|Golang|Rust developer|game developer|blockchain developer|integration developer|API engineer|dotnet|PHP|Ruby)\b|(?:^|\s)(?:C#|C\+\+|\.NET)(?=\s|$)/i],
 ['specialist-it','Specialist technology','digital',/\b(?:information technology|IT consultant|digital transformation|quant developer|quantitative developer|HPC|quantum computing|developer advocate|developer relations|technical writer|computer science|MarTech|fintech engineer|IT auditor|IT risk)\b/i]
];
const roles=Object.fromEntries(families.map(([slug,title,,match])=>[slug,{title,match}]));
function classify(title){return families.find(f=>f[3].test(title))?.[1]}
function plan(slot,boards){
 const n=families.length;
 const index=slot%n;
 const start=(Math.floor(slot/n)*6+index*7)%boards.length;
 return {query:families[index][2],ids:Array.from({length:Math.min(6,boards.length)},(_,i)=>boards[(start+i)%boards.length])};
}
module.exports={families,roles,classify,plan};
// Discover recurring specialisms from job titles only. Never execute text from adverts.
function emerging(rows){
 const candidates=new Map();
 for(const {title,employer} of rows){
  if(!employer||classify(title))continue;
  const term=String(title).match(/\b([A-Za-z][A-Za-z0-9]{2,20}) (?:software programmer|developer|programmer|systems administrator)\b/i)?.[1]?.toLowerCase();
  if(!term||/^(senior|junior|lead|business|property|land|estate|sales|graduate|trainee|principal|assistant|product|housing|learning|content|curriculum|commercial|project|people|talent|real|training|fundraising)$/.test(term))continue;
  if(!candidates.has(term))candidates.set(term,new Set());
  candidates.get(term).add(employer.toLowerCase());
 }
 return [...candidates].filter(([,set])=>set.size>=2).map(([term])=>term).sort();
}
module.exports.emerging=emerging;
