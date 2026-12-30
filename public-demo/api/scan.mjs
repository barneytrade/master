import {scanWebsite,safeUrl} from '../lib/crawler.mjs';
const buckets=new Map();
const WINDOW=5*60_000, LIMIT=5, GLOBAL_LIMIT=35, CONCURRENCY=2;
let active=0,windowStart=Date.now(),total=0;
export function admit(key,now=Date.now()){
 if(now-windowStart>=WINDOW){windowStart=now;total=0;buckets.clear();}
 const count=buckets.get(key)||0;
 if(count>=LIMIT||total>=GLOBAL_LIMIT||active>=CONCURRENCY)return false;
 buckets.set(key,count+1);total++;active++;return true;
}
export function release(){active=Math.max(0,active-1);}
export default async function handler(req,res){
 const send=(status,data)=>res.status(status).json(data);
 res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Referrer-Policy','no-referrer');
 if(req.method!=='POST'){res.setHeader('Allow','POST');return send(405,{error:'Use POST.'});}
 if(!String(req.headers['content-type']||'').toLowerCase().startsWith('application/json'))return send(415,{error:'Use JSON.'});
 const origin=req.headers.origin,host=req.headers.host;
 if(origin!=='https://'+host)return send(403,{error:'Only the demo page can request a scan.'});
 if(Number(req.headers['content-length'])>3000)return send(413,{error:'Website address too long.'});
 const input=typeof req.body==='string'?(()=>{try{return JSON.parse(req.body)}catch{return null}})():req.body;
 if(!input||typeof input.url!=='string'||input.url.length>2000)return send(400,{error:'Enter a business website address.'});
 let url;try{url=safeUrl(input.url).href;}catch{return send(400,{error:'Check the website address and try again.'});}
 // Vercel supplies this IP header. The fallback shares a conservative bucket.
 const caller=String(req.headers['x-vercel-forwarded-for']||'unknown').split(',')[0].trim().slice(0,100);
 if(!admit(caller)){res.setHeader('Retry-After','300');return send(429,{error:'The demo has reached its scan limit. Try again in a few minutes or enter your business details manually.'});}
 try{return send(200,await scanWebsite(url,{country:['US','GB'].includes(input.country)?input.country:undefined}));}
 catch(e){const safe=/^(Only |Use |The scan |The site |Enter |The website |This page |Unsupported |Could not connect)/.test(e.message);return send(400,{error:safe?e.message:'We could not read that website. You can enter the details yourself.'});}
 finally{release();}
}
