import test from 'node:test';
import assert from 'node:assert/strict';
import {safeUrl,publicIPv4,pinnedAddress,makeLookup,scanWebsite,robotsAllows} from '../lib/crawler.mjs';
import {admit,release} from '../api/scan.mjs';

test('only public IPv4, rejects loopback, private, link-local, carrier NAT, doc and reserved ranges',()=>{
 for(const ip of ['127.0.0.1','10.1.1.1','172.16.0.1','192.168.1.2','169.254.169.254','100.64.0.1','192.0.2.1','198.18.0.1','198.51.100.5','203.0.113.1','224.0.0.1','::1','::ffff:127.0.0.1'])assert.equal(publicIPv4(ip),false,ip);
 assert.equal(publicIPv4('93.184.216.34'),true);
});
test('rejects unsafe URLs and strips queries/fragments',()=>{
 for(const u of ['localhost','http://127.1','http://[::1]','http://2130706433','http://0x7f000001','http://user:pass@foo.com','https://foo.com:8443','file:///etc/passwd','http://example.local','https://foo.com.'])assert.throws(()=>safeUrl(u),u);
 assert.equal(safeUrl('foo.com/contact?secret=abc#b').href,'https://foo.com/contact');
});
test('rejects DNS results containing any private address, pins to exact resolved public IP',async()=>{
 await assert.rejects(pinnedAddress('foo.com',async()=>['93.184.216.34','10.0.0.2']),/public/);
 const ip=await pinnedAddress('foo.com',async()=>['93.184.216.34']);
 const lookup=makeLookup('foo.com',ip);
 lookup('foo.com',{all:true},(err,result)=>{assert.ifError(err);assert.deepEqual(result,[{address:ip,family:4}]);});
 lookup('other.com',{},err=>assert(err));
});
test('crawler reads up to five pages; returns provenance and no raw HTML',async()=>{
 const visited=[];
 const request=async(u,ip,{kind})=>{assert.equal(ip,'93.184.216.34');visited.push(u.pathname);if(kind==='robots')return{status:404};
 if(u.pathname==='/')return{status:200,body:'<title>Example Plumbing</title><p>We provide plumbing repairs.</p><a href="/services">Services</a><a href="/about">About</a><a href="/contact">Contact</a>'};
 if(u.pathname==='/services')return{status:200,body:'<p>We cover London and Kent.</p>'};
 return{status:200,body:'<p>Opening hours Monday to Friday 8am to 5pm.</p>'};};
 const out=await scanWebsite('foo.com',{resolve:async()=>['93.184.216.34'],request});
 assert.equal(out.pages.length,4);assert.equal(out.fields.name.value,'Example Plumbing');assert.match(out.fields.coverage.value,/London/);
 assert.deepEqual(visited,['/robots.txt','/','/services','/about','/contact']);
 assert(!JSON.stringify(out).includes('<p>'));
});
test('blocks redirects to another site before any connection',async()=>{
 const seen=[];
 await assert.rejects(scanWebsite('foo.com',{resolve:async()=>['93.184.216.34'],request:async(u)=>{seen.push(u.href);return u.pathname==='/robots.txt'?{status:404}:{status:302,location:'http://127.0.0.1/'};}}));
 assert.equal(seen.length,2);
});
test('blocks private DNS rebinding on second connection',async()=>{
 let dns=0,requests=0;
 await assert.rejects(scanWebsite('foo.com',{resolve:async()=>++dns===1?['93.184.216.34']:['169.254.169.254'],request:async()=>{requests++;return{status:404}}}),/public/);
 assert.equal(requests,1);
});
test('robots disallow enforced before page retrieval',async()=>{
 assert(!robotsAllows('User-agent: *\nDisallow: /private\nAllow: /private/open','/private/a'));
 assert(robotsAllows('User-agent: *\nDisallow: /private\nAllow: /private/open','/private/open'));
 let count=0;
 await assert.rejects(scanWebsite('foo.com',{resolve:async()=>['93.184.216.34'],request:async()=>{count++;return{status:200,body:'User-agent: *\nDisallow: /'}}}),/excludes/);
 assert.equal(count,1);
});
test('per-instance rate and concurrency cap',()=>{
 assert(admit('a'));assert(admit('b'));assert.equal(admit('c'),false);release();release();
 for(let i=0;i<4;i++){assert(admit('a'));release();}
 assert.equal(admit('a'),false);
});
test('tone suggestion uses website signals and defaults when insufficient evidence',async()=>{
 const {suggestTone}=await import('../lib/crawler.mjs');
 assert.equal(suggestTone([{url:'https://foo.com/',excerpt:'We are a friendly, local family-run business.'}]).style,'warm');
 assert.equal(suggestTone([{url:'https://foo.com/',excerpt:'Fully qualified, certified professional electricians.'}]).style,'professional');
 assert.equal(suggestTone([{url:'https://foo.com/',excerpt:'Contact us at any time.'}]).source,null);
});
test('filters cookie notices, trims SEO titles and favours actual service labels and overview pages',async()=>{
 const {extractPage}=await import('../lib/extract.mjs');
 const r=extractPage('<title>Example Plumbing | Plumbing and Heating Services in London</title><p>Our advertising suppliers personalise the advertising you see on our services.</p><p>We are friendly, local and family-run, with years of experience.</p><a href="/services/plumbing/emergency/">Emergency plumbing</a><a href="/services/">All services</a><a href="/contact/">Contact us</a><p>We cover Greater London and Kent.</p>','https://foo.com/');
 assert.equal(r.fields.name.value,'Example Plumbing');
 assert.match(r.fields.services.value,/Plumbing and Heating Services/);
 assert.match(r.fields.services.value,/Emergency plumbing/);
 assert(!r.fields.services.value.includes('advertising'));
 assert.equal(r.links[0],'https://foo.com/services/');
 assert(!r.excerpt.includes('advertising'));
});
test('structured and visible FAQs, terminology, qualified pricing and emergency policy retain source',async()=>{
 const {extractPage}=await import('../lib/extract.mjs');
 const url='https://foo.com/faq';
 const html='<meta property="og:site_name" content="Example Plumbing - Professional repairs"><script type="application/ld+json">'+JSON.stringify({"@type":"FAQPage",mainEntity:[{"@type":"Question",name:"Do you service combi boilers?",acceptedAnswer:{"@type":"Answer",text:"We service combi boilers subject to engineer availability."}}]})+'</script>'+
 '<details><summary>Do you charge for call-outs?</summary><p>There is no call-out charge except at weekends.</p></details>'+
 '<h3>Can you attend emergencies?</h3><p>We do not offer emergency call-outs outside our published opening hours.</p>'+
 '<p>Our hourly rate is £80 excluding VAT and materials.</p><p>Our team can replace a stopcock or a thermostatic radiator valve.</p><p>Our advertising suppliers use cookies and fees for marketing.</p>';
 const r=extractPage(html,url);
 assert.equal(r.fields.name.value,'Example Plumbing');
 assert(r.knowledge.faqs.some(f=>f.question==='Do you service combi boilers?'&&f.answer.includes('subject to')));
 assert(r.knowledge.faqs.some(f=>f.question==='Do you charge for call-outs?'&&f.answer.includes('except at weekends')));
 assert(r.knowledge.terminology.some(x=>x.term==='combi boiler'||x.term==='stopcock'));
 assert(r.knowledge.pricing.some(x=>x.text.includes('£80 excluding VAT and materials')));
 assert(r.knowledge.pricing.some(x=>x.text.includes('no call-out charge except at weekends')));
 assert(r.knowledge.emergencies.some(x=>x.text.includes('do not offer emergency')));
 assert(Object.values(r.knowledge).flat().every(x=>x.source===url));
 assert(!JSON.stringify(r.knowledge).includes('advertising suppliers'));
});
test('no invented answers, prices, or attendance policy from empty copy and navigation headings',async()=>{
 const {extractPage}=await import('../lib/extract.mjs');
 const r=extractPage('<title>Example business</title><h2>Emergency plumbing</h2><a href="/prices">Pricing</a><h3>What are your rates?</h3>','https://foo.com/');
 assert.equal(r.knowledge.faqs.length,0);
 assert.equal(r.knowledge.pricing.length,0);
 assert.equal(r.knowledge.emergencies.length,0);
});
test('prioritises distinct knowledge pages, respects five-page cap, dedupes and follows same-site sources',async()=>{
 const visited=[];
 const request=async(u,ip,{kind})=>{
  visited.push(u.href);
  if(kind==='robots')return {status:404};
  if(u.pathname==='/')return {status:200,body:'<title>Example Plumbing</title><a href="/about">About</a><a href="/services">Services</a><a href="/faq">FAQ</a><a href="/pricing">Our prices</a><a href="/emergency">Emergency</a><a href="https://other.com/faq">External FAQ</a>'};
  if(u.pathname==='/faq')return{status:200,body:'<details><summary>Do you service boilers?</summary><p>We service combi boilers by appointment.</p></details>'};
  if(u.pathname==='/pricing')return{status:200,body:'<p>Our hourly rate is £80 excluding VAT.</p>'};
  if(u.pathname==='/emergency')return{status:200,body:'<p>We offer emergency call-out services 24 hours a day.</p>'};
  return{status:200,body:'<p>We service combi boilers by appointment.</p>'};
 };
 const r=await scanWebsite('foo.com',{resolve:async()=>['93.184.216.34'],request});
 assert.equal(r.pages.length,5);
 assert.deepEqual(visited.map(v=>new URL(v).pathname),['/robots.txt','/','/faq','/pricing','/emergency','/services']);
 assert(visited.every(v=>new URL(v).hostname==='foo.com'));
 assert.equal(r.knowledge.faqs[0].source,'https://foo.com/faq');
 assert.equal(r.knowledge.pricing[0].source,'https://foo.com/pricing');
 assert.equal(r.knowledge.emergencies[0].source,'https://foo.com/emergency');
 assert.equal(r.knowledge.terminology.filter(x=>/^combi boilers?$/i.test(x.term)).length,1);
});
test('bounded attempts and max response knowledge counts',async()=>{
 const {mergeKnowledge}=await import('../lib/knowledge.mjs');
 const source='https://foo.com/';
 const pages=[{knowledge:{faqs:Array.from({length:30},(_,i)=>({question:'Question '+i,answer:'Answer '+i,source})),terminology:Array.from({length:30},(_,i)=>({term:'Term '+i,source})),pricing:Array.from({length:20},(_,i)=>({text:'Pricing '+i,source})),emergencies:Array.from({length:20},(_,i)=>({text:'Policy '+i,source}))}}];
 const merged=mergeKnowledge(pages);
 assert.deepEqual(Object.values(merged).map(x=>x.length),[8,12,6,6]);
});

