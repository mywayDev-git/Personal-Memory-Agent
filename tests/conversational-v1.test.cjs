'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {respond,DIMENSIONS,verifyReview,render}=require('../ui/conversational-v1.cjs');
const {hash}=require('../ui/library.cjs');
const source={id:'s1',revision:1,text:'회사 민수는 내일 배포할 계획이다. 오늘 배포하지 않았다. 승인이 나면 진행한다.',metadata:{title:'배포 계획'}};
const evidence=s=>({source_id:s.id,revision:s.revision,start:0,end:s.text.length,text:s.text,metadata:s.metadata});
const data=(settings={mode:'memory'})=>({request_id:'r',thread_id:'t',text:'민수의 배포 상태는?',analysis_version:'conversational_v1',conversation_settings:settings});
function reviewed(payload){if(payload.mode==='general')return {answer_hash:payload.answer_hash,decision:'pass',reviewed_span_ids:payload.display.spans.map(s=>s.id),checks:Object.fromEntries([...DIMENSIONS,'presentation','instruction_leakage'].map(d=>[d,true])),answered_parts:Object.fromEntries(payload.parts.map(p=>[p.id,true]))};return {answer_hash:payload.answer_hash,decision:'pass',checks:DIMENSIONS.map(dimension=>({dimension,verdict:'pass',span_ids:payload.display.spans.map(s=>s.id)})),sentences:payload.display.spans.map(s=>({span_id:s.id,supported:true,evidence_ids:s.evidence_ids}))};}
function fixture(options={}){
 const calls=[],commits=[];let scopeCalls=0,searchCalls=0,meaningCalls=0;const scope={id:'personal',sources:[structuredClone(source)]};
 const runtime={contextLimit:()=>8192,countChatTokens:async(messages)=>options.budget?.(JSON.parse(messages.at(-1).content))??Math.ceil(JSON.stringify(messages).length/4),async chat(messages,schema){const p=JSON.parse(messages.at(-1).content);calls.push(p);if(options.call)return {parsed:await options.call(p,schema)};
  if(p.phase==='interpretation')return {parsed:options.interpretation||{intent:'recall',reference_question_ids:[],parts:[{id:'P1',text:p.question}]}};
  if(p.phase==='draft'){if(options.draftError)throw Error('generation failed');return {parsed:options.draft||(p.mode==='general'?{answer:'일반 설명입니다.'}:{sentences:[{id:'A1',text:p.mode==='general'?'일반 설명입니다.':'기록에는 내일 배포할 계획이며 오늘 배포하지 않았다고 적혀 있어요.',kind:p.mode==='general'?'general':'memory',evidence_ids:p.mode==='general'?[]:['E1'],part_ids:['P1']}]} )};}
  if(p.phase==='final_review'){if(options.reviewError)throw Error('review failed');return {parsed:options.review?options.review(p):reviewed(p)};}throw Error('unexpected phase');}};
 const args={data:data(),thread:{messages:[]},getRuntime:async()=>runtime,getScope:async()=>{scopeCalls++;return scope;},search:async(s,q)=>{searchCalls++;return options.rows||s.sources.map(evidence);},meaning:async(rt,d,es)=>{meaningCalls++;return {answer:'원문: '+es[0].text,citations:[{source_id:es[0].source_id,revision:1,start:0,end:es[0].text.length,quote:es[0].text,title:'배포 계획'}],action:'answer'};},commit:(...row)=>commits.push(row)};
 return {args,runtime,scope,calls,commits,counts:()=>({scopeCalls,searchCalls,meaningCalls}),ask:overrides=>respond({...args,...overrides})};
}
test('general mode and explicit refusal branch before personal search and exclude old memory conversation',async()=>{
 for(const settings of [{mode:'general'},{mode:'memory'}]){
  const f=fixture(),thread={messages:[{kind:'user',requestId:'old',text:'PRIVATE_PERSONAL_SECRET'},{kind:'assistant',status:'success',submission:{request_id:'old'},result:{answer:'PRIVATE_PERSONAL_SECRET',conversation_diagnostics:{mode:'memory',memory_access:true}}}]};
  await f.ask({data:{...data(settings),text:'개인 기록을 사용하지 말고 일반적으로 설명해 줘.'},thread});assert.equal(f.counts().searchCalls,0);assert.equal(f.counts().scopeCalls,0);assert.doesNotMatch(JSON.stringify(f.calls),/PRIVATE_PERSONAL_SECRET/);assert.ok(f.calls.every(p=>!p.evidence?.length));
 }
});
test('short greetings require no runtime, retrieval, entity lookup or model call',async()=>{
 const f=fixture();const r=await f.ask({data:{...data({mode:'general',tone:'casual'}),text:'안녕!'},getRuntime:()=>{throw Error('no runtime');},getScope:()=>{throw Error('no memory');}});assert.equal(r.answer,'안녕!');assert.equal(f.calls.length,0);assert.equal(f.counts().searchCalls,0);
});
test('uses at most six completed exchanges, and expands with exact existing user questions only',async()=>{
 const f=fixture({interpretation:{intent:'recall',reference_question_ids:['u-q7'],parts:[{id:'P1',text:'그 사람은?'}]}}),messages=[];
 for(let i=0;i<8;i++)messages.push({kind:'user',requestId:'q'+i,text:'실제 사용자 질문 '+i},{kind:'assistant',status:'success',submission:{request_id:'q'+i},result:{answer:'AI_INVENTED_NAME_'+i}});
 messages.push({kind:'user',requestId:'pending',text:'아직 미완료'},{kind:'assistant',status:'pending',submission:{request_id:'pending'}});
 let query;await f.ask({data:{...data(),text:'그 사람은?'},thread:{messages},search:async(s,q)=>{query=q;return s.sources.map(evidence);}});
 assert.equal(f.calls[0].context.length,6);assert.equal(query,'그 사람은?\n실제 사용자 질문 7');assert.doesNotMatch(query,/AI_INVENTED|미완료|질문 0/);
});
test('fabricated references fail to clarify in auto mode and use original query in explicit memory mode',async()=>{
 const f=fixture({interpretation:{intent:'recall',reference_question_ids:['u-invented'],parts:[{id:'P1',text:'민수의 배포 상태는?'}]}});
 const a=await f.ask({data:data({mode:'auto'})});assert.equal(a.action,'clarify');assert.equal(f.counts().searchCalls,0);
 const m=await f.ask({data:data()});assert.equal(m.action,'answer');assert.equal(m.conversation_diagnostics.search.query,'민수의 배포 상태는?');
});
test('source IDs, revisions and exact raw offsets are checked before generation',async()=>{
 const f=fixture({rows:[{...evidence(source),start:1}]});await assert.rejects(()=>f.ask(),/원문 ID/);assert.equal(f.commits.length,0);
});
test('passed full-text review is displayed exactly, without another tone rewrite',async()=>{
 const f=fixture(),r=await f.ask();assert.equal(r.answer,f.calls.find(p=>p.phase==='final_review').display.text);assert.equal(hash(r.answer),r.conversation_diagnostics.review.answer_hash);assert.deepEqual(f.calls.map(p=>p.phase),['interpretation','draft','final_review']);assert.equal(r.citations[0].quote,source.text);
});
test('every semantic dimension and every displayed sentence are mandatory',async()=>{
 for(const mutate of [r=>r.checks.pop(),r=>r.sentences.pop(),r=>r.checks[0].span_ids=[],r=>r.answer_hash='0'.repeat(64),r=>r.sentences[0].evidence_ids=[],r=>r.decision='reject']){
  const f=fixture({review:p=>{const r=reviewed(p);mutate(r);return r;}}),r=await f.ask();assert.equal(r.conversation_diagnostics.review.status,'fallback');assert.equal(r.answer,'원문: '+source.text);
 }
});
for(const [name,claim]of [['plan to completion','민수는 오늘 배포를 완료했다.'],['negation reversal','민수는 오늘 배포했다.'],['wrong person','학교 민수가 배포를 완료했다.'],['invented reason','민수는 피곤해서 배포하지 않았다.'],['wrong event','회사 민수가 이사를 완료했다.']])test('rejects '+name+' and returns the original quote path',async()=>{
 const f=fixture({draft:{sentences:[{id:'A1',text:'내일 배포할 계획입니다.',kind:'memory',evidence_ids:['E1'],part_ids:['P1']},{id:'A2',text:claim,kind:'memory',evidence_ids:['E1'],part_ids:['P1']}]},review:p=>{assert.equal(p.display.spans.length,2);assert.ok(p.display.text.includes(claim));return {...reviewed(p),decision:'reject'};}}),r=await f.ask();assert.equal(r.answer,'원문: '+source.text);assert.equal(r.conversation_diagnostics.review.status,'fallback');
});
test('generation and review failures return the control answer; general failure does not claim missing personal records',async()=>{
 for(const option of [{draftError:true},{reviewError:true}]){const f=fixture(option),r=await f.ask();assert.equal(r.answer,'원문: '+source.text);}
 const f=fixture({draftError:true}),r=await f.ask({data:data({mode:'general'})});assert.equal(r.generation_failed,true);assert.doesNotMatch(r.answer,/기록.*없/);assert.equal(f.counts().searchCalls,0);
});
test('current style request overrides stored settings without searching for a speaking style',async()=>{
 const f=fixture();const r=await f.ask({data:{...data({mode:'general',tone:'polite',verbosity:'normal',language:'ko'}),text:'영어로 짧게 반말로 설명해 줘.'}});assert.deepEqual(r.conversation_diagnostics.presentation,{mode:'general',tone:'casual',verbosity:'short',language:'en'});assert.equal(f.counts().searchCalls,0);
});
test('cancellation and timeout never commit late responses',async()=>{
 for(const timeout of [false,true]){
  let release;const f=fixture({call:()=>new Promise(r=>{release=r;})}),c=new AbortController(),p=f.ask({signal:c.signal,timeoutMs:timeout?15:1000});if(!timeout)setTimeout(()=>c.abort(Object.assign(Error('cancelled'),{stage:'cancelled'})),10);
  await assert.rejects(p);release?.({intent:'general',reference_question_ids:[],parts:[{id:'P1',text:'민수의 배포 상태는?'}]});await new Promise(r=>setTimeout(r,5));assert.equal(f.commits.length,0);
 }
});
test('an original changed during generation is not saved as a completed answer',async()=>{
 const f=fixture({review:p=>{f.scope.sources[0].revision++;return reviewed(p);}});await assert.rejects(()=>f.ask(),/원문이 변경/);assert.equal(f.commits.length,0);
});
test('oldest context is removed first; oversized evidence itself is never truncated',async()=>{
 const messages=[];for(let i=0;i<3;i++)messages.push({kind:'user',requestId:'q'+i,text:'질문'+i},{kind:'assistant',status:'success',submission:{request_id:'q'+i},result:{answer:'답'}});
 const f=fixture({budget:p=>p.context?.length>1?10000:100}),r=await f.ask({thread:{messages}});assert.ok(r.conversation_diagnostics.trimmed_exchanges>=2);assert.equal(f.calls[0].context[0].id,'q2');
 const huge=fixture({budget:p=>p.evidence?10000:100});await assert.rejects(()=>huge.ask(),/근거 자체/);assert.equal(huge.commits.length,0);
});
test('memory mode refuses free general assertions even if they carry a real evidence ID',async()=>{
 const f=fixture({draft:{sentences:[{id:'A1',text:'일반 추론을 사실처럼 말함',kind:'general',evidence_ids:['E1'],part_ids:['P1']}]}}),r=await f.ask();assert.equal(r.conversation_diagnostics.review.status,'fallback');
});

