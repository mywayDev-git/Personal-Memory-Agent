'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http');
const {Library}=require('../ui/library.cjs'),{ActionService}=require('../ui/action-service.cjs');
const {loadScope,retrieve,createChatApi}=require('../ui/chat-api.cjs'),{searchScope,respond}=require('../ui/goal-agent.cjs');
const {queryDays,recordDay,supplement}=require('../ui/record-search.cjs'),{hash}=require('../local/core.cjs');
const now='2026-11-20T06:00:00Z';
function fixture(t){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'pma-calendar-chat-')),library=new Library(root);
 library.save(0,()=>({threads:[{id:'thread',draft:'',messages:[]}],records:[
  {id:'calendar',title:'똥',body:'**시원하게 똥을 쌌다**\n',date:'2026-11-20',created_at:'2026-11-19T10:00:00Z',search_enabled:true},
  {id:'old',title:'똥',body:'이전 날의 기록',date:'2026-11-19',search_enabled:true},
  {id:'noise',title:'대화 저장',body:'임시 보관함 번호를 206에서 207로 바꿨다.',date:'2026-11-19',search_enabled:true},
  {id:'title-only',title:'캡스톤 시연 담당자',body:'서린, 7분.',date:'2026-11-18',search_enabled:true},
  {id:'excluded',title:'제외한 기록',body:'검색에 포함하면 안 되는 원문',date:'2026-11-20',search_enabled:false},
  {id:'deleted',title:'삭제한 기록',body:'삭제된 원문',date:'2026-11-20',search_enabled:true,deleted_at:'2026-11-20T00:00:00Z'},
  {id:'undated',title:'날짜 없는 기록',body:'달력 날짜가 정해지지 않은 원문',date:null,created_at:'2026-11-20T00:00:00Z',search_enabled:true}
 ]}));
 t.after(()=>{library.close();assert.equal(path.dirname(root),path.resolve(os.tmpdir()));assert.ok(path.basename(root).startsWith('pma-calendar-chat-'));fs.rmSync(root,{recursive:true,force:true});});
 return {root,library,service:new ActionService(library),async scope(){return {...await loadScope(root,{collection_id:'personal'}),now};}};
}
test('calendar dates and titles select real original spans even when absent from the body',async t=>{
 const f=fixture(t),scope=await f.scope(),before=f.library.read();
 for(const query of ['11월20일 기록','2026-11-20 기록','2026년 11월 20일 기록','오늘 기록 찾아줘']){
  const rows=searchScope(scope,query,retrieve);assert.equal(rows[0].source_id,'calendar',query);assert.equal(rows[0].metadata.record_date,'2026-11-20');assert.equal(rows.some(r=>r.source_id==='old'),false,'same-title expansion must not reintroduce other days');
  assert.ok(rows.every(r=>!['excluded','deleted','undated'].includes(r.source_id)));
  for(const row of rows){const original=scope.sources.find(s=>s.id===row.source_id);assert.equal(original.text.slice(row.start,row.start+row.text.length),row.text);assert.doesNotMatch(row.text,/2026-11-20|11월20일/);}
 }
 assert.equal(searchScope(scope,'캡스톤 시연 담당자',retrieve)[0].source_id,'title-only');
 assert.equal(retrieve(scope.sources,'똥',[],[],{now,recordDates:scope.record_dates})[0].source_id,'calendar');
 assert.deepEqual(f.library.read(),before);
});
test('adding calendar metadata preserves the existing retrieval server scope fingerprint',async t=>{
 const f=fixture(t),scope=await f.scope();
 const oldShape=f.library.read().records.filter(r=>r.search_enabled&&!r.deleted_at).map(r=>({id:r.id,revision:r.revision,text:r.body,metadata:{title:r.title,created_at:r.created_at}}));
 assert.equal(hash(scope.sources),hash(oldShape));assert.equal(scope.record_dates.calendar,'2026-11-20');assert.equal(scope.record_dates.undated,null);assert.equal(Object.hasOwn(scope.record_dates,'excluded'),false);
});
test('relative dates use Korea calendar days, missing years use the supplied reference, invalid dates do not roll over',()=>{
 assert.deepEqual(queryDays('오늘 기록','2026-11-19T16:00:00Z'),['2026-11-20']);
 assert.deepEqual(queryDays('어제 기록','2026-12-31T16:00:00Z'),['2026-12-31']);
 assert.deepEqual(queryDays('11월20일 기록',now),['2026-11-20']);assert.deepEqual(queryDays('2025년 11월20일 기록',now),['2025-11-20']);
 assert.deepEqual(queryDays('2026-02-30 기록',now),[]);assert.deepEqual(queryDays('11월45일 기록',now),[]);
 assert.equal(recordDay({metadata:{record_date:null,created_at:now}}),null);assert.equal(recordDay({metadata:{created_at:'2026-11-19T16:00:00Z'}}),'2026-11-20');
});
test('advanced search keeps its selected mode and valid originals while supplementing calendar matches',async t=>{
 const f=fixture(t),scope=await f.scope(),original=scope.sources.find(s=>s.id==='noise');
 const result={evidence:[{source_id:original.id,revision:original.revision,start:0,end:original.text.length,text:original.text,metadata:original.metadata}],trace:{mode:'G1-linked',accessible_count:scope.sources.length,preparation_reused:true}};
 const enriched=supplement(result,scope,'11월20일 기록');assert.equal(enriched.trace.mode,'G1-linked');assert.equal(enriched.trace.preparation_reused,true);assert.equal(enriched.trace.metadata_evidence_count,1);assert.equal(enriched.evidence[0].source_id,'calendar');
 assert.equal(enriched.evidence[0].metadata.record_date,'2026-11-20');assert.equal(enriched.evidence[1].metadata.record_date,'2026-11-19');
 for(const e of enriched.evidence)assert.equal(scope.sources.find(s=>s.id===e.source_id).text.slice(e.start,e.end),e.text);
 assert.equal(supplement(enriched,scope,'11월20일 기록').evidence.length,enriched.evidence.length);
 assert.deepEqual(result.evidence.map(e=>e.source_id),['noise']);
});
test('V3 answers with calendar metadata and raw citations, without inventing the date in source text',async t=>{
 const f=fixture(t),scope=await f.scope(),data={thread_id:'thread',request_id:'query',text:'11월20일 기록',analysis_version:'v3',collection_id:'personal',conversation_ids:[]};let received;
 const runtime={async chat(messages){const input=JSON.parse(messages.at(-1).content.startsWith('{')?messages.at(-1).content:messages.at(-2).content);let parsed;
  if(input.exchange)parsed={id:'C1',title:'날짜별 기록',summary:'달력의 기록일로 조회함'};
  else if(input.phase==='goal_plan')parsed={goal:'11월 20일 저장된 기록 찾기',context_summary:'',related_turn_ids:[],task_id:'',review_proposal_ids:[],reply_guidance:'기록일과 원문으로 답하기',missing_input:'none',steps:[{tool:'search',purpose:'날짜별 기록 조회',query:'11월20일 기록',target_id:'',source_turn_ids:[]}]};
  else if(input.phase==='goal_response'){received=input.evidence;assert.equal(received[0].record_date,'2026-11-20');assert.equal(received[0].id,'calendar');parsed={answer:'11월 20일에는 시원하게 똥을 쌌다고 기록하셨어요.',support:[{ref_id:received[0].ref_id,finding:'해당 날짜의 기록'}],outcome:'not_found',question:''};}
  else if(input.phase==='calendar_result_check'){assert.equal(input.evidence[0].record_date,'2026-11-20');parsed={outcome:'answered',answer:'11월 20일에는 시원하게 똥을 쌌다고 기록하셨어요.',support:[{ref_id:input.evidence[0].ref_id,finding:'해당 날짜의 원문'}]};}
  else throw Error('Unexpected '+input.phase);return {parsed};}};
 const result=await respond({data,runtime,service:f.service,conversation:async()=>[],getScope:async()=>scope,retrieve});assert.equal(result.action,'answer');assert.equal(result.citations[0].source_id,'calendar');assert.equal(result.citations[0].quote,scope.sources.find(s=>s.id==='calendar').text);assert.equal(result.stored,false);
});
test('the chat API applies date matching to a successful advanced lookup without silently skipping failures',async t=>{
 const f=fixture(t),scope=await f.scope();let searches=0,fail=false;
 const api=createChatApi(path.resolve(__dirname,'..'),{scope:async()=>scope,search:async()=>{searches++;if(fail)throw Object.assign(Error('색인 준비 실패'),{stage:'retrieval'});return {evidence:[],trace:{mode:'G1-linked',accessible_count:scope.sources.length}};},runtime:async()=>({async chat(messages){const input=JSON.parse(messages[1].content);assert.equal(input.evidence[0].source_id,'calendar');assert.equal(input.evidence[0].metadata.record_date,'2026-11-20');return {parsed:{intent:'memory_query',action:'answer',answer:'11월 20일 기록을 찾았어요.',citations:[{evidence_id:input.evidence[0].evidence_id,sentence_id:'S1'}]}};}})});
 const server=http.createServer((req,res)=>api.handle(req,res,new URL(req.url,'http://127.0.0.1')));await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
 const url='http://127.0.0.1:'+server.address().port,token=(await(await fetch(url+'/api/chat/bootstrap')).json()).token;
 const post=async id=>{const response=await fetch(url+'/api/chat/respond',{method:'POST',headers:{'Content-Type':'application/json','X-Plant-Token':token},body:JSON.stringify({request_id:id,thread_id:'thread',text:'2026-11-20 기록 찾아줘',input_version:1,profile:'personal',collection_id:'personal',search_mode:'G1-linked',example_id:'',history:[],inspect:true})});return {status:response.status,body:await response.json()};};
 const first=await post('first');assert.equal(first.status,200,first.body.error);assert.equal(first.body.citations[0].source_id,'calendar');assert.equal(first.body.retrieval_trace.metadata_evidence_count,1);assert.equal(searches,1);
 fail=true;const failed=await post('failed');assert.ok(failed.status>=500);assert.match(failed.body.error,/색인 준비 실패/);assert.equal(searches,2);
});

