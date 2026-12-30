import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
function mockClient(response,voices=[],hash=''){
 const element=(value='')=>({value,hidden:false,textContent:'',children:[],handlers:{},maxLength:5000,style:{},scrollHeight:150,offsetHeight:102,clientHeight:100,
  addEventListener(name,handler){const previous=this.handlers[name];this.handlers[name]=previous?(...args)=>{previous(...args);return handler(...args);}:handler;},
  append(...children){this.children.push(...children);},
  replaceChildren(...children){this.children=children;},
  setAttribute(name,value){this[name]=value;}});
 const ids=[...html.matchAll(/id="([^"]+)"/g)].map(x=>x[1]);
 assert.equal(ids.length,new Set(ids).size);
 const fields=Object.fromEntries(ids.map(id=>[id,element()]));
 for(const id of ['guide-panel','guide-success','audio-fallback','signup-section','signup-complete'])if(fields[id])fields[id].hidden=true;
 Object.assign(fields.name,{value:'Example Plumbing'});Object.assign(fields.services,{value:'Plumbing repairs, leaking taps, blocked drains'});
 if(fields.country)fields.country.value='GB';fields.area.value='Your local area';fields.tone.value='straightforward';fields.scenario.value='missed';fields['job-value'].value='200';
 for(const match of html.matchAll(/<input[^>]*id="(setup-[^"]+)"[^>]*>/g))fields[match[1]].checked=/\bchecked\b/.test(match[0]);
 const buttons=[1,2,4,8].map(n=>({...element(),dataset:{count:String(n)}}));
 const textareas=[...html.matchAll(/<textarea[^>]*id="([^"]+)"/g)].map(m=>fields[m[1]]);const details=Array.from({length:4},()=>element());
 const document={documentElement:{lang:'en-GB'},getElementById:id=>fields[id],querySelectorAll:selector=>selector==='textarea'?textareas:selector==='details.knowledge-item'?details:buttons,createElement:()=>element(),createTextNode:text=>({textContent:text})};
 const requests=[],openings=[],utterances=[];let cancellations=0,recordedPlays=0,recordedPauses=0;
 if(fields['recorded-audio'])Object.assign(fields['recorded-audio'],{currentTime:0,play(){recordedPlays++;return Promise.resolve();},pause(){recordedPauses++;}});
 const speechSynthesis={getVoices:()=>voices,speak:u=>utterances.push(u),cancel:()=>{cancellations++;}};
 class SpeechSynthesisUtterance{constructor(text){this.text=text;}}
 const context=vm.createContext({document,Intl,URL,AbortController,setTimeout,clearTimeout,window:{open:(...args)=>openings.push(args),speechSynthesis,SpeechSynthesisUtterance,location:{hash}},fetch:async(url,opts)=>{requests.push({url,body:JSON.parse(opts.body)});return typeof response==='function'?response(url,opts):{ok:true,json:async()=>response};}});
 vm.runInContext(script,context);
 const set=(id,value)=>{fields[id].value=value;fields[id].handlers.input?.();fields[id].handlers.change?.();};
 const click=id=>fields[id].handlers.click();
 const check=(id,checked)=>{fields[id].checked=checked;fields[id].handlers.change?.();};
 const submit=id=>{let prevented=false;fields[id].handlers.submit({preventDefault(){prevented=true;}});return prevented;};
 return {fields,buttons,details,set,click,check,submit,requests,openings,utterances,get cancellations(){return cancellations;},get recordedPlays(){return recordedPlays;},get recordedPauses(){return recordedPauses;}};
}
test('scan loads editable knowledge and links, sample scenarios use data, reset clears findings',async()=>{
 const data={url:'https://foo.com/',fields:{name:{value:'Foo Plumbing'},services:{value:'Combi boiler servicing'},coverage:{value:'London'},hours:{value:''}},tone:{style:'warm',signals:['friendly','local']},pages:[{url:'https://foo.com/'}],knowledge:{
  faqs:[{question:'Do you service boilers?',answer:'By appointment.',source:'https://foo.com/faq'}],
  terminology:[{term:'combi boiler',source:'https://foo.com/services'}],
  pricing:[{text:'£80 excluding VAT and materials.',source:'https://foo.com/pricing'}],
  emergencies:[{text:'We do not offer out-of-hours emergency cover.',source:'https://foo.com/emergency'}]
 }};
 const c=mockClient(data);const {fields}=c;c.set('website','foo.com');await c.click('scan');
 assert.equal(fields.name.value,'Foo Plumbing');assert.equal(fields['knowledge-faqs'].value,'Do you service boilers? | By appointment.');
 assert.equal(fields['count-faqs'].textContent,'1 item');
 assert.equal(fields['evidence-pricing'].children[0].children[1].href,'https://foo.com/pricing');
 assert.equal(fields.tone.value,'warm');
 c.set('scenario','pricing');c.click('run');assert.match(fields.question.textContent,/£80 excluding VAT and materials/);assert.match(fields.question.textContent,/confirm/);
 c.set('scenario','faq');c.click('run');assert.equal(fields.request.textContent,'Do you service boilers?');assert.match(fields.question.textContent,/By appointment/);
 c.set('scenario','terminology');c.click('run');assert.match(fields.request.textContent,/combi boiler/);
 c.set('scenario','emergencies');c.click('run');assert.match(fields.question.textContent,/can’t promise attendance/);assert.match(fields['enquiry-service'].textContent,/do not offer out-of-hours/);
 c.set('knowledge-pricing','We quote after inspection.');assert.match(fields['status-pricing'].textContent,/Edited by you/);
 c.set('scenario','pricing');c.click('run');assert.match(fields.question.textContent,/quote after inspection/);
 c.click('example');assert.equal(fields['knowledge-pricing'].value,'');assert.equal(fields['evidence-pricing'].hidden,true);
 c.set('scenario','pricing');c.click('run');assert.match(fields.question.textContent,/don’t have a confirmed price/);
 c.set('scenario','emergencies');c.click('run');assert.match(fields.question.textContent,/don’t have confirmed emergency availability/);
 assert.equal(fields.monthly.textContent,'£200');c.buttons[1].handlers.click();assert.equal(fields.monthly.textContent,'£400');
});
test('unsupported evidence URLs are not rendered as links; blank knowledge remains unknown',async()=>{
 const c=mockClient({url:'https://foo.com/',fields:{},tone:{style:'straightforward',signals:[]},pages:[],knowledge:{faqs:[{question:'A question?',answer:'An answer.',source:'javascript:alert(1)'}]}});
 c.set('website','foo.com');await c.click('scan');
 assert.equal(c.fields['evidence-faqs'].children.length,0);
 assert.equal(c.fields['knowledge-pricing'].value,'');
 assert.match(c.fields['status-pricing'].textContent,/Not found/);
});
test('website-only intake rejects business names and accepts bare domains and full website addresses',async()=>{
 const c=mockClient({url:'https://foo.co.uk/',fields:{name:{value:'Example Plumbing'}},pages:[]});
 for(const value of ['','Pimlico','Pimlico Plumbers','J Smith & Sons Ltd.','ftp://foo.co.uk']){
  c.set('website',value);await c.click('scan');assert.equal(c.requests.length,0);
  assert.match(c.fields['scan-status'].textContent,/Enter your website address/);
 }
 for(const value of ['foo.co.uk','https://www.foo.co.uk/services']){
  c.set('website',value);await c.click('scan');
  assert.deepEqual(c.requests.at(-1),{url:'/api/scan',body:{url:value}});
 }
 assert.equal(c.openings.length,0);
 assert.doesNotMatch(html,/api\/search|Website or business name|business-results/);
});
test('editing the website during a scan discards stale results',async()=>{
 let resolve;
 const c=mockClient(()=>new Promise(r=>{resolve=r}));c.set('website','old.co.uk');
 const pending=c.click('scan');c.set('website','new.co.uk');
 resolve({ok:true,json:async()=>({url:'https://old.co.uk/',fields:{name:{value:'Old business'}},pages:[]})});await pending;
 assert.equal(c.fields.name.value,'Example Plumbing');assert.equal(c.fields.scan.disabled,false);
 assert.equal(c.fields.website.value,'new.co.uk');
});
test('a chosen website is crawled directly; technical errors are not shown to the customer',async()=>{
 const c=mockClient(()=>({ok:false,status:400,json:async()=>({error:'Use a public website domain without a login or custom port.'})}));
 c.set('website','https://www.foo.com:8443');await c.click('scan');
 assert.equal(c.requests.length,1);
 assert.equal(c.requests[0].body.url,'https://www.foo.com:8443');
 assert.equal(c.openings.length,0);
 assert.match(c.fields['scan-status'].textContent,/Check the website address/);
 assert.doesNotMatch(c.fields['scan-status'].textContent,/port|login/i);
 c.set('website','foo.co.uk/services');await c.click('scan');
 assert.equal(c.requests.length,2);
});