test('auto general routing never exposes old memory or unknown legacy answers to any model call',async()=>{
 const f=fixture({interpretation:{intent:'general',reference_question_ids:[],parts:[{id:'P1',text:'비가 내리는 원리는?'}]}});
 const thread={messages:[{kind:'user',requestId:'old',text:'PRIVATE_HISTORY'},{kind:'assistant',status:'success',submission:{request_id:'old'},result:{answer:'PRIVATE_HISTORY',conversation_diagnostics:{mode:'memory',memory_access:true}}},{kind:'user',requestId:'legacy',text:'LEGACY_SECRET'},{kind:'assistant',status:'success',submission:{request_id:'legacy'},result:{answer:'LEGACY_SECRET'}}]};
 const result=await f.ask({data:{...data({mode:'auto'}),text:'비가 내리는 원리는?'},thread});assert.equal(result.conversation_diagnostics.mode,'general');assert.doesNotMatch(JSON.stringify(f.calls),/PRIVATE_HISTORY|LEGACY_SECRET/);assert.equal(f.counts().scopeCalls,0);
});

test('auto memory routing retrieves actual earlier user references only after selecting a memory intent',async()=>{
 const question='그 사람은?',thread={messages:[{kind:'user',requestId:'old',text:'회사 민수의 배포 계획은?'},{kind:'assistant',status:'success',submission:{request_id:'old'},result:{answer:'MODEL_INVENTED_DATE',conversation_diagnostics:{mode:'memory',memory_access:true}}}]};
 const f=fixture({call:p=>p.phase==='interpretation'?{intent:'recall',reference_question_ids:p.context.length?['u-old']:[],parts:[{id:'P1',text:question}]}:p.phase==='draft'?{sentences:[{id:'A1',text:'기록상 계획이며 완료가 아닙니다.',kind:'memory',evidence_ids:['E1'],part_ids:['P1']}]}:reviewed(p)});
 const r=await f.ask({data:{...data({mode:'auto'}),text:question},thread});assert.equal(f.calls[0].context.length,0);assert.equal(f.calls[1].context.length,1);assert.equal(r.conversation_diagnostics.search.query,question+'\n회사 민수의 배포 계획은?');assert.doesNotMatch(r.conversation_diagnostics.search.query,/MODEL_INVENTED/);
});

