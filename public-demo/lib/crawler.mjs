import {Resolver} from 'node:dns/promises';
import {isIP} from 'node:net';
import http from 'node:http';
import https from 'node:https';
import {validateUrl,extractPage} from './extract.mjs';
import {mergeKnowledge} from './knowledge.mjs';

const resolver=new Resolver({timeout:1500,tries:1});
const USER_AGENT='TradeRelayPreview/1.0';
const MAX_PAGE=2_000_000, MAX_ROBOTS=64_000, MAX_SCAN_MS=14_000, MAX_PAGES=5, MAX_CONNECTIONS=12;
const REDIRECTS=new Set([301,302,303,307,308]);
const names=['name','services','coverage','hours'];
export function publicIPv4(ip){
 if(isIP(ip)!==4)return false;
 const [a,b,c]=ip.split('.').map(Number);
 return !(a===0||a===10||a===127||a>=224||
  a===100&&b>=64&&b<=127||a===169&&b===254||
  a===172&&b>=16&&b<=31||a===192&&(b===0||b===168||b===88&&c===99)||
  a===198&&(b===18||b===19||b===51&&c===100)||
  a===203&&b===0&&c===113);
}
export function safeUrl(input){
 const u=validateUrl(input);
 if(u.hostname.endsWith('.')||u.hostname.length>253||u.hostname.split('.').some(x=>!x||x.length>63||x.startsWith('-')||x.endsWith('-')))throw Error('Use a public business website.');
 u.search='';u.hash='';
 return u;
}
const siteKey=host=>host.replace(/^www\./,'');
const sameSite=(a,b)=>siteKey(a.hostname)===siteKey(b.hostname);
export async function pinnedAddress(host,resolve=hostname=>resolver.resolve4(host)){
 const addresses=await resolve(host);
 if(!Array.isArray(addresses)||!addresses.length||addresses.some(a=>!publicIPv4(a)))throw Error('Only public internet websites can be read.');
 return addresses[0];
}
export function makeLookup(host,ip){
 if(!publicIPv4(ip))throw Error('Only public internet websites can be read.');
 return (name,options,callback)=>{
  if(name!==host)return callback(Error('Unexpected DNS lookup.'));
  if(options?.all)return callback(null,[{address:ip,family:4}]);
  callback(null,ip,4);
 };
}
export async function requestPage(url,ip,{deadline,maxBytes=MAX_PAGE,kind='html'}={}){
 const remaining=Math.min(5000,deadline-Date.now());
 if(remaining<=0)throw Error('The scan timed out.');
 // This is the only network connection. DNS is pinned to the previously validated
 // IPv4 address; no proxy, connection reuse, cookies, authorization or redirects.
 return new Promise((resolve,reject)=>{
  let timer,done=false;
  const finish=(err,value)=>{if(done)return;done=true;clearTimeout(timer);err?reject(err):resolve(value)};
  const transport=url.protocol==='https:'?https:http;
  const req=transport.request(url,{
   method:'GET',agent:false,family:4,autoSelectFamily:false,
   lookup:makeLookup(url.hostname,ip),
   headers:{'User-Agent':USER_AGENT,Accept:kind==='robots'?'text/plain':'text/html,application/xhtml+xml','Accept-Encoding':'identity'}
  },res=>{
   const status=res.statusCode||0;
   if(REDIRECTS.has(status)){finish(null,{status,location:res.headers.location});res.destroy();return;}
   if(status<200||status>=300){finish(null,{status});res.destroy();return;}
   const type=String(res.headers['content-type']||'');
   if((kind==='html'&&!/^(text\/html|application\/xhtml\+xml)\b/i.test(type))||
     (kind==='robots'&&!/^text\/plain\b/i.test(type))||
     (res.headers['content-encoding']&&res.headers['content-encoding']!=='identity')){
    finish(Error('Unsupported website response.'));res.destroy();return;
   }
   if(Number(res.headers['content-length'])>maxBytes){finish(Error('This page is too large to read.'));res.destroy();return;}
   let size=0,chunks=[];
   res.on('data',chunk=>{size+=chunk.length;if(size>maxBytes){finish(Error('This page is too large to read.'));res.destroy();}else chunks.push(chunk);});
   res.on('end',()=>finish(null,{status,body:Buffer.concat(chunks).toString('utf8')}));
   res.on('error',()=>finish(Error('The website connection was interrupted.')));
  });
  req.on('error',()=>finish(Error('Could not connect to this website.')));
  timer=setTimeout(()=>{finish(Error('The website took too long to respond.'));req.destroy();},remaining);
  req.end();
 });
}
export function robotsAllows(body,path){
 // Apply the most-specific User-agent group and longest matching rule, with
 // Allow winning ties. Unknown directives are ignored per robots.txt conventions.
 const groups=[];let group=null,seenRule=false;
 for(const raw of String(body).split(/\r?\n/)){
  const line=raw.split('#')[0].trim(),m=/^([^:]+):\s*(.*)$/.exec(line);if(!m)continue;
  const key=m[1].trim().toLowerCase(),value=m[2].trim();
  if(key==='user-agent'){
   if(!group||seenRule){group={agents:[],rules:[]};groups.push(group);seenRule=false;}
   group.agents.push(value.toLowerCase());continue;
  }
  if(group&&(key==='allow'||key==='disallow')){seenRule=true;if(value)group.rules.push({allow:key==='allow',pattern:value});}
 }
 const exact=groups.filter(g=>g.agents.some(a=>a!=='*'&&USER_AGENT.toLowerCase().startsWith(a)));
 const chosen=exact.length?exact:groups.filter(g=>g.agents.includes('*'));
 const matches=chosen.flatMap(g=>g.rules).filter(r=>{
  const p=r.pattern,atEnd=p.endsWith('$'),pattern=atEnd?p.slice(0,-1):p,parts=pattern.split('*');
  if(parts.length===1)return atEnd?path===pattern:path.startsWith(pattern);
  if(!path.startsWith(parts[0]))return false;
  let pos=parts[0].length,last=parts.length-1;
  for(let i=1;i<last;i++){const n=path.indexOf(parts[i],pos);if(n<0)return false;pos=n+parts[i].length;}
  return atEnd?path.endsWith(parts[last])&&path.length-parts[last].length>=pos:path.indexOf(parts[last],pos)>=0;
 }).sort((a,b)=>b.pattern.length-a.pattern.length||Number(b.allow)-Number(a.allow));
 return matches[0]?.allow??true;
}