test('useful vocabulary includes definitions and synonyms; simulated conversation understands the term',async()=>{
 const base={url:'https://foo.com/',fields:{},pages:[],knowledge:{terminology:[
  {term:'stop tap',aliases:['stopcock'],meaning:'Valve controlling the water supply.',example:'I can’t turn my stopcock.',question:'Is it the main stop tap or a valve on a fitting?',source:'https://foo.com/services',kind:'website',evidence:'Stopcock repairs'},
  {term:'toilet cistern',aliases:['flush valve'],meaning:'Toilet tank and mechanism.',source:null,kind:'suggested'}
 ]}};
 const c=mockClient(base);c.set('website','foo.com');await c.click('scan');
 assert.match(c.fields['knowledge-terminology'].value,/stop tap \(stopcock\).*water supply/);
 assert.match(c.fields['status-terminology'].textContent,/1 from your website; 1 general trade suggestion/);
 assert.equal(c.fields['evidence-terminology'].children.length,1);
 c.set('scenario','terminology');c.click('run');
 assert.equal(c.fields.request.textContent,'I can’t turn my stopcock.');
 assert.match(c.fields.question.textContent,/main stop tap/);
 assert.match(c.fields['enquiry-service'].textContent,/stop tap/);
 c.set('knowledge-terminology','Ball valve — water flow control');c.click('run');
 assert.match(c.fields.request.textContent,/Ball valve/);
 assert.doesNotMatch(c.fields.request.textContent,/water flow control|stopcock/);
});

