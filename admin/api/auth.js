const { createHash, timingSafeEqual } = require('node:crypto');
const session = require('../lib/admin-session.cjs');
const CREDENTIAL_PATH = 'uk-admin/owner-passkey-v1.json';

async function readOwner() {
  const { get } = await import('@vercel/blob');
  const blob = await get(CREDENTIAL_PATH,{access:'private',useCache:false,abortSignal:AbortSignal.timeout(3500)});
  if (!blob) return null;
  return { data:await new Response(blob.stream).json(), etag:blob.blob.etag };
}

async function writeOwner(owner, etag) {
  const { put } = await import('@vercel/blob');
  return put(CREDENTIAL_PATH, JSON.stringify(owner), {
    access:'private', addRandomSuffix:false, contentType:'application/json',
    ...(etag?{ifMatch:etag}:{}), abortSignal:AbortSignal.timeout(4500)
  });
}

function validSetup(token) {
  const hash = process.env.ADMIN_SETUP_HASH;
  const expiry = Date.parse(process.env.ADMIN_SETUP_EXPIRES || '');
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{28,72}$/.test(token) ||
      !hash || !/^[a-f0-9]{64}$/.test(hash) || !(Date.now()<expiry)) return false;
  return timingSafeEqual(Buffer.from(hash,'hex'),createHash('sha256').update(token).digest());
}

module.exports = async function auth(req,res) {
  res.setHeader('Cache-Control','no-store');
  const cfg=session.settings();
  if (!cfg) return res.status(503).json({error:'Admin sign-in is not configured.'});
  if (!session.authorisedHost(req,cfg)) return res.status(403).json({error:'Open the admin subdomain to sign in.',origin:cfg.origin});
  if (req.method==='GET') {
    const auth=await session.read(req,cfg,session.SESSION,'session');
    return res.status(200).json(auth?{signedIn:true,email:cfg.email}:{signedIn:false});
  }
  if (req.method!=='POST'||!session.sameOrigin(req,cfg))return res.status(403).json({error:'Origin not allowed.'});
  const {action}=req.body||{};
  if(action==='logout'){
    res.setHeader('Set-Cookie',[session.cookieHeader(session.SESSION,'',0),session.cookieHeader(session.CHALLENGE,'',0)]);
    return res.status(204).end();
  }
  try {
    const wa=await import('@simplewebauthn/server');
    if(action==='setup-options'){
      if(!validSetup(req.body.code)||(await readOwner()))return res.status(403).json({error:'Setup link is invalid, expired, or already used.'});
      const options=await wa.generateRegistrationOptions({
        rpName:'UK Sponsored Jobs Admin',rpID:cfg.rpID,
        userName:cfg.email,userDisplayName:'Site owner',attestationType:'none',
        authenticatorSelection:{residentKey:'preferred',userVerification:'required'}
      });
      const token=await session.issue(cfg,'register',{challenge:options.challenge},session.CHALLENGE_SECONDS);
      res.setHeader('Set-Cookie',session.cookieHeader(session.CHALLENGE,token,session.CHALLENGE_SECONDS));
      return res.status(200).json(options);
    }
    if(action==='setup-verify'){
      const challenge=await session.read(req,cfg,session.CHALLENGE,'register');
      if(!challenge||!validSetup(req.body.code)||(await readOwner()))return res.status(403).json({error:'Start setup again using the one-time link.'});
      const result=await wa.verifyRegistrationResponse({
        response:req.body.credential,expectedChallenge:challenge.challenge,
        expectedOrigin:cfg.origin,expectedRPID:cfg.rpID,requireUserVerification:true
      });
      const info=result.registrationInfo;
      if(!result.verified||!info)return res.status(401).json({error:'Passkey setup was not verified.'});
      await writeOwner({
        email:cfg.email,id:info.credential.id,counter:info.credential.counter,
        publicKey:Buffer.from(info.credential.publicKey).toString('base64url'),
        transports:info.credential.transports||[]
      });
    }else if(action==='sign-in-options'){
      const stored=await readOwner();
      if(!stored||stored.data.email!==cfg.email)return res.status(401).json({error:'Use your one-time setup link first.'});
      const options=await wa.generateAuthenticationOptions({
        rpID:cfg.rpID,userVerification:'required',
        allowCredentials:[{id:stored.data.id,transports:stored.data.transports}]
      });
      const token=await session.issue(cfg,'sign-in',{challenge:options.challenge},session.CHALLENGE_SECONDS);
      res.setHeader('Set-Cookie',session.cookieHeader(session.CHALLENGE,token,session.CHALLENGE_SECONDS));
      return res.status(200).json(options);
    }else if(action==='sign-in-verify'){
      const challenge=await session.read(req,cfg,session.CHALLENGE,'sign-in');
      if(!challenge)return res.status(401).json({error:'The sign-in attempt expired. Try again.'});
      const stored=await readOwner();
      if(!stored||stored.data.email!==cfg.email||stored.data.id!==req.body.credential?.id)
        return res.status(401).json({error:'Passkey not recognised.'});
      const owner=stored.data;
      const result=await wa.verifyAuthenticationResponse({
        response:req.body.credential,expectedChallenge:challenge.challenge,expectedOrigin:cfg.origin,expectedRPID:cfg.rpID,
        credential:{id:owner.id,publicKey:new Uint8Array(Buffer.from(owner.publicKey,'base64url')),counter:owner.counter,transports:owner.transports},
        requireUserVerification:true
      });
      if(!result.verified)return res.status(401).json({error:'Passkey verification failed.'});
      if(result.authenticationInfo.newCounter>owner.counter){
        await writeOwner({...owner,counter:result.authenticationInfo.newCounter},stored.etag);
      }
    }else return res.status(400).json({error:'Invalid sign-in action.'});
    const token=await session.issue(cfg,'session',{},session.SESSION_SECONDS);
    res.setHeader('Set-Cookie',[session.cookieHeader(session.CHALLENGE,'',0),session.cookieHeader(session.SESSION,token,session.SESSION_SECONDS)]);
    return res.status(200).json({signedIn:true,email:cfg.email});
  } catch(error) {
    console.warn('Admin authentication failed',error.name);
    return res.status(401).json({error:'Sign-in could not be verified. Please try again.'});
  }
};
