export const factKeys=['name','services','coverage','hours'];
export const configurations=[
 {id:'missed',title:'Answer missed calls',description:'Pick up when the business cannot answer.',recommended:true},
 {id:'outside',title:'Answer outside opening hours',description:'Use the approved opening hours and never promise attendance.',recommended:true},
 {id:'service',title:'Qualify the service and location',description:'Check services and coverage against confirmed facts.',recommended:true},
 {id:'urgency',title:'Assess urgency',description:'Identify immediate danger and direct to appropriate emergency help; do not promise dispatch.',recommended:true},
 {id:'capture',title:'Capture a callback request',description:'Collect name, number, postcode, job details and callback preference.',recommended:true},
 {id:'pricing',title:'Answer pricing questions',description:'Only quote owner-approved prices; otherwise ask the owner to confirm.',recommended:true},
 {id:'calendar',title:'Book appointments',description:'Requires a connected calendar, availability rules and verified booking.',recommended:false},
 {id:'sms',title:'Notify the owner and caller',description:'Requires connected messaging, delivery checks and appropriate consent.',recommended:false},
 {id:'reminders',title:'Chase unanswered enquiries',description:'Requires durable follow-up rules and owner approval.',recommended:false}
];
const trades=[
 ['plumbing',/\b(plumb(?:ing|ers?)|boilers?|drains?|taps?)\b/i,'What is leaking or blocked, where, and is it still happening?'],
 ['decorating',/\b(paint(?:ing|ers?)|decorat(?:ing|ors?))\b/i,'Which rooms or surfaces, approximate scope, colour and finish?'],
 ['electrical',/\b(electric(?:ian|al|ians)|rewiring)\b/i,'Which area is affected, what is the problem, and is there immediate danger?'],
 ['roofing',/\b(roof(?:ing|ers?|s)|gutter(?:ing|s)?)\b/i,'What type of roof, where is the issue, and is water entering?'],
 ['landscaping',/\b(landscap(?:ing|ers?)|garden(?:ing|ers?))\b/i,'What work is wanted, approximate area, existing condition and access?']
];
export function suggestQuestions(services=''){
 return trades.filter(([,pattern])=>pattern.test(services)).map(([id,,question])=>({id,question}));
}
export const inputs=[
 ['calls','Incoming calls per month','number',0,1000000],
 ['missed','Calls currently missed or unanswered (%)','percent',0,100],
 ['recovery','Missed calls the agent could answer (%)','percent',0,100],
 ['qualified','Recovered calls that are genuine job enquiries (%)','percent',0,100],
 ['conversion','Qualified enquiries converted to jobs (%)','percent',0,100],
 ['jobValue','Average job revenue (£, excluding VAT)','number',0,1000000],
 ['margin','Contribution margin after direct job costs (%)','percent',0,100],
 ['fee','Estimated total monthly service cost (£)','number',0,1000000],
 ['setup','One-off setup cost (£)','number',0,1000000]
];
export function calculateCase(raw){
 const x={};
 for(const [key,label,,min,max] of inputs){
  if(raw[key]===undefined||raw[key]===null||String(raw[key]).trim()==='')return null;
  const n=Number(raw[key]);if(!Number.isFinite(n)||n<min||n>max)throw Error('Check '+label+'.');
  x[key]=n;
 }
 const missed=x.calls*x.missed/100;
 const recovered=missed*x.recovery/100;
 const qualified=recovered*x.qualified/100;
 const jobs=qualified*x.conversion/100;
 const revenue=jobs*x.jobValue,contribution=revenue*x.margin/100;
 const net=contribution-x.fee;
 return {missed,recovered,qualified,jobs,revenue,contribution,net,annual:net*12-x.setup,firstMonth:net-x.setup,payback:net>0?x.setup/net:null,breakEvenJobs:x.jobValue*x.margin>0?x.fee/(x.jobValue*x.margin/100):null,valuePerRecovered:recovered>0?contribution/recovered:null};
}
export function createDraft({domain,facts,selected,questions,assumptions}){
 if(!facts.name?.value?.trim()||facts.name.approved!==true)throw Error('Confirm the business name before exporting.');
 const approvedFacts=Object.fromEntries(factKeys.map(key=>[key,facts[key]?.approved?{value:String(facts[key].value||'').trim(),source:facts[key].source||null}:null]));
 const requested=configurations.filter(c=>selected.includes(c.id)).map(c=>c.id);
 const proposedQuestions=questions.filter(q=>q.approved).map(q=>({id:q.id,question:q.question}));
 return {version:1,status:'draft_not_activated',domain:domain||null,approvedFacts,requestedConfigurations:requested,approvedQuestions:proposedQuestions,businessCase:{assumptions,estimate:calculateCase(assumptions)},limitations:['No live agent configured','No calendar or messaging connected','Estimates are not guaranteed outcomes']};
}
