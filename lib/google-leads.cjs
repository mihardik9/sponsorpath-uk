'use strict';
const {tracked,publicDomains,booleanQuery,parseBoard}=require('./uk-discovery.cjs');
// Only for a separately verified, unbilled project. Never reuse general-purpose credentials.
async function collect(query,slot,env=process.env,request=fetch){
  const key=env.UK_FREE_SEARCH_KEY,model=env.UK_FREE_SEARCH_MODEL;
  if(env.UK_FREE_SEARCH_VERIFIED!=='yes'||!key||!/^gemini-[a-z0-9.-]+$/.test(model||'')||!tracked.includes(query))return [];
  const domain=publicDomains[(Math.floor(slot/4)+slot%4)%publicDomains.length];
  const controller=AbortSignal.timeout(8000);
  const res=await request('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',{
    method:'POST',redirect:'error',signal:controller,
    headers:{'Content-Type':'application/json','x-goog-api-key':key},
    body:JSON.stringify({contents:[{parts:[{text:'Find current UK vacancies. Cite individual employer adverts for '+booleanQuery(domain,query,'United Kingdom')}]}],tools:[{google_search:{}}]})
  });
  if(!res.ok)return [];
  const chunks=(await res.json()).candidates?.[0]?.groundingMetadata?.groundingChunks||[];
  const links=new Set();
  for(const chunk of chunks.slice(0,8)){
    let url=chunk.web?.uri;
    if(!url)continue;
    // Follow no redirects. Read a single Location from Google's citation service only.
    if(/^https:\/\/vertexaisearch\.cloud\.google\.com\/grounding-api-redirect\/[\w.-]+$/.test(url)){
      try{
        const r=await request(url,{redirect:'manual',signal:controller});
        url=r.headers.get('location');
        await r.body?.cancel();
      }catch{continue}
    }
    if(parseBoard(url)&&new URL(url).hostname.endsWith('.'+domain))links.add(url);
  }
  return [...links];
}
module.exports={collect};
