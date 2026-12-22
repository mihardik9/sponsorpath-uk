const REGISTER_PAGE = "https://www.gov.uk/government/publications/register-of-licensed-sponsors-workers";
const ALLOWED_HOSTS = new Set(["job-boards.greenhouse.io", "boards.greenhouse.io", "jobs.ashbyhq.com", "jobs.lever.co"]);

// These are public job boards operated by the employers themselves. Add a board only
// after checking its official careers page and matching its sponsor entity to GOV.UK.
const SOURCES = [
  {
    kind: "greenhouse",
    board: "intercom",
    employer: "Intercom",
    legalNames: ["INTERCOM SOFTWARE UK LIMITED", "INTERCOM R&D UNLIMITED COMPANY"],
    careerUrl: "https://job-boards.greenhouse.io/intercom",
    agency: false,
  },
  {
    kind: "ashby",
    board: "ramp",
    employer: "Ramp",
    legalNames: ["RAMP BUSINESS UK LTD", "RAMP BUSINESS UK LIMITED", "RAMP PLATFORM UK LIMITED", "RAMP BUSINESS CORPORATION"],
    careerUrl: "https://jobs.ashbyhq.com/ramp",
    agency: false,
  },
  {
    kind: "greenhouse",
    board: "figma",
    employer: "Figma",
    legalNames: ["FIGMA UK LTD", "FIGMA UK LIMITED"],
    careerUrl: "https://job-boards.greenhouse.io/figma",
    agency: false,
  },
  {
    kind: "lever",
    board: "spotify",
    employer: "Spotify",
    legalNames: ["SPOTIFY LIMITED", "SPOTIFY UK LIMITED"],
    careerUrl: "https://jobs.lever.co/spotify",
    agency: false,
  },
];

