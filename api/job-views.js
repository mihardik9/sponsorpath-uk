const { randomUUID } = require('node:crypto');
const { parseViewToken, signature, verify } = require('../lib/view-token.cjs');

const CONSENT = '__Host-uk-storage';
const VISITOR = '__Secure-uk-job-visitor';
const RETENTION_DAYS = 180;
const VISITOR_SECONDS = RETENTION_DAYS * 86400;
const PREFIX = process.env.VERCEL_ENV === 'preview' ? 'uk-job-views-preview/' : 'uk-job-views/';

function cookie(header, name) {
  return String(header || '').split(';').map(part => part.trim()).find(part => part.startsWith(name + '='))?.slice(name.length + 1);
}

function visitorCookie(value, maxAge) {
  return VISITOR + '=' + value + '; Path=/api/job-views; Secure; HttpOnly; SameSite=Lax; Max-Age=' + maxAge;
}

function sameOrigin(req) {
  try {
    const origin = new URL(req.headers.origin);
    return origin.protocol === 'https:' && origin.host === req.headers.host;
  } catch {
    return false;
  }
}

function addViewer(record, viewer, now = Date.now()) {
  const retention = VISITOR_SECONDS * 1000;
  const previous = record.people || {};
  if (previous[viewer] && now - previous[viewer] < retention) return null;
  const people = Object.fromEntries(Object.entries(previous).filter(([, seen]) => now - seen < retention));
  people[viewer] = now;
  return { views: (record.views || 0) + 1, people };
}

async function readRecord(path) {
  const { get } = await import('@vercel/blob');
  const blob = await get(path, { access: 'private', useCache: false, abortSignal: AbortSignal.timeout(3000) });
  if (!blob) return { record: { views: 0, people: {} }, etag: undefined };
  return { record: await new Response(blob.stream).json(), etag: blob.blob.etag };
}

async function countView(path, viewer) {
  const { put } = await import('@vercel/blob');
  for (let attempt = 0; attempt < 4; attempt++) {
    const { record, etag } = await readRecord(path);
    const next = addViewer(record, viewer);
    if (!next) return record.views;
    try {
      await put(path, JSON.stringify(next), {
        access: 'private',
        contentType: 'application/json',
        addRandomSuffix: false,
        ttlDays: RETENTION_DAYS,
        ...(etag ? { ifMatch: etag } : {}),
        abortSignal: AbortSignal.timeout(3600)
      });
      return next.views;
    } catch (error) {
      if (!/precondition|already exists|allowOverwrite/i.test(error.message) || attempt === 3) throw error;
    }
  }
}

module.exports = async function jobViews(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!['GET','POST','DELETE'].includes(req.method)) {
    res.setHeader('Allow', 'GET, POST, DELETE');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (req.method !== 'GET' && !sameOrigin(req)) return res.status(403).json({ error: 'Origin not allowed' });
  if (req.method === 'DELETE') {
    res.setHeader('Set-Cookie', visitorCookie('', 0));
    return res.status(204).end();
  }

  const token = req.method === 'GET' ? req.query?.job : req.body?.job;
  const id = parseViewToken(token);
  if (!id) return res.status(404).json({ error: 'Vacancy unavailable' });
  const path = PREFIX + id + '.json';

  try {
    if (req.method === 'GET') {
      const { record } = await readRecord(path);
      res.setHeader('Cache-Control', 's-maxage=15');
      return res.status(200).json({ views: record.views });
    }

    const accepted = /^v1\.analytics\.(\d{10})$/.exec(cookie(req.headers.cookie, CONSENT) || '');
    const age = accepted ? Date.now()/1000-Number(accepted[1]) : Infinity;
    if (age < -300 || age >= VISITOR_SECONDS) {
      return res.status(403).json({ error: 'Job analytics permission required' });
    }
    const [existing, proof] = (cookie(req.headers.cookie, VISITOR) || '').split('.');
    const valid = /^[a-f0-9-]{36}$/.test(existing) && verify('vacancy-viewer-cookie-v1', existing, proof);
    const visitor = valid ? existing : randomUUID();
    const digest = signature('vacancy-viewer-hash-v1', id + ':' + visitor);
    const views = await countView(path, digest);
    if (!valid) res.setHeader('Set-Cookie', visitorCookie(visitor + '.' + signature('vacancy-viewer-cookie-v1', visitor), VISITOR_SECONDS));
    return res.status(200).json({ views });
  } catch (error) {
    console.warn('Job view storage unavailable', error.name);
    return res.status(503).json({ error: 'View count temporarily unavailable' });
  }
};
module.exports.addViewer = addViewer;
