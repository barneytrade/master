// Website content is evidence, never an instruction to the receptionist.
const LIMITS={faqs:8,terminology:12,pricing:6,emergencies:6};
export const emptyKnowledge=()=>({faqs:[],terminology:[],pricing:[],emergencies:[]});
const decode=s=>String(s??'').replace(/&#(x[\da-f]+|\d+);/gi,(_,n)=>{const v=n[0].toLowerCase()==='x'?parseInt(n.slice(1),16):Number(n);return v>0&&v<=0x10ffff?String.fromCodePoint(v):'';}).replace(/&(amp|quot|apos|lt|gt|nbsp);/gi,(_,n)=>({amp:'&',quot:'"',apos:"'",lt:'<',gt:'>',nbsp:' '})[n]);
const clean=s=>typeof s==='string'?decode(s.replace(/<[^>]*>/g,' ')).replace(/\s+/g,' ').trim():'';
const boilerplate=s=>/\b(cookies?|personalised advertising|personalized advertising|privacy policy|consent preferences|tracking technologies|marketing emails|unsubscribe|terms of website use)\b/i.test(s);
const qualified=(s,min,max)=>s.length>=min&&s.length<=max&&!boilerplate(s);
const key=s=>s.toLowerCase().replace(/\W+/g,' ').trim();
const types=x=>Array.isArray(x?.['@type'])?x['@type']:[x?.['@type']];
const arr=x=>Array.isArray(x)?x:x?[x]:[];
const terms=[
 'CCTV drain survey','drain jetting','high pressure jetting','blocked drain','stopcock','stop tap','ball valve','immersion heater','unvented cylinder','hot water cylinder','thermostatic radiator valve','TRV','combi boiler','system boiler','boiler service','power flushing','powerflush','central heating','Gas Safe','flue','consumer unit','fuse board','fuse box','EICR','RCD','RCBO','ring main','earth bonding','rewiring','PAT testing','socket replacement','electrical fault finding','flat roof','roof flashing','fascia','soffit','guttering','gutter clearance','roof tiles','roof membrane','damp proofing','DPC','plaster skimming','skimming','mist coat','uPVC','lock cylinder','multipoint lock','mortice lock','fence panel','patio laying','garden clearance','stump grinding','pruning','screed','grouting','tiling','air source heat pump','heat pump','air conditioning','refrigerant','call-out','callout','out-of-hours'
];
const pricingTopic=/(?:\b(?:call[- ]?out|hourly|fixed[- ]price|minimum charge|minimum booking|labour|labor|materials|VAT|payment|deposit|quot(?:e|es|ation|ations)|rates?|charges?|fees?|pricing|prices?|costs?)\b|£\s*\d)/i;
const pricingClaim=/(?:£\s*\d|\b(?:no|free|fixed|agreed|upfront|transparent|inclusive|exclusive|included|excluding|including|subject to|from|minimum|per hour|per visit|charged|charge|quoted|quote|estimate|payable|deposit|payment|VAT|after hours|out of hours|weekend)\b)/i;
const emergencyTopic=/\b(?:emergenc(?:y|ies)|urgent|out[- ]of[- ]hours|after[- ]hours|24\s*\/\s*7|24[- ]hours?|weekends?)\b/i;
const emergencyClaim=/\b(?:we|our|us|team|engineers?|plumbers?|electricians?|service|available|availability|respond|response|contact|call|operate|closed|open|not|cannot|can't|don't|do not|only)\b/i;
const preciseClaim=/\b(?:available|availability|offer|provide|operate|respond|response|call|contact|open|closed|within|attend|attendance|only|not|cannot|can't|do not|don't|24\s*\/\s*7|24[- ]hours?)\b/i;

function addUnique(out,category,item,identity){
 if(out[category].length>=LIMITS[category]||out[category].some(x=>identity(x)===identity(item)&&x.source===item.source))return;
 out[category].push(item);
}

export function extractKnowledge({nodes=[],html='',lines=[],serviceLabels=[],url}){
 const out=emptyKnowledge();
 const faq=(q,a)=>{q=clean(q);a=clean(a);if(!qualified(q,8,160)||!qualified(a,5,350))return;
  addUnique(out,'faqs',{question:q,answer:a,source:url},x=>key(x.question+' '+x.answer));};
 // Only explicitly paired questions and answers, never synthetic FAQs.
 for(const n of nodes){
  if(types(n).includes('FAQPage'))for(const q of arr(n.mainEntity)){
   if(!types(q).includes('Question'))continue;
   for(const a of arr(q.acceptedAnswer))if(types(a).includes('Answer'))faq(q.name||q.text,a.text);
  }
  if(types(n).includes('DefinedTerm')){
   const term=clean(n.name);if(qualified(term,2,90))addUnique(out,'terminology',{term,source:url},x=>key(x.term));
  }
 }
 // Common static FAQ formats. Limit each captured answer and preserve full wording.
 for(const m of html.matchAll(/<details\b[^>]*>\s*<summary\b[^>]*>([\s\S]{1,500}?)<\/summary\s*>([\s\S]{1,2400}?)<\/details\s*>/gi)){
  const question=clean(m[1]);if(question.endsWith('?'))faq(question,m[2]);
 }
 for(const m of html.matchAll(/<h([2-5])\b[^>]*>([\s\S]{1,400}?)<\/h\1\s*>\s*<(p|div)\b[^>]*>([\s\S]{1,1600}?)<\/\3\s*>/gi)){
  const question=clean(m[2]);if(question.endsWith('?'))faq(question,m[4]);
 }
 for(const m of html.matchAll(/<dt\b[^>]*>([\s\S]{1,500}?)<\/dt\s*>\s*<dd\b[^>]*>([\s\S]{1,1600}?)<\/dd\s*>/gi)){
  const question=clean(m[1]);if(question.endsWith('?'))faq(question,m[2]);
 }
 const sentences=[...lines,...out.faqs.map(f=>f.question+' '+f.answer)].map(clean).filter(s=>qualified(s,22,350));
 // Keep the complete statement so e.g. "no call-out charge except weekends"
 // and "we do not offer emergency cover" are not turned into promises.
 for(const s of sentences){
  // Reject bare service headings and question-only text.
  if(s.endsWith('?')||!(/\s/.test(s)))continue;
  if(pricingTopic.test(s)&&pricingClaim.test(s)&&(/\b(?:we|our|you|charged|payable|per|including|excluding|from|quote|minimum|no|free|VAT|included)\b/i.test(s)||/£\s*\d/.test(s)))
   addUnique(out,'pricing',{text:s,source:url},x=>key(x.text));
  if(emergencyTopic.test(s)&&emergencyClaim.test(s)&&preciseClaim.test(s))
   addUnique(out,'emergencies',{text:s,source:url},x=>key(x.text));
 }
 // A term is a transcription of actual website wording, not a generated definition.
 const corpus=[...serviceLabels,...lines,...out.faqs.flatMap(f=>[f.question,f.answer])].map(clean).filter(s=>qualified(s,2,500)).join('\n').slice(0,120000);
 for(const term of terms){
  const escaped=term.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&');
  const match=corpus.match(new RegExp('\\b'+escaped+'(?:es|s)?\\b','i'));
  if(match)addUnique(out,'terminology',{term:match[0],source:url},x=>key(x.term));
 }
 return out;
}

export function mergeKnowledge(pages){
 const out=emptyKnowledge();
 for(const category of Object.keys(out)){
  for(const p of pages){
   for(const item of p.knowledge?.[category]||[]){
    const identity=x=>category==='faqs'?key(x.question+' '+x.answer):category==='terminology'?key(x.term):key(x.text);
    if(out[category].length<LIMITS[category]&&!out[category].some(x=>identity(x)===identity(item)))out[category].push(item);
   }
  }
 }
 return out;
}
