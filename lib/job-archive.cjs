const { createHash } = require('node:crypto');
const { gzipSync, gunzipSync } = require('node:zlib');

const prefix = process.env.VERCEL_ENV === 'preview' ? 'uk-jobs-preview' : 'uk-jobs';
// Only this integration preview reads the live baseline. Mutations always use prefix.
const baseline = process.env.VERCEL_ENV === 'preview' &&
  process.env.VERCEL_GIT_COMMIT_REF === 'uk-full-preview-1231';
async function readBaseline(path, fresh = false) {
  if (baseline) {
    const live = await readBlob(path.replace(/^uk-jobs-preview\//, 'uk-jobs/'), fresh).catch(() => ({}));
    if (live.data) return live;
    console.warn('Live baseline unavailable, using preview storage');
  }
  return readBlob(path, fresh);
}
const ARCHIVE = prefix + '/archive-v1.gz';
const SNAPSHOT = prefix + '/home-v1.gz';
const AMAZON_LICENCES = prefix + '/amazon-licences-v1.gz';
const RECENT_MS = 6 * 60 * 60 * 1000;
const CLOSED_MS = 60 * 24 * 60 * 60 * 1000;
const memo = new Map();
let writeQueue = Promise.resolve();

function normaliseEmployer(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function jobKeys(job) {
  let url;
  try { url = new URL(job.applyUrl); } catch { return [String(job.applyUrl || '')]; }
  for (const name of [...url.searchParams.keys()]) {
    if (/^(utm_|gh_src$|source$|ref$|tracking|gclid$|fbclid$|referrer$|trid$)/i.test(name)) url.searchParams.delete(name);
  }
  url.searchParams.sort();
  const path = url.pathname.replace(/^\/[a-z]{2}-[a-z]{2}\//i, '/').replace(/\/apply\/?$|\/$/i, '');
  const keys = [url.hostname.toLowerCase() + path + url.search];
  const employer = normaliseEmployer(job.employer);
  const req = url.hostname.endsWith('.myworkdayjobs.com')
    ? path.match(/[_/](R[_-]?\d[\w-]*)$/i)?.[1]
    : url.hostname.endsWith('.oraclecloud.com') ? path.match(/\/job\/(\d+)(?:\/|$)/)?.[1] : job.reqId;
  if (employer && req) keys.push(employer + '|' + String(req).toLowerCase());
  // Add aliases alongside the existing identity. Preserve the historical archive key.
  const wd=url.hostname.match(/^([\w-]+)\.wd\d+\.myworkdayjobs\.com$/i);
  const tenant=wd?.[1]||(/^wd\d+\.myworkdaysite\.com$/i.test(url.hostname)&&path.match(/\/recruiting\/([\w-]+)\//i)?.[1]);
  const ref=path.match(/_((?:[a-z]+[-_]?)?\d{4,}[\w-]*)$/i)?.[1];
  if(tenant&&ref)keys.unshift('workday:'+tenant.toLowerCase()+':'+ref.toLowerCase());
  const gh=/^(?:boards|job-boards)(?:\.eu)?\.greenhouse\.io$/i.test(url.hostname)&&path.match(/^\/([\w-]+)\/jobs\/(\d+)$/);
  if(gh)keys.unshift('greenhouse:'+gh[1].toLowerCase()+':'+gh[2]);
  return keys;
}

function archiveKey(job) {
  return createHash('sha256').update(jobKeys(job).at(-1)).digest('hex');
}

function ukTimestamp(now) {
  return new Date(now).toLocaleString('sv-SE', { timeZone: 'Europe/London' }).replace(' ', 'T');
}

function isOpen(job, now = Date.now(), uk = ukTimestamp(now)) {
  if (job.reviewUntil && Date.parse(job.reviewUntil) <= now) return false;
  if (!job.closing) return true;
  if (/Z$|[+-]\d{2}:?\d{2}$/.test(job.closing)) return !(Date.parse(job.closing) <= now);
  return job.closing.length === 10 ? job.closing >= uk.slice(0, 10) : job.closing > uk;
}

function mergeJob(existing, next, now) {
  const previous = existing || {};
  const value = { ...previous };
  for (const [field, incoming] of Object.entries(next)) {
    if (incoming != null && incoming !== '') value[field] = incoming;
  }
  // Keep the original record and URL so old bookmarks and detail links still match.
  value.id = previous.id || next.id;
  value.applyUrl = previous.applyUrl || next.applyUrl;
  if (next.feedText?.length < (previous.feedText?.length || 0)) value.feedText = previous.feedText;
  value.description = (previous.description?.length || 0) > (next.description?.length || 0)
    ? previous.description : next.description;
  if (next.evidenceSource === 'advert') {
    value.evidence = next.evidence;
    value.evidenceQuote = next.evidenceQuote || '';
    value.evidenceSource = next.evidenceSource;
  } else if (previous.evidenceSource !== 'advert') {
    value.evidence = next.evidence;
    value.evidenceQuote = next.evidenceQuote || '';
  } else {
    value.evidenceSource = previous.evidenceSource;
    value.evidence = previous.evidence;
    value.evidenceQuote = previous.evidenceQuote;
  }
  if (next.legalEmployer && next.registerChecked) {
    for (const field of ['sponsorEntity', 'sponsorRating', 'sponsorRoute', 'licence']) value[field] = next[field];
  } else if (previous.legalEmployer) {
    for (const field of ['registerChecked', 'sponsorEntity', 'sponsorRating', 'sponsorRoute', 'licence']) value[field] = previous[field];
  }
  value.stored = true;
  value.matchedSearches = [...new Set([...(next.matchedSearches || []), ...(previous.matchedSearches || [])])].slice(0,24);
  value.archiveKey = previous.archiveKey || archiveKey(next);
  value.firstDiscoveredAt = previous.firstDiscoveredAt || new Date(now).toISOString();
  value.lastSeenAt = previous.lastSeenAt && now - Date.parse(previous.lastSeenAt) < RECENT_MS
    ? previous.lastSeenAt : new Date(now).toISOString();
  // The original advert token can expire. A saved listing uses its stable archive key.
  delete value.advertKey;
  delete value.detailKey;
  return value;
}

function mergeArchive(current, incoming, now = Date.now(), closedKey) {
  const uk = ukTimestamp(now);
  const closed = Object.fromEntries(Object.entries(current.closed || {}).filter(([, at]) => now - at < CLOSED_MS));
  const records = new Map();
  for (const job of current.jobs || []) {
    if (job.archiveKey === closedKey) closed[closedKey] = now;
    else if (isOpen(job, now, uk)) records.set(job.archiveKey, job);
  }
  const index = indexJobs(records.values());
  for (const job of incoming) {
    if (!isOpen(job, now, uk)) continue;
    const keys = jobKeys(job);
    const old = keys.map(key => index.get(key)).find(Boolean);
    // A supplemental observation must never replace an existing search record.
    if (job.extraMethod && old && !old.extraMethod) continue;
    const value = mergeJob(old, job, now);
    if (old?.extraMethod && job.live && !job.extraMethod) {
      delete value.extraMethod;
      delete value.extraObservedAt;
    }
    if (closed[value.archiveKey] || closed[archiveKey(job)]) continue;
    records.set(value.archiveKey, value);
    for (const key of [...keys, ...jobKeys(value)]) index.set(key, value);
  }
  return { jobs: [...records.values()], closed };
}

function indexJobs(jobs) {
  const index = new Map();
  for (const job of jobs) for (const key of jobKeys(job)) index.set(key, job);
  return index;
}

async function readBlob(path, fresh = false) {
  const hit = memo.get(path);
  if (!fresh && hit?.expires > Date.now()) return hit;
  const { get } = await import('@vercel/blob');
  const result = await get(path, {
    access: 'private', useCache: false,
    ...(hit?.etag ? { ifNoneMatch: hit.etag } : {}),
    abortSignal: AbortSignal.timeout(2500)
  });
  const item = result?.statusCode === 304 ? hit : {
    etag: result?.blob.etag,
    data: result ? JSON.parse(gunzipSync(Buffer.from(await new Response(result.stream).arrayBuffer()))) : null
  };
  item.expires = Date.now() + 30000;
  memo.set(path, item);
  return item;
}

async function writeBlob(path, data, etag) {
  const { put } = await import('@vercel/blob');
  const result = await put(path, gzipSync(JSON.stringify(data)), {
    access: 'private',
    contentType: 'application/gzip',
    addRandomSuffix: false,
    ...(etag ? { ifMatch: etag } : {}),
    abortSignal: AbortSignal.timeout(4000)
  });
  memo.set(path, { data, etag: result.etag, expires: Date.now() + 30000 });
}

const emptyArchive = { jobs: [], closed: {} };

async function updateArchive(jobs, closedKey) {
  if (!jobs.length && !closedKey) return;
  const task = writeQueue.then(async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
      const current = await readBlob(ARCHIVE, attempt > 0);
      const previous = current.data || emptyArchive;
      const next = mergeArchive(previous, jobs, Date.now(), closedKey);
      if (JSON.stringify(previous) === JSON.stringify(next)) return;
      try {
        await writeBlob(ARCHIVE, next, current.etag);
        return;
      } catch (error) {
        if (!/precondition|already exists|allowOverwrite/i.test(error.message) || attempt === 2) throw error;
      }
    }
  });
  writeQueue = task.catch(() => {});
  return task;
}

async function readArchive(fresh = false) {
  return (await readBaseline(ARCHIVE, fresh)).data || emptyArchive;
}

async function readSnapshot() {
  return (await readBaseline(SNAPSHOT)).data;
}

async function writeSnapshot(data) {
  const old = await readBlob(SNAPSHOT, true);
  if (Date.parse(old.data?.checkedAt) >= Date.parse(data.checkedAt)) return;
  await writeBlob(SNAPSHOT, data, old.etag);
}

async function readAmazonLicences() {
  return (await readBaseline(AMAZON_LICENCES)).data;
}

async function writeAmazonLicences(data) {
  const old = await readBlob(AMAZON_LICENCES, true);
  if (Date.parse(old.data?.checkedAt) >= Date.parse(data.checkedAt)) return;
  await writeBlob(AMAZON_LICENCES, data, old.etag);
}

module.exports = { baseline, readAmazonLicences, writeAmazonLicences, RECENT_MS, archiveKey, indexJobs, isOpen, jobKeys, mergeArchive, readArchive, readSnapshot, updateArchive, writeSnapshot };