test('trade vocabulary joins aliases, explains terms and supplies natural enquiry examples',async()=>{
 const {extractPage}=await import('../lib/extract.mjs');
 const {mergeKnowledge}=await import('../lib/knowledge.mjs');
 const source='https://foo.com/services';
 const page=extractPage('<h2>Stopcock</h2><p>We replace stop taps and repair combi boilers.</p><p>We inspect fuse boards and consumer units.</p><p>Cookie policy mentions CCTV drain surveys.</p>',source);
 const terms=page.knowledge.terminology;
 const stop=terms.find(x=>x.term==='stop tap');
 assert(stop.aliases.includes('stopcock'));assert.match(stop.meaning,/water supply/);
 assert.match(stop.example,/stopcock/);assert.match(stop.question,/main stop tap/);
 assert.equal(stop.source,source);assert.equal(stop.kind,'website');assert.match(stop.evidence,/stopcock|stop tap/i);
 assert.equal(terms.filter(x=>x.term==='consumer unit').length,1);
 assert(!terms.some(x=>x.term==='CCTV drain survey'));
 const onlyHeating=mergeKnowledge([{knowledge:{terminology:[]}}],'Heating and boiler servicing').terminology;
 assert(onlyHeating.length>0);assert(onlyHeating.every(x=>x.kind==='suggested'&&x.source===null));
 assert(!onlyHeating.some(x=>x.term==='EICR'||x.term==='stop tap'));
 assert.deepEqual(mergeKnowledge([],'Accountancy services').terminology,[]);
});

