'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{DatabaseSync}=require('node:sqlite');
const {ActionService}=require('../ui/action-service.cjs'),choices=require('../ui/referent-choices.cjs');
const records=[{id:'a',revision:2,text:'오전 회의는 예산을 정했다.',metadata:{title:'회의'}},{id:'b',revision:1,text:'오후 회의는 일정을 정했다.',metadata:{title:'회의'}}];
const evidence=records.map((s,i)=>({id:s.id,revision:s.revision,quote:s.text,start:0,title:s.metadata.title,ref_id:'R'+(i+1)}));
const rows=choices.sources(evidence,[]);
const proposed=[{source:'R1',label:'오전 회의',quote:records[0].text},{source:'R2',label:'오후 회의',quote:records[1].text}];
test('distinct event options must have an exact quote and distinguishable label',()=>{
 const valid=choices.options(proposed,rows);
 assert.deepEqual(valid.map(c=>c.label),['오전 회의','오후 회의']);
 assert.deepEqual(choices.named('오후 회의에서 뭘 정했지?',valid).map(c=>c.label),['오후 회의']);
 for(const wrong of [{...proposed[1],source:'R3'},{...proposed[1],label:'밤 회의'},{...proposed[1],quote:'다른 내용'},proposed[0]]){
  assert.deepEqual(choices.options([proposed[0],wrong],rows),[]);
 }
});
test('verified choices survive conversational question cleanup and a named event resolves directly',async t=>{
 const {respond}=require('../ui/goal-agent.cjs'),db=new DatabaseSync(':memory:');t.after(()=>db.close());
 const service=new ActionService({db,read:()=>({records:[]}),assertWritable(){},isThreadPurged:()=>false});
 const runtime={async chat(messages){
  const last=messages.at(-1).content;
  if(last.startsWith('{')){
   const input=JSON.parse(last);
   if(input.exchange)return {parsed:{id:'C1',title:'회의',summary:'일정'}};
   if(input.sources)return {parsed:{supported:true,answer:'출시 일정을 정했습니다.'}};
   throw Error('unexpected input');
  }
  const input=JSON.parse(messages.at(-2).content);
  if(input.phase==='goal_plan')return {parsed:{goal:last,context_summary:'회의 조회',related_turn_ids:[],task_id:'',review_proposal_ids:[],reply_guidance:'결과',missing_input:'none',steps:[{tool:'search',purpose:'회의 조회',query:'회의',target_id:'',source_turn_ids:[]}]}};
  return {parsed:{answer:'두 회의가 있어요.',question:'어느 회의가 필요하신가요?',choices:proposed,outcome:'needs_input',support:[]}};
 }};
 for(const [i,question] of ['회의에서 뭘 정했지?','오후 회의에서 뭘 정했지?'].entries()){
  const result=await respond({data:{thread_id:'t'+i,request_id:'q'+i,analysis_version:'v3.1',text:question,collection_id:'personal',conversation_ids:[]},service,runtime,
   conversation:async()=>[],getScope:async()=>({id:'personal',sources:records}),retrieve:()=>records.map(s=>({source_id:s.id,revision:s.revision,text:s.text,start:0,metadata:s.metadata}))});
  if(!i){assert.equal(result.action,'clarify');assert.equal(result.action_trace.clarification.options.length,2);}
  else {assert.equal(result.action,'answer');assert.equal(result.citations[0].source_id,'b');assert.equal(result.action_trace.clarification,undefined);}
 }
});
test('a click binds the original question to the live source and rejects stale or foreign selections',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 const service=new ActionService({db,assertWritable(){},isThreadPurged:()=>false});
 const parent={request_id:'p',thread_id:'t',collection_id:'personal',analysis_version:'v3.2'};
 service.remember(parent,{...parent,action_trace:{clarification:{question:'회의에서 뭘 정했지?',collection:'personal',options:choices.options(proposed,rows)}}});
 const data={...parent,request_id:'q',conversation_ids:['a-p'],answer_choice:{parent:'p',key:'C2'}};
 const history=[{id:'a-p',role:'assistant',scope:'personal'}],scope={id:'personal',sources:records};
 let calls=0;const runtime={async chat(messages){calls++;const input=JSON.parse(messages[1].content);assert.equal(input.question,'회의에서 뭘 정했지?');assert.equal(input.source,records[1].text);return {parsed:{answer:'일정을 정했습니다.',supported:true}};}};
 const args={data,history,scope,service,runtime,onProgress(){}};
 const result=await choices.answer(args);assert.equal(result.citations[0].source_id,'b');assert.equal(result.stored,false);
 for(const override of [{data:{...data,thread_id:'x'}},{data:{...data,collection_id:'samples'}},{history:[]},{scope:{sources:[]}},{scope:{sources:[{...records[1],revision:2}]}},{data:{...data,answer_choice:{parent:'p',key:'C3'}}}]){
  await assert.rejects(choices.answer({...args,...override}),{status:409});
 }
 assert.equal(calls,1);
});