const session=require('../lib/admin-session.cjs');
const {publicView}=require('../lib/public-feed.cjs');

module.exports=async function admin(req,res){
  res.setHeader('Cache-Control','no-store');
  const cfg=session.settings();
  if(!cfg||!(await session.read(req,cfg,session.SESSION,'session')))return res.status(401).json({error:'Sign in to access admin data.'});
  if(req.method!=='GET'&&req.method!=='POST')return res.status(405).json({error:'Method not allowed.'});
  if(req.method==='POST'&&!session.sameOrigin(req,cfg))return res.status(403).json({error:'Origin not allowed.'});
  const secret=process.env.ADMIN_SERVICE_SECRET;

  const url=new URL('https://uksponsoredjobs.online/api/admin-bridge');
  const headers={ Authorization:'Bearer '+secret, Accept:'application/json' };
  let body;
  if(req.method==='GET'){
    if(!['jobs','sources','views','history','job-view'].includes(req.query?.action))return res.status(400).json({error:'Unknown admin view.'});
    for(const key of ['action','q','page','status','cursor'])if(typeof req.query[key]==='string')url.searchParams.set(key,req.query[key].slice(0,600));
  }else{
    const { action,id,status,reason }=req.body||{};
    if(!['moderate','refresh'].includes(action))return res.status(400).json({error:'Invalid admin action.'});
    headers['Content-Type']='application/json';
    body=JSON.stringify({action,id,status,reason,actor:cfg.email});
  }
  try{
    if(req.method==='GET'&&(!secret||req.query.action==='job-view'))return res.status(200).json(await publicView(req.query));
    if(!secret)return res.status(503).json({error:'Live editing requires the public data bridge.'});
    const response=await fetch(url,{method:req.method,headers,body,redirect:'error',signal:AbortSignal.timeout(14000)});
    if(req.method==='GET'&&[401,404].includes(response.status))return res.status(200).json(await publicView(req.query));
    if(req.method==='POST'&&[401,404].includes(response.status))return res.status(503).json({error:'Live editing requires the public data bridge.'});
    return res.status(response.status).json(await response.json());
  }catch(error){
    console.warn('Admin service unavailable',error.name);
    return res.status(503).json({error:'The admin data source is temporarily unavailable.'});
  }
};
