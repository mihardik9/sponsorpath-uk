'use strict';
const {randomInt,randomBytes}=require('node:crypto');
const {signature,verify}=require('./view-token.cjs');
const name='__Host-sp-tracker',challenge='__Host-sp-check';
const lifetime=180*86400;
const cookie=(key,value,seconds)=>key+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+seconds;
module.exports=function tracker(req,res){
  res.setHeader('Cache-Control','private, no-store');
  const reply=(data,status=200)=>res.status(status).json(data);
  if(req.method!=='POST'||req.headers['x-sp-tracker']!=='1'||(req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin'))return reply({},403);
  const cookies=Object.fromEntries((req.headers.cookie||'').split(/; */).map(x=>x.split('=')));
  const action=req.body?.action;
  const [id,expiry,mac]=(cookies[name]||'').split('.');
  const valid=/^[a-f0-9]{32}$/.test(id)&&Number(expiry)>Date.now()&&verify('tracker-session',id+'.'+expiry,mac);
  if(action==='clear'){
    res.setHeader('Set-Cookie',[cookie(name,'',0),cookie(challenge,'',0)]);
    return reply({cleared:true});
  }
  if(valid||action==='session')return reply({browser:valid?id:null});
  if(action==='start'){
    const a=randomInt(10,70),b=randomInt(2,20),nonce=randomBytes(16).toString('hex')+'.'+(Date.now()+300000);
    const proof=signature('tracker-check',nonce+'.'+(a+b));
    if(!proof)return reply({error:'Tracking is temporarily unavailable.'},503);
    res.setHeader('Set-Cookie',cookie(challenge,nonce+'.'+proof,300));
    return reply({question:a+' + '+b+' = ?'});
  }
  if(action!=='verify')return reply({},400);
  const [token,end,proof]=(cookies[challenge]||'').split('.');
  const answer=String(req.body.answer||'').trim();
  const reset=cookie(challenge,'',0);
  res.setHeader('Set-Cookie',reset);
  if(!(Number(end)>Date.now())||!/^\d{1,2}$/.test(answer)||!verify('tracker-check',token+'.'+end+'.'+answer,proof))return reply({error:'Incorrect or expired answer. Start again.'},400);
  const value=randomBytes(16).toString('hex')+'.'+(Date.now()+lifetime*1000);
  res.setHeader('Set-Cookie',[reset,cookie(name,value+'.'+signature('tracker-session',value),lifetime)]);
  return reply({verified:true});
};