test('answer boxes resize on input, scan and when expanding a knowledge section',async()=>{
 const c=mockClient({url:'https://foo.com/',fields:{},pages:[],knowledge:{faqs:[{question:'A question?',answer:'A long answer.',source:'https://foo.com/faq'}]}});
 const f=c.fields['knowledge-faqs'];f.scrollHeight=450;
 c.set('knowledge-faqs','A long answer.');
 assert.equal(f.style.height,'452px');
 f.scrollHeight=650;c.set('website','foo.com');await c.click('scan');
 assert.equal(f.style.height,'652px');
 f.scrollHeight=900;c.details[0].handlers.toggle();
 assert.equal(f.style.height,'902px');
 assert.match(html,/grid-template-columns:minmax\(0,1fr\)/);
 assert.match(html,/overflow-x:clip/);
});

test('business knowledge questions are before the business case on all screen sizes',()=>{
 assert(html.indexOf('id="business-title"')!==-1 || html.includes('aria-labelledby="business-title"'));
 assert(html.indexOf('aria-labelledby="business-title"')<html.indexOf('aria-labelledby="knowledge-title"'));
 assert(html.indexOf('aria-labelledby="knowledge-title"')<html.indexOf('aria-labelledby="case-title"'));
});

test('US onboarding uses dollars, American sample language and ZIP code with no mandatory region questions',()=>{
 const c=mockClient({});c.set('country','US');assert.equal(c.fields.monthly.textContent,'$250');
 assert.equal(c.fields.timezone,undefined);assert.doesNotMatch(html,/<select id="country"/);c.set('services','Plumbing repairs, leaking faucets');c.click('run');
 assert.match(c.fields.request.textContent,/faucet/);assert.match(c.fields.question.textContent,/ZIP code/);
 c.set('job-value','450');c.buttons[1].handlers.click();assert.equal(c.fields.monthly.textContent,'$900');assert.equal(c.fields.annual.textContent,'$10,800 over a year');
 c.set('country','GB');assert.equal(c.fields.monthly.textContent,'£400');
 c.set('country','US');assert.equal(c.fields.monthly.textContent,'$900');assert.match(c.fields['country-summary'].textContent,/US/);
});
test('scan suggests US only with country evidence; user country selection takes precedence',async()=>{
 const data={url:'https://foo.com/',fields:{name:{value:'Foo Plumbing'},services:{value:'Water heater repairs'},coverage:{value:'Long Island, NY'}},country:{code:'US',source:'https://foo.com/',method:'Business address'},pages:[]};
 const c=mockClient(data);c.set('website','foo.com');await c.click('scan');
 assert.equal(c.fields.country.value,'US');assert.equal(c.fields.name.value,'Foo Plumbing');assert.equal(c.fields.area.value,'Long Island, NY');assert.match(c.fields.monthly.textContent,/^\$/);
 c.set('country','GB');assert.equal(c.fields.services.value,'Water heater repairs');assert.equal(c.fields.area.value,'Long Island, NY');
 await c.click('scan');assert.equal(c.fields.country.value,'GB');assert.equal(c.requests.at(-1).body.country,'GB');
});

