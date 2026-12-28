const { createHash, createHmac, timingSafeEqual } = require('node:crypto');
const { jobKeys } = require('./job-archive.cjs');

function signature(purpose, value) {
  const secret = process.env.BLOB_READ_WRITE_TOKEN;
  if (!secret) return null;
  return createHmac('sha256', secret).update(purpose + '\0' + value).digest().subarray(0, 12).toString('base64url');
}

function verify(purpose, value, mac) {
  const expected = signature(purpose, value);
  return Boolean(expected && typeof mac === 'string' && mac.length === expected.length &&
    Buffer.byteLength(mac) === expected.length &&
    timingSafeEqual(Buffer.from(mac), Buffer.from(expected)));
}

function viewIdentity(job) {
  return createHash('sha256').update(jobKeys(job).at(-1)).digest().subarray(0, 12).toString('base64url');
}

function withViewToken(job) {
  const id = viewIdentity(job);
  const proof = signature('vacancy-view-token-v1', id);
  return proof ? { ...job, viewToken: id + '.' + proof } : job;
}

function parseViewToken(token) {
  const parts = /^([A-Za-z0-9_-]{16})\.([A-Za-z0-9_-]{16})$/.exec(String(token || ''));
  return parts && verify('vacancy-view-token-v1', parts[1], parts[2]) ? parts[1] : null;
}

module.exports = { withViewToken, parseViewToken, signature, verify, viewIdentity };