test('valid negation, conditional plan and attributed claims are not blocked merely for careful phrasing',async()=>{
 const text='기록 작성자는 회사 민수가 승인을 받으면 내일 배포할 계획이며, 오늘은 배포하지 않았다고 썼어요. 완료됐다는 기록은 아니에요.';
 const f=fixture({draft:{sentences:[{id:'A1',text,kind:'memory',evidence_ids:['E1'],part_ids:['P1']}]}}),r=await f.ask();assert.equal(r.answer,text);assert.equal(r.conversation_diagnostics.review.status,'passed');
});

test('false evidence IDs, invalid formats, missing parts, incomplete privacy checks and extra review entries cannot pass',async()=>{
 const invalidDrafts=[{sentences:[{id:'A1',text:'거짓 인용',kind:'memory',evidence_ids:['E999'],part_ids:['P1']}]},{sentences:[{id:'A1',text:'누락된 요청',kind:'memory',evidence_ids:['E1'],part_ids:[]}]},{sentences:[{id:'A1',text:'x'.repeat(4001),kind:'memory',evidence_ids:['E1'],part_ids:['P1']}]},{answer:'non-schema'}];
 for(const draft of invalidDrafts){const f=fixture({draft});assert.equal((await f.ask()).conversation_diagnostics.review.status,'fallback');}
 for(const change of [r=>r.checks.find(c=>c.dimension==='privacy').verdict='not_applicable',r=>r.sentences.push(r.sentences[0]),r=>r.sentences[0].evidence_ids=['E999'],r=>r.checks.push(r.checks[0])]){
  const f=fixture({review:p=>{const r=reviewed(p);change(r);return r;}});assert.equal((await f.ask()).conversation_diagnostics.review.status,'fallback');
 }
});