test('sample audio uses a local American voice only after play is clicked, and stops when context changes',()=>{
 const c=mockClient({},[{lang:'en-GB',localService:true,name:'British'},{lang:'en-US',localService:false,name:'Remote'},{lang:'en-US',localService:true,name:'American'}]);
 c.set('country','US');c.click('run');assert.equal(c.utterances.length,0);assert.match(c.fields['callback-format'].textContent,/\+1/);
 c.click('play-audio');assert.equal(c.utterances.length,5);assert(c.utterances.every(u=>u.lang==='en-US'&&u.voice.name==='American'));
 const previous=c.cancellations;c.set('caller-language','es');assert(c.cancellations>previous);assert.equal(c.fields.conversation.hidden,true);
});
test('Spanish script handles all scenarios without inventing translated website policies; Spanish audio uses a local voice',()=>{
 const c=mockClient({},[{lang:'es-MX',localService:true,name:'Spanish'}]);
 c.set('country','US');c.set('caller-language','es');c.set('name','Foo Plumbing');c.set('knowledge-pricing','We charge $50.');c.set('scenario','pricing');c.click('run');
 assert.match(c.fields.greeting.textContent,/Foo Plumbing/);assert.match(c.fields.question.textContent,/código postal/);assert.doesNotMatch(c.fields.question.textContent,/\$50/);
 c.click('play-audio');assert.equal(c.utterances.length,5);assert(c.utterances.every(u=>u.lang==='es-MX'));
 for(const scenario of ['missed','faq','terminology','emergencies']){c.set('scenario',scenario);c.click('run');assert.match(c.fields.question.textContent,/código postal/);}
});
test('no matching device voice means text stays readable and no speech goes to a remote voice',()=>{
 const c=mockClient({},[{lang:'en-US',localService:false,name:'Remote'}]);c.set('country','US');c.click('run');c.click('play-audio');
 assert.equal(c.utterances.length,0);assert.match(c.fields['audio-status'].textContent,/device voice/);assert.equal(c.fields.conversation.hidden,false);assert.equal(c.fields['audio-fallback'].hidden,false);assert.equal(c.recordedPlays,1);
});

