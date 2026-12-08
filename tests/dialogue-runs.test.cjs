'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http');
const {DatabaseSync}=require('node:sqlite');
const {createManager,createDialogueLab}=require('../ui/dialogue-runs.cjs');
const {Library,hash}=require('../ui/library.cjs');
const {DIMENSIONS}=require('../ui/conversational-v1.cjs');
function setup(t,options={}){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'pma-dialogue-lab-')),folder=path.join(root,'datasets','pma-test-v1');fs.mkdirSync(folder,{recursive:true});fs.writeFileSync(path.join(folder,'sources.json'),JSON.stringify({records:[{id:'s1',revision:1,text:'민수는 내일 배포할 계획이다.',metadata:{title:'배포 계획',created_at:'2026-12-03T01:00:00Z'}}]}));
 const personal=new Library(root);personal.save(0,()=>({threads:[{id:'PRIVATE',messages:[]}],records:[{id:'PRIVATE',title:'개인 비밀',body:'PRIVATE_SENTINEL',search_enabled:true}]}));const before=personal.read();let calls=0;
 const runtime={states:{generation:{model_id:'qwen35-4b-q4',args:['-ngl',String(options.gpu||24)]}},contextLimit:()=>8192,countChatTokens:async()=>100,async chat(messages){calls++;const p=JSON.parse(messages.at(-1).content);if(options.hang)return new Promise(()=>{});let parsed;if(p.phase==='interpretation')parsed={intent:'general',reference_question_ids:[],parts:[{id:'P1',text:p.question}]};else if(p.phase==='draft'){if(options.failDraft)throw Error('temporary generation failure');parsed={answer:'일반 설명이에요.'};}else parsed={answer_hash:p.answer_hash,decision:'pass',reviewed_span_ids:p.display.spans.map(s=>s.id),checks:Object.fromEntries([...DIMENSIONS,'presentation','instruction_leakage'].map(d=>[d,true])),answered_parts:Object.fromEntries(p.parts.map(part=>[part.id,true]))};return {parsed};}};
 const manager=createManager(root,{getRuntime:async()=>runtime});t.after(async()=>{await manager.close();assert.deepEqual(personal.read(),before);personal.close();assert.equal(path.dirname(root),path.resolve(os.tmpdir()));assert.ok(path.basename(root).startsWith('pma-dialogue-lab-'));fs.rmSync(root,{recursive:true,force:true});});return {root,manager,calls:()=>calls};
}
test('each path receives a new DB copy with unchanged originals, extraction/index tables and artifacts, but no prior conversations',async t=>{
 const f=setup(t),db=await f.manager.createDatabase({dataset:'pma-test-v1',profile:'dev'}),source=path.join(f.root,'.local','dialogue-test-dbs',db.id);
 const sqlite=new DatabaseSync(path.join(source,'library.sqlite'));sqlite.exec('CREATE TABLE extraction_cache(id TEXT,value TEXT); INSERT INTO extraction_cache VALUES(\'EX\',\'keep\');');const payload=JSON.parse(sqlite.prepare('SELECT payload FROM library WHERE id=1').get().payload);payload.threads=[{id:'old',draft:'',inputVersion:1,messages:[]}];sqlite.prepare('UPDATE library SET payload=? WHERE id=1').run(JSON.stringify(payload));sqlite.close();
 fs.mkdirSync(path.join(source,'artifacts'));fs.writeFileSync(path.join(source,'artifacts','fixed.json'),'original artifact');const sourceBytes=fs.readFileSync(path.join(source,'library.sqlite'));
 const a=await f.manager.createRun({database_id:db.id,path:'dialogue_control'}),b=await f.manager.createRun({database_id:db.id,path:'dialogue_v1'});assert.notEqual(a.id,b.id);assert.equal(a.original_hash,b.original_hash);assert.deepEqual(a.model,b.model);assert.equal(a.profile,b.profile);assert.equal(f.calls(),0);
 for(const r of [a,b]){assert.deepEqual(f.manager.state(r.id).threads,[]);const dir=path.join(f.root,'.local','dialogue-lab','runs',r.id,'workspace'),copy=new DatabaseSync(path.join(dir,'.local','library','library.sqlite'),{readOnly:true});assert.equal(copy.prepare('SELECT value FROM extraction_cache').get().value,'keep');copy.close();assert.equal(fs.readFileSync(path.join(dir,'.local','baseline','artifacts','fixed.json'),'utf8'),'original artifact');}
 f.manager.editRecord(a.id,{record_id:'s1',body:'복사본만 변경'});assert.equal(f.manager.records(a.id)[0].body,'복사본만 변경');assert.equal(f.manager.records(b.id)[0].body,'민수는 내일 배포할 계획이다.');assert.deepEqual(fs.readFileSync(path.join(source,'library.sqlite')),sourceBytes);
});
test('reads and run preparation do not invoke models; explicit approval is required',async t=>{
 const f=setup(t),db=await f.manager.createDatabase({dataset:'pma-test-v1'}),run=await f.manager.createRun({database_id:db.id,path:'dialogue_v1'});f.manager.listDatabases();f.manager.listRuns();f.manager.state(run.id);f.manager.records(run.id);assert.equal(f.calls(),0);
 await assert.rejects(()=>f.manager.answer(run.id,{text:'설명해 줘'}),/별도로 승인/);assert.equal(f.calls(),0);assert.equal(f.manager.state(run.id).model_evaluation_started,false);
});
test('same request and changed expression settings cannot reuse an earlier result; history stays in its run',async t=>{
 const f=setup(t),db=await f.manager.createDatabase({dataset:'pma-test-v1'}),run=await f.manager.createRun({database_id:db.id,path:'dialogue_v1',presentation:{mode:'general'}}),other=await f.manager.createRun({database_id:db.id,path:'dialogue_v1'});
 const input={request_id:'same',text:'일반적으로 설명해 줘',presentation:{mode:'general'},confirm_model_evaluation:true};await f.manager.answer(run.id,input);const calls=f.calls();await f.manager.answer(run.id,input);assert.equal(f.calls(),calls);await assert.rejects(()=>f.manager.answer(run.id,{...input,presentation:{mode:'general',language:'en'}}),/같은 요청 ID/);assert.equal(f.manager.state(run.id).threads[0].messages.length,2);assert.deepEqual(f.manager.state(other.id).threads,[]);
});
test('cancellation does not save a completed conversation in the copy',async t=>{
 const f=setup(t,{hang:true}),db=await f.manager.createDatabase({dataset:'pma-test-v1'}),run=await f.manager.createRun({database_id:db.id,path:'dialogue_v1',presentation:{mode:'general'}});
 const p=f.manager.answer(run.id,{text:'설명해 줘',confirm_model_evaluation:true});await new Promise(r=>setTimeout(r,15));assert.equal(f.manager.cancel(run.id).cancelled,true);await assert.rejects(p);assert.equal(f.manager.state(run.id).status,'cancelled');assert.equal(f.manager.state(run.id).threads[0].messages.length,0);
});
test('API GETs never prepare a run or perform evaluation, and requests require same-origin tokens',async t=>{
 const f=setup(t),api=createDialogueLab(f.root,{getRuntime:()=>{throw Error('No actual runtime');}}),server=http.createServer((req,res)=>api.handle(req,res,new URL(req.url,'http://127.0.0.1')));await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
 const url='http://127.0.0.1:'+server.address().port+'/api/dialogue-lab';for(let i=0;i<3;i++){const result=await(await fetch(url+'/bootstrap')).json();assert.deepEqual(result.runs,[]);assert.equal(result.evaluation_policy.automatic_start,false);}
 assert.equal((await fetch(url+'/runs',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status,403);assert.equal((await fetch(url+'/bootstrap',{headers:{Origin:'https://elsewhere.invalid'}})).status,403);assert.equal(f.calls(),0);
});

test('wrong model GPU setting fails before any generation and saves no completed answer',async t=>{
 const f=setup(t,{gpu:99}),db=await f.manager.createDatabase({dataset:'pma-test-v1'}),run=await f.manager.createRun({database_id:db.id,path:'dialogue_v1',presentation:{mode:'general'}});
 await assert.rejects(()=>f.manager.answer(run.id,{text:'일반적으로 설명해 줘',confirm_model_evaluation:true}),/GPU 24/);assert.equal(f.calls(),0);const state=f.manager.state(run.id);assert.equal(state.model_evaluation_started,false);assert.equal(state.threads[0].messages.length,0);assert.equal(state.status,'failed');
});

test('optional extraction/index DB contents and hashes are preserved in both paths',async t=>{
 const f=setup(t),db=await f.manager.createDatabase({dataset:'pma-test-v1'}),source=path.join(f.root,'.local','dialogue-test-dbs',db.id),lab=new DatabaseSync(path.join(source,'lab.sqlite'));lab.exec("CREATE TABLE embeddings(id TEXT PRIMARY KEY,value TEXT); INSERT INTO embeddings VALUES('frozen','[1,2,3]');");lab.close();
 const a=await f.manager.createRun({database_id:db.id,path:'dialogue_control'}),b=await f.manager.createRun({database_id:db.id,path:'dialogue_v1'});assert.equal(a.preserved_state_hash,b.preserved_state_hash);assert.equal(a.preserved_state.lab_tables[0].table,'embeddings');assert.deepEqual(a.initial_presentation,b.initial_presentation);
 for(const run of [a,b]){const copy=new DatabaseSync(path.join(f.root,'.local','dialogue-lab','runs',run.id,'workspace','.local','baseline','lab.sqlite'),{readOnly:true});assert.equal(copy.prepare('SELECT value FROM embeddings').get().value,'[1,2,3]');copy.close();}
});

test('atomic cache persistence checks the accessible originals and dates inside the write transaction',async t=>{
 const f=setup(t),db=await f.manager.createDatabase({dataset:'pma-test-v1'}),run=await f.manager.createRun({database_id:db.id,path:'dialogue_v1'}),lib=new Library(path.join(f.root,'.local','dialogue-lab','runs',run.id,'workspace'));
 try{const cache=require('../ui/conversation-cache.cjs').createCache(lib),records=lib.read().records,sources=records.map(r=>({id:r.id,revision:r.revision,text:r.body,metadata:{title:r.title,created_at:r.created_at}})),stamp=require('../ui/conversational-v1.cjs').scopeHash({sources,record_dates:Object.fromEntries(records.map(r=>[r.id,r.date??null]))});
  const state=lib.read();lib.save(state.revision,s=>({...s,records:s.records.map(r=>({...r,date:'2026-12-05'}))}));
  assert.throws(()=>cache.write('r','fingerprint',{thread_id:'none',conversation_diagnostics:{memory_access:true,collection_id:'personal',source_hash:stamp}}),/원문이 변경/);assert.equal(lib.db.prepare('SELECT COUNT(*) n FROM conversation_requests_v1').get().n,0);
 }finally{lib.close();}
});

test('retrying a failed test-run response replaces only that response without duplicating its user turn',async t=>{
 const options={failDraft:true},f=setup(t,options),db=await f.manager.createDatabase({dataset:'pma-test-v1'}),run=await f.manager.createRun({database_id:db.id,path:'dialogue_v1',presentation:{mode:'general'}}),input={request_id:'retry-failed',text:'나 슬퍼',presentation:{mode:'general'},confirm_model_evaluation:true};assert.equal((await f.manager.answer(run.id,input)).generation_failed,true);options.failDraft=false;const result=await f.manager.answer(run.id,input);assert.equal(result.conversation_diagnostics.review.status,'passed');const messages=f.manager.state(run.id).threads[0].messages;assert.equal(messages.length,2);assert.equal(messages[1].result.generation_failed,undefined);assert.equal(messages[1].result.answer,result.answer);
});

test('V5 copies clear their own topic caches without touching the selected test DB',async t=>{
 const f=setup(t),db=await f.manager.createDatabase({dataset:'pma-test-v1'}),source=path.join(f.root,'.local','dialogue-test-dbs',db.id,'library.sqlite'),original=new DatabaseSync(source);original.exec("CREATE TABLE conversation_topics_v5(thread TEXT,scope TEXT,state TEXT,PRIMARY KEY(thread,scope)); INSERT INTO conversation_topics_v5 VALUES('old','personal:general','OLD_TOPIC_SENTINEL');");original.close();const before=fs.readFileSync(source),run=await f.manager.createRun({database_id:db.id,path:'dialogue_v5'});assert.equal(run.analysis_version,'v5');assert.equal(run.context_strategy,'v3-category-selection');const copy=new DatabaseSync(path.join(f.root,'.local','dialogue-lab','runs',run.id,'workspace','.local','library','library.sqlite'),{readOnly:true});assert.equal(copy.prepare('SELECT COUNT(*) n FROM conversation_topics_v5').get().n,0);copy.close();assert.deepEqual(fs.readFileSync(source),before);
});