const toneSignals=[
 ['warm','Warm and local',[/\bfamily[- ]run\b/i,/\bfriendly\b/i,/\blocal\b/i,/\bcommunity\b/i,/\bneighbou?rhood\b/i]],
 ['professional','Professional and precise',[/\bprofessional\b/i,/\bqualified\b/i,/\baccredited\b/i,/\bcertified\b/i,/\bspecialists?\b/i,/\bexpertise\b/i]],
 ['reassuring','Calm and reassuring',[/\bpeace of mind\b/i,/\bstress[- ]free\b/i,/\btrusted\b/i,/\breliable\b/i,/\bhere to help\b/i,/\bno worries\b/i]],
 ['straightforward','Friendly and straightforward',[/\bno hidden (?:fees|costs|charges)\b/i,/\btransparent\b/i,/\bupfront\b/i,/\bhonest\b/i,/\bno fuss\b/i,/\bstraightforward\b/i]]
];
export function suggestTone(pages){
 let best={style:'straightforward',label:'Friendly and straightforward',source:null,signals:[]},score=0;
 for(const [style,label,patterns] of toneSignals){
  const evidence=patterns.map(re=>{for(const p of pages){const match=String(p.excerpt||'').match(re);if(match)return{word:match[0].toLowerCase(),source:p.url};}return null;}).filter(Boolean);
  if(evidence.length>=2&&evidence.length>score){score=evidence.length;best={style,label,source:evidence[0].source,signals:evidence.slice(0,3).map(x=>x.word)};}
 }
 return best;
}