test('website access denial gives a clear manual fallback; country override uses two buttons, not picklists',async()=>{
 const c=mockClient(()=>({ok:false,status:400,json:async()=>({error:'The website could not be read (HTTP 403).'})}));
 c.set('website','https://www.varsityhomeservice.com/plumbing/?utm_source=chatgpt.com');await c.click('scan');
 assert.match(c.fields['scan-status'].textContent,/blocks automated scanning/);
 assert.match(c.fields['scan-status'].textContent,/enter your details below/);
 assert.equal(c.requests.length,1);assert.match(c.fields['country-summary'].textContent,/UK/);
 c.click('choose-us');assert.equal(c.fields.country.value,'US');assert.match(c.fields['country-summary'].textContent,/US/);assert.equal(c.fields.monthly.textContent,'$250');
 c.click('choose-gb');assert.equal(c.fields.country.value,'GB');assert.equal(c.fields.monthly.textContent,'£200');
 assert(html.indexOf('id="website"')<html.indexOf('id="country-settings"'));
});

test('a prepared example can safely open with business facts without performing a website scan',()=>{
 const payload={name:'Example US Plumbing',services:'Leaking faucet repair and water heaters',area:'Long Island, New York',country:'US',website:'https://foo.com/plumbing/'};
 const c=mockClient({},[],'#demo='+encodeURIComponent(JSON.stringify(payload)));
 assert.equal(c.fields.name.value,payload.name);assert.equal(c.fields.services.value,payload.services);assert.equal(c.fields.area.value,payload.area);
 assert.equal(c.fields.country.value,'US');assert.equal(c.fields.website.value,payload.website);assert.equal(c.requests.length,0);
 assert.match(c.fields['scan-status'].textContent,/Prepared example/);assert.match(c.fields['scan-status'].textContent,/not an automated scan/);
 const bad=mockClient({},[],'#demo='+encodeURIComponent(JSON.stringify({...payload,website:'javascript:alert(1)'})));
 assert.equal(bad.fields.name.value,'Example Plumbing');assert.equal(bad.requests.length,0);
});


test('a refused website reveals a guided setup and the completed answers personalise the demo',async()=>{
 const c=mockClient(()=>({ok:false,status:400,json:async()=>({error:'The website could not be read (HTTP 403).'})}));
 c.set('website','https://www.varsityhomeservice.com/plumbing/');await c.click('scan');
 assert.equal(c.fields['guide-panel'].hidden,false);
 assert.equal(c.fields['guide-answer'].value,'');assert.match(c.fields['guide-question'].textContent,/business name/i);
 c.click('guide-next');assert.match(c.fields['guide-error'].textContent,/answer/i);
 c.set('guide-answer','New Plumbing Co');c.click('guide-next');c.set('guide-answer','Water heater repairs');c.click('guide-next');c.set('guide-answer','Austin, Texas');c.click('guide-next');
 c.set('guide-answer','Only during business hours');c.click('guide-next');c.set('guide-answer','We give an estimate first');c.click('guide-next');c.set('guide-answer','Send the team a callback request');c.click('guide-next');
 assert.equal(c.fields['guide-panel'].hidden,true);assert.equal(c.fields.name.value,'New Plumbing Co');assert.equal(c.fields.services.value,'Water heater repairs');assert.equal(c.fields.area.value,'Austin, Texas');assert.equal(c.fields.country.value,'US');assert.match(c.fields.monthly.textContent,/^\$/);
 assert.equal(c.fields['knowledge-pricing'].value,'We give an estimate first');assert.equal(c.fields['knowledge-emergencies'].value,'Only during business hours');assert.equal(c.fields['call-handling'].value,'Send the team a callback request');
 c.set('scenario','pricing');c.click('run');assert.match(c.fields.greeting.textContent,/New Plumbing Co/);assert.match(c.fields.question.textContent,/estimate first/);assert.match(c.fields['enquiry-next'].textContent,/callback request/);assert.equal(c.requests.length,1);
});
test('without a website, the guide preserves known details, supports back and skips unknown policies',()=>{
 const c=mockClient({});c.set('name','My Heating Company');c.set('services','Boiler servicing');c.set('area','Chester');
 c.click('guide-start');assert.match(c.fields['guide-question'].textContent,/emergenc/i);c.click('guide-back');assert.equal(c.fields['guide-answer'].value,'Chester');
 c.click('guide-next');c.click('guide-skip');c.click('guide-skip');c.click('guide-skip');
 assert.equal(c.fields.name.value,'My Heating Company');assert.equal(c.fields['knowledge-pricing'].value,'');assert.equal(c.fields['knowledge-emergencies'].value,'');assert.equal(c.fields['call-handling'].value,'');assert.equal(c.requests.length,0);
 c.set('scenario','emergencies');c.click('run');assert.match(c.fields.question.textContent,/don’t have confirmed emergency availability/);
});
test('pasted brochure text fills clearly labelled answers, leaves unknown policies blank and stays local',()=>{
 const c=mockClient({});c.click('guide-start');c.set('guide-document','Business name: ABC Plumbing\nServices: Faucet repair, drain cleaning\nService area: Long Island, New York\nPricing: Estimates on request');c.click('guide-import');
 assert.match(c.fields['guide-document-status'].textContent,/4/);assert.match(c.fields['guide-question'].textContent,/emergenc/i);
 c.click('guide-skip');assert.match(c.fields['guide-question'].textContent,/when someone calls/i);c.click('guide-skip');
 assert.equal(c.fields.name.value,'ABC Plumbing');assert.equal(c.fields.services.value,'Faucet repair, drain cleaning');assert.equal(c.fields['knowledge-pricing'].value,'Estimates on request');assert.equal(c.fields['knowledge-emergencies'].value,'');assert.equal(c.fields.country.value,'US');assert.equal(c.requests.length,0);
});
test('a scan with incomplete details offers the guide and does not invent missing fields',async()=>{
 const c=mockClient({url:'https://foo.com/',fields:{name:{value:'Foo Plumbing'},services:{value:''},coverage:{value:''}},pages:[{url:'https://foo.com/'}]});
 c.set('website','foo.com');await c.click('scan');assert.equal(c.fields['guide-panel'].hidden,false);assert.match(c.fields['guide-question'].textContent,/work do you do/i);
 assert.equal(c.fields['guide-answer'].value,'');
});