test('retries a transient access-rules server error, without bypassing an explicit refusal or rate limit',async()=>{
 let checks=0,pages=0;
 const result=await scanWebsite('foo.com',{resolve:async()=>['93.184.216.34'],request:async(_u,_ip,{kind})=>{
  if(kind==='robots')return ++checks===1?{status:503}:{status:200,body:'User-agent: *\nDisallow: /private/'};
  pages++;return {status:200,body:'<title>Example Plumbing</title><p>We cover London and Kent.</p>'};
 }});
 assert.equal(checks,2);assert.equal(pages,1);assert.equal(result.pages.length,1);
 for(const status of [403,429]){
  let seen=0;
  await assert.rejects(scanWebsite('foo.com',{resolve:async()=>['93.184.216.34'],request:async(_u,_ip,{kind})=>{assert.equal(kind,'robots');seen++;return{status};}}),new RegExp('HTTP '+status));
  assert.equal(seen,1);
 }
});
test('service-area landing pages use the business name rather than location headline and capture useful services and coverage',async()=>{
 const {extractPage}=await import('../lib/extract.mjs');
 const page=extractPage('<title>Gas Engineer in Anytown | Example Gas Engineer</title><p>Our team provides heating services in Anytown and the surrounding areas.</p><ul><li><a href="/boiler-installation/">Boiler installation</a></li><li>Radiator fitting</li><li><a href="/power-flushing/">Power flushing</a></li></ul><h2>Areas We Serve</h2>','https://examplegasengineer.co.uk/gas-engineer-in-anytown/');
 assert.equal(page.fields.name.value,'Example Gas Engineer');
 assert.match(page.fields.services.value,/Boiler installation/);assert.match(page.fields.services.value,/Radiator fitting/);assert.match(page.fields.services.value,/Power flushing/);
 assert(!page.fields.services.value.includes('Example Gas Engineer'));
 assert.equal(page.fields.coverage.value,'Anytown and the surrounding areas');
 assert.equal(extractPage('<title>Example</title><h2>Areas We Serve</h2>','https://foo.co.uk/').fields.coverage.value,'');
});

