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
test('crawler reads at most three pages; returns provenance and no raw HTML',async()=>{
 const visited=[];
 const request=async(u,ip,{kind})=>{assert.equal(ip,'93.184.216.34');visited.push(u.pathname);if(kind==='robots')return{status:404};
 if(u.pathname==='/')return{status:200,body:'<title>Example Plumbing</title><p>We provide plumbing repairs.</p><a href="/services">Services</a><a href="/about">About</a><a href="/contact">Contact</a>'};
 if(u.pathname==='/services')return{status:200,body:'<p>We cover London and Kent.</p>'};
 return{status:200,body:'<p>Opening hours Monday to Friday 8am to 5pm.</p>'};};
 const out=await scanWebsite('foo.com',{resolve:async()=>['93.184.216.34'],request});
 assert.equal(out.pages.length,3);assert.equal(out.fields.name.value,'Example Plumbing');assert.match(out.fields.coverage.value,/London/);
 assert.deepEqual(visited,['/robots.txt','/','/services','/about']);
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