export async function scanWebsite(input,{resolve,request=requestPage,now=Date.now,country:preferredCountry}={}){
 const start=safeUrl(input),deadline=now()+MAX_SCAN_MS;
 const visited=new Set(),robotCache=new Map(),pages=[],warnings=[];
 let connections=0;
 async function read(u,kind='html'){
  for(let redirects=0;redirects<=3;redirects++){
   if(now()>=deadline||++connections>MAX_CONNECTIONS)throw Error('The scan reached its time or request limit.');
   const ip=await pinnedAddress(u.hostname,resolve);
   if(now()>=deadline)throw Error('The scan timed out.');
   const result=await request(u,ip,{deadline,maxBytes:kind==='robots'?MAX_ROBOTS:MAX_PAGE,kind});
   if(REDIRECTS.has(result.status)){
    if(!result.location)throw Error('The site returned an invalid redirect.');
    const next=safeUrl(new URL(result.location,u).href);
    if(!sameSite(start,next)||u.protocol==='https:'&&next.protocol!=='https:')throw Error('Enter the final business website address instead.');
    u=next;continue;
   }
   return {url:u,...result};
  }
  throw Error('The site redirects too many times.');
 }
 async function allowed(u){
  const key=u.origin;
  if(!robotCache.has(key)){
   const robotsUrl=new URL('/robots.txt',key);
   let r;
   // A short, bounded retry for network failures or an upstream 5xx response.
   // Never retry a rate limit or an explicit access refusal.
   for(let attempt=0;attempt<2;attempt++){
    try{
     r=await read(robotsUrl,'robots');
     if(r.status<500||r.status>599||attempt===1)break;
    }catch(error){
     if(attempt===1||!/(could not connect|connection was interrupted|too long to respond)/i.test(error.message))throw error;
    }
    if(now()+1000>=deadline||connections>=MAX_CONNECTIONS)break;
   }
   if(!r)throw Error('The website access rules could not be checked right now.');
   if(r.status===404||r.status===410)robotCache.set(key,'');
   else if(r.status>=200&&r.status<300)robotCache.set(key,r.body);
   else if(r.status===401||r.status===403)throw Error('The website refused our access check (HTTP '+r.status+').');
   else if(r.status===429)throw Error('The website asked us to slow down (HTTP 429). Try again later.');
   else throw Error('The website access rules could not be checked right now (HTTP '+r.status+').');

  }
  if(!robotsAllows(robotCache.get(key),u.pathname))throw Error('The website excludes this page from automated crawling.');
 }
 async function html(u){
  await allowed(u);
  // Validate robots on the final redirected origin/path too, before fetching
  // redirected HTML. The read below accepts www redirects, but blocks other sites.
  let current=u;
  for(let n=0;n<=3;n++){
   await allowed(current);
   if(now()>=deadline||++connections>MAX_CONNECTIONS)throw Error('The scan reached its time or request limit.');
   const ip=await pinnedAddress(current.hostname,resolve);
   const r=await request(current,ip,{deadline,maxBytes:MAX_PAGE,kind:'html'});
   if(REDIRECTS.has(r.status)){
    if(!r.location)throw Error('The site returned an invalid redirect.');
    const next=safeUrl(new URL(r.location,current).href);
    if(!sameSite(start,next)||current.protocol==='https:'&&next.protocol!=='https:')throw Error('Enter the final business website address instead.');
    current=next;continue;
   }
   if(r.status<200||r.status>=300)throw Error('The website could not be read (HTTP '+r.status+').');
   visited.add(current.href);
   const extracted=extractPage(r.body,current.href,{preferredCountry});
   return {url:current.href,...extracted};
  }
  throw Error('The site redirects too many times.');
 }
 const first=await html(start);pages.push(first);
 // Prioritise dedicated pages for each distinct knowledge topic, while keeping
 // the same 14-second / 12-connection budget. Never follow cross-site links.
 const frontier=new Set(first.links.slice(0,250)),triedKinds=new Set();
 function kind(url){
  const path=url.pathname.toLowerCase();
  if(/(?:^|\/|[-_])(?:faqs?|frequently[-_]asked[-_]questions|questions)(?:\/|[-_]|$)/.test(path))return 'faq';
  if(/(?:^|\/|[-_])(?:pricing|prices|rates|charges|fees|costs|payments)(?:\/|[-_]|$)/.test(path))return 'pricing';
  if(/(?:^|\/|[-_])(?:emergency|emergencies|urgent|out[-_]of[-_]hours|24[-_]hour)(?:\/|[-_]|$)/.test(path))return 'emergency';
  if(/^\/services?\/?$/.test(path))return 'services';
  if(/^\/(?:about(?:-us)?|contact(?:-us)?|areas(?:-we-cover)?|coverage)\/?$/.test(path))return 'business';
  return 'other';
 }
 const priority=['faq','pricing','emergency','services','business','other'];
 for(let attempt=0;attempt<MAX_PAGES-1&&pages.length<MAX_PAGES&&now()<deadline&&connections<MAX_CONNECTIONS;attempt++){
  const options=[];
  for(const link of frontier){try{const u=safeUrl(link);if(sameSite(start,u)&&!visited.has(u.href)){const k=kind(u);options.push({u,k,link,score:(triedKinds.has(k)?30:0)+priority.indexOf(k)*3+Math.min(2,u.pathname.split('/').filter(Boolean).length)/10});}}catch{}}
  options.sort((a,b)=>a.score-b.score);
  if(!options.length)break;
  const {u,k,link}=options[0];frontier.delete(link);visited.add(u.href);triedKinds.add(k);
  try{const page=await html(u);if(!pages.some(p=>p.url===page.url))pages.push(page);for(const next of page.links)if(frontier.size<250)frontier.add(next);}
  catch{warnings.push('A related page could not be read.');}
 }
 const fields=Object.fromEntries(names.map(k=>[k,pages.map(p=>p.fields[k]).find(x=>x.value)||{value:'',source:'',method:''}]));
 const bestName=pages.filter(p=>p.fields.name.value).sort((a,b)=>b.nameScore-a.nameScore)[0];
 if(bestName)fields.name=bestName.fields.name;
 const candidates=pages.map(p=>p.country).filter(Boolean);
 const strong=candidates.filter(c=>c.method==='Business address');
 const evidence=strong.length?strong:candidates;
 const country=evidence.length&&new Set(evidence.map(c=>c.code)).size===1?evidence[0]:null;
 return {url:first.url,fields,country,tone:suggestTone(pages),knowledge:mergeKnowledge(pages,fields.services.value,preferredCountry||country?.code),pages:pages.map(({url})=>({url})),warnings};
}
