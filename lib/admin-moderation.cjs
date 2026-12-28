const PATH = 'uk-admin/moderation-v1.json';
const MAX_HISTORY = 200;
let cached;

async function load(fresh = false) {
  if (!process.env.ADMIN_SERVICE_SECRET) return { data: { overrides: {}, events: [] } };
  if (!fresh && cached?.until > Date.now()) return cached;
  const { get } = await import('@vercel/blob');
  const blob = await get(PATH, {
    access: 'private', useCache: false,
    abortSignal: AbortSignal.timeout(2500)
  });
  const result = {
    data: blob ? await new Response(blob.stream).json() : { overrides: {}, events: [] },
    etag: blob?.blob.etag,
    until: Date.now() + 15000
  };
  cached = result;
  return result;
}

async function publicOverrides() {
  try {
    return (await load()).data.overrides;
  } catch (error) {
    console.warn('Moderation snapshot read failed', error.name);
    return cached?.data.overrides || {};
  }
}

function stateAfterChange(state, job, status, actor, reason, at = new Date().toISOString()) {
  const overrides = { ...state.overrides };
  const previous = overrides[job.id]?.status || 'active';
  if (previous === status) return state;
  if (status === 'active') delete overrides[job.id];
  else overrides[job.id] = { status, job, reason, at };
  const event = { at, actor, job, from: previous, to: status, reason };
  return { overrides, events: [event, ...state.events].slice(0, MAX_HISTORY) };
}

async function setStatus(job, status, actor, reason) {
  const { put } = await import('@vercel/blob');
  for (let attempt = 0; attempt < 4; attempt++) {
    const current = await load(true);
    const next = stateAfterChange(current.data, job, status, actor, reason);
    if (next === current.data) return current.data;
    try {
      const result = await put(PATH, JSON.stringify(next), {
        access: 'private', contentType: 'application/json',
        addRandomSuffix: false,
        ...(current.etag ? { ifMatch: current.etag } : {}),
        abortSignal: AbortSignal.timeout(4500)
      });
      cached = { data: next, etag: result.etag, until: Date.now() + 15000 };
      return next;
    } catch (error) {
      if (attempt === 3 || !/precondition|already exists|allowOverwrite/i.test(error.message)) throw error;
    }
  }
}

module.exports = { load, publicOverrides, setStatus, stateAfterChange };
