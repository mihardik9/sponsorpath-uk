const SESSION = '__Host-uk-admin';
const CHALLENGE = '__Host-uk-admin-challenge';
const SESSION_SECONDS = 4 * 3600;
const CHALLENGE_SECONDS = 5 * 60;

function settings() {
  const origin = process.env.ADMIN_ORIGIN;
  const email = process.env.ADMIN_OWNER_EMAIL;
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!origin || !email || !secret || secret.length < 32) return null;
  return { origin, email, secret: new TextEncoder().encode(secret), rpID: new URL(origin).hostname };
}

function cookie(req, key) {
  const match = String(req.headers.cookie || '').split(';').map(part => part.trim()).find(part => part.startsWith(key+'='));
  return match?.slice(key.length + 1);
}

function cookieHeader(name, value, age) {
  return name+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+age;
}

function authorisedHost(req, cfg) {
  return req.headers.host === new URL(cfg.origin).host;
}

function sameOrigin(req, cfg) {
  return authorisedHost(req, cfg) && req.headers.origin === cfg.origin;
}

async function issue(cfg, purpose, fields, seconds) {
  const { SignJWT } = await import('jose');
  return new SignJWT({ ...fields, purpose })
    .setProtectedHeader({ alg: 'HS256', typ:'JWT' })
    .setIssuer(cfg.origin).setAudience('uk-jobs-admin')
    .setSubject(cfg.email).setIssuedAt().setExpirationTime(Math.floor(Date.now()/1000)+seconds)
    .sign(cfg.secret);
}

async function read(req,cfg,name,purpose) {
  const value = cookie(req, name);
  if (!value || !authorisedHost(req,cfg)) return null;
  try {
    const { jwtVerify } = await import('jose');
    const { payload } = await jwtVerify(value,cfg.secret,{
      algorithms:['HS256'], issuer:cfg.origin, audience:'uk-jobs-admin',
      subject:cfg.email, requiredClaims:['exp','iat','purpose']
    });
    return payload.purpose===purpose?payload:null;
  } catch { return null; }
}

module.exports={
  SESSION, CHALLENGE, SESSION_SECONDS, CHALLENGE_SECONDS, settings, cookieHeader,
  authorisedHost,sameOrigin,issue,read
};
