'use strict';
// These links are coordinates only. Never import a search result as a vacancy.
const evidence=require('./board-evidence.json');
const {registerName}=require('./employer-licence.cjs');
function candidates(parse){
  const boards=new Map();
  for(const url of evidence){
    const b=parse(url);
    if(!b||!['workday','oracle'].includes(b.kind))continue;
    boards.set(b.tenant,{...b,unverified:true});
  }
  return [...boards.values()];
}
function windowOf(rows,slot,width){
  return Array.from({length:Math.min(width,rows.length)},(_,i)=>rows[(slot*width+i)%rows.length]);
}
function batch(rows,slot){
  return [...windowOf(rows.filter(b=>b.kind==='workday'),slot,6),
    ...windowOf(rows.filter(b=>b.kind==='oracle'),slot,1)];
}
function registerSlice(pool,slot){
  return windowOf(pool.filter(([slug,name])=>/^[a-z0-9]{6,30}$/.test(slug)&&/ (?:ltd\.?|limited|plc)$/i.test(name)),slot,3);
}
function exactEntity(text,name){
  return (' '+registerName(text)+' ').includes(' '+registerName(name)+' ');
}
module.exports={candidates,batch,registerSlice,exactEntity};