test('large trade websites up to two megabytes remain readable while robots stays capped',async()=>{
 const html='<title>Example Plumbing</title><script>'+ 'x'.repeat(1_300_000)+'</script><p>We provide plumbing repairs.</p>';
 const out=await scanWebsite('exampleplumbing.co.uk',{resolve:async()=>['93.184.216.34'],request:async(_u,_ip,{kind,maxBytes})=>{
  if(kind==='robots'){assert.equal(maxBytes,64_000);return{status:404};}
  if(Buffer.byteLength(html)>maxBytes)throw Error('This page is too large to read.');
  return{status:200,body:html};
 }});
 assert.equal(out.fields.name.value,'Example Plumbing');
});

test('a page title branded with the domain wins over a generic location headline',async()=>{
 const {extractPage}=await import('../lib/extract.mjs');
 const result=extractPage('<meta property="og:site_name" content="Plumber Belfast"><title>Plumber Belfast | Gas Engineer | Just Heat NI</title>','https://justheatni.co.uk/');
 assert.equal(result.fields.name.value,'Just Heat NI');
});

test('third-party accreditation metadata does not supply business identity or services',async()=>{
 const {extractPage}=await import('../lib/extract.mjs');
 const result=extractPage('<title>Domestic &amp; Commercial Pest Control Cardiff | Capital Pest Control</title><script type="application/ld+json">'+JSON.stringify({"@graph":[{"@type":"Organization",name:"National Pest Technicians Association",url:"https://trade-association.co.uk",areaServed:"UK",makesOffer:[{itemOffered:{name:"Trade membership"}}]},{"@type":"LocalBusiness",name:"Capital Pest Control",url:"https://capitalpestcontrol.co.uk/"}]})+'</script>','https://capitalpestcontrol.co.uk/');
 assert.equal(result.fields.name.value,'Capital Pest Control');
 assert.equal(result.fields.coverage.value,'');
 assert(!result.fields.services.value.includes('Trade membership'));
});

