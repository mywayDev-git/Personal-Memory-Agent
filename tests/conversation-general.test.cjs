'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const general=require('../ui/conversation-general.cjs'),{respond,recent}=require('../ui/conversational-v1.cjs'),{hash,Library}=require('../ui/library.cjs');
const parts=[{id:'P1',text:'나 슬퍼'}];
function pass(p){return {answer_hash:p.answer_hash,decision:'pass',reviewed_span_ids:p.display.spans.map(s=>s.id),checks:Object.fromEntries(general.DIMENSIONS.map(d=>[d,true])),answered_parts:Object.fromEntries(p.parts.map(part=>[part.id,true]))};}
function fixture({answer='많이 속상하시겠어요. 어떤 일이 있었는지 편하게 이야기해 주셔도 괜찮아요.',review}={}){const calls=[];return {calls,run:async(extra={})=>respond({data:{request_id:'sad',thread_id:'t',text:'나 슬퍼',conversation_settings:{mode:'auto'}},thread:{messages:[]},getScope:()=>{throw Error('Personal retrieval forbidden');},search:()=>{throw Error('Search forbidden');},getRuntime:async()=>({contextLimit:()=>8192,countChatTokens:async()=>100,chat:async(messages,schema)=>{const p=JSON.parse(messages.at(-1).content);calls.push({payload:p,system:messages[0].content,schema});return {parsed:p.phase==='interpretation'?{intent:'general',reference_question_ids:[],parts:[{id:'model-id',text:p.question}]}:p.phase==='draft'?{answer}:review?review(p):pass(p)};}}),...extra})};}

test('short emotional sharing uses ordinary response text, no memory lookup or model-generated part mapping',async()=>{
 const f=fixture(),r=await f.run();assert.equal(r.generation_failed,undefined);assert.equal(r.conversation_diagnostics.mode,'general');assert.equal(r.conversation_diagnostics.review.protocol,'general-full-text-v2');assert.equal(r.answer,f.calls[2].payload.display.text);assert.equal(hash(r.answer),r.conversation_diagnostics.review.answer_hash);assert.deepEqual(f.calls.map(c=>c.payload.phase),['interpretation','draft','final_review']);assert.deepEqual(f.calls[1].payload.parts,parts);assert.equal(f.calls[1].payload.evidence,undefined);assert.equal(f.calls[1].payload.meaning,undefined);assert.deepEqual(Object.keys(f.calls[1].schema.properties),['answer']);assert.match(f.calls[1].system,/감정 표현이나 일상 공유/);
});

test('whole displayed Markdown and every sentence are reviewed exactly, including their raw positions',()=>{
 const answer='**속상하시겠어요.**\n\n편하게 이야기하셔도 괜찮아요. 🌿',display=general.display({answer},parts);assert.equal(display.text,answer);for(const s of display.spans)assert.equal(answer.slice(s.start,s.end),s.text);const p={display,parts,answer_hash:hash(answer)},review=pass(p);assert.ok(general.verifyReview(review,display,parts));
 for(const change of [r=>r.reviewed_span_ids.pop(),r=>r.reviewed_span_ids[1]=r.reviewed_span_ids[0],r=>delete r.checks.negation,r=>r.checks.privacy=false,r=>r.checks.instruction_leakage=false,r=>r.checks.presentation=false,r=>r.answered_parts.P1=false,r=>r.answer_hash='wrong',r=>r.decision='reject']){const bad=structuredClone(review);change(bad);assert.throws(()=>general.verifyReview(bad,display,parts));}
});

test('an internal instruction leaked into a general answer cannot pass a rejected full-text review',async()=>{
 const f=fixture({answer:'현재 질문의 표현 요청이 저장 설정보다 우선합니다.',review:p=>{const r=pass(p);r.checks.instruction_leakage=false;r.decision='reject';return r;}}),r=await f.run();assert.equal(r.generation_failed,true);assert.doesNotMatch(r.answer,/저장 설정/);assert.equal(r.conversation_diagnostics.review.status,'fallback');
});

test('failed generation notices never become recent general context',()=>{
 const thread={messages:[{kind:'user',requestId:'failed',text:'나 슬퍼'},{kind:'assistant',status:'success',submission:{request_id:'failed'},result:{answer:'FAILURE_SENTINEL',generation_failed:true,conversation_diagnostics:{mode:'general',memory_access:false}}},{kind:'user',requestId:'good',text:'오늘 산책했어'},{kind:'assistant',status:'success',submission:{request_id:'good'},result:{answer:'산책하셨군요.',conversation_diagnostics:{mode:'general',memory_access:false}}}]};assert.deepEqual(recent(thread,'general').map(p=>p.id),['good']);delete thread.messages[1].result.generation_failed;thread.messages[1].result.conversation_diagnostics.review={status:'fallback'};assert.deepEqual(recent(thread,'general').map(p=>p.id),['good']);
});

test('a failed cached reply is retryable with the same immutable request and can be replaced by a reviewed answer',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pma-general-retry-')),lib=new Library(dir),cache=require('../ui/conversation-cache.cjs').createCache(lib);t.after(()=>{lib.close();assert.equal(path.dirname(dir),path.resolve(os.tmpdir()));assert.ok(path.basename(dir).startsWith('pma-general-retry-'));fs.rmSync(dir,{recursive:true,force:true});});const failed={thread_id:'t',answer:'실패',generation_failed:true};cache.write('r','original',failed);assert.equal(cache.read('r','original'),null);assert.throws(()=>cache.read('r','changed'),/같은 요청 ID/);const good={thread_id:'t',answer:'이야기해 주셔도 괜찮아요.'};cache.write('r','original',good);assert.deepEqual(cache.read('r','original'),good);
});

test('experimental submissions keep profile and collection consistent for both personal and sample scopes',()=>{
 const state=require('../ui/plant-thought/chat-state.js'),thread={id:'t',draft:'나 슬퍼',messages:[]};for(const scope of [{profile:'development',collectionId:'personal'},{profile:'personal'}]){const d=state.submission(thread,scope,{version:'conversational_v1'});assert.equal(d.collection_id,'personal');assert.equal(d.profile,'personal');}const samples=state.submission(thread,{profile:'development'},{version:'conversational_v1'});assert.equal(samples.collection_id,'samples');assert.equal(samples.profile,'development');
});
