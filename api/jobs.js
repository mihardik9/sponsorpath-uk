const REGISTER_PAGE = "https://www.gov.uk/government/publications/register-of-licensed-sponsors-workers";
const ALLOWED_HOSTS = new Set(["job-boards.greenhouse.io", "boards.greenhouse.io", "jobs.ashbyhq.com", "jobs.lever.co"]);

// These are public job boards operated by the employers themselves. Add a board only
// after checking its official careers page and matching its sponsor entity to GOV.UK.
const SOURCES = [
  ...[
    ["smart","Version1","Version 1","Version 1 Solutions Limited"],
    ["smart","Entain","Entain","Entain Marketing (UK) Limited"],
    ["smart","Playtech","Playtech","Playtech Software Limited"],
    ["smart","ASOS","ASOS","ASOS.com Limited"],
    ["smart","LegalAndGeneral","Legal & General","Legal & General Resources Limited"],
    ["smart","PublicisGroupe","Publicis","Publicis Groupe UK Limited"],
    ["smart","Endava","Endava","Endava (UK) Limited"],
    ["workable","iwoca","iwoca","iwoca Limited"],
    ["workable","capital-on-tap","Capital on Tap","New Wave Capital Limited"],
    ["greenhouse","clearscore","ClearScore","Clear Score Technology Limited"],
    ["greenhouse","marshmallow","Marshmallow","Marshmallow Financial Services Limited"],
    ["greenhouse","thoughtmachine","Thought Machine","Thought Machine Group Limited"],
    ["greenhouse","checkout","Checkout.com","Checkout Ltd"],
    ["greenhouse","doctolib","Doctolib","Doctolib Limited"],
    ["greenhouse","trainline","Trainline","Trainline.com Limited"],
    ["greenhouse","wise","Wise","Wise Payments Limited"],
    ["ashby","tide","Tide","Tide Platform Limited"],
    ["ashby","multiverse","Multiverse","Multiverse Group Limited"],
    ["ashby","quantexa","Quantexa","Quantexa Limited"],
    ["workable","quantexa","Quantexa","Quantexa Limited"],
    ["workable","q5-partners","Q5 Partners","Q5 Partners LLP"],
    ["workable","solirius-consulting-1","Solirius","Solirius Limited"],
    ["workable","grayce","Grayce","Grayce Group Limited"],
    ["workable","civic","Civic Engineers","Civic Engineers Limited"],
    ["workable","sewell-group","Sewell Group","Sewell Group Limited"],
    ["workable","starling-bank","Starling Bank","Starling Bank Limited"],
    ["workable","rentokil-initial","Rentokil Initial","Rentokil Initial UK Limited"],
    ["workable","zopa","Zopa","Zopa Bank Limited"],
    ["workable","twinkl","Twinkl","Twinkl Limited"],
    ["workable","target","Target Group","Target Group Limited"],
    ["workable","forest","Forest","Human Forest Limited"],
    ["smart","ASSYSTEM","Assystem","Assystem Energy & Infrastructure Limited"],
    ["greenhouse","monzo","Monzo","Monzo Bank Limited"],
    ["greenhouse","graphcore","Graphcore","Graphcore Limited"],
    ["greenhouse","cloudflare","Cloudflare","Cloudflare Limited"],
    ["greenhouse","janestreet","Jane Street","Jane Street Europe Limited"],
    ["greenhouse","twilio","Twilio","Twilio UK Limited"],
    ["greenhouse","mongodb","MongoDB","MongoDB UK Limited"],
    ["ashby","openai","OpenAI","OpenAI UK Ltd"],
    ["ashby","linear","Linear","Linear Orbit UK Limited"],
    ["ashby","synthesia","Synthesia","Synthesia Limited"],
    ["ashby","elevenlabs","ElevenLabs","Eleven Labs Ltd"],
    ["lever","palantir","Palantir","Palantir Technologies UK Ltd"],
    ["lever","veeva","Veeva","Veeva Systems UK Limited"],
    ["smart","AECOM2","AECOM","AECOM Limited"],
    ["smart","Ramboll3","Ramboll","Ramboll UK Limited"],
    ["smart","Wise","Wise","Wise Payments Limited"],
    ["smart","Experian","Experian","Experian Limited"]
  ].map(([kind,board,employer,name])=>({kind,board,employer,legalNames:[name,name.replace(/Limited$/i,"Ltd"),name.replace(/Ltd$/i,"Limited")],agency:false,
    careerUrl:({workable:"https://apply.workable.com/",greenhouse:"https://job-boards.greenhouse.io/",ashby:"https://jobs.ashbyhq.com/",lever:"https://jobs.lever.co/",smart:"https://careers.smartrecruiters.com/"})[kind]+board})),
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
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(Math.min(1114111,parseInt(hex, 16))))
    .replace(/&#(\d+);/g, (_, decimal) => String.fromCodePoint(Math.min(1114111,parseInt(decimal, 10))))
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]*>/g, " ").replace(/\s+([,.;!?])/g,"$1")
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
    if(route !== "Skilled Worker" || !/A rating/i.test(rating)) continue;
    const key = normaliseName(name);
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
    const u=new URL(value);
    if(source.kind==="greenhouse"&&u.protocol==="https:"&&({"www.janestreet.com":"janestreet","www.mongodb.com":"mongodb","www.cloudflare.com":"cloudflare"})[u.hostname]===source.board)return true;
    return u.protocol==="https:" && !u.username && !u.password &&
      (source.kind==="workable"?u.hostname==="apply.workable.com":source.kind==="smart" ? u.hostname==="jobs.smartrecruiters.com" :
      ALLOWED_HOSTS.has(u.hostname)) && u.pathname.toLowerCase().startsWith("/"+source.board.toLowerCase()+"/");
  } catch {return false}
}

