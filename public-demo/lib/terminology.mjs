// General trade vocabulary, not a company's policies or proof of its services.
// Each example asks for information, never a diagnosis, repair or promise.
const entries=[
 ['plumbing','stop tap',['stopcock','stop valve','water shutoff','stop tap'],'Valve controlling the water supply.','I can’t turn my stopcock. Can someone look at it?','Is it the main stop tap for the property or a valve on an individual fitting?'],
 ['plumbing','leaking tap',['leaking tap','dripping tap','tap leak'],'A tap leaking or dripping when it should be off.','My kitchen tap keeps dripping even when it’s turned off.','Is the water dripping from the spout or leaking around the base?'],
 ['plumbing','toilet cistern',['toilet cistern','cistern','flush valve','toilet flush'],'The tank and flush mechanism of a toilet.','The loo keeps running after I flush it. I think it’s the cistern.','Is the toilet still flushing, or is the water continuing to run into the bowl?'],
 ['plumbing','water pressure',['water pressure','low water pressure'],'The strength of the water flow at a fitting.','The water pressure in my shower has gone really low.','Is it only the shower, or have other taps been affected too?'],
 ['heating','combi boiler',['combi boiler','combination boiler'],'A boiler that provides heating and hot water without a separate hot water cylinder.','My combi boiler keeps losing pressure.','When did you first notice the pressure dropping, and is your heating or hot water affected?'],
 ['heating','thermostatic radiator valve',['thermostatic radiator valve','TRV','radiator thermostat'],'A valve that controls the heat output of an individual radiator.','The TRV on my bedroom radiator isn’t working.','Is the problem with that radiator alone or are other radiators affected?'],
 ['heating','power flushing',['power flushing','powerflush','power flush'],'A cleaning process for a central heating system.','I’ve been told the radiators might need a powerflush.','Are some radiators staying cold, and has an engineer already assessed the system?'],
 ['heating','hot water cylinder',['hot water cylinder','unvented cylinder','vented cylinder'],'A tank that stores hot water.','We have a hot water cylinder, but the water isn’t getting hot.','Is the problem with all the hot water outlets, or only one?'],
 ['heating','immersion heater',['immersion heater','immersion heating'],'An electrical heating element used to heat water in a cylinder.','Our immersion heater doesn’t seem to be heating the water.','When did you notice the problem, and is there any other way the property heats its water?'],
 ['heating','boiler fault code',['boiler fault code','boiler error code','boiler fault'],'A code shown by a boiler to indicate a fault.','There’s an error code flashing on my boiler.','Can you read out the code and tell me the boiler make, if you know it?'],
 ['drainage','blocked drain',['blocked drain','drain blockage','blocked drainage','slow draining'],'A drain that is not carrying water away properly.','The drain outside is backing up when I use the sink.','Is it happening at one drain or several, and when did it start?'],
 ['drainage','CCTV drain survey',['CCTV drain survey','drain camera survey','drain survey','CCTV drainage survey'],'Inspection of drainage pipes using a camera.','We keep getting blockages and have been advised to get a CCTV drain survey.','Is there a recurring blockage, and has anyone inspected the drains before?'],
 ['drainage','drain jetting',['drain jetting','high pressure jetting','high-pressure jetting','water jetting'],'Cleaning or clearing drainage pipes with pressurised water.','Someone suggested drain jetting because the drain keeps blocking.','Where is the affected drain and how often has it blocked?'],
 ['electrical','consumer unit',['consumer unit','fuse board','fuseboard','fuse box','fusebox'],'The unit distributing electricity to circuits in a building.','Something keeps tripping in my fuse board.','Is it affecting one circuit or the whole property, and have you noticed any immediate danger?'],
 ['electrical','RCD',['RCD','residual current device'],'A protective device that disconnects electricity when it detects certain faults.','My RCD keeps tripping.','When did the tripping start, and do you know which areas are affected?'],
 ['electrical','EICR',['EICR','electrical installation condition report','electrical safety report','landlord electrical certificate'],'A report on the condition of an electrical installation.','I need an EICR for a rental property.','Is this for a residential or commercial property, and is there a date you need the report by?'],
 ['electrical','rewiring',['rewiring','rewire','full rewire','partial rewire'],'Replacing existing electrical wiring.','We’re renovating and would like a quote for a rewire.','Is it the whole property or just part of it, and how many rooms are involved?'],
 ['roofing','roof flashing',['roof flashing','lead flashing','flashing around the chimney'],'Weatherproof material covering roof joints and junctions.','The lead flashing around our chimney looks loose.','Have you noticed any leaks indoors, and is the issue around the chimney or another roof joint?'],
 ['roofing','fascia and soffit',['fascia','soffit','fascias and soffits'],'Boards around the eaves and underside of the roof edge.','Some of the soffits below the roof have come loose.','Which side of the property is affected, and roughly how much of the roof edge is involved?'],
 ['roofing','flat roof',['flat roof','roof membrane','flat roofing'],'A low-slope roof with a weatherproof covering.','The flat roof over our extension is leaking.','When did you notice the leak and which part of the extension is affected?'],
 ['roofing','guttering',['guttering','gutter clearance','gutter repair','downpipe'],'Channels and pipes carrying rainwater away from a roof.','Our gutters are overflowing whenever it rains.','Is the overflow in one spot or along the whole gutter?'],
 ['decorating','plaster skimming',['plaster skimming','skimming','skim coat'],'Applying a thin finishing coat of plaster.','I need the walls skimmed before we decorate.','Which rooms need skimming and what condition are the walls in?'],
 ['decorating','mist coat',['mist coat','mist coating'],'A first coat used on suitable new plaster before finishing.','The plaster is new and we need it mist coated and painted.','Which rooms have new plaster, and when was it finished?'],
 ['decorating','making good',['making good','make good','surface preparation'],'Preparing or repairing damaged surfaces before finishing.','There are some holes and rough areas that need making good.','Which surfaces are affected, and roughly how extensive is the damage?'],
 ['locksmith','lock cylinder',['lock cylinder','euro cylinder','cylinder lock'],'The key-operated part of many locks.','The key won’t turn in my euro cylinder.','Is it a front door or another door, and are you currently able to get in?'],
 ['locksmith','multipoint lock',['multipoint lock','multi-point lock','multipoint locking'],'A door lock that secures the door at several points.','The multipoint lock on our back door is sticking.','Is the door stuck open or closed, and can you still lock it?'],
 ['garden','stump grinding',['stump grinding','tree stump removal','stump grinder'],'Removing a tree stump by grinding it down.','We need an old tree stump ground out.','How big is the stump roughly, and is there access for equipment?'],
 ['garden','garden clearance',['garden clearance','garden clearances','garden clearing'],'Removing unwanted garden growth and debris.','Our garden is really overgrown and needs clearing.','Roughly how big is the area and what needs removing?'],
 ['garden','patio laying',['patio laying','paving','patio installation'],'Installing a paved outdoor surface.','We’d like a new paved patio.','Do you know the approximate size of the area and whether there is existing paving?'],
 ['hvac','air source heat pump',['air source heat pump','heat pump'],'A system transferring heat from outside air to heat a property.','Our heat pump is running but the house isn’t getting warm.','When did that start, and do you know the make or model?'],
 ['hvac','air conditioning',['air conditioning','air con','AC unit'],'Equipment that controls indoor air temperature.','Our air con isn’t cooling the office properly.','Which rooms or units are affected and when did the issue start?'],
];
// US vocabulary is separate from UK suggestions. Actual source terms are retained.
const usEntries=[
 ['plumbing','water shutoff valve',['water shutoff valve','shutoff valve','main shutoff','water shutoff'],'Valve controlling the water supply.','I can’t turn my main shutoff valve.','Is it the main water shutoff or a valve at one fixture?'],
 ['plumbing','leaking faucet',['leaking faucet','dripping faucet','faucet leak','faucet'],'A faucet leaking when it should be off.','My kitchen faucet keeps dripping.','Is the water dripping from the spout or leaking around the base?'],
 ['plumbing','toilet tank',['toilet tank','flush valve','toilet flush'],'Tank and flushing mechanism of a toilet.','My toilet keeps running after I flush it.','Is water continuing to run into the bowl?'],
 ['plumbing','water heater',['water heater','tankless water heater','hot water heater'],'Equipment that heats water for a building.','My water heater isn’t working.','Is there no hot water, or is there a leak?'],
 ['plumbing','sump pump',['sump pump','basement pump'],'A pump used to move collected water away from a low area.','My basement sump pump isn’t working.','When did it stop working, and is water collecting now?'],
 ['drainage','clogged drain',['clogged drain','drain clog','slow drain'],'A drain that is not carrying water away properly.','My kitchen drain keeps backing up.','Is it happening at one drain or several?'],
 ['drainage','sewer line',['sewer line','main sewer','sewer lateral'],'Pipe carrying wastewater away from a building.','I think there’s a problem with my sewer line.','What symptoms are you noticing, and when did they start?'],
 ['drainage','hydro jetting',['hydro jetting','hydro-jetting','sewer jetting'],'Clearing pipes using pressurized water.','Someone recommended hydro jetting.','Where is the affected drain, and how often has it clogged?'],
 ['electrical','breaker panel',['breaker panel','electrical panel','circuit breaker'],'Panel distributing electricity to circuits.','A breaker keeps tripping in my panel.','Which area is affected, and is there any immediate danger?'],
 ['electrical','GFCI outlet',['GFCI','GFCI outlet','ground fault circuit interrupter'],'An outlet or device that protects against certain electrical faults.','My GFCI outlet keeps tripping.','Which outlet is affected and when did it start?'],
 ['electrical','electrical outlet',['electrical outlet','wall outlet','power outlet'],'Connection point for electrical equipment.','One of my wall outlets stopped working.','Is it one outlet or several, and is there any immediate danger?'],
 ['hvac','furnace',['furnace','gas furnace'],'Equipment that heats indoor air.','My furnace isn’t heating the house.','When did the issue start, and do you know the make or model?'],
 ['hvac','air conditioner',['air conditioner','central air','AC unit','air conditioning','A/C'],'Equipment that cools indoor air.','My AC isn’t cooling the house.','Which areas are affected, and when did the problem start?'],
 ['hvac','heat pump',['heat pump','air source heat pump'],'Equipment that transfers heat to heat or cool a building.','My heat pump isn’t keeping the house comfortable.','Is it a heating or cooling issue, and when did it start?'],
 ['roofing','roof flashing',['roof flashing','flashing around the chimney'],'Weatherproof material covering roof joints.','The flashing around my chimney looks loose.','Have you noticed any leaks indoors?'],
 ['roofing','gutter',['gutter','gutter repair','downspout'],'Channels and pipes carrying rainwater away from a roof.','My gutters are overflowing.','Is the overflow in one spot or along the whole gutter?'],
 ['decorating','drywall',['drywall','sheetrock','drywall repair'],'Board used for interior walls and ceilings.','I need some damaged drywall repaired.','Which rooms are affected and how extensive is the damage?'],
 ['garden','yard cleanup',['yard cleanup','yard clean up','yard cleaning'],'Removing unwanted outdoor debris and growth.','I’d like some help cleaning up my yard.','How big is the area and what needs removing?'],
 ['garden','patio installation',['patio installation','paver patio','pavers'],'Installing a paved outdoor surface.','I’d like a new paver patio.','What is the approximate size of the area?'],
 ['locksmith','lock cylinder',['lock cylinder','cylinder lock'],'The key-operated part of many locks.','My key won’t turn in the lock.','Is it an exterior door, and can you currently get in?']
];
const cleanKey=s=>String(s??'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const rx=s=>new RegExp('(?:^|[^a-z0-9])'+s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/[- ]+/g,'[-\\s]+')+'(?:s|es)?(?=$|[^a-z0-9])','i');
const unrelated=s=>/\b(cookies?|privacy policy|terms and conditions|marketing|personal data|advertising|unsubscribe)\b/i.test(s);
function item(e,source=null,evidence=''){
 const [group,term,aliases,meaning,example,question]=e;
 return {term,aliases:aliases.filter(a=>cleanKey(a)!==cleanKey(term)).slice(0,3),meaning,example,question,source,evidence,kind:source?'website':'suggested'};
}
export const terminologyKey=entry=>cleanKey(entry.term);
export function equivalentTerms(a,b){
 const groups=[...entries,...usEntries];
 const aliases=t=>new Set([t.term,...(t.aliases||[]),...groups.filter(e=>cleanKey(e[1])===cleanKey(t.term)).flatMap(e=>e[2])].map(cleanKey));
 const aKeys=aliases(a);return [...aliases(b)].some(k=>aKeys.has(k));
}
export function extractTerminology(chunks,url,country){
 const usable=[...new Set(chunks.map(s=>String(s||'').trim()).filter(s=>s.length>=3&&s.length<=500&&!unrelated(s)))];
 const found=[],seenAliases=new Set();
 for(const e of (country==='US'?[...usEntries,...entries]:[...entries,...usEntries])){
  const patterns=e[2].map(rx);
  const evidence=usable.find(s=>patterns.some(p=>p.test(s)));
  const aliases=[e[1],...e[2]].map(cleanKey);
  if(evidence&&!aliases.some(a=>seenAliases.has(a))){aliases.forEach(a=>seenAliases.add(a));const at=Math.max(0,patterns.map(p=>evidence.search(p)).find(i=>i>=0)||0);const start=Math.max(0,at-65);found.push(item(e,url,(start?'…':'')+evidence.slice(start,start+250)+(evidence.length>start+250?'…':'')));}
 }
 return found;
}
const trades=[
 ['plumbing',/\b(plumb\w*|tap\w*|toilet\w*|bathroom\w*|faucet\w*|water heater\w*)\b/i],
 ['heating',/\b(heating|boiler\w*|radiator\w*|gas engineer)\b/i],
 ['drainage',/\b(drain\w*|sewer\w*)\b/i],
 ['electrical',/\b(electric\w*|rewir\w*|EICR)\b/i],
 ['roofing',/\b(roof\w*|gutter\w*|fascia\w*|soffit\w*)\b/i],
 ['decorating',/\b(decorat\w*|paint\w*|plaster\w*)\b/i],
 ['locksmith',/\b(locksmith\w*|lock repair\w*)\b/i],
 ['garden',/\b(garden\w*|yard\w*|lawn\w*|landscap\w*|tree surgery|paving|patio\w*)\b/i],
 ['hvac',/\b(air conditioning|air con|heat pump\w*|hvac|furnace\w*|cooling)\b/i]
];
// Suggest a few common terms for the stated trade if the site is sparse,
// without attributing these suggestions to a page or claiming the business offers them.
export function suggestTerminology(services,existing=[],limit=12,country){
 const out=[...existing].slice(0,limit);
 const groups=[...new Set(trades.filter(([,re])=>re.test(services||'')).map(([group])=>country==='US'&&group==='heating'?'hvac':group))];
 const seen=new Set(out.map(terminologyKey));
 const additions=Math.min(6,Math.max(0,limit-out.length));
 if(out.length>=6)return out;
 // Round-robin across trades instead of filling the list from one category.
 const candidates=groups.map(g=>(country==='US'?usEntries:entries).filter(e=>e[0]===g&&!seen.has(cleanKey(e[1]))&&!out.some(t=>equivalentTerms(t,item(e)))));
 let added=0;
 for(let i=0;added<additions&&candidates.some(c=>c.length>i);i++){
  for(const c of candidates){
   const e=c[i];if(!e||added>=additions||seen.has(cleanKey(e[1]))||out.some(t=>equivalentTerms(t,item(e))))continue;
   out.push(item(e));seen.add(cleanKey(e[1]));added++;
  }
 }
 return out;
}
