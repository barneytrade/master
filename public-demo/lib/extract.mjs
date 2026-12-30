import {extractKnowledge} from './knowledge.mjs';
const names=['name','services','coverage','hours'];
const decode=s=>String(s||'').replace(/&#(x[\da-f]+|\d+);/gi,(_,n)=>{const c=n[0].toLowerCase()==='x'?parseInt(n.slice(1),16):+n;return c>0&&c<=0x10ffff?String.fromCodePoint(c):'';}).replace(/&(amp|quot|apos|lt|gt|nbsp);/g,(_,n)=>({amp:'&',quot:'"',apos:"'",lt:'<',gt:'>',nbsp:' '})[n]);
const text=s=>decode(String(s||'').replace(/<[^>]*>/g,' ')).replace(/\s+/g,' ').trim();
const list=v=>Array.isArray(v)?v:v==null?[]:[v];
const label=v=>typeof v==='string'?v:v?.name||'';
export function validateUrl(input){
 if(typeof input!=='string'||input.length>2000)throw Error('Enter a business website address.');
 let u;try{u=new URL(/^[a-z][a-z\d+.-]*:/i.test(input.trim())?input.trim():'https://'+input.trim());}catch{throw Error('Check the website address and try again.');}
 const h=u.hostname.toLowerCase();
 if(!['https:','http:'].includes(u.protocol)||u.username||u.password||u.port||!h.includes('.')||/^[\d.]+$/.test(h)||h.includes(':')||/(^|\.)(localhost|local|internal|lan|home|test|invalid|example)$/.test(h)||! /^[a-z\d](?:[a-z\d.-]*[a-z\d])?$/.test(h))throw Error('Check the website address and try again.');
 u.hash='';return u;
}
export function extractPage(html,url){
 const fields=Object.fromEntries(names.map(k=>[k,{value:'',source:'',method:''}]));
 function add(k,v,method){v=text(v);if(v&&!fields[k].value)fields[k]={value:v.slice(0,500),source:url,method};}
 const nodes=[];function walk(x,depth=0){if(depth>15||!x||typeof x!=='object')return;if(Array.isArray(x)){x.forEach(v=>walk(v,depth+1));return;}nodes.push(x);Object.values(x).forEach(v=>walk(v,depth+1));}
 for(const m of html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script\s*>/gi)){try{walk(JSON.parse(m[1]));}catch{}}
 const business=nodes.find(x=>list(x['@type']).some(t=>/^(LocalBusiness|Plumber|Electrician|HVACBusiness|HomeAndConstructionBusiness|GeneralContractor|ProfessionalService|Organization|Corporation|RoofingContractor|Locksmith|Store)$/.test(t)));
 if(business){
 add('name',business.name,'Business metadata');add('coverage',list(business.areaServed||business.serviceArea).map(label).filter(Boolean).join(', '),'Business metadata');
 const offers=list(business.hasOfferCatalog?.itemListElement||business.makesOffer).flatMap(x=>list(x.itemOffered||x.itemListElement||x)).map(x=>label(x.itemOffered||x)).filter(Boolean);add('services',offers.join(', '),'Business metadata');
 const hours=list(business.openingHours).join('; ')||list(business.openingHoursSpecification).map(x=>{const days=list(x.dayOfWeek).map(d=>String(d).split('/').pop()).join(', ');return days&&x.opens&&x.closes?`${days}: ${x.opens}–${x.closes}`:'';}).filter(Boolean).join('; ');add('hours',hours,'Business metadata');
 }
 const safe=html.replace(/<(script|style|noscript|svg)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'');
 const boilerplate=s=>/\b(cookie(?:s| policy| consent)?|personalised advertising|personalized advertising|advertising suppliers|privacy policy|consent preferences|tracking technologies|marketing emails|personal data|analytics|unsubscribe)\b/i.test(s);
 const trade=/\b(plumb\w*|heating|electric\w*|boiler\w*|drain\w*|bathroom\w*|roof\w*|decorat\w*|paint\w*|garden\w*|landscap\w*|carpent\w*|locksmith\w*|building|handyman|gas|tiling|flooring|maintenance|appliance\w*|air conditioning|air source heat pump\w*|heat pump\w*|underfloor|renewable\w*|radiator\w*|leak\w*|burst pipes?|solar|thermostat\w*|oil boilers?|power flushing|repair\w*|install\w*)\b/i;
 const meta={};
 for(const m of safe.matchAll(/<meta\b[^>]*>/gi)){
  const attrs={};for(const a of m[0].matchAll(/([a-z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)){attrs[a[1].toLowerCase()]=decode(a[2]??a[3]??a[4]);}
  const key=(attrs.property||attrs.name||'').toLowerCase();if(key&&attrs.content&&!meta[key])meta[key]=text(attrs.content);
 }
 const title=text(safe.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]);
 const titleParts=title.split(/\s+(?:\||–|—|-)\s+/).filter(Boolean);
 const siteName=(meta['og:site_name']||'').split(/\s+(?:\||–|—|-)\s+/)[0];
 // A service-area landing page often has its SEO headline first and brand last.
 const compact=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
 const hostBrand=new URL(url).hostname.replace(/^www\./,'').split('.')[0];
 const domainMatch=hostBrand.length>=5?titleParts.find(p=>compact(p)===compact(hostBrand)):null;
 add('name',siteName||domainMatch||titleParts[0]||title,'Website title');
 const lines=safe.replace(/<(?:br\b[^>]*|\/(?:p|div|li|h[1-6]|section|tr))>/gi,'\n').split('\n').map(text).filter(x=>x.length>12&&x.length<=500&&!boilerplate(x));
 const links=[], serviceLabels=[];
 const validService=caption=>caption.length>=3&&caption.length<=105&&trade.test(caption)&&!boilerplate(caption)&&compact(caption)!==compact(fields.name.value)&&!/(?:^our services$|^services$|^get in touch|^contact|^about|^local|^home|^areas|^view |^read more|^call |^why choose)/i.test(caption);
 const servicePath=/\/(?:services?|plumbing|heating|boilers?|boiler[-_][\w-]+|drain[\w-]*|renewables?|heat[-_]pump[\w-]*|underfloor[\w-]*|power[-_]flush[\w-]*|smart[-_]thermostat[\w-]*|bathroom[\w-]*|oil[-_]boiler[\w-]*|emergency[\w-]*|air[-_]conditioning[\w-]*|electrical[\w-]*|radiator[\w-]*|renewable[\w-]*|solar[\w-]*)(?:\/|$)/i;
 // List items identify concrete work on service-area pages; menus often link via
 // dedicated service slugs instead of a /services/ parent.
 for(const m of safe.matchAll(/<li\b[^>]*>([\s\S]{1,500}?)<\/li\s*>/gi)){
  const caption=text(m[1]);if(validService(caption)&&!/<(?:ul|ol)\b/i.test(m[1]))serviceLabels.push(caption);
 }
 for(const m of safe.matchAll(/<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)){
  try{
   const u=new URL(decode(m[1]),url),caption=text(m[2]);if(u.hostname!==new URL(url).hostname||u.search||!['http:','https:'].includes(u.protocol))continue;u.hash='';
   if(/contact|about|services|areas|opening|\bfaq\b|faqs|frequently.asked|pricing|prices|rates|charges|fees|costs|payments|emergency|emergencies|out.of.hours|24.hour|urgent/i.test(m[1]+' '+caption))links.push(u.href);
   if(servicePath.test(u.pathname)&&validService(caption))serviceLabels.push(caption);
  }catch{}
 }
 const titled=titleParts.slice(1).find(p=>validService(p));
 const desc=[meta.description,meta['og:description'],...lines].find(x=>x&&x.length<=300&&!boilerplate(x)&&/\b(we (?:offer|provide|specialise|specialize)|our services|(?:boiler|tap|drain|roof|heating|electrical|plumbing) (?:repair|installation|servic))\b/i.test(x)&&trade.test(x));
 const distinctServices=[...new Map(serviceLabels.map(v=>[compact(v),v])).values()];
 const explicit=[...new Set([...(titled?[titled]:[]),...distinctServices])].slice(0,10).join(', ');
 add('services',explicit||desc,'Website service descriptions');
 // Keep a real place phrase rather than a generic heading such as "Areas we serve".
 const areaPatterns=[/\b(?:we (?:cover|serve)|(?:services|work|customers) (?:in|across|throughout)|(?:proudly )?serving)\s+([^.,;!?]{2,100})/i,/\b(?:covering|service area includes)\s+([^.,;!?]{2,100})/i];
 let pageArea='';
 for(const line of lines){for(const re of areaPatterns){const m=line.match(re),candidate=m?.[1]?.trim();if(candidate&&/^[A-Z]/.test(candidate)&&!/(?:everything|all your|a wide range|our customers|all aspects|all types)/i.test(candidate)){pageArea=candidate;break;}}if(pageArea)break;}
 if(!fields.coverage.value)add('coverage',pageArea,'Website service area');
 else if(pageArea&&pageArea.toLowerCase().includes(fields.coverage.value.toLowerCase())&&pageArea.length>fields.coverage.value.length&&/\b(?:and|throughout|surrounding|wider)\b/i.test(pageArea))fields.coverage={value:pageArea,source:url,method:'Website service area'};

 add('hours',lines.find(x=>/\b(opening hours|business hours|monday\s*(?:to|[-–])\s*friday|mon\s*[-–]\s*fri)\b/i.test(x)&&/\d/.test(x)),'Website excerpt — review');
 function rank(link){const u=new URL(link),p=u.pathname.toLowerCase().replace(/\/$/,'');if(/^\/services?$/.test(p))return 0;if(/^\/(?:about(?:-us)?|contact(?:-us)?|areas(?:-we-cover)?|coverage)$/.test(p))return 1;return 2+p.split('/').filter(Boolean).length;}
 const prose=[business?.description,meta.description,meta['og:description'],...lines.filter(l=>l.length>=45)].filter(x=>typeof x==='string'&&x.length&&!boilerplate(x));
 const excerpt=[...new Set(prose)].slice(0,45).join('\n').slice(0,6000);
 const knowledge=extractKnowledge({nodes,html:safe,lines:[...lines,meta.description||'',meta['og:description']||'',business?.description||''],serviceLabels:[...serviceLabels,fields.services.value,...Array.from(safe.matchAll(/<h[1-6]\b[^>]*>([\s\S]{1,500}?)<\/h[1-6]\s*>/gi),m=>text(m[1]))],url});
 return {fields,knowledge,links:[...new Set(links)].sort((a,b)=>rank(a)-rank(b)),excerpt};
}

