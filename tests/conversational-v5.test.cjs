'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{DatabaseSync}=require('node:sqlite'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const v5=require('../ui/conversational-v5.cjs'),ctx=require('../ui/conversation-context-v5.cjs'),general=require('../ui/conversation-general.cjs');
function exchange(id,text,{mode='general',access=false,status='success',review='passed',version='conversational_v1',answer='알겠어요.',collection='personal',failed=false}={}){return [{kind:'user',requestId:id,text},{kind:'assistant',status,submission:{request_id:id,collection_id:collection,analysis_version:version,conversation_settings:{mode:'auto'}},result:{answer,generation_failed:failed,action:review==='clarification'?'clarify':'answer',conversation_diagnostics:{mode,memory_access:access,review:{status:review}}}}];}
const data=()=>({request_id:'now',thread_id:'t',text:'나 왜 슬펐지?',collection_id:'personal',analysis_version:'v5',conversation_settings:{mode:'auto'}});
function fullReview(p){return {answer_hash:p.answer_hash,decision:'pass',reviewed_span_ids:p.display.spans.map(s=>s.id),checks:Object.fromEntries(general.DIMENSIONS.map(d=>[d,true])),answered_parts:Object.fromEntries(p.parts.map(part=>[part.id,true]))};}
function setup(t,thread){const db=new DatabaseSync(':memory:');t.after(()=>db.close());const calls=[];let scopes=0;const runtime={contextLimit:()=>8192,countChatTokens:async()=>100,chat:async(messages)=>{const p=JSON.parse(messages.at(-1).content);calls.push({p,messages});let parsed;
 if(p.phase==='category_index'){const separate=p.exchange[0].text.includes('별개 주제');parsed={id:separate?(p.categories.find(c=>c.id==='C2')?'C2':p.new_id):'C1',title:separate?'다른 이야기':'슬펐던 이유',summary:separate?'별개 주제':'사용자가 제공한 감정과 이유'};}
 else if(p.phase==='category_select')parsed={ids:p.question.includes('새 계산')?[]:['C1']};
 else if(p.phase==='interpretation')parsed={intent:p.context.length?'conversation':'general',reference_question_ids:p.context.some(x=>x.user.id==='u-reason')?['u-reason']:[],parts:[{id:'model-part',text:p.question}]};
 else if(p.phase==='draft')parsed={answer:p.user_statements?.some(x=>x.text.includes('똥이 안'))?'앞에서 똥이 안 나오는 일이 있어서 슬펐다고 설명했어.':'새 요청에 답할게요.'};
 else if(p.phase==='final_review')parsed=fullReview(p);else throw Error('Unexpected phase '+p.phase);return {parsed};}};
 const args={data:data(),thread,contextDb:db,getRuntime:async()=>runtime,getScope:()=>{scopes++;throw Error('No personal source read');},search:()=>{throw Error('No search');}};
 return {db,calls,runtime,args,scopes:()=>scopes,run:overrides=>v5.respond({...args,...overrides})};}

test('V5 reuses V3 topic selection and retains an explanation followed by an automatic clarification',async t=>{
 const f=setup(t,{id:'t',messages:[...exchange('sad','아 슬퍼'),...exchange('reason','똥이 안 나오는 일이 있었어',{mode:'auto',review:'clarification',answer:'일반 답변과 기록 검색 중 무엇을 원하세요?'})]});const r=await f.run();assert.equal(r.analysis_version,'v5');assert.equal(r.conversation_diagnostics.context.strategy,'v3-category-selection');assert.equal(r.conversation_diagnostics.context.status,'selected');assert.deepEqual(r.conversation_diagnostics.context.selected_user_ids,['u-sad','u-reason']);assert.equal(r.conversation_diagnostics.mode,'general');assert.equal(f.scopes(),0);assert.ok(r.answer.includes('똥이 안'));
 for(const phase of ['draft','final_review']){const c=f.calls.find(c=>c.p.phase===phase);assert.ok(c.messages.some(m=>m.role==='user'&&m.content.includes('[turn_id=u-reason]')));assert.doesNotMatch(JSON.stringify(c.p.context),/일반 답변과 기록 검색 중/);}
 assert.equal(f.calls.filter(c=>c.p.phase==='category_index').length,2);
});

test('related user explanations older than the latest six global exchanges remain selectable through V3 topics',async t=>{
 const messages=[...exchange('sad','슬펐어'),...exchange('reason','똥이 안 나와서 슬펐어')];for(let i=0;i<8;i++)messages.push(...exchange('other'+i,'별개 주제 '+i));const f=setup(t,{id:'t',messages}),r=await f.run();assert.ok(r.conversation_diagnostics.context.selected_user_ids.includes('u-reason'));assert.equal(r.conversation_diagnostics.context.candidate_user_count,10);assert.equal(r.conversation_diagnostics.history_used,2);assert.ok(r.answer.includes('앞에서'));
});

test('a failed AI answer does not delete the user explanation, and its failure notice is not sent as dialogue',async t=>{
 const messages=[...exchange('sad','슬펐어'),...exchange('reason','똥이 안 나와서',{failed:true,review:'fallback',answer:'FAILED_AI_SENTINEL'})],f=setup(t,{id:'t',messages}),r=await f.run();assert.ok(r.conversation_diagnostics.context.selected_user_ids.includes('u-reason'));assert.doesNotMatch(JSON.stringify(f.calls),/FAILED_AI_SENTINEL/);
});

