import test from 'node:test';
import assert from 'node:assert/strict';
import {validateBusinessName,selectBusinessResults,resultsFromToolCalls,businessSearchAvailable,searchBusiness} from '../lib/business-search.mjs';
import handler,{admitSearch,releaseSearch} from '../api/search.mjs';

test('validate names without treating user-entered text as instructions',()=>{
 assert.equal(validateBusinessName('  Pimlico Plumbers London  '),'Pimlico Plumbers London');
 for(const value of ['',null,'a','a\ncommand','x'.repeat(161)])assert.throws(()=>validateBusinessName(value));
});
test('only safe provider URLs, excluding general directories and duplicate hostnames',()=>{
 const candidates=selectBusinessResults([
  {url:'https://www.foo.co.uk/services?token=test#x',title:'Pimlico Plumbers | Services',excerpts:['Plumbing services']},
  {url:'https://foo.co.uk/',title:'Pimlico Plumbers',excerpts:['London trade services']},
  {url:'https://yell.com/pimlico',title:'Pimlico directory'},
  {url:'https://127.0.0.1/',title:'Pimlico'},
  {url:'https://user:secret@foo.co.uk/',title:'Pimlico'},
  {url:'javascript:alert(1)',title:'Pimlico'},
  {url:'https://other.co.uk/',title:'Unrelated website'}
 ],'Pimlico');
 assert.equal(candidates.length,1);
 assert.equal(candidates[0].url,'https://foo.co.uk/');
 assert.equal(candidates[0].domain,'foo.co.uk');
});
test('result payload is derived from tool output, never generated answer or claimed URL',async()=>{
 const calls=[{toolName:'parallel_search',output:{search_id:'x',results:[{url:'https://foo.co.uk/',title:'Example Plumbers',excerpts:['Example Plumbing']}]} }];
 const result=await searchBusiness('Example Plumbers',{makeTool:config=>config,generate:async config=>{
  assert.equal(config.tools.parallel_search.mode,'fast');assert.equal(config.tools.parallel_search.location,'gb');
  assert.equal(config.maxRetries,0);assert.equal(config.toolChoice,'required');assert(config.stopWhen({steps:[{}]}));
  return {text:'Fake answer https://invented.co.uk',toolResults:calls};
 }});
 assert.equal(result[0].url,'https://foo.co.uk/');assert(!JSON.stringify(result).includes('invented'));
 assert.throws(()=>resultsFromToolCalls([], 'Example'));
});
test('explicit enablement and expiry before promotional search charges begin',()=>{
 assert.equal(businessSearchAvailable({},Date.parse('2026-12-30')),false);
 assert.equal(businessSearchAvailable({BUSINESS_SEARCH_ENABLED:'1'},Date.parse('2026-12-30')),false);
 assert.equal(businessSearchAvailable({BUSINESS_SEARCH_ENABLED:'1',BUSINESS_SEARCH_UNTIL:'2026-12-31T00:00:00Z'},Date.parse('2026-12-30T23:59:59Z')),true);
 assert.equal(businessSearchAvailable({BUSINESS_SEARCH_ENABLED:'1',BUSINESS_SEARCH_UNTIL:'2026-12-31T00:00:00Z'},Date.parse('2026-12-31')),false);
 assert.equal(businessSearchAvailable({BUSINESS_SEARCH_ENABLED:'1',BUSINESS_SEARCH_UNTIL:'2027-03-01T00:00:00Z'},Date.parse('2027-02-01')),false);
});
test('protected name search enforces origin, input and fails closed when disabled',async()=>{
 const response=()=>({code:0,body:null,headers:{},setHeader(k,v){this.headers[k]=v},status(code){this.code=code;return this},json(body){this.body=body;return this}});
 const req={method:'POST',headers:{origin:'https://demo.example.com',host:'demo.example.com','content-type':'application/json'},body:{query:'Pimlico'}};
 const res=response();await handler({...req,headers:{...req.headers,origin:'https://other.net'}},res);assert.equal(res.code,403);
 const invalid=response();await handler({...req,body:{query:''}},invalid);assert.equal(invalid.code,400);
 const prior=process.env.BUSINESS_SEARCH_ENABLED;delete process.env.BUSINESS_SEARCH_ENABLED;
 try{const disabled=response();await handler(req,disabled);assert.equal(disabled.code,503);}finally{if(prior!==undefined)process.env.BUSINESS_SEARCH_ENABLED=prior;}
});
test('the per-instance search limiter enforces concurrency and caller cap',()=>{
 assert(admitSearch('a'));assert(admitSearch('b'));assert.equal(admitSearch('c'),false);releaseSearch();releaseSearch();
 for(let i=0;i<3;i++){assert(admitSearch('a'));releaseSearch();}
 assert.equal(admitSearch('a'),false);
});