function sponsorshipEvidence(text) {
  const t=text.replace(/[’]/g,"'").toLowerCase();
  if (/\b(?:cannot|can’t|can't|not|unable|won't|don't|no|without|unavailable|ineligible)\b.{0,55}\bsponsor(?:ship|ing)?\b|\bsponsorship\b.{0,40}\b(?:not|unavailable|ineligible|cannot|isn't)\b|(?:must|already|need to|require).{0,32}(?:right to work|unrestricted work|authorised to work|authorized to work) in (?:the )?(?:uk|united kingdom)/i.test(t)) return "excluded";
  if (positive.test(t)) return "stated";
  return /visa sponsorship|work visa|sponsor.{0,16}visa|skilled worker visa|certificate of sponsorship/.test(t)?"excluded":"licensed-silent";
}
const positive=/\b(?:(?:we |company )(?:can|will|do|are able to) (?:also )?(?:offer |provide |support )?(?:visa sponsorship|sponsor (?:your |a |work |skilled worker )*visas?)|visa sponsorship (?:is |will be )?(?:available|offered|provided)|we (?:offer|provide) (?:uk )?visa sponsorship)\b/i;

function employmentType(raw="", title="", description="") {
  const t=raw+" "+title+" "+description.slice(0,2200);
  if (/\b(ftc|fixed[- ]term|temporary role|\d+[- ]months? contract)\b/i.test(t)||/\b(contract|contractor|temporary|interim)\b/i.test(raw+" "+title)) return "Contract / temporary";
  if (/\b(intern|internship|placement year)\b/i.test(raw+" "+title)) return "Internship";
  if (/\bpermanent\b/i.test(t)) return "Permanent";
  if (/part[- ]?time/i.test(t)) return "Part-time";
  return /full[- ]?time/i.test(t)?"Full-time":"Type unspecified";
}