function clean(value = "") {
  return String(value)
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, decimal) => String.fromCodePoint(parseInt(decimal, 10)))
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function csvRows(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"' && quoted && text[i + 1] === '"') { cell += '"'; i++; }
    else if (ch === '"') quoted = !quoted;
    else if (ch === "," && !quoted) { row.push(cell); cell = ""; }
    else if ((ch === "\n" || ch === "\r") && !quoted) {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((v) => v.trim())) rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

async function fetchText(url, timeoutMs = 14000) {
  const response = await fetch(url, {
    headers: { "user-agent": "SponsorPathUK/1.0 (+direct public careers feeds)" },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error(`Source returned ${response.status}`);
  return response.text();
}

async function getRegister() {
  const page = await fetchText(REGISTER_PAGE);
  const links = [...page.matchAll(/href="([^"]+\.csv(?:\?[^"]*)?)"/gi)]
    .map((m) => m[1].replace(/&amp;/g, "&"))
    .filter((href) => href.includes("publishing.service.gov.uk") || href.startsWith("/"));
  const csvUrl = links.find((href) => /Worker_and_Temporary_Worker_Web_Register/i.test(href)) || links[0];
  if (!csvUrl) throw new Error("Could not find the current Home Office register CSV");
  const fullUrl = csvUrl.startsWith("http") ? csvUrl : new URL(csvUrl, "https://www.gov.uk").toString();
  const rows = csvRows(await fetchText(fullUrl, 24000));
  if (rows.length < 2) throw new Error("Home Office register was empty or unreadable");
  const headers = rows[0].map((h) => h.toLowerCase().trim());
  const nameIndex = headers.findIndex((h) => h.includes("organisation name"));
  const ratingIndex = headers.findIndex((h) => h.includes("type") || h.includes("rating"));
  const routeIndex = headers.findIndex((h) => h === "route" || h.includes("visa route"));
  if (nameIndex < 0) throw new Error("Home Office register format changed");
  const sponsors = new Map();
  for (const row of rows.slice(1)) {
    const name = (row[nameIndex] || "").trim();
    if (!name) continue;
    const rating = ratingIndex >= 0 ? (row[ratingIndex] || "").trim() : "";
    const route = routeIndex >= 0 ? (row[routeIndex] || "").trim() : "";
    const key = name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const existing = sponsors.get(key);
    if (existing) {
      if (route && !existing.routes.includes(route)) existing.routes.push(route);
      if (rating && !existing.ratings.includes(rating)) existing.ratings.push(rating);
    } else sponsors.set(key, { name, routes: route ? [route] : [], ratings: rating ? [rating] : [] });
  }
  return { sponsors, registerUrl: fullUrl };
}

function normaliseName(value) {
  return value.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").trim();
}

function findSponsor(source, sponsors) {
  for (const legalName of source.legalNames) {
    const match = sponsors.get(normaliseName(legalName));
    if (match) return match;
  }
  return null;
}

function inUk(location = "") {
  return /\b(united kingdom|uk|england|scotland|wales|northern ireland|london|manchester|birmingham|glasgow|edinburgh|bristol|leeds|cambridge|oxford|liverpool|cardiff|belfast|newcastle|nottingham|sheffield|reading|remote - uk|uk remote)\b/i.test(location);
}

function linkIsFromSource(value, source) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || !ALLOWED_HOSTS.has(url.hostname)) return false;
    if (source.kind === "greenhouse") return ["job-boards.greenhouse.io", "boards.greenhouse.io"].includes(url.hostname);
    if (source.kind === "ashby") return url.hostname === "jobs.ashbyhq.com";
    if (source.kind === "lever") return url.hostname === "jobs.lever.co";
    return false;
  } catch { return false; }
}

function sponsorshipEvidence(text) {
  const lower = clean(text).toLowerCase();
  const no = /\b(no visa sponsorship|no sponsorship|does not sponsor|do not sponsor|don't sponsor|cannot sponsor|can't sponsor|unable to sponsor|not able to sponsor|will not sponsor|won't sponsor|sponsorship is not available|without sponsorship)\b/i;
  if (no.test(lower)) return "excluded";
  const yes = /\b(visa sponsorship (?:is )?(?:available|offered|provided)|sponsorship (?:is )?(?:available|offered|provided|considered)|we (?:can|will) sponsor|able to sponsor|consider sponsorship|sponsorship will be considered|sponsor visa applicants)\b/i;
  return yes.test(lower) ? "stated" : "licensed-silent";
}

function employmentType(raw = "", title = "", description = "") {
  const value = `${raw} ${title}`.toLowerCase();
  if (/\b(contract|contractor|fixed[- ]term|temporary|interim)\b/.test(value)) return "Contract / temporary";
  if (/\b(part[- ]time)\b/.test(value)) return "Part-time";
  if (/\b(intern|internship)\b/.test(value)) return "Internship";
  if (/\b(full[- ]time)\b/.test(value)) return "Full-time";
  if (/\bcontract|fixed[- ]term|temporary|interim\b/i.test(description.slice(0, 1200))) return "Contract / temporary";
  return "Permanent / type not stated";
}

function baseJob(source, sponsor, item, fields) {
  const description = clean(fields.description || "").slice(0, 18000);
  const evidence = sponsorshipEvidence(`${fields.title} ${description}`);
  if (evidence === "excluded") return null;
  if (!inUk(fields.location || "")) return null;
  if (!linkIsFromSource(fields.url || "", source)) return null;
  return {
    id: `${source.kind}:${source.board}:${fields.id}`,
    title: clean(fields.title || "Untitled role"),
    employer: source.employer,
    sponsorEntity: sponsor.name,
    sponsorRating: sponsor.ratings.join("; "),
    sponsorRoute: sponsor.routes.join("; "),
    location: clean(fields.location || "United Kingdom"),
    employmentType: employmentType(fields.type || "", fields.title || "", description),
    salary: clean(fields.salary || "") || "Not stated in the advert",
    evidence,
    evidenceQuote: evidence === "stated" ? findEvidenceQuote(description) : "",
    description: description.slice(0, 1600),
    updatedAt: fields.updatedAt || null,
    publishedAt: fields.publishedAt || null,
    applyUrl: fields.url,
    sourceUrl: source.careerUrl,
    sourceName: source.agency ? `${source.employer} staffing advert` : `${source.employer} careers page`,
    agency: source.agency,
  };
}

function findEvidenceQuote(description) {
  const plain = clean(description);
  const match = plain.match(/.{0,110}(?:visa sponsorship|sponsor visa|sponsorship available|sponsorship offered|consider sponsorship).{0,150}/i);
  return match ? match[0].trim() : "The advert mentions visa sponsorship.";
}

async function pullSource(source, sponsor) {
  let url;
  if (source.kind === "greenhouse") url = `https://boards-api.greenhouse.io/v1/boards/${source.board}/jobs?content=true`;
  else if (source.kind === "ashby") url = `https://api.ashbyhq.com/posting-api/job-board/${source.board}?includeCompensation=true`;
  else url = `https://api.lever.co/v0/postings/${source.board}?mode=json&limit=1000`;

  const response = await fetch(url, { headers: { "user-agent": "SponsorPathUK/1.0" }, signal: AbortSignal.timeout(14000) });
  if (!response.ok) throw new Error(`Public careers feed returned ${response.status}`);
  const payload = await response.json();
  let rawJobs;
  if (source.kind === "lever") rawJobs = Array.isArray(payload) ? payload : [];
  else rawJobs = payload.jobs || [];
  const jobs = [];
  for (const item of rawJobs) {
    const fields = source.kind === "greenhouse" ? {
      id: item.id,
      title: item.title,
      location: item.location?.name || "",
      url: item.absolute_url,
      description: item.content || "",
      updatedAt: item.updated_at,
      type: item.employment_type || "",
      salary: item.metadata?.find?.((m) => /salary|compensation/i.test(m.name || ""))?.value || "",
    } : source.kind === "ashby" ? {
      id: item.id,
      title: item.title,
      location: [item.location, ...(item.secondaryLocations || []).map((l) => l.location)].filter(Boolean).join(" · "),
      url: item.applyUrl || item.jobUrl,
      description: item.descriptionPlain || item.descriptionHtml || "",
      publishedAt: item.publishedAt,
      type: item.employmentType || "",
      salary: item.compensation?.scrapeableCompensationSalarySummary || item.compensation?.compensationTierSummary || "",
    } : {
      id: item.id,
      title: item.text,
      location: item.categories?.location || "",
      url: item.applyUrl || item.hostedUrl,
      description: item.descriptionPlain || item.description || "",
      publishedAt: item.createdAt ? new Date(item.createdAt).toISOString() : null,
      type: item.categories?.commitment || "",
      salary: item.salaryRange?.currency ? `${item.salaryRange.currency} ${item.salaryRange.min}–${item.salaryRange.max}` : "",
    };
    const job = baseJob(source, sponsor, item, fields);
    if (job) jobs.push(job);
  }
  return jobs;
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=900, stale-while-revalidate=1800");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }
  try {
    const register = await getRegister();
    const outcomes = await Promise.all(SOURCES.map(async (source) => {
      const sponsor = findSponsor(source, register.sponsors);
      if (!sponsor) return { source, jobs: [], error: "No exact sponsor-register match for the configured legal entity" };
      try { return { source, jobs: await pullSource(source, sponsor), error: null }; }
      catch (error) { return { source, jobs: [], error: error.message || "Source unavailable" }; }
    }));
    const jobs = outcomes.flatMap((outcome) => outcome.jobs);
    const unique = [...new Map(jobs.map((job) => [job.applyUrl, job])).values()]
      .sort((a, b) => (b.publishedAt || b.updatedAt || "").localeCompare(a.publishedAt || a.updatedAt || ""));
    const issues = outcomes.filter((item) => item.error).map((item) => ({
      source: item.source.employer,
      message: item.error,
    }));
    return res.status(200).json({
      jobs: unique,
      checkedAt: new Date().toISOString(),
      registerSource: REGISTER_PAGE,
      sourceCount: SOURCES.length,
      healthySourceCount: outcomes.filter((item) => !item.error).length,
      issues,
    });
  } catch (error) {
    return res.status(503).json({
      error: "Live job and sponsor data could not be verified right now. No cached or sample listings are being shown.",
      detail: error.message || "Source check failed",
      jobs: [],
    });
  }
};
