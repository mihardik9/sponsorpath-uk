'use strict';
const copy=document.getElementById('copy');
if(copy)copy.addEventListener('click',async()=>{
  try{await navigator.clipboard.writeText(copy.dataset.url);copy.textContent='Copied'}
  catch{window.prompt('Copy UK Sponsored Jobs link',copy.dataset.url)}
});
const description=document.getElementById('description');
const endpoint=description?.dataset.endpoint;
if(endpoint)fetch(endpoint,{signal:AbortSignal.timeout(18000)}).then(response=>response.ok?response.json():null).then(data=>{
  if(!data?.description||data.description.length<description.textContent.length)return;
  description.textContent=data.description;
  document.getElementById('description-title').textContent='Job description';
  const wording={
    stated:'Sponsorship stated in the advert',considered:'Sponsorship may be considered',
    silent:'The advert does not specify sponsorship',no:'No sponsorship offered',
    check:'Check the eligibility restrictions in the advert'
  };
  if(wording[data.evidence]){
    document.getElementById('sponsor-wording').textContent=wording[data.evidence];
    const quote=document.getElementById('sponsor-evidence');
    quote.textContent=data.evidenceQuote||'';
    quote.hidden=!data.evidenceQuote;
  }
}).catch(()=>{});