test('a later strong business identity replaces a weak page title',async()=>{
 const result=await scanWebsite('justheatni.co.uk/plumbing/',{resolve:async()=>['93.184.216.34'],request:async(u,_ip,{kind})=>{
  if(kind==='robots')return{status:404};
  if(u.pathname==='/plumbing/')return{status:200,body:'<title>Plumber Belfast</title><a href="/about/">About us</a>'};
  return{status:200,body:'<title>About us | Just Heat NI</title>'};
 }});
 assert.equal(result.fields.name.value,'Just Heat NI');
 assert.equal(result.fields.name.source,'https://justheatni.co.uk/about/');
});

test('contact addresses and navigation are excluded from service extraction',async()=>{
 const {extractPage}=await import('../lib/extract.mjs');
 const result=extractPage('<title>MPS Electrical Contractors Ltd</title><ul><li>info@mps-electrical.com</li><li><a href="/electrical/">Electrical Gallery</a></li><li>Electrical fault finding</li><li>EV charger installation</li><li>Call 01234 567890 for electrical services</li></ul>','https://electrician-leeds.com/');
 assert.match(result.fields.services.value,/Electrical fault finding/);
 assert.match(result.fields.services.value,/EV charger installation/);
 assert(!result.fields.services.value.includes('@'));
 assert(!result.fields.services.value.includes('Gallery'));
 assert(!result.fields.services.value.includes('01234'));
});
test('structured contact-only service values do not override actual service descriptions',async()=>{
 const {extractPage}=await import('../lib/extract.mjs');
 const result=extractPage('<title>Example Electrical</title><script type="application/ld+json">'+JSON.stringify({"@type":"Electrician",name:"Example Electrical",hasOfferCatalog:{itemListElement:[{itemOffered:{name:"info@exampleelectrical.co.uk"}}]}})+'</script><p>We provide electrical repairs and installations.</p>','https://exampleelectrical.co.uk/');
 assert.match(result.fields.services.value,/electrical repairs/);
 assert(!result.fields.services.value.includes('@'));
});

test('a keyword-only domain does not override a corroborated trading name',async()=>{
 const {extractPage}=await import('../lib/extract.mjs');
 const result=extractPage('<meta property="og:site_name" content="Electrician Leeds"><title>Electrician Leeds | MPS Electrical Contractors Ltd</title><script type="application/ld+json">'+JSON.stringify({"@type":"Electrician",name:"MPS Electrical Contractors Ltd",url:"https://www.electrician-leeds.com/"})+'</script><ul><li>MPS Electrical Contractors Ltd</li><li>Electrical fault finding</li><li>info@mps-electrical.com</li></ul>','https://www.electrician-leeds.com/');
 assert.equal(result.fields.name.value,'MPS Electrical Contractors Ltd');
 assert.equal(result.fields.services.value,'Electrical fault finding');
});

