'use strict';
// Adapted from the public-board readers in Fortunes 0e6ed73. No runtime dependency.
const { createHash } = require('node:crypto');
// Public UK employer boards found via site-restricted searches. Requery portals, never cache a search snippet as a job.
const boards = {
  workday: [
    ['Invisors', 'invisors.wd503', 'External'],
    ['MUFG', 'mufgub.wd3', 'mufg-careers'],
    ['Universal Music Group', 'umusic.wd5', 'UMGUK'],
    ['DXC Technology', 'dxctechnology.wd1', 'DXCJobs'],
    ['Brambles', 'brambles.wd5', 'Brambles_Careers'],
    ['Omnicom', 'interpublic.wd5', 'OMC'],
    ['Leonardo', 'leonardocompany.wd3', 'LeonardoCareerSite'],
    ['First Central', 'firstcentral.wd3', 'External'],
    ['Capital Group', 'capgroup.wd1', 'capitalgroupcareers'],
    ['Cushman & Wakefield', 'cw.wd1', 'External'],
    ['Global Payments', 'tsys.wd1', 'tsys'],
    ['Mears Group', 'mearsgroup.wd3', 'External_Career_Site'],
    ['Johnson Matthey', 'matthey.wd3', 'Ext_Career_Site'],
    ['Frontier Economics', 'frontiereconomics.wd3', 'frontier_economics_careers'],
    ['UK Centre for Ecology & Hydrology', 'ceh.wd3', 'CEH_Careers'],
    ['Nexperia', 'nexperia.wd3', 'careers'],
    ['Clearwater Analytics', 'clearwateranalytics.wd1', 'Clearwater_Analytics_Careers'],
    ['Southern Water', 'southernwater.wd3', 'SouthernWater'],
    ['Visa', 'visa.wd5', 'Visa'],
    ['Ticketmaster', 'livenation.wd503', 'TMExternalSite'],
    ['Brown & Brown', 'bbinsurance.wd1', 'Careers_Europe'],
    ['Corpay', 'corpay.wd103', 'Ext_001'],
    ['Worldpay', 'worldpay.wd5', 'Worldpay_External_Careers_Site'],
    ['Edenred', 'edenpeople.wd3', 'Edenred_Careers'],
    ['NTT DATA', 'nttlimited.wd3', 'NTT_Careers'],
    ['IG Group', 'ig.wd103', 'EXT_IG'],
    ['CDW', 'cdw.wd5', 'careers'],
    ['AtkinsRéalis', 'slihrms.wd3', 'Careers'],
    ['Medtronic', 'medtronic.wd1', 'MedtronicCareers'],
    ['Nasdaq', 'nasdaq.wd1', 'Global_External_Site'],
    ['Thomson Reuters', 'thomsonreuters.wd5', 'External_Career_Site'],
    ['Stagecoach', 'stagecoach.wd3', 'External'],
    ['Boeing', 'boeing.wd1', 'external_careers'],
    ['RTX', 'globalhr.wd5', 'REC_RTX_Ext_Gateway'],
    ['Genpact', 'genpact.wd108', 'External_Careers'],
    ['Entrust', 'entrust.wd1', 'entrustcareers'],
    ['Brunswick', 'brunswick.wd1', 'SearchEMEA'],
  ],
  oracle: [
    ['Scottish Government', 'fa-evxn-saasfaukgovprod1.fa.ocs', 'CX_1'],
    ['EF / Hult', 'fa-evad-saasfaprod1.fa.ocs', 'ef'],
    ['The Guardian', 'fa-euxy-saasfaprod1.fa.ocs', 'CX_1'],
    ['JPMorgan Chase', 'jpmc.fa', 'CX_1001'],
    ['Euroclear', 'cun.fa.em2', 'CX_1003'],
    ['Nationwide', 'dnn.fa.em2', 'Nationwide'],
    ['Co-op', 'hcnq.fa.em2', 'CX'],
    ['Birmingham City Council', 'brindley-iamgme.fa.ocs', 'CX_1'],
    ['Verisk', 'fa-ewmy-saasfaprod1.fa.ocs', 'CX_1'],
    ['Photon', 'fa-ertb-saasfaprod1.fa.ocs', 'CX_2001'],
    ['Canon', 'ejqe.fa.em2', 'CX_1'],
    ['GEDU', 'geduglobal-iabmbn.fa.ocs', 'gedu'],
    ['EXL', 'fa-ewjt-saasfaprod1.fa.ocs', 'CX_2'],
    ['Computershare', 'fa-evdq-saasfaprod1.fa.ocs', 'CX_2001'],
    ['Ipsos', 'ecqf.fa.em2', 'IpsosCareers'],
  ],
  icims: [
    ['RWS', 'careers-rws', 'jobs'],
    ['Merlin Entertainments', 'careers-uk-merlinentertainments', 'jobs'],
    ['Nomad Foods', 'careers-nomadfoods', 'jobs'],
    ['Change Grow Live', 'careers-changegrowlive', 'jobs'],
  ],
};

