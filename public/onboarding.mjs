import {factKeys,configurations,suggestQuestions,inputs,calculateCase,createDraft} from './onboarding-model.mjs';
const $=id=>document.getElementById(id);
const labels={name:'Business name',services:'Services offered',coverage:'Areas covered',hours:'Opening hours'};
const facts=Object.fromEntries(factKeys.map(k=>[k,{value:'',source:null,approved:false}]));
const selected=new Set(configurations.filter(c=>c.recommended).map(c=>c.id));
let questions=[],domain='',scanRequest=0;
function el(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
function invalidate(){ $('approve').checked=false;updateSummary(); }
function renderFacts(){
 $('facts').replaceChildren(...factKeys.map(k=>{
 const f=facts[k],box=el('div',undefined,'fact-review'),label=el('label',labels[k]),input=el(k==='services'||k==='coverage'?'textarea':'input');input.value=f.value;input.maxLength=500;label.append(input);box.append(label);
 const evidence=el('p',f.source?'Suggested from your website.':'No website evidence yet. Enter if known.','note');
 if(f.source){try{const url=new URL(f.source);if(['http:','https:'].includes(url.protocol)){const a=el('a',' View source');a.href=url.href;a.target='_blank';a.rel='noopener noreferrer';evidence.append(a);}}catch{}}
 box.append(evidence);
 const checkLabel=el('label',undefined,'check'),check=el('input');check.type='checkbox';check.checked=f.approved;check.disabled=!f.value.trim();
 checkLabel.append(check,el('span','Confirm this fact'));box.append(checkLabel);
 input.addEventListener('input',()=>{f.value=input.value;f.approved=false;f.source=null;evidence.textContent='Edited by you. Review and confirm.';check.checked=false;check.disabled=!f.value.trim();if(k==='services'){questions=[];renderQuestions();}invalidate();});
 check.addEventListener('change',()=>{f.approved=check.checked;if(k==='services')refreshQuestions();invalidate();});
 return box;
 }));
}
function renderConfigs(){
 $('configs').replaceChildren(...configurations.map(c=>{
 const label=el('label',undefined,'choice'),input=el('input');input.type='checkbox';input.checked=selected.has(c.id);
 const txt=el('span');txt.append(el('strong',c.title),el('small',c.description+(c.recommended?' · Suggested':' · Integration required')));label.append(input,txt);
 input.addEventListener('change',()=>{input.checked?selected.add(c.id):selected.delete(c.id);invalidate();});return label;
 }));
}
function refreshQuestions(){questions=facts.services.approved?suggestQuestions(facts.services.value).map(q=>({...q,approved:false})):[];renderQuestions();invalidate();}
function renderQuestions(){
 $('questions').replaceChildren(...(questions.length?questions.map(q=>{
 const row=el('div',undefined,'question'),label=el('label','Question for '+q.id),input=el('textarea');input.value=q.question;input.maxLength=500;label.append(input);row.append(label);
 const ck=el('input');ck.type='checkbox';ck.checked=q.approved;const l=el('label',undefined,'check');l.append(ck,el('span','Approve this question'));row.append(l);
 input.addEventListener('input',()=>{q.question=input.value;q.approved=false;ck.checked=false;ck.disabled=!q.question.trim();invalidate();});
 ck.addEventListener('change',()=>{q.approved=ck.checked;invalidate();});return row;
 }):[el('p','No trade-specific suggestion yet. Confirm the services above, or use the general intake questions.','note')]));
}
$('suggest').addEventListener('click',refreshQuestions);
$('scan').addEventListener('submit',async e=>{
 e.preventDefault();const request=++scanRequest,b=e.currentTarget.querySelector('[type=submit]')||e.currentTarget.querySelector('button');b.disabled=true;$('scan-status').textContent='Reading your website…';
 try{
 const r=await fetch('/api/extract',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({url:e.currentTarget.elements.domain.value.trim()})});
 const data=await r.json();if(!r.ok)throw Error(data.error||'Website unavailable.');
 if(request!==scanRequest)return;
 domain=data.url;
 for(const key of factKeys){const f=data.fields?.[key]||{};facts[key]={value:String(f.value||'').slice(0,500),source:f.source||null,approved:false};}
 questions=[];renderFacts();renderQuestions();invalidate();
 const details=el('details');details.append(el('summary','See website evidence'));for(const p of data.pages||[]){details.append(el('p',p.url),el('p',p.excerpt));}$('evidence').replaceChildren(details);
 $('scan-status').textContent='Reviewed '+(data.pages||[]).length+' page(s). Confirm or correct the suggested facts. '+(data.warnings||[]).join(' ');
 $('review').scrollIntoView({behavior:'smooth'});
 }catch(err){if(request===scanRequest)$('scan-status').textContent=err.message+' You can enter facts manually.';}finally{b.disabled=false;}
});
$('manual').addEventListener('click',()=>{scanRequest++;domain='';$('scan-status').textContent='Manual setup. Enter your details below.';$('review').scrollIntoView({behavior:'smooth'});invalidate();});
const assumptions=()=>Object.fromEntries(inputs.map(([k])=>[k,$('assumptions').elements[k].value]));
const gbp=n=>new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP',maximumFractionDigits:0}).format(n);
const num=n=>new Intl.NumberFormat('en-GB',{maximumFractionDigits:1}).format(n);
function updateCase(){
 try{
 const c=calculateCase(assumptions());if(!c){$('results').textContent='Enter all assumptions to see the estimate.';return;}
 const big=el('strong',gbp(c.net),'big'+(c.net<0?' negative':'')),d=el('dl');
 for(const [label,value] of [['Missed calls',num(c.missed)],['Additional answered calls',num(c.recovered)],['Additional qualified enquiries',num(c.qualified)],['Additional jobs',num(c.jobs)],['Additional revenue',gbp(c.revenue)],['Contribution before service cost',gbp(c.contribution)],['Contribution per recovered call',c.valuePerRecovered===null?'Not applicable':gbp(c.valuePerRecovered)],['First year net after setup',gbp(c.annual)],['Break-even jobs/month',c.breakEvenJobs===null?'Not applicable':num(c.breakEvenJobs)],['Setup payback',c.payback===null?'Not reached':num(c.payback)+' months']]){
 const row=el('div');row.append(el('dt',label),el('dd',value));d.append(row);
 }
 $('results').replaceChildren(big,el('p','Net additional monthly contribution'),d);
 }catch(e){$('results').textContent=e.message;}
}
for(const [k,label,,min,max] of inputs){const l=el('label',label),i=el('input');i.type='number';i.name=k;i.min=min;i.max=max;i.step='any';i.placeholder='Enter amount';l.append(i);$('inputs').append(l);}
$('assumptions').addEventListener('input',()=>{updateCase();invalidate();});
$('example').addEventListener('click',()=>{for(const [key,value] of Object.entries({calls:100,missed:25,recovery:80,qualified:70,conversion:40,jobValue:300,margin:50,fee:149,setup:0}))$('assumptions').elements[key].value=value;updateCase();invalidate();});
function updateSummary(){
 const n=factKeys.filter(k=>facts[k].approved).length;$('summary').textContent=n+' of '+factKeys.length+' facts confirmed · '+selected.size+' requested configurations · '+questions.filter(q=>q.approved).length+' additional questions approved.';
 let valid=true;try{calculateCase(assumptions());}catch{valid=false;}
 $('export').disabled=!$('approve').checked||!facts.name.approved||!valid;
}
$('approve').addEventListener('change',updateSummary);
$('export').addEventListener('click',()=>{
 try{
 if(!$('approve').checked)throw Error('Review and approve your draft first.');
 const draft=createDraft({domain,facts,selected:[...selected],questions,assumptions:assumptions()});
 const url=URL.createObjectURL(new Blob([JSON.stringify(draft,null,2)],{type:'application/json'}));const a=el('a');a.href=url;a.download='traderelay-approved-draft.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 $('export-status').textContent='Draft downloaded. No agent, booking, payment or message has been activated.';
 }catch(e){$('export-status').textContent=e.message;}
});
renderFacts();renderConfigs();renderQuestions();updateCase();updateSummary();