test('a shortened trading name is not mistaken for a description of work',async()=>{
 const {extractPage}=await import('../lib/extract.mjs');
 const result=extractPage('<title>MPS Electrical Contractors Ltd | MPS Electrical</title><ul><li>MPS Electrical</li><li>info@mps-electrical.com</li></ul>','https://www.electrician-leeds.com/');
 assert.equal(result.fields.name.value,'MPS Electrical Contractors Ltd');
 assert.equal(result.fields.services.value,'');
});

test('country evidence comes from the matched business address or country domain, never .com or locale alone',async()=>{
 const {extractPage}=await import('../lib/extract.mjs');
 const h='<script type="application/ld+json">'+JSON.stringify({'@type':'Plumber',name:'Foo Plumbing',url:'https://foo.com/',address:{'@type':'PostalAddress',addressCountry:'US',addressRegion:'NY',postalCode:'11787'}})+'</script><p>We provide faucet and water heater repairs.</p><p>Our service call fee is $89 plus sales tax.</p>';
 const result=extractPage(h,'https://foo.com/');
 assert.equal(result.country.code,'US');assert.equal(result.country.method,'Business address');
 assert(result.knowledge.pricing.some(x=>x.text.includes('$89')));
 assert(result.knowledge.terminology.some(x=>x.term==='water heater'));
 assert.equal(extractPage('<meta property="og:locale" content="en_US"><title>Foo Plumbing</title>','https://foo.com/').country,null);
 assert.equal(extractPage('<title>Foo Plumbing</title>','https://foo.co.uk/').country.code,'GB');
 assert.equal(extractPage('<title>Foo Plumbing</title>','https://foo.us/').country.code,'US');
});
test('manual US locale returns US vocabulary without asserting a business country',async()=>{
 const r=await scanWebsite('foo.com',{country:'US',resolve:async()=>['93.184.216.34'],request:async(u,ip,{kind})=>kind==='robots'?{status:404}:{status:200,body:'<title>Foo Plumbing</title><p>We provide plumbing repairs.</p>'}});
 assert.equal(r.country,null);assert(r.knowledge.terminology.some(t=>t.term==='leaking faucet'));assert(!r.knowledge.terminology.some(t=>t.term==='stop tap'));
});

test('US address in a business footer can suggest US; generic content and web language cannot',async()=>{
 const {extractPage}=await import('../lib/extract.mjs');
 const url='https://foo.com/';
 assert.equal(extractPage('<title>Foo Plumbing</title><footer>Contact us: 123 Main Street, Austin, TX 78701</footer>',url).country.code,'US');
 assert.equal(extractPage('<title>Foo Plumbing</title><p>Example address: Austin, TX 78701</p>',url).country,null);
});
test('a US scan prefers American terms and does not duplicate overlapping vocabulary',async()=>{
 const r=await scanWebsite('foo.com',{country:'US',resolve:async()=>['93.184.216.34'],request:async(u,ip,{kind})=>kind==='robots'?{status:404}:{status:200,body:'<title>Foo Heating</title><p>We provide air conditioning and heat pump repairs.</p>'}});
 assert(r.knowledge.terminology.some(t=>t.term==='air conditioner'));
 assert(!r.knowledge.terminology.some(t=>t.term==='air conditioning'));
 assert(!r.knowledge.terminology.some(t=>t.term==='air source heat pump'));
});

test('a published US service area can identify the country without a blocking question',async()=>{
 const {extractPage}=await import('../lib/extract.mjs');
 const r=extractPage('<title>Foo Plumbing</title><p>We serve Austin and Central Texas.</p>','https://foo.com/');
 assert.equal(r.country.code,'US');assert.equal(r.country.method,'Published service area');
 assert.equal(extractPage('<title>Foo Plumbing</title><p>We cover York and the surrounding area.</p>','https://foo.com/').country,null);
 assert.equal(extractPage('<title>Foo Plumbing</title><p>We serve Springfield.</p>','https://foo.com/').country,null);
});
