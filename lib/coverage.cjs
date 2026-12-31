'use strict';
// Keep undated adverts in rotation. Never assign a date from discovery time.
function freshFirst(rows,now=Date.now()){
  const fresh=[],other=[];
  for(const row of rows){
    const date=Date.parse(row.postedDateIso);
    (date<=now&&date>=now-48*3600000?fresh:other).push(row);
  }
  fresh.sort((a,b)=>Date.parse(b.postedDateIso)-Date.parse(a.postedDateIso));
  const ordered=[];
  let n=0;
  for(const [i,row] of fresh.entries()){
    ordered.push(row);
    if(i%3===2&&n<other.length)ordered.push(other[n++]);
  }
  return ordered.concat(other.slice(n));
}
function history(previous,outcomes,jobs,now=Date.now()){
  const boards=Object.fromEntries(Object.entries(previous?.boards||{}).filter(([,v])=>v.at>now-7*86400000));
  for(const row of outcomes){
    const successful=['matches','empty'].includes(row.status);
    boards[row.board]={name:row.employer,at:now,lastOK:successful?now:boards[row.board]?.lastOK||null,
      status:row.status,reason:row.reason,retryAt:row.retryAt,matches:row.matches};
  }
  const values=Object.values(boards);
  const totals={boards:values.length,employerNames:new Set(values.map(v=>v.name.trim().toLowerCase())).size,
    completed24h:values.filter(v=>v.lastOK>now-86400000).length,verifiedThisRun:jobs.length,
    datedThisRun:jobs.filter(j=>Number.isFinite(Date.parse(j.publishedAt))).length};
  return {boards,totals};
}
module.exports={freshFirst,history};

// Count currently open postings dated yesterday in London. Never infer dates from import time.
function daily(rows,now=Date.now()){
  const {jobKeys,isOpen}=require('./job-archive.cjs');
  const uk=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/London'});
  const day=new Date(Date.parse(uk.format(now))-86400000).toISOString().slice(0,10);
  const counts={'Data Analyst':0,'Software Engineer':0,'DevOps Engineer':0,'Data Engineer':0};
  const it=require('./it.cjs');
  const categories=Object.fromEntries(it.families.map(([,name])=>[name,0]));
  const seen=new Set(),itSeen=new Set();
  for(const j of rows){
    if(!j.applyUrl||!j.publishedAt||((j.platform==='Lever'||/\.lever\.co\//i.test(j.applyUrl))&&j.dateEvidence!=='advert')||!isOpen(j,now))continue;
    const time=Date.parse(j.publishedAt);
    if(!Number.isFinite(time)||uk.format(time)!==day)continue;
    const role=Object.keys(counts).find(r=>new RegExp('\\b'+r+'s?\\b','i').test(j.title));
    const keys=jobKeys(j),category=it.classify(j.title);
    if(category){
      if(!keys.some(k=>itSeen.has(k)))categories[category]++;
      keys.forEach(k=>itSeen.add(k));
    }
    if(!role)continue;
    const duplicate=keys.some(k=>seen.has(k));
    keys.forEach(k=>seen.add(k));
    if(!duplicate)counts[role]++;
  }
  return {day,targetPerRole:50,counts,categories};
}
module.exports.daily=daily;
