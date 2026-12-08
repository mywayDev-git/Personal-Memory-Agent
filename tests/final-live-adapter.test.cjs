'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const root=path.resolve(__dirname,'..'),adapter=require('../evaluation/final-v1/live-adapter.cjs'),live=require('../evaluation/final-v1/live-runtime.cjs'),{supportMetrics}=require('../tools/run-final-core.cjs');
test('runtime wrapper enforces settings and records actual requests without connecting a real model',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pma-live-wrapper-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));let sent=0;
 const runtime={request:async()=>{sent++;return {usage:{prompt_tokens:2,completion_tokens:3,total_tokens:5}};},chat:async function(messages,schema,cfg,signal){return this.request('generation','/v1/chat/completions',require('../local/token-budget.cjs').chatRequest(messages,schema,cfg),signal);}};
 const r=live.scoped(runtime,dir);await r.runtime.chat([],{type:'object'},live.CONFIG);assert.equal(sent,1);assert.equal(r.stats.model_calls,1);assert.equal(r.stats.total_tokens,5);assert.throws(()=>r.runtime.chat([],{type:'object'},{...live.CONFIG,seed:1}),/구성 불일치/);assert.equal(sent,1);
});
test('retrieval dataset projection contains no actual question gold and preserves repeated originals',()=>{
 const source={id:'s',revision:1,text:'별도 합성 원문',metadata:{owner_id:'u',created_at:'2026-12-01T09:00:00+09:00'}},inputs=[{id:'q1',now:'2026-12-01',sources:[source]},{id:'q2',now:'2026-12-01',sources:[source]}];
 const ds=adapter.setupDataset(inputs,'development');assert.equal(ds.d.sources.records.length,1);assert.deepEqual(ds.d.sources.records[0].gold.facts,[]);assert.deepEqual(ds.d.questions.questions[0].gold.evidence_groups,[]);assert.equal(ds.lib.materialize(ds.d.contexts.contexts[0]).accessible[0].text,source.text);
 assert.throws(()=>adapter.setupDataset([inputs[0],{...inputs[1],sources:[{...source,text:'다른 본문'}]}],'development'),/동일 source/);
});
test('effective evidence budget is checked again immediately before generation, including application-added evidence',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pma-live-budget-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));let generated=0;
 const runtime={request:async()=>{generated++;return {};},tokenize:async()=>3001,chat:async()=>{generated++;return {parsed:{}};}};
 const r=live.scoped(runtime,dir,{evidenceLimit:3000});await assert.rejects(()=>r.runtime.chat([{role:'user',content:JSON.stringify({evidence:[{text:'large original'}]})}],{},live.CONFIG),/실제 모델 입력의 근거/);assert.equal(generated,0);assert.equal(r.stats.model_calls,0);
});
test('mechanical support metrics distinguish source IDs from complete source spans and never assign semantic accuracy',()=>{
 const source={id:'s',revision:1,text:'가나다라마바사'},e={source_id:'s',revision:1,start:0,end:7,quote:sourceText()};function sourceText(){return '가나다라마바사';}
 const gold={evidence_groups:[{any_of:[{evidence:[e]}]}]},one=supportMetrics(gold,[{evidence:[{source_id:'s',revision:1,start:0,end:3}]}],{sources:[source]},{citations:[]});assert.equal(one.source_groups_found,1);assert.equal(one.span_groups_covered,0);assert.equal(one.answer_accuracy,null);
 const both=supportMetrics(gold,[{evidence:[{source_id:'s',revision:1,start:0,end:4},{source_id:'s',revision:1,start:4,end:7}]}],{sources:[source]},{citations:[e]});assert.equal(both.span_groups_covered,1);assert.equal(both.citations[0].exact_span,true);assert.equal(both.citations[0].semantic_support,'PENDING_HUMAN_REVIEW');
});
test('isolated API adapter runs the existing V1 path using a test double, keeps records unchanged and saves the real turn shape',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pma-live-api-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const input={id:'q',text:'양자화가 뭐야?',now:'2026-12-01T12:00:00+09:00',sources:[],history:[],sequence_id:'q',turn:1,depends_on:[]},index={config:{...live.CONFIG,route:'R0',model:'qwen35-4b-q4'},dataset_fingerprint:'test',prepared:{[live.hash([])]:{status:'PREPARED',context:{id:'q-CTX',conversation:[]}}}};
 let calls=0;const runtime={states:{generation:{model_id:'OFFLINE_TEST_DOUBLE'}},chat:async()=>{calls++;return {parsed:{intent:'general',action:'answer',answer:'숫자의 표현 정밀도를 줄이는 방식입니다.',citations:[]},usage:{prompt_tokens:1,completion_tokens:1,total_tokens:2},elapsed_ms:1};}};
 const s=await adapter.session({workspace:dir,input,index,runtime,logs:dir});try{const result=await s.answer(input,{id:'offline-q',dialogue_version:'v1',search_mode:'R0'},runtime);assert.equal(result.original_records_unchanged,true);assert.ok(result.result.answer);assert.equal(s.searches.length,1);assert.deepEqual(s.searches[0].evidence,[]);assert.ok(calls>0);}finally{await s.close();}
});
for(const version of ['v2','v3','v5'])test('isolated '+version+' adapter uses actual application dispatch with a fake model only',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pma-live-'+version+'-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const input={id:'q',text:'안녕',now:'2026-12-01T12:00:00+09:00',sources:[],history:version==='v3'?[{role:'user',text:'내 독서 모임 이야기를 하던 중이야.'}]:[],sequence_id:'q',turn:1,depends_on:[]},index={config:{...live.CONFIG,route:'G1',model:'qwen35-4b-q4'},dataset_fingerprint:'test',prepared:{[live.hash([])]:{status:'PREPARED',context:{id:'q-CTX',conversation:[]}}}};
 const runtime={states:{generation:{model_id:'OFFLINE_TEST_DOUBLE'}},chat:async(messages,schema)=>{
  let parsed;if(schema.properties.goal)parsed={goal:'인사에 답하기',context_summary:'',related_turn_ids:[],task_id:'',review_proposal_ids:[],reply_guidance:'',steps:[],...(schema.properties.missing_input?{missing_input:'none'}:{})};else if(schema.properties.support)parsed={support:[],answer:'안녕하세요.',outcome:'answered',question:''};else if(schema.properties.id&&schema.properties.title)parsed={id:'C1',title:'독서 모임',summary:'독서 모임 이야기'};else if(schema.properties.ids)parsed={ids:[]};else throw Error('Unexpected fake schema');return {parsed,usage:{},elapsed_ms:1};
 }};
 const s=await adapter.session({workspace:dir,input,index,runtime,logs:dir});try{const answer=await s.answer(input,{id:'offline-'+version,dialogue_version:version,search_mode:'G1'},runtime);assert.equal(answer.original_records_unchanged,true);assert.ok(answer.result.answer);assert.equal(answer.submission.analysis_version,version);}finally{await s.close();}
});
for(const route of ['R0','R0-Full','M0'])test('index preparation '+route+' is isolated and uses only a fake local runtime',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pma-live-index-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const {Runtime}=require('../local/runtime.cjs'),runtime=Object.create(Runtime.prototype);runtime.version='OFFLINE_TEST_DOUBLE';runtime.states={generation:{args:['-c','8192'],status:'ready'},embedding:{status:'ready'}};runtime.logDir=dir;
 runtime.request=async(role,endpoint,body)=>{
  if(endpoint==='/v1/embeddings')return {data:[{embedding:[0.1,0.8,0.3]}],usage:{prompt_tokens:1}};
  if(endpoint==='/tokenize')return {tokens:[1,2,3]};if(endpoint==='/v1/chat/completions/input_tokens')return {input_tokens:100};
  if(endpoint==='/v1/chat/completions'){const input=JSON.parse(body.messages.at(-1).content);return {choices:[{finish_reason:'stop',message:{content:JSON.stringify({summary:input.text})}}],usage:{prompt_tokens:1,completion_tokens:1,total_tokens:2}};}
  throw Error('Unexpected endpoint '+endpoint);
 };
 const input={id:'q',text:'보관함 번호는?',actor_id:'owner',now:'2026-12-01T12:00:00+09:00',sources:[{id:'s',revision:1,text:'보관함 번호는 519다.',metadata:{owner_id:'owner',created_at:'2026-12-01T09:00:00+09:00',title:'보관함'}}],history:[]};
 const result=await adapter.prepareRoute(dir,runtime,route,'development',[input],()=>{},new AbortController().signal);assert.equal(result.prepared[live.hash(input.sources)].status,'PREPARED',result.prepared[live.hash(input.sources)].error);assert.ok(fs.existsSync(path.join(result.dir,'.local/baseline/lab.sqlite')));
});
test('actual R0 search plus V1 citation response round-trips through the isolated product DB using fake model outputs',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pma-live-citation-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const source={id:'s',revision:1,text:'보관함 번호는 519다.',metadata:{owner_id:'owner',created_at:'2026-12-01T09:00:00+09:00',title:'보관함'}},input={id:'q',text:'내 기록에 적힌 보관함 번호를 알려줘.',now:'2026-12-01T12:00:00+09:00',sources:[source],history:[],sequence_id:'q',turn:1,depends_on:[]};
 const {Store}=require('../local/store.cjs'),{Engine}=require('../local/engine.cjs'),store=new Store(dir),runtime={states:{generation:{model_id:'OFFLINE_TEST_DOUBLE'}},version:'OFFLINE',tokenize:async()=>20,embed:async()=>[.2,.7,.4],chat:async()=>({parsed:{intent:'memory_query',action:'answer',answer:'보관함 번호는 519입니다.',citations:[{evidence_id:'E1',sentence_id:'S1'}]},usage:{},elapsed_ms:1})},engine=new Engine(dir,store,runtime),config=adapter.engineConfig(engine,'R0');store.db.close();
 const {Library}=require('../ui/library.cjs'),seed=new Library(dir);seed.save(0,()=>({threads:[],records:[{id:'s',revision:1,title:'보관함',body:source.text,date:null,created_at:source.metadata.created_at,search_enabled:true,synthetic:true}]}));seed.close();
 const index={config,dataset_fingerprint:'offline',prepared:{[live.hash(input.sources)]:{status:'PREPARED',context:{id:'q-CTX',conversation:[]}}}},s=await adapter.session({workspace:dir,input,index,runtime,logs:dir});try{const answer=await s.answer(input,{id:'offline-citation',dialogue_version:'v1',search_mode:'R0'},runtime);assert.equal(answer.result.citations[0].source_id,'s');assert.equal(answer.original_records_unchanged,true);assert.equal(s.searches.length,1);assert.equal(s.searches[0].trace.mode,'R0');}finally{await s.close();}
});
