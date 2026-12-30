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
function countryCode(value){
 const v=typeof value==='string'?value:value?.name||value?.identifier;
 const key=String(v||'').trim().toLowerCase().replace(/[.]/g,'');
 if(['us','usa','united states','united states of america'].includes(key))return 'US';
 if(['gb','gbr','uk','united kingdom','great britain','england','scotland','wales','northern ireland'].includes(key))return 'GB';
 return null;
}
const states=new Set('AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' '));
function businessCountry(business,url,html){
 const address=business?.address;
 const addresses=list(address).filter(a=>a&&typeof a==='object');
 const explicit=addresses.map(a=>countryCode(a.addressCountry)).filter(Boolean);
 if(new Set(explicit).size>1)return null;
 if(explicit.length)return {code:explicit[0],source:url,method:'Business address'};
 // An explicit non-supported country should not be overridden by a domain suffix.
 if(addresses.some(a=>a.addressCountry))return null;
 if(addresses.some(a=>states.has(String(a.addressRegion||'').toUpperCase())&&/^\d{5}(?:-\d{4})?$/.test(String(a.postalCode||''))))return {code:'US',source:url,method:'Business address'};
 const host=new URL(url).hostname;
 if(host.endsWith('.uk'))return {code:'GB',source:url,method:'Country domain'};
 if(host.endsWith('.us'))return {code:'US',source:url,method:'Country domain'};
 // Only use a state plus ZIP in a contact/address section, not ordinary copy.
 for(const m of html.matchAll(/<(address|footer)\b[^>]*>([\s\S]{1,100000}?)<\/\1\s*>/gi)){
  const addressText=text(m[2]);
  for(const match of addressText.matchAll(/,\s*([A-Z]{2})\s+(\d{5})(?:-\d{4})?\b/g))
   if(states.has(match[1]))return {code:'US',source:url,method:'Published address'};
 }
 return null;
}
export function extractPage(html,url,{preferredCountry}={}){
 const fields=Object.fromEntries(names.map(k=>[k,{value:'',source:'',method:''}]));
 function add(k,v,method){v=text(v);if(v&&!fields[k].value)fields[k]={value:v.slice(0,500),source:url,method};}
 const nodes=[];function walk(x,depth=0){if(depth>15||!x||typeof x!=='object')return;if(Array.isArray(x)){x.forEach(v=>walk(v,depth+1));return;}nodes.push(x);Object.values(x).forEach(v=>walk(v,depth+1));}
 for(const m of html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script\s*>/gi)){try{walk(JSON.parse(m[1]));}catch{}}
 const safe=html.replace(/<(script|style|noscript|svg)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'');
 const boilerplate=s=>/\b(cookie(?:s| policy| consent)?|personalised advertising|personalized advertising|advertising suppliers|privacy policy|consent preferences|tracking technologies|marketing emails|personal data|analytics|unsubscribe)\b/i.test(s);
 const trade=/\b(plumb\w*|heating|HVAC|furnace\w*|water heater\w*|tankless|faucet\w*|sewer\w*|yard\w*|lawn\w*|electric\w*|boiler\w*|drain\w*|bathroom\w*|roof\w*|decorat\w*|paint\w*|garden\w*|landscap\w*|carpent\w*|locksmith\w*|building|handyman|gas|tiling|flooring|maintenance|appliance\w*|air conditioning|air source heat pump\w*|heat pump\w*|underfloor|renewable\w*|radiator\w*|leak\w*|burst pipes?|solar|thermostat\w*|oil boilers?|power flushing|repair\w*|install\w*)\b/i;
 const meta={};
 for(const m of safe.matchAll(/<meta\b[^>]*>/gi)){
  const attrs={};for(const a of m[0].matchAll(/([a-z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)){attrs[a[1].toLowerCase()]=decode(a[2]??a[3]??a[4]);}
  const key=(attrs.property||attrs.name||'').toLowerCase();if(key&&attrs.content&&!meta[key])meta[key]=text(attrs.content);
 }
 const title=text(safe.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]);
 const splitTitle=value=>String(value||'').split(/\s+(?:\||–|—|-)\s+|\s*\|\s*/).map(x=>x.trim()).filter(Boolean);
 const titleParts=splitTitle(title);
 const compact=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
 const host=new URL(url).hostname.replace(/^www\./,'');
 const hostBrand=host.split('.')[0];
 const normalized=s=>compact(s).replace(/(?:limited|ltd|plc)$/,'');
 const domainMatch=s=>{
  const n=normalized(s),h=normalized(hostBrand);
  return n.length>=5&&h.length>=5&&(n===h||n.length>=8&&h.length>=8&&(n.startsWith(h)&&h.length/n.length>=.75||h.startsWith(n)&&n.length/h.length>=.75));
 };
 const plausibleName=s=>s.length>=2&&s.length<=110&&!boilerplate(s)&&!/(?:@|https?:\/\/|\bwww\.|\.(?:co\.uk|com|org|net|uk)\b)/i.test(s)&&!/^(?:home(?:page)?|welcome|about(?: us)?|contact(?: us)?|services|our services|untitled|website|logo|menu|loading)$/i.test(s);
 const types=x=>list(x['@type']).map(t=>String(t).split(/[\/#]/).pop());
 const businessTypes=/^(LocalBusiness|Plumber|Electrician|HVACBusiness|HomeAndConstructionBusiness|GeneralContractor|ProfessionalService|Organization|Corporation|RoofingContractor|Locksmith|Store)$/;
 const urlHost=v=>{try{return new URL(v,url).hostname.replace(/^www\./,'')}catch{return ''}};
 // Ignore referenced accreditors, suppliers and other external organisations.
 // A same-domain URL or matching domain brand is stronger than generic SEO text.
 const businessCandidates=nodes.filter(x=>types(x).some(t=>businessTypes.test(t))&&typeof x.name==='string').filter(x=>{
  const refs=[x.url,x['@id']].filter(v=>typeof v==='string'&&/^https?:\/\//i.test(v));
  return !refs.length||refs.some(v=>urlHost(v)===host);
 });
 const sameDomain=x=>[x.url,x['@id']].some(v=>typeof v==='string'&&/^https?:\/\//i.test(v)&&urlHost(v)===host);
 const candidates=[];
 function offerName(value,score,method){
  value=text(value);
  if(!plausibleName(value))return;
  const headline=/^(?:local\s+)?(?:plumbers?|electricians?|gas engineers?|roofers?|locksmiths?|pest control|drainage|painters?|decorators?|carpenters?|builders?|gardeners?|landscapers?|air conditioning)\s+(?:in\s+)?[a-z]/i.test(value);
  // A generic keyword/location title can exactly match an SEO domain without being the trading name.
  if(headline&&method!=='Business metadata')score-=25;
  else if(domainMatch(value))score+=100;
  candidates.push({value,score,method});
 }
 for(const x of businessCandidates)offerName(x.name,sameDomain(x)?115:types(x).some(t=>!/^(Organization|Corporation)$/.test(t))?58:46,'Business metadata');
 for(const x of splitTitle(meta['og:site_name']))offerName(x,75,'Website title');
 for(const x of splitTitle(meta['application-name']))offerName(x,70,'Website title');
 titleParts.forEach((x,i)=>offerName(x,i===0?40:35,'Website title'));
 splitTitle(meta['og:title']).forEach((x,i)=>offerName(x,i===0?39:34,'Website title'));
 // Logo alt text is useful only when it corroborates the site's domain.
 for(const m of safe.matchAll(/<img\b[^>]*\balt\s*=\s*["']([^"']{2,140})["'][^>]*>/gi)){
  const alt=text(m[1]).replace(/\s+logo$/i,'');
  if(domainMatch(alt))offerName(alt,50,'Website logo');
 }
 const bestName=candidates.sort((a,b)=>b.score-a.score)[0];
 if(bestName)add('name',bestName.value,bestName.method);
 const brandStem=s=>normalized(s).replace(/(?:contractors?|services|company|group|solutions)$/,'');
 const isBusinessName=s=>{const n=normalized(s),brand=normalized(bestName?.value||'');return !!brand&&(n===brand||brandStem(brand).length>=6&&brandStem(n)===brandStem(brand));};
 const business=businessCandidates.filter(x=>normalized(x.name)===normalized(bestName?.value||'')).sort((a,b)=>Number(sameDomain(b))-Number(sameDomain(a)))[0];
 let country=businessCountry(business,url,safe);
 const irrelevantService=s=>boilerplate(s)||/@|https?:\/\/|\bwww\.|\.(?:co\.uk|com|org|net)\b|(?:\+44|0)\s*(?:\d[\s().-]*){8,11}\b/i.test(s)||/^(?:our services|services|all services|home|about(?: us)?|contact(?: us)?|get in touch|view |read more|call |email |why choose|areas|local)|\b(?:gallery|cookie policy|privacy policy|terms and conditions|testimonials|reviews|copyright|social media|follow us)\b/i.test(s);
 if(business){
  add('coverage',list(business.areaServed||business.serviceArea).map(label).filter(Boolean).join(', '),'Business metadata');
  const offers=list(business.hasOfferCatalog?.itemListElement||business.makesOffer).flatMap(x=>list(x.itemOffered||x.itemListElement||x)).map(x=>text(label(x.itemOffered||x))).filter(v=>v&&!irrelevantService(v)&&!isBusinessName(v));
  add('services',offers.join(', '),'Business metadata');
  const hours=list(business.openingHours).join('; ')||list(business.openingHoursSpecification).map(x=>{const days=list(x.dayOfWeek).map(d=>String(d).split('/').pop()).join(', ');return days&&x.opens&&x.closes?`${days}: ${x.opens}–${x.closes}`:'';}).filter(Boolean).join('; ');
  add('hours',hours,'Business metadata');
 }
 const lines=safe.replace(/<(?:br\b[^>]*|\/(?:p|div|li|h[1-6]|section|tr))>/gi,'\n').split('\n').map(text).filter(x=>x.length>12&&x.length<=500&&!boilerplate(x));
 const links=[], serviceLabels=[];
 const validService=caption=>caption.length>=3&&caption.length<=105&&trade.test(caption)&&!irrelevantService(caption)&&!isBusinessName(caption);
 const servicePath=/\/(?:services?|plumbing|heating|hvac|cooling|furnace[\w-]*|water[-_]heater[\w-]*|sewer[\w-]*|faucet[\w-]*|boilers?|boiler[-_][\w-]+|drain[\w-]*|renewables?|heat[-_]pump[\w-]*|underfloor[\w-]*|power[-_]flush[\w-]*|smart[-_]thermostat[\w-]*|bathroom[\w-]*|oil[-_]boiler[\w-]*|emergency[\w-]*|air[-_]conditioning[\w-]*|electrical[\w-]*|radiator[\w-]*|renewable[\w-]*|solar[\w-]*)(?:\/|$)/i;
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
 const desc=[meta.description,meta['og:description'],...lines].find(x=>x&&x.length<=300&&!irrelevantService(x)&&/\b(we (?:offer|provide|specialise|specialize)|our services|(?:boiler|tap|drain|roof|heating|electrical|plumbing) (?:repair|installation|servic))\b/i.test(x)&&trade.test(x));
 const distinctServices=[...new Map(serviceLabels.map(v=>[compact(v),v])).values()];
 const explicit=[...new Set([...(titled?[titled]:[]),...distinctServices])].slice(0,10).join(', ');
 add('services',explicit||desc,'Website service descriptions');
 // Keep a real place phrase rather than a generic heading such as "Areas we serve".
 const areaPatterns=[/\b(?:we (?:cover|serve)|(?:services|work|customers) (?:in|across|throughout)|(?:proudly )?serving)\s+([^.,;!?]{2,100})/i,/\b(?:covering|service area includes)\s+([^.,;!?]{2,100})/i];
 let pageArea='';
 for(const line of lines){for(const re of areaPatterns){const m=line.match(re),candidate=m?.[1]?.trim();if(candidate&&/^[A-Z]/.test(candidate)&&!/(?:everything|all your|a wide range|our customers|all aspects|all types)/i.test(candidate)){pageArea=candidate;break;}}if(pageArea)break;}
 if(!fields.coverage.value)add('coverage',pageArea,'Website service area');
 else if(pageArea&&pageArea.toLowerCase().includes(fields.coverage.value.toLowerCase())&&pageArea.length>fields.coverage.value.length&&/\b(?:and|throughout|surrounding|wider)\b/i.test(pageArea))fields.coverage={value:pageArea,source:url,method:'Website service area'};

 // A service-area statement naming a distinctive US state is additional,
 // editable evidence; a city name or a .com domain on its own is not.
 if(!country&&!list(business?.address).some(a=>a&&typeof a==='object'&&a.addressCountry&&!countryCode(a.addressCountry))){
  const coverage=fields.coverage.value;
  const stateNames=/\b(?:Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|West Virginia|Wisconsin|Wyoming)\b/i;
  const areaEvidence=stateNames.test(coverage)?coverage:[meta.description,...lines].filter(Boolean).map(l=>l.match(/\b(?:we (?:cover|serve)|(?:proudly )?serving|(?:services|work|customers) (?:in|across|throughout))\s+([^.!?]{2,100})/i)?.[1]||'').find(x=>stateNames.test(x)||/,[ ]*(?:AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY)\b/.test(x));
  if(areaEvidence)country={code:'US',source:url,method:'Published service area'};
 }

 add('hours',lines.find(x=>/\b(opening hours|business hours|monday\s*(?:to|[-–])\s*friday|mon\s*[-–]\s*fri)\b/i.test(x)&&/\d/.test(x)),'Website excerpt — review');
 function rank(link){const u=new URL(link),p=u.pathname.toLowerCase().replace(/\/$/,'');if(/^\/services?$/.test(p))return 0;if(/^\/(?:about(?:-us)?|contact(?:-us)?|areas(?:-we-cover)?|coverage)$/.test(p))return 1;return 2+p.split('/').filter(Boolean).length;}
 const prose=[business?.description,meta.description,meta['og:description'],...lines.filter(l=>l.length>=45)].filter(x=>typeof x==='string'&&x.length&&!boilerplate(x));
 const excerpt=[...new Set(prose)].slice(0,45).join('\n').slice(0,6000);
 const knowledge=extractKnowledge({nodes,html:safe,lines:[...lines,meta.description||'',meta['og:description']||'',business?.description||''],serviceLabels:[...serviceLabels,fields.services.value,...Array.from(safe.matchAll(/<h[1-6]\b[^>]*>([\s\S]{1,500}?)<\/h[1-6]\s*>/gi),m=>text(m[1]))],url,country:preferredCountry||country?.code});
 return {country,fields,nameScore:bestName?.score||0,knowledge,links:[...new Set(links)].sort((a,b)=>rank(a)-rank(b)),excerpt};
}