test('text file import fills a question, rejects unsupported files and never sends the document',async()=>{
 const c=mockClient({});c.click('guide-start');
 c.fields['guide-file'].files=[{name:'price-list.pdf',size:100,text:async()=>{throw Error('should not read');}}];
 await c.fields['guide-file'].handlers.change();assert.match(c.fields['guide-document-status'].textContent,/PDF or Word/);
 c.fields['guide-file'].files=[{name:'business.csv',size:100,text:async()=> 'Business name,ACME Heating\nServices,Boiler repairs\nService area,Chester\nconstructor: invalid inherited label'}];
 await c.fields['guide-file'].handlers.change();assert.match(c.fields['guide-document-status'].textContent,/Text loaded on your device/);
 c.click('guide-import');assert.match(c.fields['guide-document-status'].textContent,/3 clearly labelled/);
 c.click('guide-skip');c.click('guide-skip');c.click('guide-skip');
 assert.equal(c.fields.name.value,'ACME Heating');assert.equal(c.fields['guide-document'].value,'');assert.equal(c.requests.length,0);
});

test('a local English voice is used when the exact selected accent is unavailable',()=>{
 const c=mockClient({},[{lang:'en-GB',localService:true,name:'British'},{lang:'en-US',localService:false,name:'Remote'}]);
 c.set('country','US');c.click('run');c.click('play-audio');assert.equal(c.utterances.length,5);
 assert(c.utterances.every(u=>u.voice.name==='British'));assert.equal(c.recordedPlays,0);assert.match(c.fields['audio-status'].textContent,/different English accent/);c.click('stop-audio');
});
test('an empty device voice list uses the standard recorded greeting instead of a silent button',()=>{
 const c=mockClient({});c.click('run');c.click('play-audio');assert.equal(c.utterances.length,0);assert.equal(c.recordedPlays,1);assert.equal(c.fields['audio-fallback'].hidden,false);
 assert.match(html,/media-src 'self'/);assert.match(html,/<audio[^>]+src="\/sample-receptionist.mp3"/);
 c.set('name','Another business');assert.equal(c.fields['audio-fallback'].hidden,true);assert(c.recordedPauses>0);
});
test('speech errors expose the recording and no second attempt sends user details to an unknown voice',()=>{
 const c=mockClient({},[{lang:'en-GB',localService:true,name:'British'}]);c.click('run');c.click('play-audio');c.utterances[0].onerror();
 assert.equal(c.fields['audio-fallback'].hidden,false);assert.equal(c.recordedPlays,0);assert.equal(c.fields['play-audio'].disabled,false);
});
test('website address placeholder has no country-specific domain',()=>{
 const c=mockClient({});assert.match(html,/id="website"[^>]*placeholder="Enter your website address"/);
 c.set('country','US');assert.equal(c.fields.website.placeholder,'Enter your website address');c.set('country','GB');assert.equal(c.fields.website.placeholder,'Enter your website address');
 c.set('website','');c.click('scan');assert.doesNotMatch(c.fields['scan-status'].textContent,/co\.uk|\.com/);
});