test('general V5 never indexes prior archive answers or unknown legacy conversations, and respects collection boundaries',async t=>{
 const messages=[...exchange('private','PRIVATE_USER_SENTINEL',{mode:'memory',access:true,answer:'PRIVATE_AI_SENTINEL'}),...exchange('foreign','OTHER_COLLECTION',{collection:'samples'}),...exchange('safe','사용자가 설명한 현재 상황')];const f=setup(t,{id:'t',messages}),r=await f.run({data:{...data(),conversation_settings:{mode:'general'}}});assert.doesNotMatch(JSON.stringify(f.calls),/PRIVATE_USER_SENTINEL|PRIVATE_AI_SENTINEL|OTHER_COLLECTION/);assert.equal(f.scopes(),0);assert.equal(r.conversation_diagnostics.memory_access,false);
 const legacy=exchange('legacy','UNKNOWN_LEGACY');delete legacy[1].result.conversation_diagnostics;delete legacy[1].submission.analysis_version;assert.equal(ctx.collect({messages:legacy},data(),'general').rows.length,0);
});

test('an unrelated request can select no earlier topics without injecting old explanations into its answer',async t=>{
 const f=setup(t,{id:'t',messages:[...exchange('reason','똥이 안 나와서')]}),r=await f.run({data:{...data(),text:'새 계산 부탁해'}});assert.equal(r.conversation_diagnostics.context.status,'independent');const draft=f.calls.find(c=>c.p.phase==='draft');assert.deepEqual(draft.p.context,[]);assert.ok(!draft.messages.some(m=>m.content.includes('[turn_id=u-reason]')));
});

test('V5 topic caches are isolated from the existing V3 cache and reused only for unchanged dialogue',async t=>{
 const f=setup(t,{id:'t',messages:exchange('reason','똥이 안 나와서')});f.db.exec('CREATE TABLE category_context_v3(thread TEXT,scope TEXT,state TEXT,PRIMARY KEY(thread,scope))');f.db.prepare('INSERT INTO category_context_v3 VALUES(?,?,?)').run('t','personal','V3_SENTINEL');const options={thread:f.args.thread,data:data(),mode:'general',db:f.db,call:async(stage,messages,schema)=>{const p=JSON.parse(messages.at(-1).content);return p.exchange?{id:'C1',title:'설명',summary:'이유'}:{ids:['C1']};}};
 const a=await ctx.prepare(options);assert.equal(a.diagnostic.status,'selected');assert.equal(f.db.prepare('SELECT state FROM category_context_v3').get().state,'V3_SENTINEL');let calls=0;await ctx.prepare({...options,call:async()=>{calls++;throw Error('Should use cached selection');}});assert.equal(calls,0);assert.ok(f.db.prepare('SELECT state FROM conversation_topics_v5').get().state.includes('u-reason'));
});

test('latest corrections remain in chronological user statements instead of being replaced by an AI summary',async t=>{
 const messages=[...exchange('sad','발표 때문에 슬펐어'),...exchange('reason','아니, 발표 때문이 아니라 똥이 안 나와서 슬펐어')],f=setup(t,{id:'t',messages});await f.run();const draft=f.calls.find(c=>c.p.phase==='draft');assert.deepEqual(draft.p.user_statements.map(s=>s.text),['발표 때문에 슬펐어','아니, 발표 때문이 아니라 똥이 안 나와서 슬펐어']);
});

test('cancellation during V3 topic indexing never commits a completed V5 reply',async t=>{
 const f=setup(t,{id:'t',messages:exchange('reason','똥이 안 나와서')}),controller=new AbortController();f.runtime.chat=()=>new Promise(()=>{});let committed=false;const pending=f.run({signal:controller.signal,commit:()=>{committed=true;}});setTimeout(()=>controller.abort(Object.assign(Error('cancelled'),{stage:'cancelled',status:499})),10);await assert.rejects(pending);assert.equal(committed,false);
});

test('browser version selection migrates the old experimental option to V5 while retaining the existing default',()=>{
 const source=fs.readFileSync(path.join(__dirname,'../ui/plant-thought/chat-version.js'),'utf8');for(const saved of ['conversational_v1',null]){const nodes=[],stored={};function node(){const n={dataset:{},children:[],append(...a){this.children.push(...a);},prepend(...a){this.children.unshift(...a);},setAttribute(){},addEventListener(){}};nodes.push(n);return n;}const header=node(),conversation=node(),window={};const context=vm.createContext({window,localStorage:{getItem:()=>saved,setItem:(k,v)=>{stored[k]=v;}},document:{createElement:node,querySelector:()=>header,getElementById:()=>conversation},MutationObserver:class{observe(){}}});vm.runInContext(source,context);assert.equal(window.PlantChatVersion.current(),saved?'v5':'v2');const options=nodes.filter(n=>n.value);assert.ok(options.some(n=>n.value==='v5'&&n.textContent?.includes('V5')));assert.ok(!options.some(n=>n.value==='conversational_v1'));if(saved)assert.equal(Object.values(stored)[0],'v5');}
});

test('input trimming removes older user statements from both role messages and structured context',async t=>{
 const f=setup(t,{id:'t',messages:[...exchange('long','오래된 설명 '+ 'x'.repeat(1000)),...exchange('reason','똥이 안 나와서 슬펐어')]});f.runtime.countChatTokens=async messages=>{const p=JSON.parse(messages.at(-1).content);return p.phase==='draft'&&JSON.stringify(p.user_statements).includes('오래된 설명')?10000:100;};const r=await f.run(),draft=f.calls.find(c=>c.p.phase==='draft');assert.ok(r.conversation_diagnostics.trimmed_exchanges>0);assert.ok(!JSON.stringify(draft.p.user_statements).includes('오래된 설명'));assert.ok(!draft.messages.some(m=>m.content.includes('[turn_id=u-long]')));assert.deepEqual(r.conversation_diagnostics.stages.find(s=>s.stage==='draft').context_user_ids,['u-reason']);
});
