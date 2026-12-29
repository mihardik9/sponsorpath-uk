const {ROOT,eligible,posting,jsonLd}=require('./seo.cjs');
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function safeUrl(value){
  try{
    const url=new URL(value);
    return url.protocol==='https:'&&!url.username&&!url.password?url.href:'';
  }catch{return ''}
}

function formatDate(value){
  if(!value||!Number.isFinite(Date.parse(value)))return '';
  return new Intl.DateTimeFormat('en-GB',{dateStyle:'long',timeZone:'Europe/London'}).format(new Date(value));
}

const sponsorship={
  stated:'Sponsorship stated in the advert',
  considered:'Sponsorship may be considered',
  silent:'The advert does not specify sponsorship',
  no:'No sponsorship offered',
  check:'Check the eligibility restrictions in the advert'
};

function detailsEndpoint(job){
  if(job.detailKey)return '/api/jobs?detail='+encodeURIComponent(job.detailKey);
  if(job.archiveKey&&job.stored)return '/api/jobs?savedAdvert='+encodeURIComponent(job.archiveKey);
  if(job.advertKey)return '/api/jobs?advert='+encodeURIComponent(job.advertKey);
  return '';
}

function render({id,job,status}){
  const path='/jobs/'+id;
  const heading=job?.title||'Vacancy unavailable';
  const title=[heading,job?.employer,job?.location,'UK Sponsored Jobs'].filter(Boolean).join(' · ');
  const search=job?.title?'/?q='+encodeURIComponent(job.title):'/';
  const apply=safeUrl(job?.applyUrl);
  const active=status==='open';
  const notice=status==='closed'?'Vacancy closed':status==='unknown'?'Availability unconfirmed':'Vacancy unavailable';
  const licence=job?.sponsorEntity?'Register match · '+job.sponsorEntity:
    job?.legalEmployer?(job.licence==='missing'?'No register match · ':'Licence unverified · ')+job.legalEmployer:
    job?.possibleSponsorEntity?'Hiring entity unconfirmed. Possible register entry · '+job.possibleSponsorEntity:'Hiring entity unconfirmed';
  const description=active?[job.title,job.employer,job.location].filter(Boolean).join(' · '):notice;
  const facts=active?[
    ['Location',job.location],['Work arrangement',job.mode],['Job type',job.employmentType],
    ['Salary',job.salary],['Posted',formatDate(job.publishedAt)],['Closes',formatDate(job.closing)]
  ].filter(([,value])=>value):[];
  const jobDescription=active?(job.feedText||job.description||'').trim().slice(0,22000):'';
  const endpoint=active?detailsEndpoint(job):'';
  const indexable=active&&eligible(job);
  const schema=indexable?posting(job,jobDescription):null;
  return `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title>
<meta name="description" content="${escape(description)}">
${indexable?'<link rel="canonical" href="'+ROOT+path+'">':'<meta name="robots" content="noindex,follow">'}
${schema?'<script type="application/ld+json">'+jsonLd(schema)+'</script>':''}
<meta property="og:type" content="website">
<meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(description)}">
<meta property="og:url" content="${ROOT+path}">
<meta property="og:image" content="${ROOT}/uk-sponsored-jobs.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="/share-job.css">
<link rel="stylesheet" href="/analytics-consent.css">
<script defer src="/analytics-consent.js"></script>
<script defer src="/share-job.js"></script>
</head>
<body>
<header><a href="/" aria-label="UK Sponsored Jobs home"><img src="/uk-sponsored-jobs.jpg" alt="UK Sponsored Jobs" width="187" height="62"></a></header>
<main>
<a class="back" href="/">← Browse jobs</a>
<article>
${active?'':'<p class="state">'+escape(notice)+'</p>'}
<h1>${escape(heading)}</h1>
${job?.employer?'<p class="company">'+escape(job.employer)+'</p>':''}
${active?`
<dl class="facts">${facts.map(([key,value])=>'<div><dt>'+escape(key)+'</dt><dd>'+escape(value)+'</dd></div>').join('')}</dl>
<div class="actions">${apply?'<a class="primary" href="'+escape(apply)+'" rel="noopener noreferrer">Apply on employer site ↗</a>':''}<button id="copy" type="button" data-url="${ROOT+path}">Copy job link</button></div>
<section class="sponsor" aria-labelledby="visa-title">
<h2 id="visa-title">Visa sponsorship</h2>
<dl><dt>Employer licence</dt><dd id="sponsor-licence">${escape(licence)}</dd>
<dt>This vacancy</dt><dd id="sponsor-wording">${escape(sponsorship[job.evidence]||sponsorship.check)}</dd></dl>
<blockquote id="sponsor-evidence"${job.evidenceQuote?'':' hidden'}>${escape(job.evidenceQuote)}</blockquote>
</section>
<section><h2 id="description-title">${job.feedText?'Job description':'Job summary'}</h2>
<p class="description" id="description" data-endpoint="${escape(endpoint)}">${escape(jobDescription||'See the original advert for the job description.')}</p></section>`:
'<p>'+escape(status==='closed'?'This vacancy is no longer accepting applications.':status==='unknown'?'This vacancy is currently missing from our feed. The employer may still have it open.':'This link does not match a vacancy in our feed.')+'</p>'+
(status==='unknown'&&apply?'<a href="'+escape(apply)+'" rel="noopener noreferrer">Check the employer’s advert ↗</a>':'')}
<a class="related" href="${escape(search)}">Browse related jobs →</a>
<nav class="actions" aria-label="Explore more vacancies"><a href="/vacancies">Jobs by role</a><a href="/locations">Jobs by city</a><a href="/employers">Employer profiles</a><a href="/guides/visa-sponsorship">Sponsorship guide</a></nav>
</article>
</main>
</body></html>`;
}
module.exports={ROOT,render,safeUrl};
