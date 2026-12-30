import {businessSearchAvailable,businessSearchDeadline,searchBusiness,validateBusinessName} from '../lib/business-search.mjs';
const WINDOW=5*60_000,CALLER_MAX=4,INSTANCE_MAX=12,MAX_ACTIVE=2;
const callers=new Map(),cache=new Map();
let active=0,total=0,windowStart=Date.now();
export function admitSearch(caller,now=Date.now()){
 if(now-windowStart>=WINDOW){windowStart=now;total=0;callers.clear();cache.clear();}
 const count=callers.get(caller)||0;
 if(count>=CALLER_MAX||total>=INSTANCE_MAX||active>=MAX_ACTIVE)return false;
 active++;total++;callers.set(caller,count+1);return true;
}
export function releaseSearch(){active=Math.max(0,active-1);}
export default async function handler(req,res){
 const send=(status,data)=>res.status(status).json(data);
 res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Referrer-Policy','no-referrer');
 if(req.method!=='POST'){res.setHeader('Allow','POST');return send(405,{error:'Use POST.'});}
 if(!String(req.headers['content-type']||'').toLowerCase().startsWith('application/json'))return send(415,{error:'Use JSON.'});
 if(req.headers.origin!=='https://'+req.headers.host)return send(403,{error:'Only the demo page can request a search.'});
 if(Number(req.headers['content-length'])>2000)return send(413,{error:'Business name too long.'});
 const body=typeof req.body==='string'?(()=>{try{return JSON.parse(req.body)}catch{return null}})():req.body;
 let query;
 try{query=validateBusinessName(body?.query);}catch(e){return send(400,{error:e.message});}
 if(!businessSearchAvailable())return send(503,{error:'Business name search is unavailable just now. Enter the website address or complete your details below.'});
 const caller=String(req.headers['x-vercel-forwarded-for']||'unknown').split(',')[0].trim().slice(0,100);
 if(!admitSearch(caller)){res.setHeader('Retry-After','300');return send(429,{error:'Too many searches just now. Try again in a few minutes.'});}
 try{
  const key=query.toLowerCase();
  const previous=cache.get(key);
  if(previous)return send(200,{results:previous});
  const remaining=businessSearchDeadline()-Date.now();
  if(remaining<=0)return send(503,{error:'Business name search is unavailable just now. Enter the website address.'});
  const results=await searchBusiness(query,{signal:AbortSignal.timeout(Math.min(14000,remaining))});cache.set(key,results);
  return send(200,{results});
 }catch{
  return send(503,{error:'Business name search is temporarily unavailable. Try again or enter the website address.'});
 }finally{releaseSearch();}
}