function parseBoard(link) {
    try {
        const u = new URL(link);
        if (typeof link !== 'string' || link.length > 1500 || /[%](?:2f|5c|2e)|\\/i.test(link)) return;
        if (u.protocol !== 'https:' || u.username || u.password || u.port) return;
        const path = u.pathname.replace(/^\/[a-z]{2}-[a-z]{2}\//i, '/');
        if (/internal|referral|employee.only/i.test(decodeURIComponent(path).split('/job/')[0])) return;
        const wd = u.hostname.match(/^([a-z0-9-]+\.wd\d+)\.myworkdayjobs\.com$/);
        const site = path.match(/^\/([\w-]+)\/job\/.+/i);
        if (wd && site && !/internal|referral/i.test(wd[1])) return {
            kind: 'workday',
            tenant: wd[1],
            site: site[1],
            name: wd[1].split('.')[0]
        };
        const alt = u.hostname.match(/^(wd\d+)\.myworkdaysite\.com$/);
        const parts = path.match(/^\/recruiting\/([a-z0-9-]+)\/([\w-]+)\/job\/.+/i);
        if (alt && parts && !/internal|referral/i.test(parts[1])) return {
            kind: 'workday',
            tenant: parts[1] + '.' + alt[1],
            site: parts[2],
            name: parts[1]
        };
        const oracle = u.hostname.match(/^([a-z0-9-]+\.fa(?:\.[a-z0-9-]+){0,3})\.oraclecloud\.com$/);
        const cx = path.match(/^\/hcmUI\/CandidateExperience\/[\w-]+\/sites\/([\w-]+)\/job\/[\w-]+/i);
        if (oracle && cx && !/internal|referral/i.test(oracle[1])) return {
            kind: 'oracle',
            tenant: oracle[1],
            site: cx[1],
            name: u.hostname
        };
        const icims = u.hostname.match(/^([a-z0-9-]+)\.icims\.com$/);
        if (icims && !/internal|referral/i.test(icims[1]) && /^\/jobs\/\d+\//.test(path)) return {
            kind: 'icims',
            tenant: icims[1],
            site: 'jobs',
            name: icims[1]
        };
    } catch  {
        return;
    }
}
function jobKey(link) {
    try {
        const u = new URL(link);
        const board = parseBoard(link);
        if (board) {
            const id = board.kind === 'workday' ? u.pathname.replace(/\/apply\/?$/i, '').replace(/\/$/, '').match(/_([^/]+)$/)?.[1] : u.pathname.match(/\/jobs?\/([\w-]+)/i)?.[1];
            if (id) return [
                board.kind,
                board.kind==='oracle'?board.tenant:board.tenant.split('.')[0],
                id
            ].join(':').toLowerCase();
        }
        for (const key of [
            ...u.searchParams.keys()
        ])if (/^(utm_|source$|ref$|tracking|gclid$)/i.test(key)) u.searchParams.delete(key);
        return (u.host + u.pathname.replace(/\/$/, '') + u.search).toLowerCase();
    } catch  {
        return String(link||'').toLowerCase();
    }
}
function novelJobs(old, incoming) {
    const seen = new Set(old.map((j)=>jobKey(j.applyUrl)));
    return incoming.filter((j)=>{
        const key = jobKey(j.applyUrl);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}
function booleanQuery(domain, query, location) {
    const clean = (s)=>s.replace(/["\n]/g, ' ').trim();
    const where = /^(uk|united kingdom|gb|gbr)$/i.test(location) ? '("United Kingdom" OR "UK" OR "London")' : '"' + clean(location) + '" ("UK" OR "United Kingdom")';
    return 'site:' + domain + ' "' + clean(query) + '" ' + where;
}
const isGB = /^(GB|GBR|UK|United Kingdom|Great Britain)$/i;
const country = /\b(united kingdom|uk|gb|gbr|england|scotland|wales|northern ireland)\b/i;
const readable = (s)=>{
    try {
        s = decodeURIComponent(s);
    } catch  {}
    return s.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
};
let nextWorkday=0; // Shared across concurrent searches in this worker.
function extraTasks(query, location, refresh, h, signal, discovery) {
    const tasks = [];
    const allUK = isGB.test(location) || location.toLowerCase() === 'remote';
    const matches = (title, extra = '')=>h.matchesKeyword(title, extra, query);
    const local = (place)=>allUK || place.toLowerCase().includes(location.toLowerCase()) || /\bremote\b/i.test(place);
    const uk = (place)=>!/\b(india|pakistan|singapore|new zealand|london on|ireland(?!.*united kingdom))\b/i.test(place.replace(/northern ireland/ig,'UK')) && !/\b(new york|new england|new south wales|united states|australia|canada|ontario)\b/i.test(place) && (country.test(place) || discovery && /\b(derry|londonderry|haywards heath|weybridge|basingstoke|chelmsford|maidstone|maidenhead|watford|peterborough|guildford|swindon|warwick|peterlee|newport|preston|chester|hounslow|high wycombe|dundee|durham|stevenage|brighton|luton|croydon|cambridgeshire|tyne and wear|yorkshire|greater london)\b/i.test(place) || h.isUkLocationText(place) || /\b(bury|derby|coventry|leicester|chester|warwick|bradford|exeter|luton|swansea|guildford|norwich|dundee|peterlee|hatfield|uxbridge|sidcup|wakefield|east kilbride|morpeth|heathrow|kingston upon thames|bebington|burton on trent|weybridge|torness|amersham|cheltenham|crawley|woking|bath|brighton|harlow|durham|guildford|windsor)\b/i.test(place));

    async function read(url, body) {
        // Pace sequential Workday requests, including pagination and UK refinements.
        if(body && h.paceWorkday){
            const wait=Math.max(0,nextWorkday-Date.now());
            nextWorkday=Date.now()+wait+500;
            if(wait>0)await require('node:timers/promises').setTimeout(wait,undefined,{signal});

        }
        const icims=new URL(url).hostname.endsWith('.icims.com');
        const options = {
            headers: {
                'User-Agent': h.userAgent,
                ...body ? {
                    'Content-Type': 'application/json',
                    Accept: 'application/json'
                } : {}
            },
            method: body ? 'POST' : 'GET',
            body: body ? JSON.stringify(body) : undefined,
            redirect: icims?'manual':'error',
            signal: AbortSignal.any([
                signal,
                AbortSignal.timeout(6500)
            ])
        };
        if(icims)options.headers.Accept='text/html,application/xhtml+xml';
        let res;
        try{res=await fetch(url,options)}
        catch(error){
            // One delayed retry only for a busy local resolver, never an HTTP denial.
            if(!icims||error?.cause?.code!=='EBUSY')throw error;
            await require('node:timers/promises').setTimeout(750,undefined,{signal:options.signal});
            res=await fetch(url,options);
        }
        if(icims && [301,302,303,307,308].includes(res.status)){
            const target=new URL(res.headers.get('location')||'/',url);
            if(target.origin!==new URL(url).origin||target.username||target.password||!/^\/jobs\/search\/?$/.test(target.pathname))
                throw Error('Unsupported response redirect');
            for(const [k,v] of new URL(url).searchParams)target.searchParams.set(k,v);
            res=await fetch(target.href,options);
        }
        if (!res.ok) throw httpError(res,'HTTP '+res.status);
        if (Number(res.headers.get('content-length')) > 5000000) throw Error('Oversize board');
        const text = await res.text();
        if (text.length > 5000000) throw Error('Oversize board');
        if (!text.trim() || /<title>\s*(just a moment|access denied)/i.test(text)) throw new Error('Unsupported response');
        return text;
    }
    function asJobs(rows, company, ats, method) {
        return rows.filter((r)=>r.title && local(r.place) && /^https:\/\//.test(r.url)).map((r)=>({
                id: 'ftse-' + createHash('sha256').update(r.url).digest('hex').slice(0, 20),
                title: r.title,
                company,
                tier: 'top_uk',
                location: r.place,
                ats,
                applyUrl: r.url,
                postedDate: r.date || 'Live',
                postedDateIso: h.normalizeDateToIso(r.date),
                closingDate: r.end, ukFacet:r.ukFacet,
                snippet: r.snippet?.slice(0, 320) || 'Employer listing on ' + new URL(r.url).hostname,
                fetchMethod: method
            }));
    }
    function add(company, ats, method, load, tenant, site) {
        tasks.push({
            company,
            ats,
            board: boardId({kind:ats,tenant,site}),
            tier: 'top_uk',
            run: async ()=>asJobs(await load(), company, ats, method)
        });
    }
    for (const [company, cluster, site] of discovery.workday)add(company, 'workday', 'direct_json', async ()=>{
        const tenant = cluster.split('.')[0];
        const host = 'https://' + cluster + '.myworkdayjobs.com';
        const base = tenant === 'southernwater' ? 'https://wd3.myworkdaysite.com/en-US/recruiting/southernwater' : tenant === 'riotinto' ? 'https://wd3.myworkdaysite.com/en-US/recruiting/riotinto' : host + '/en-US';
        const rows = [];
        let searchText = query;
        const appliedFacets = {};
        for(let offset = 0; offset < 80; offset += 20){
            try {
                const data = JSON.parse(await read(host + '/wday/cxs/' + tenant + '/' + site + '/jobs', {
                    appliedFacets,
                    limit: 20,
                    offset,
                    searchText
                }));
                if (!Array.isArray(data.jobPostings)) throw new Error('Missing Workday listings');
                if (discovery && offset === 0 && !data.jobPostings.length && !Object.keys(appliedFacets).length && /\s/.test(query)) {
                    const keyword = query.split(/\s+/).filter((t)=>!/^(senior|junior|lead|graduate|the|and)$/i.test(t)).sort((a, b)=>b.length - a.length)[0];
                    if (keyword && keyword !== query) {
                        const retry = JSON.parse(await read(host + '/wday/cxs/' + tenant + '/' + site + '/jobs', {
                            appliedFacets,
                            limit: 20,
                            offset: 0,
                            searchText: keyword
                        }));
                        Object.assign(data, retry);
                        searchText = keyword;
                    }
                }
                if (!Array.isArray(data.jobPostings)) throw new Error('Missing Workday listings');
                for (const item of data.jobPostings){
                    if (!item.title || !item.externalPath?.startsWith('/job/')) continue;
                    if (discovery && (item.externalPath.includes('..') || item.canApply === false || Date.parse(item.endDate) < Date.now() - 86400000)) continue;
                    if (discovery && searchText !== query && !query.toLowerCase().split(/\s+/).every((t)=>item.title.toLowerCase().includes(t))) continue;
                    const city = readable(item.externalPath.split('/')[2] || '');
                    const place = item.locationsText || city;
                    if (foreignLocation(place+' '+city)) continue;
                    if (!uk(place + ' ' + city) && !appliedFacets.locationCountry) continue;
                    if (appliedFacets.locationCountry && !uk(place + ' ' + city) && (!allUK || !/^\d+ locations?$/i.test(place))) continue;
                    rows.push({
                        title: item.title,
                        place: !uk(place + ' ' + city) ? 'United Kingdom' : /^\d+ locations/i.test(place) ? city : place,
                        url: base + '/' + site + item.externalPath,
                        date: item.postedOn,
                        ukFacet:Boolean(appliedFacets.locationCountry), end: item.endDate
                    });
                }
                if (offset === 0 && !appliedFacets.locationCountry && data.total > 20) {
                    const facet = data.facets?.find((f)=>f.facetParameter === 'locationCountry');
                    const gb = facet?.values?.find((v)=>v.descriptor === 'United Kingdom');
                    if (gb?.id && (gb.count == null || gb.count < data.total)) {
                        appliedFacets.locationCountry = [
                            gb.id
                        ];
                        offset = -20;
                        continue;
                    }
                }
                if (data.jobPostings.length < 20 || data.total <= offset + 20) break;
                if(offset===60)h.partial(boardId({kind:'workday',tenant:cluster,site}),'pagination_limit');
            } catch (error) {
                if (offset===0) throw error;
                h.partial(boardId({kind:'workday',tenant:cluster,site}),failureReason(error,signal),error);
                break;
            }
        }
        return rows;
    },cluster,site);
    for (const [company, prefix, site] of discovery.oracle)add(company, 'oracle', 'direct_json', async ()=>{
        const host = 'https://' + prefix + '.oraclecloud.com';
        const rows = [];
        const id=boardId({kind:'oracle',tenant:prefix,site});
        const cursor=h.offsets?.[id];
        const start=Number.isSafeInteger(cursor)&&cursor>=100&&cursor<=10000&&cursor%25===0?cursor:100;
        // Retain the first four pages and progress through one extra page per scheduled visit.
        const offsets=h.offsets?[0,25,50,75,start]:[0,25,50,75];
        for(const offset of offsets){
            const finder = 'findReqs;siteNumber=' + site + ',limit=25,offset=' + offset + ',keyword=' + encodeURIComponent(query.replace(/[,;]/g, ' '));
            try {
                const page = JSON.parse(await read(host + '/hcmRestApi/resources/latest/recruitingCEJobRequisitions?onlyData=true&expand=requisitionList.secondaryLocations&finder=' + finder)).items?.[0];
                if (!page || !Array.isArray(page.requisitionList)) throw new Error('Missing Oracle listings');
                for (const r of page.requisitionList ?? []){
                    if (discovery && (r.IsExpired === true || Date.parse(r.ExternalPostedEndDate || r.PostingEndDate) < Date.now())) continue;
                    const locations = [
                        [
                            r.PrimaryLocation,
                            r.PrimaryLocationCountry
                        ],
                        ...(r.secondaryLocations ?? []).map((s)=>[
                                s.Name || s.LocationName,
                                s.CountryCode
                            ])
                    ];
                    const pick = locations.find(([name, code])=>name && !foreignLocation(name) && (code ? isGB.test(code) : country.test(name)) && local(name));
                    if (!pick || !r.Title || !/^\d+$/.test(r.Id)) continue;
                    rows.push({
                        title: r.Title,
                        place: pick[0],
                        date: r.PostedDate?.slice(0, 10),
                        end: r.ExternalPostedEndDate || r.PostingEndDate,
                        url: host + '/hcmUI/CandidateExperience/en/sites/' + site + '/job/' + r.Id,
                        snippet: h.stripHtml(r.ShortDescriptionStr || r.Department || '')
                    });
                }
                
                if (!page.requisitionList.length || (page.TotalJobsCount!=null && Number.isFinite(Number(page.TotalJobsCount)) && offset + 25 >= Number(page.TotalJobsCount)) || (page.TotalJobsCount==null&&page.requisitionList.length<25)){if(h.offsets)delete h.offsets[id];break;}
                if(offset===offsets.at(-1)){
                    if(h.offsets)h.offsets[id]=offset+25;
                    h.partial(id,'pagination_limit');
                }
            } catch (error) {
                if (offset===0) throw error;
                h.partial(boardId({kind:'oracle',tenant:prefix,site}),failureReason(error,signal),error);
                break;
            }
        }
        return rows;
    },prefix,site);
    if (discovery) {
        for (const [company, tenant] of discovery.icims)add(company, 'icims', 'ssr_html', async ()=>{
            const host = 'https://' + tenant + '.icims.com';
            const unique = new Map(), pageSignatures=new Set();
            for(let page = 1; page <= 3; page++){
                try {
                    const params = new URLSearchParams({
                        ss: '1',
                        searchKeyword: query,
                        in_iframe: '1',
                        pr: String(page - 1)
                    });
                    const html = await read(host + '/jobs/search?' + params);
                    if (!/iCIMS_JobsTable|iCIMS_JobTitle|No jobs found|no (?:matching )?(?:jobs|positions) (?:were )?found/i.test(html)) throw new Error('Unreadable career page');
                    const signature=createHash('sha256').update(html).digest('hex');
                    if(pageSignatures.has(signature)){h.partial(boardId({kind:'icims',tenant,site:'jobs'}),'repeated_page');break;}
                    pageSignatures.add(signature);
                    for (const card of html.split(/<div[^>]+class=["'][^"']*iCIMS_JobsTable_Job\b/i).slice(1)){
                        const path = card.match(/href=["'](?:https:\/\/[a-z0-9-]+\.icims\.com)?(\/jobs\/\d+\/[^"'?]+?\/job)\b/i)?.[1];
                        const place = card.match(/\b(?:UK|GB|United Kingdom)[-, ]+[^<\n]{2,90}/i)?.[0];
                        if (!path || !place || path.includes('..')) continue;
                        const title = readable(path.split('/')[3]);
                        if (matches(title)) unique.set(path, {
                            url: host + path,
                            title,
                            place: readable(place)
                        });
                    }
                    if (!/next page|>next</i.test(html)) break;
                    if(page===3)h.partial(boardId({kind:'icims',tenant,site:'jobs'}),'pagination_limit');
                } catch (error) {
                    if (page===1) throw error;
                    h.partial(boardId({kind:'icims',tenant,site:'jobs'}),failureReason(error,signal),error);
                    break;
                }
            }
            return [
                ...unique.values()
            ];
        },tenant,'jobs');
        return tasks;
    }
}


const boardId = b=>[b.kind,b.tenant,b.site].join('/').toLowerCase();
const defaults = Object.entries(boards).flatMap(([kind,entries])=>entries.map(([name,tenant,site])=>({kind,name,tenant,site})));
const publicDomains=['myworkdayjobs.com','myworkdaysite.com','oraclecloud.com','icims.com'];
const tracked=['Data Analyst','Software Engineer','DevOps Engineer','Data Engineer'];
const sixHours=21600000;
function day(value){
  const raw=String(value||'').match(/^(\d{4}-\d\d-\d\d)(?:T| |$)/)?.[1];
  if(raw&&Number.isFinite(Date.parse(raw))&&new Date(raw).toISOString().slice(0,10)===raw)return raw;
}
// Static public board coordinates from PortalKit. Require the advert's employer identity.
const pilot=require('./board-pilot.cjs');
const prospects=pilot.candidates(parseBoard);
const rotation=require('./rotation.json').map(b=>({...b,unverified:true}));
function choose(archive,links,slot,boardIds=[],expand=false,priority=[]){
  const known=new Map(defaults.map(b=>[boardId(b),b]));
  const learned=new Map();
  // Only previously saved, employer-hosted vacancies supply recurring boards.
  for(const j of archive){
    const b=parseBoard(j.applyUrl);
    if(!b||!j.employer||known.has(boardId(b))||learned.has(boardId(b)))continue;
    learned.set(boardId(b),{...b,name:j.employer});
  }
  const selected=new Map();
  for(const link of links.slice(0,25)){
    const b=parseBoard(link);
    if(!b)continue;
    const id=boardId(b);
    selected.set(id,known.get(id)||learned.get(id)||{...b,unverified:true});
  }
  if(links.length)return [...selected.values()].filter(b=>!boardIds.length||boardIds.includes(boardId(b)));
  if(boardIds.length)return [...new Map([...prospects.map(b=>[boardId(b),b]),...rotation.map(b=>[boardId(b),b]),...known,...learned]).values()].filter(b=>boardIds.includes(boardId(b)));
  const other=[...learned.values()].sort((a,b)=>boardId(a).localeCompare(boardId(b)));
  // Each role runs every fourth slot. Advance its window once per day.
  const cycle=Math.floor(slot/4)+slot%4;
  const batch=other.length?(cycle*12)%other.length:0;
  const combined=defaults.concat([...other.slice(batch),...other.slice(0,batch)].slice(0,12));
  const shift=(Math.floor(slot/4)*12)%combined.length;
  const ordered=[...combined.slice(shift),...combined.slice(0,shift)];
  if(!expand)return ordered;
  const catalog=new Map([...rotation.map(b=>[boardId(b),b]),...known,...learned]);
  const pending=new Set(Array.isArray(priority)?priority:[]);
  const next=new Map(ordered.map(b=>[boardId(b),b]));
  // Reserve two additional places for unfinished searches, then keep the original and expanded rotations independent.
  for(const id of pending){
    if(next.size>=ordered.length+2)break;
    if(catalog.has(id)&&!next.has(id))next.set(id,catalog.get(id));
  }
  // Preserve PortalKit's original window. Interleave one new Workday group each day.
  const original=rotation.slice(0,52),extended=rotation.slice(52);
  const width=Math.ceil(extended.length/7);
  for(let i=0;i<Math.max(8,width);i++){
    for(const b of [i<8&&original[(cycle*8+i)%original.length],
                    i<width&&extended[(cycle*width+i)%extended.length]]){
      if(b)next.set(boardId(b),catalog.get(boardId(b)));
    }
  }
  // Vary the first tenant so a provider pause doesn't always hit the new group last.
  const window=[...next.values()];
  const start=(cycle*17)%window.length;
  const position=new Map([...pending].map((id,i)=>[id,i]));
  return window.slice(start).concat(window.slice(0,start)).sort((a,b)=>(position.get(boardId(a))??Infinity)-(position.get(boardId(b))??Infinity));

}
async function pool(items,limit,signal,fn){
  const iterator=items.values();
  await Promise.all(Array.from({length:Math.min(limit,items.length)},async()=>{
    for(const item of iterator){
      if(signal.aborted)break;
      await fn(item);
    }
  }));
}
// Respect explicit Retry-After instructions. A run never immediately retries HTTP 429.
const rateKinds=new Set(['workday','oracle','icims']);
const boardCooldownMs=60*60*1000,providerCooldownMs=30*60*1000;
function retryAfterAt(value,now=Date.now()){
  if(typeof value!=='string'||!value.trim())return undefined;
  const raw=value.trim();
  const at=/^\d+$/.test(raw)?now+Number(raw)*1000:Date.parse(raw);
  return Number.isFinite(at)&&at>now&&at<=8640000000000000?at:undefined;
}
function httpError(response,message){
  const error=Error(message);error.httpStatus=response.status;
  if([429,503].includes(response.status))error.retryAt=retryAfterAt(response.headers.get('retry-after'));
  return error;
}
function mergeRateState(left={},right={},now=Date.now()){
  const state={boards:{},providers:{}};
  for(const group of ['boards','providers']){
    for(const data of [left,right]){
      for(const [key,until] of Object.entries(data?.[group]||{})){
        if(!Number.isFinite(until)||until<=now)continue;
        if(group==='providers'?!rateKinds.has(key):! /^(workday|oracle|icims)\/[a-z0-9.-]+\/[a-z0-9_-]+$/i.test(key)||key.length>160)continue;
        state[group][key]=Math.max(state[group][key]||0,until);
      }
    }
    if(group==='boards')state.boards=Object.fromEntries(Object.entries(state.boards).sort((a,b)=>b[1]-a[1]).slice(0,512));
  }
  return state;
}
function createRatePolicy(previous={},clock=Date.now){
  const state=mergeRateState(previous,{},clock()),streak={};let changed=false;
  return {
    blocked(kind,board){
      const now=clock(),local=state.boards[board]||0,provider=state.providers[kind]||0;
      if(local<=now&&provider<=now)return null;
      return {reason:local>=provider?'board_cooldown':'provider_cooldown',retryAt:Math.max(local,provider)};
    },
    success(kind){streak[kind]=0},
    limited(kind,board,error){
      if(error?.httpStatus===503){
        state.boards[board]=Math.max(state.boards[board]||0,clock()+15*60*1000,error.retryAt||0);
        changed=true;
        return;
      }
      if(error?.httpStatus!==429)return;
      const now=clock(),until=Math.max(now+boardCooldownMs,error.retryAt||0);
      state.boards[board]=Math.max(state.boards[board]||0,until);changed=true;
      streak[kind]=(streak[kind]||0)+1;
      // Multiple tenant failures suggest shared provider pressure: stop this group,
      // but leave the other ATS adapters and normal collection untouched.
      if(streak[kind]>=3)state.providers[kind]=Math.max(state.providers[kind]||0,now+providerCooldownMs,error.retryAt||0);
    },
    snapshot(){return mergeRateState(state,{},clock())},
    get changed(){return changed}
  };
}
// Distinguish failed requests from verified empty results and work not attempted.
function failureReason(error,signal){
  const status=error?.httpStatus;
  if(status===429)return 'http_429';
  if(status===403||status===401)return 'http_'+status;
  if(status)return 'http_'+status;
  if(signal?.aborted)return 'scan_deadline';
  if(error?.name==='TimeoutError'||error?.name==='AbortError'||/TIMEOUT|ETIMEDOUT/i.test(error?.cause?.code||''))return 'timeout';
  if(error?.cause?.code==='EBUSY')return 'connection_busy';
  if(error?.cause?.code==='ENOTFOUND')return 'dns_failure';
  if(error?.cause?.code==='ECONNRESET')return 'connection_reset';
  if(error instanceof SyntaxError||/missing .*listings|unsupported response|unreadable|oversize/i.test(error?.message||''))return 'unsupported_response';
  return 'network_or_other';
}
async function scan(query,location,chosen,h,signal,ratePolicy){
  const groups={workday:[],oracle:[],icims:[]},partial=new Map();
  for(const b of chosen)groups[b.kind].push([b.name,b.tenant,b.site]);
  const tasks=extraTasks(query,location,false,{
    offsets:h.offsets,paceWorkday:!!ratePolicy,matchesKeyword:(title)=>h.matches(title,query),isUkLocationText:h.inUk,
    stripHtml:h.clean,normalizeDateToIso:day,userAgent:'SponsorPath UK public vacancy reader',
    partial:(id,reason,error)=>{partial.set(id,reason);if([429,503].includes(error?.httpStatus))ratePolicy?.limited(id.split('/')[0],id,error)}
  },signal,groups);
  const results=new Map(),errors=new Map(),cooldowns=new Map();
  const run=async t=>{
    const blocked=ratePolicy?.blocked(t.ats,t.board);
    if(blocked){cooldowns.set(t,blocked);return;}
    try{results.set(t,await t.run());if(!partial.has(t.board))ratePolicy?.success(t.ats)}
    catch(error){
      if(t.ats==='icims'&&failureReason(error,signal)==='network_or_other'){
        const code=String(error?.cause?.code||error?.code||'');
        const message=String(error?.message||'');
        console.info('iCIMS diagnostic',t.company,/^[A-Z_0-9]{2,48}$/.test(code)?code:'unknown',
          error instanceof ReferenceError?'reference':error instanceof TypeError?'type':'other',
          /fetch failed/i.test(message)?'fetch':/invalid url/i.test(message)?'url':/defined/i.test(message)?'undefined':/redirect/i.test(message)?'redirect':'other');
      }
      errors.set(t,failureReason(error,signal));ratePolicy?.limited(t.ats,t.board,error)}
  };
  await Promise.all([pool(tasks.filter(t=>t.ats==='workday'),1,signal,run),
    pool(tasks.filter(t=>t.ats==='oracle'),3,signal,run),
    pool(tasks.filter(t=>t.ats==='icims'),1,signal,run)]);
  const eligible=j=>parseBoard(j.applyUrl)&&
    !/internal applicants only|internal candidates only|employees only|talent pool|register your interest/i.test(j.title)&&h.matches(j.title,query);
  const rows=tasks.flatMap(t=>results.get(t)||[]).filter(eligible);
  const boardOutcomes=tasks.map(t=>{
    const count=(results.get(t)||[]).filter(eligible).length;
    const blocked=cooldowns.get(t);
    const reason=blocked?.reason||errors.get(t)||partial.get(t.board);
    const status=blocked?'cooldown':errors.has(t)?(reason==='scan_deadline'?'deferred':'failed'):partial.has(t.board)?'partial':results.has(t)?(count?'matches':'empty'):'deferred';
    const retryAt=blocked?.retryAt||(['http_429','http_503'].includes(reason)?ratePolicy?.blocked(t.ats,t.board)?.retryAt:undefined);
    return {board:t.board,employer:t.company,platform:t.ats,status,reason:reason||(status==='deferred'?'not_started':undefined),matches:count,...(retryAt?{retryAt:new Date(retryAt).toISOString()}:{})};
  });
  return {rows:novelJobs([],rows),raw:rows.length,checked:results.size,failed:boardOutcomes.filter(b=>b.status==='failed').length,
    partial:partial.size,deferredBoards:boardOutcomes.filter(b=>b.status==='deferred').length,
    rateLimitedBoards:boardOutcomes.filter(b=>b.reason==='http_429').length,cooldownBoards:cooldowns.size,boardOutcomes};
}

// Only read URLs reconstructed by the board readers, never the pasted URL.
function foreignLocation(value){
  const loc=String(value||'').replace(/[_-]/g,' ').replace(/northern ireland/ig,'UK');
  return /\b(?:USA|United States|Massachusetts|California|New York|Texas|Canada|Ontario|Australia|New Zealand|New South Wales|India|Singapore|Ireland|Cambridge[,\s]+(?:MA|ON)|London[,\s]+(?:ON|KY)|Manchester[,\s]+NH)\b/i.test(loc)||
    /,\s*(?:AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY|DC)\b/.test(loc);
}
function confirmedUK(row,detail){
  if(foreignLocation(row.location)||foreignLocation(detail.location))return false;
  const c=detail.country;
  const explicit=typeof c==='string'?c:c?.alpha2Code||c?.alpha3Code||c?.descriptor||c?.name||detail.countryCode;
  if(explicit)return isGB.test(String(explicit).trim());
  return row.ukFacet===true||country.test(row.location)||country.test(detail.location||'');
}
async function verify(row,b,h,signal){
  const u=new URL(row.applyUrl);
  let title=row.title, entity,description,posted=row.postedDateIso,closing=row.closingDate,reqId;
  const get=async url=>{
    const r=await fetch(url,{redirect:'error',headers:{'Accept-Language':'en-GB','User-Agent':'SponsorPath UK public vacancy reader',Accept:b.kind==='icims'?'text/html':'application/json'},signal:AbortSignal.any([signal,AbortSignal.timeout(6500)])});
    if(!r.ok)throw httpError(r,'Advert unavailable');
    return r;
  };
  if(b.kind==='workday'){
    const tenant=b.tenant.split('.')[0],path=u.pathname.slice(u.pathname.indexOf('/job/'));
    const d=(await (await get('https://'+b.tenant+'.myworkdayjobs.com/wday/cxs/'+tenant+'/'+b.site+path)).json()).jobPostingInfo;
    if(!d||!confirmedUK(row,d)||d.canApply===false||d.isInternal===true||d.isExpired===true)return;
    title=d.title||title;description=d.jobDescription;entity=d.legalEmployer?.name||d.legalEmployerName;
    posted=day(d.datePosted)||day(d.postedOn)||posted;
    closing=d.endDate||closing;reqId=d.jobReqId||path.match(/_([^/]+)\/?$/)?.[1];
  }else if(b.kind==='oracle'){
    reqId=u.pathname.match(/\/job\/(\d+)/)?.[1];if(!reqId)return;
    const d=(await (await get(u.origin+'/hcmRestApi/resources/latest/recruitingCEJobRequisitionDetails?onlyData=true&finder=ById;Id='+reqId)).json()).items?.[0];
    if(!d||d.IsExpired===true||d.IsInternal===true||d.Id!=null&&String(d.Id)!==reqId)return;
    entity=d.LegalEmployerName||d.LegalEmployer;title=d.Title||title;
    description=[d.ExternalDescriptionStr,d.ExternalResponsibilitiesStr,d.ExternalQualificationsStr].filter(Boolean).join(' ');
    posted=day(d.PostedDate)||posted;closing=d.ExternalPostedEndDate||d.PostingEndDate||closing;
  }else{
    reqId=u.pathname.match(/\/jobs\/(\d+)/)?.[1];
    const d=h.jobSchema(await (await get(u.href)).text());
    if(!d.title||!d.description)return;
    const countries=[].concat(d.jobLocation||[]).map(l=>l?.address?.addressCountry?.name||l?.address?.addressCountry).filter(Boolean);
    if(countries.length&&!countries.some(c=>isGB.test(c)))return;
    title=d.title;description=d.description;entity=d.hiringOrganization?.legalName||d.hiringOrganization?.name;
    posted=day(d.datePosted);closing=d.validThrough;
  }
  if(!title||/internal applicants only|internal candidates only|employees only|talent pool|register your interest/i.test(title))return;
  const text=h.clean(h.clean(description||''));
  if(text.length<100||/internal (applicants|candidates) only|no longer accepting applications|vacancy has closed/i.test(text))return;
  if(typeof entity!=='string'||!entity.trim())entity=undefined;
  if(b.unverified&&!entity)return;
  if(closing&&(!day(closing)||day(closing)<new Date().toISOString().slice(0,10)))return;
  return {id:'uk-board:'+row.id,reqId:reqId?String(reqId):undefined,employer:b.unverified?entity:b.name,
    entity,title,location:row.location,url:u.href,description:text,publishedAt:posted,closing,
    platform:{workday:'Workday',oracle:'Oracle Cloud HCM',icims:'iCIMS'}[b.kind],method:'employer-discovery'};
}

// Keep supplemental windows intact. Splitting them again can permanently skip boards.
function cycleBoards(all,cycle,priority=[]){
  const regular=defaults.filter(b=>b.kind==='workday').map(boardId);
  const retries=new Set((Array.isArray(priority)?priority:[]).filter(id=>regular.includes(id)).slice(0,2));
  return all.filter(b=>{
    const id=boardId(b), index=regular.indexOf(id);
    return index<0||index%4===cycle%4||retries.has(id);
  });
}
function dailyBoards(batch,rows,query,h,now=Date.now()){
  const scores=new Map(),seen=new Set();
  for(const row of rows){
    const date=Date.parse(row.publishedAt);
    if(!(date<=now&&date>=now-14*86400000))continue;
    const b=parseBoard(row.applyUrl);
    if(b?.kind!=='workday'||!h.matches(row.title,query))continue;
    const key=jobKey(row.applyUrl);
    if(seen.has(key))continue;
    seen.add(key);
    const id=boardId(b);
    scores.set(id,(scores.get(id)||0)+1);
  }
  const hot=[...new Map(defaults.concat(rotation).map(b=>[boardId(b),b])).values()]
    .filter(b=>scores.has(boardId(b))&&!h.policy?.blocked(b.kind,boardId(b)))
    .sort((a,b)=>scores.get(boardId(b))-scores.get(boardId(a))).slice(0,3);
  return [...new Map(hot.concat(batch).map(b=>[boardId(b),b])).values()];
}
async function discover({query,location='United Kingdom',links=[],archive=[],base=[],background=false,boardIds=[],ratePolicy,priority=[]},h){
  const slot=Math.floor(Date.now()/sixHours);
  const all=choose(archive.concat(base),links,slot,boardIds,true,priority);
  const cycle=background?Math.floor(slot/4)+slot%4:Math.floor(Date.now()/600000);
  let chosen=links.length||boardIds.length?all:cycleBoards(all,cycle,priority);
  if(background&&!links.length&&!boardIds.length)
    chosen=dailyBoards(chosen,archive.concat(base),query,{matches:h.matches,policy:ratePolicy});
  if(!chosen.length)throw Error('No supported employer links');
  const selected=new Map(chosen.map(b=>[boardId(b),b]));
  const started=Date.now();
  const result=await scan(query,location,chosen,h,AbortSignal.timeout(background?38000:23000),ratePolicy);
  const {rows,...stats}=result;
  const old=base.concat(archive.filter(j=>j.extraMethod!=='employer-discovery'));
  const existing=new Set(old.filter(j=>j.applyUrl).map(j=>jobKey(j.applyUrl)));
  const matches=require('./coverage.cjs').freshFirst(rows.filter(r=>!existing.has(jobKey(r.applyUrl))));
  const cap=background?60:32;
  const jobs=[],registered=new Set();
  const register=await h.liveRegister();
  const signal=AbortSignal.timeout(Math.max(1,(background?72000:46000)-(Date.now()-started)));
  let processed=0,unavailable=0,advertCooldown=0;
  const advertFailures={};
  await pool(matches.slice(0,cap),4,signal,async row=>{
    const key=boardId(parseBoard(row.applyUrl)),board=selected.get(key);
    if(board&&ratePolicy?.blocked(board.kind,key)){advertCooldown++;return;}
    processed++;
    if(!board||foreignLocation(row.location))return;
    try{
      const verified=await verify(row,board,h,signal);
      if(!verified||!h.matches(verified.title,query))return;
      const job=h.makeExtraVacancy(verified,register,new Date().toISOString());
      if(!job)return;
      job.boardCountryVerified=true;
      jobs.push(job);
      if(board.unverified)registered.add(key);
    }catch(error){unavailable++;ratePolicy?.limited(board.kind,key,error);const reason=failureReason(error,signal);advertFailures[reason]=(advertFailures[reason]||0)+1}
  });
  return {...stats,jobs,registered:registered.size,unavailable,advertFailures,advertCooldown,deferred:matches.length-processed,
    remainingBoards:retryQueue(stats.boardOutcomes),
    duplicates:result.raw-matches.length,boards:chosen.length};
}
// Unattempted work first. Requests with explicit cooldowns still go through ratePolicy.
function retryQueue(outcomes){
  const pending=outcomes.filter(b=>['deferred','cooldown'].includes(b.status));
  const transient=outcomes.filter(b=>['failed','partial'].includes(b.status)&&/^(http_(429|502|503|504)|timeout|network_or_other|connection_reset|connection_busy|dns_failure|scan_deadline)$/.test(b.reason));
  return [...new Set([...pending,...transient].map(b=>b.board))];
}
// Keep older work that did not fit this batch. Move attempted failures to the tail.
function carryQueue(previous,outcomes){
  const visited=new Set(outcomes.map(b=>b.board));
  const waiting=(Array.isArray(previous)?previous:[]).filter(id=>!visited.has(id));
  return [...new Set([...waiting,...retryQueue(outcomes)])].slice(0,156);
}
function itPlan(slot,rows=[]){
 const it=require('./it.cjs');
 const ids=[...new Set([...defaults,...rotation].map(boardId))];
 // One learned search after each complete round, without changing tracked slots.
 const extra=it.emerging(rows),n=it.families.length;
 const cycle=Math.floor(slot/(n+1)),i=slot%(n+1);
 const plan=it.plan(cycle*n+i,ids);
 if(i===n)plan.query=extra.length?extra[cycle%extra.length]+' developer':'programmer';
 return plan;
}
function pilotPlan(slot){
  return pilot.batch(prospects,slot).map(boardId);
}
module.exports={pilotPlan,itPlan,carryQueue,dailyBoards,cycleBoards,retryQueue,retryAfterAt,mergeRateState,createRatePolicy,failureReason,confirmedUK,foreignLocation,boards,parseBoard,jobKey,novelJobs,booleanQuery,choose,scan,verify,discover,tracked,day,publicDomains};
