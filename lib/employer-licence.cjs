'use strict';

function registerName(name) {
  return String(name || '').toLowerCase().replace(/\blimited\b/g, 'ltd')
    .replace(/\bl\s*\.\s*l\s*\.\s*p\.?\b/g, 'llp')
    .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
}

function legalName(name) {
  const key = registerName(name);
  return /\b(?:ltd|plc|llp|inc|gmbh|trust|council|university)$/.test(key) || /^university of /.test(key)
    ? String(name).trim() : '';
}

function hiringEmployer(job) {
  if (job.legalEmployer) return job.legalEmployer;
  if (!job.agency) {
    const named = legalName(job.employer);
    if (named) return named;
    // This UK career site is configured for Capgemini UK plc. A different legal
    // employer supplied by the vacancy itself always takes precedence.
    const url = URL.canParse(job.applyUrl) ? new URL(job.applyUrl) : null;
    if (/^capgemini(?: uk)?$/.test(registerName(job.employer)) && url?.hostname === 'careers.capgemini.com' &&
        /^\/job\//.test(url.pathname) && /\b(?:uk|united kingdom|great britain)\b/i.test(job.location || '')) {
      return 'Capgemini UK plc';
    }
  }
  return '';
}

function registerIndex(entries) {
  const index = new Map();
  for (const entry of entries) {
    const key = registerName(entry.name);
    if (!key) continue;
    const previous = index.get(key);
    if (previous && previous.name !== entry.name) {
      index.set(key, null);
    } else if (previous !== null) {
      index.set(key, entry);
    }
  }
  return index;
}

function licenceFor(job, index, registerChecked = false) {
  const employer = hiringEmployer(job);
  const key = registerName(employer);
  const sponsor = key && index.get(key);
  return {
    legalEmployer: employer || null,
    registerChecked,
    licence: sponsor ? 'matched' : employer && registerChecked && !index.has(key) ? 'missing' : 'unknown',
    sponsorEntity: sponsor?.name || null,
    sponsorRating: sponsor?.ratings?.join('; ') || '',
    sponsorRoute: sponsor?.routes?.join('; ') || ''
  };
}

function applySnapshotLicences(jobs, snapshot) {
  // The stored feed already contains register records from a successful UK
  // crawl. Match only the identified legal name, never a sibling brand.
  const entries = (snapshot?.jobs || []).filter(job => job.sponsorEntity).map(job => ({
    name: job.sponsorEntity, ratings: [job.sponsorRating].filter(Boolean),
    routes: [job.sponsorRoute].filter(Boolean)
  }));
  const index = registerIndex(entries);
  return jobs.map(job => {
    const status = licenceFor(job, index, Boolean(job.registerChecked || snapshot?.registerAvailable));
    // The cached index contains positive register records only. Preserve a
    // negative result only if this exact legal entity was checked directly.
    if (status.licence === 'missing' && (job.licence !== 'missing' || job.legalEmployer !== status.legalEmployer)) {
      status.licence = 'unknown';
    }
    const possibleSponsorEntity=!status.legalEmployer&&!job.agency?(job.possibleSponsorEntity||job.sponsorEntity||null):null;
    return {...job, ...status, possibleSponsorEntity};
  });
}

module.exports = { registerName, applySnapshotLicences, hiringEmployer, legalName, licenceFor, registerIndex };