test('original meaning failure falls back without drafting; source ambiguity is not overwritten by a confident draft',async()=>{
 for(const meaning of [async()=>{throw Error('meaning failed');},async()=>({answer:'회사 민수와 학교 민수 중 누구인가요?',action:'clarify',citations:[]})]){
  const f=fixture(),r=await f.ask({meaning});assert.ok(['fallback','source_clarification'].includes(r.conversation_diagnostics.review.status));assert.ok(f.calls.every(p=>p.phase==='interpretation'));assert.notEqual(r.answer,undefined);
 }
});

test('a date-only original change invalidates the response and a cached memory answer is revalidated',async()=>{
 const f=fixture({review:p=>{f.scope.record_dates.s1='2026-12-04';return reviewed(p);}});f.scope.record_dates={s1:'2026-12-03'};await assert.rejects(()=>f.ask(),/원문이 변경/);assert.equal(f.commits.length,0);
 const cached=fixture(),first=await cached.ask();cached.scope.sources[0].text+=' changed';await assert.rejects(()=>cached.ask({cache:()=>first}),/원문이 변경/);assert.equal(cached.commits.length,1);
});

test('cancelled and pending exchanges do not become history evidence, while completed general context can resolve references',async()=>{
 const f=fixture({interpretation:{intent:'general',reference_question_ids:['u-good'],parts:[{id:'P1',text:'그다음은?'}]}}),thread={messages:[]};
 for(const [id,status]of [['bad','error'],['pending','pending'],['good','success']])thread.messages.push({kind:'user',requestId:id,text:id},{kind:'assistant',status,submission:{request_id:id},result:{answer:id,conversation_diagnostics:{mode:'general',memory_access:false}}});
 const r=await f.ask({data:{...data({mode:'general'}),text:'그다음은?'},thread});assert.deepEqual(f.calls[0].context.map(p=>p.id),['good']);assert.equal(r.conversation_diagnostics.memory_access,false);
});

test('memory reviews cannot skip semantic dimensions as not applicable',async()=>{const f=fixture({review:p=>{const r=reviewed(p);r.checks.find(c=>c.dimension==='negation').verdict='not_applicable';return r;}});assert.equal((await f.ask()).conversation_diagnostics.review.status,'fallback');});