test('service choices carry into sign-up and optional services remain opt-in',()=>{
 const c=mockClient({});
 assert(c.fields['setup-missed']?.checked,'Expected a recommended missed-call option');
 assert.equal(c.fields['setup-calendar'].checked,false);assert.equal(c.fields['signup-section'].hidden,true);
 c.set('name','Test Heating');c.check('setup-calendar',true);c.check('setup-after-hours',false);c.click('continue-signup');
 assert.equal(c.fields['signup-section'].hidden,false);assert.equal(c.fields['signup-business'].textContent,'Test Heating');
 const selected=c.fields['signup-choices'].children.map(x=>x.textContent);
 assert(selected.includes('Answer missed calls'));assert(selected.includes('Book appointments'));assert(!selected.includes('Answer outside opening hours'));assert(!selected.includes('Send notifications'));
 assert.equal(c.requests.length,0);
});
test('selecting no services prevents continuing to sign-up',()=>{
 const c=mockClient({});
 assert(c.fields['setup-missed'],'The service selection must exist');
 for(const id of ['setup-missed','setup-after-hours','setup-enquiry','setup-questions','setup-calendar','setup-notifications','setup-follow-up'])c.check(id,false);
 c.click('continue-signup');assert.equal(c.fields['signup-section'].hidden,true);assert.match(c.fields['setup-error'].textContent,/choose at least one/i);
});
test('sign-up validates name and email, completes only a local preview and does not call a server',()=>{
 const c=mockClient({});
 assert(c.fields['continue-signup'],'The sign-up journey must exist');
 c.click('continue-signup');assert(c.submit('signup-form'));assert.match(c.fields['signup-error'].textContent,/name/i);
 c.set('signup-name','Taylor Example');c.set('signup-email','not-an-email');c.submit('signup-form');assert.match(c.fields['signup-error'].textContent,/email/i);
 assert.equal(c.fields['signup-complete'].hidden,true);
 c.set('signup-email','taylor@example.com');c.submit('signup-form');
 assert.equal(c.fields['signup-complete'].hidden,false);assert.equal(c.fields['signup-form'].hidden,true);
 assert.equal(c.requests.length,0);assert.equal(c.fields['signup-name'].value,'');assert.equal(c.fields['signup-email'].value,'');
});
test('changing chosen services invalidates a completed sign-up preview and shows the revised choices',()=>{
 const c=mockClient({});
 assert(c.fields['continue-signup'],'The sign-up journey must exist');
 c.click('continue-signup');c.set('signup-name','Taylor');c.set('signup-email','taylor@example.com');c.submit('signup-form');
 c.check('setup-calendar',true);assert.equal(c.fields['signup-complete'].hidden,true);assert.equal(c.fields['signup-form'].hidden,false);
 assert(c.fields['signup-choices'].children.some(x=>x.textContent==='Book appointments'));
 c.click('example');assert.equal(c.fields['signup-section'].hidden,true);assert.equal(c.fields['setup-calendar'].checked,false);assert.equal(c.fields['setup-missed'].checked,true);
});