function level(title,text) {
  if(/early careers? (partner|recruiter|advisor|specialist|coordinator)|graduate recruitment/i.test(title))return "Unclear";
  const req=[...text.matchAll(/\b(\d{1,2})(?:\s*[-–to]+\s*\d+)?\+?\s*years?['’]?\s+(?:of )?(?:[a-z-]+ ){0,4}experience\b/gi)].map(m=>Number(m[1]));
  if (/\b(senior|sr\.?|principal|staff|director|head of|lead|chief|vp|manager|architect)\b/i.test(title)&&!/assistant manager|junior|graduate/i.test(title)) return "Senior title";
  if(req.length) return Math.max(...req)>2?"3+ years indicated":"Minimum 0–2 years";
  if(/\b(graduate|junior|jr|trainee|apprentice\w*|intern\w*|placement|entry[- ]level|early careers?|school leaver)\b/i.test(title)||/no (?:prior |previous )?experience (?:is )?(?:required|necessary)/i.test(text)) return "Entry route";
  return "Unclear";
}

function summary(text){
  const requirement=text.search(/\b\d{1,2}(?:\s*(?:-|–|to)\s*\d+)?\+?\s*years?['’]?\s+(?:of )?(?:[a-z-]+ ){0,4}experience\b/i);
  const role=text.search(/\b(?:as (?:an?|our) |you will |you.ll |we.re looking for |we are looking for |in this role|your responsibilities|what you.ll do|your role|the opportunity|about the role)\b/i);
  const start=requirement>=0?requirement:Math.max(0,role);
  return text.slice(start,start+2600);
}

function baseJob(source, sponsor, item, fields) {
  const description = clean(clean(fields.description || "")).replace(/&(?:amp;)*lt;.*?&(?:amp;)*gt;/gi," ");
  const evidence = sponsorshipEvidence(`${fields.title} ${description}`);
  if (/talent pool|talent community|register your interest|expression of interest|speculative application|general application|future opportunities/i.test(fields.title)||!description || item.isListed===false || evidence === "excluded") return null;
  if (!inUk(fields.location || "") || (/\b(?:USA|United States|Ontario|Massachusetts|Alabama|Australia|Canada|MA|AL|PA)\b/.test(fields.location)&&!/(England|United Kingdom|\bUK\b)/i.test(fields.location))) return null;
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
    level:level(fields.title,description),
    platform:({workable:"Workable",greenhouse:"Greenhouse",ashby:"Ashby",lever:"Lever",smart:"SmartRecruiters"})[source.kind],
    description: summary(description).slice(0,1750),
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
  const hit=plain.search(positive); if(hit>=0)return plain.slice(Math.max(0,hit-45),hit+135);
  const match = plain.match(/.{0,110}(?:visa sponsorship|sponsor visa|sponsorship available|sponsorship offered|consider sponsorship).{0,150}/i);
  return match ? match[0].trim() : "The advert mentions visa sponsorship.";
}

async function pullSource(source, sponsor) {
  if(source.kind==="workable"){
    const data=JSON.parse(await fetchText("https://www.workable.com/api/accounts/"+source.board+"?details=true",9500));
    return data.jobs.filter(j=>j.shortcode&&/^[a-z0-9]+$/i.test(j.shortcode)&&/^(gb|uk|united kingdom)$/i.test(j.country||j.location?.country||j.country_code)).map(j=>baseJob(source,sponsor,j,{
      id:j.shortcode,title:j.title,location:[j.city||j.location?.city,"UK"].filter(Boolean).join(", "),description:[j.description,j.requirements,j.benefits].join(" "),type:j.employment_type,url:source.careerUrl+"/j/"+j.shortcode+"/",publishedAt:j.published_on||j.published_at||null,updatedAt:null
    })).filter(Boolean)
  }
  if(source.kind==="smart"){
    const root="https://api.smartrecruiters.com/v1/companies/"+source.board+"/postings";
    const pages=await Promise.allSettled(["&q=analyst","&q=data","&q=software","&q=graduate",""].map(async q=>JSON.parse(await fetchText(root+"?country=gb&limit=100"+q,6500)).content));
    if(pages.every(x=>!x.value))throw Error("Board unavailable");
    const entries=[...new Map(pages.flatMap(x=>x.value||[]).map(j=>[j.id,j])).values()];
    const picks=entries.filter(j=>j.location?.country?.toLowerCase()==="gb").sort((a,b)=>Number(tech.test(b.name))-Number(tech.test(a.name))||Number(level(b.name,"")==="Entry route")-Number(level(a.name,"")==="Entry route")||b.releasedDate.localeCompare(a.releasedDate)).slice(0,22);
    const results=await Promise.allSettled(picks.map(async j=>{
      const d=JSON.parse(await fetchText(root+"/"+encodeURIComponent(j.id),5500));
      const description=Object.values(d.jobAd?.sections||{}).map(x=>x?.text).join(" ");
      return baseJob(source,sponsor,d,{id:j.id,title:j.name,description,location:[j.location.city,"UK"].join(", "),type:j.typeOfEmployment?.label,url:d.postingUrl||"https://jobs.smartrecruiters.com/"+source.board+"/"+j.id,publishedAt:j.releasedDate});
    }));
    if(picks.length&&results.every(x=>x.status==="rejected"))throw Error("Details unavailable");
    return results.map(x=>x.value).filter(Boolean);
  }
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
      publishedAt:item.first_published, updatedAt: item.updated_at,
      type: item.employment_type || "",
      salary: item.metadata?.find?.((m) => /salary|compensation/i.test(m.name || ""))?.value || "",
    } : source.kind === "ashby" ? {
      id: item.id,
      title: item.title,
      location: [item.location, ...(item.secondaryLocations || []).map((l) => l.location)].filter(Boolean).join(" · "),
      url: item.jobUrl || item.applyUrl,
      description: item.descriptionPlain || item.descriptionHtml || "",
      publishedAt: item.publishedAt,
      type: item.employmentType || "",
      salary: item.compensation?.scrapeableCompensationSalarySummary || item.compensation?.compensationTierSummary || "",
    } : {
      id: item.id,
      title: item.text,
      location: item.categories?.location || "",
      url: item.hostedUrl || item.applyUrl,
      description: [item.descriptionPlain||item.description,...(item.lists||[]).map(x=>x.content), item.additionalPlain||item.additional].join(" "),
      publishedAt: item.createdAt ? new Date(item.createdAt).toISOString() : null,
      type: item.categories?.commitment || "",
      salary: item.salaryRange?.currency ? `${item.salaryRange.currency} ${item.salaryRange.min}–${item.salaryRange.max}` : "",
    };
    const job = baseJob(source, sponsor, item, fields);
    if (job) jobs.push(job);
  }
  return jobs;
}

const tech=/\b(analysts?|analytics|informatics|intelligence|software|developers?|devops|data engineer|platform engineer|site reliability|data scien|cloud engineer|SRE|full.stack|backend|frontend|IT support|cyber security|SQL|Power BI)\b/i;
async function trusts(sponsors){
  const root="https://www.healthjobsuk.com";
  const pages=await Promise.allSettled(["Information_Management_Technology/d504","Information_Systems/d503"].map(path=>fetchText(root+"/job_list/Administrative_Services/s7/"+path,9000)));
  const links=new Map(), stats={pages:0,targets:0,read:0,matched:0,open:0,errors:[]};
  for(const p of pages){
    if(!p.value){stats.errors.push(p.reason.message);continue}
    stats.pages++;
    for(const m of p.value.matchAll(/<a\b[^>]*href=["']([^"']*\/job\/UK\/[^"'?]+)(?:\?[^"']*)?["'][^>]*>([\s\S]*?)<\/a>/gi)){
      const url=new URL(m[1],root),title=clean(m[2]).split(/NHS AfC|Band \d|Speciality:/i)[0];
      if(url.origin===root&&/analyst|analytics|informatics|intelligence|developer|data engineer|software|devops|platform engineer|data scientist|\bBI\b/i.test(title+" "+url.pathname.replace(/_/g," ")))links.set(url.href,title)
    }
  }
  const queue=[...links.keys()].sort((a,b)=>Number(/analyst/i.test(b))-Number(/analyst/i.test(a))).slice(0,42);
  stats.targets=queue.length;
  const jobs=[];
  async function worker(){
    while(queue.length){
      const url=queue.shift();
      try{
        const html=await fetchText(url,5200);stats.read++;
        const text=clean(html),employer=text.match(/\bEmployer (.*?) Employer type/i)?.[1];
        if(!employer||!/NHS.*Trust/i.test(employer))continue;
        const key=x=>x.toLowerCase().replace(/&/g," and ").replace(/[^a-z0-9]/g,"").replace(/^the/,"");
        const sponsor=lookup.get(key(employer));
        if(!sponsor)continue;
        stats.matched++;
        const end=text.match(/Closing (\d\d)\/(\d\d)\/(\d{4}) (\d\d):(\d\d)/i);
        if(!end||/vacancy (?:is closed|has closed)|applications? (?:are )?closed/i.test(text))continue;
        const until=end[3]+"-"+end[2]+"-"+end[1]+"T"+end[4]+":"+end[5];
        if(new Date().toLocaleString("sv-SE",{timeZone:"Europe/London"}).replace(" ","T")>=until)continue;
        stats.open++;
        const title=clean(html.match(/<title[^>]*>(.*?)<\/title>/is)?.[1]||"").replace(/^Job vacancy:\s*/i,"").split(", "+employer)[0].split(" | ")[0];
        if(!tech.test(title))continue;
        const body=text.split(/Job overview/i).pop().split(/Applicant requirements|Documents to download/i)[0];
        const welcome=body.match(/(?:applications|applicants|candidates).{0,125}(?:sponsorship|certificate of sponsorship).{0,95}(?:welcome|considered)|(?:welcome|consider) applications.{0,120}sponsorship/i);
        if(/(?:not|unable|cannot|without|no|ineligible)\b.{0,65}\bsponsor|sponsorship.{0,65}\b(?:not available|not offered|unavailable|ineligible|cannot be|not eligible|not possible|not provided)|(?:role|post|position).{0,55}does not (?:meet|qualify)/i.test(body))continue;
        const stated=positive.test(body);
        const published=html.match(/"datePosted"\s*:\s*"([^"]+)"/)?.[1];
        jobs.push({id:"nhs:"+url.split("-v").pop(),title,employer,sponsorEntity:sponsor.name,platform:"NHS trusts",location:(text.match(/ Town (.*?) Salary /)?.[1]||"UK"),salary:text.match(/ Salary (.*?) (?:Salary period|Closing) /)?.[1]||"Salary unspecified",employmentType:employmentType(text.match(/ Contract (.*?) Hours /)?.[1],title,body),level:level(title,body),description:summary(body),applyUrl:url,publishedAt:published||null,closing:until,evidence:stated?"stated":welcome?"considered":"licensed-silent",evidenceQuote:stated?findEvidenceQuote(body):welcome?.[0]||""})
      }catch(e){if(stats.errors.length<4)stats.errors.push(e.message)}
    }
  }
  const lookup=new Map([...sponsors.values()].filter(s=>/nhs.*trust/i.test(s.name)).map(s=>[keyOf(s.name),s]));
  function keyOf(x){return x.toLowerCase().replace(/&/g," and ").replace(/[^a-z0-9]/g,"").replace(/^the/,"")}
  await Promise.all(Array.from({length:6},worker));
  return {jobs,stats}
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=600, stale-while-revalidate=180");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }
  try {
    const register = await getRegister();
    const nhs=trusts(register.sponsors).catch(e=>({jobs:[],stats:{errors:[e.message]}}));
    const outcomes = await Promise.all(SOURCES.map(async (source) => {
      const sponsor = findSponsor(source, register.sponsors);
      if (!sponsor) return { source, jobs: [], error: "No exact sponsor-register match for the configured legal entity" };
      try { return { source, jobs: await pullSource(source, sponsor), error: null }; }
      catch (error) { return { source, jobs: [], error: error.message || "Source unavailable" }; }
    }));
    const trust=await nhs;
    const jobs = trust.jobs.concat(outcomes.flatMap(o=>o.jobs.filter(j=>SOURCES.indexOf(o.source)>=20||tech.test(j.title))));
    const unique = [...new Map(jobs.map((job) => [job.applyUrl, job])).values()]
      .sort((a, b) => (b.publishedAt || b.updatedAt || "").localeCompare(a.publishedAt || a.updatedAt || ""));
    const issues = outcomes.filter((item) => item.error).map((item) => ({
      source: item.source.employer,
      message: item.error,
    }));
    return res.status(200).json({
      nhs:trust.stats,jobs: unique.sort((a,b)=>Number(tech.test(b.title))-Number(tech.test(a.title))).slice(0,1050),
      feeds:outcomes.map(o=>[o.source.employer,o.source.kind,o.jobs.length,o.error]),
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
