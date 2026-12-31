const {families,classify}=require('./it.cjs');
const sap='SAP SuccessFactors';
const extra=[
 ['SmartRecruiters','Netcompany','tech','https://jobs.smartrecruiters.com/Netcompany'],
 ['SmartRecruiters','Arista Networks','tech','https://jobs.smartrecruiters.com/AristaNetworks'],
 [sap,'Babcock','engineering','https://jobs.babcockinternational.com/search/'],
 [sap,'Computacenter','tech','https://careers.computacenter.com/uk/search'],
 [sap,'QinetiQ','engineering','https://careers.qinetiq.com/search/'],
 ['iCIMS','Nomad Foods','other','https://careers-nomadfoods.icims.com/jobs/search']
];
function priority(title){
 const s=String(title||"").replace(/[-_]+/g,' ');
 if(/\b(senior|sr|lead|principal|director|head|staff)\b/i.test(s))return 0;
 if(/\b(junior|jr|graduate|trainee|apprentice|entry level|mid level|mid weight|associate|engineer II|developer II)\b/i.test(s))return 3;
 return classify(s)?2:1;
}
function plan(boards,slot){
 return [sap,'iCIMS','PageUp','Avature','SmartRecruiters'].flatMap((platform,i)=>{
  const pool=[...extra,...boards].filter(x=>x[0]===platform);
  if(!pool.length)return [];
  const site=pool[slot%pool.length];
  const term=families[(Math.floor(slot/pool.length)+slot%pool.length+i*4)%families.length][2];
  return [{site,term}];
 });
}
async function scan(boards,slot,read,candidates=false){
 const selected=candidates?extra.map(site=>({site,term:'software'})):plan(boards,slot);
 return Promise.all(selected.map(async({site,term})=>{
  const result={platform:site[0],employer:site[1],term};
  try{return {...result,jobs:(await read(site,term)).filter(j=>classify(j.title)&&j.publishedAt)}}
  catch(e){return {...result,jobs:[],error:String(e.message).slice(0,80)}}
 }));
}
module.exports={plan,scan,priority,classify};