test('calendar grounding repairs false absence but preserves genuinely missing requested details without questions',async t=>{
 for(const missingAmount of [false,true]){
  const f=fixture(t),scope=await f.scope(),data={thread_id:'thread',request_id:'date-grounding',text:missingAmount?'11월20일 결제 금액 알려줘':'11월20일 기록',collection_id:'personal',analysis_version:'v3',conversation_ids:[]};let checked=false;
  const runtime={async chat(messages,schema){const input=JSON.parse(messages.at(-1).content.startsWith('{')?messages.at(-1).content:messages.at(-2).content);let parsed;
   if(input.exchange)parsed={id:'C1',title:'날짜 조회',summary:'달력 원문 확인'};
   else if(input.phase==='goal_plan')parsed={goal:'날짜별 정보 조회',context_summary:'',related_turn_ids:[],task_id:'',review_proposal_ids:[],reply_guidance:'원문 확인',missing_input:'none',steps:[{tool:'search',purpose:'기록일로 조회',query:'11월20일 기록',target_id:'',source_turn_ids:[]}]};
   else if(input.phase==='goal_response')parsed={answer:missingAmount?'결제 금액은 확인할 수 없어요.':'그 날짜의 기록이 없어요.',support:[],outcome:'not_found',question:''};
   else if(input.phase==='calendar_result_check'){checked=true;assert.equal(schema.properties.question,undefined);assert.equal(input.evidence[0].record_date,'2026-11-20');parsed=missingAmount?{answer:'결제 금액은 확인할 수 없어요.',support:[],outcome:'not_found'}:{answer:'시원하게 똥을 쌌다는 기록이 있어요.',support:[{ref_id:input.evidence[0].ref_id,finding:'달력 원문'}],outcome:'answered'};}
   else throw Error('Unexpected phase');return {parsed};}};
  const result=await respond({data,runtime,service:f.service,conversation:async()=>[],getScope:async()=>scope,retrieve});assert.equal(checked,true);assert.equal(result.action,missingAmount?'abstain':'answer');assert.equal(result.answer.includes('?'),false);assert.equal(result.citations.length,missingAmount?0:1);
 }
});
