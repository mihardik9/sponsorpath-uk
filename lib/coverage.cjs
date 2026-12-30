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
