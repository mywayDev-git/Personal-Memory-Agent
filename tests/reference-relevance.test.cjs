'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{DatabaseSync}=require('node:sqlite');
const {respond}=require('../ui/goal-agent.cjs'),{ActionService}=require('../ui/action-service.cjs');
const history=[
 ['u-first','user','발표는 금요일이야.'],['u-new','user','정정할게. 목요일이야.'],['u-name','user','발표 담당은 민수야.'],
 ['u-other','user','다른 자료함 전용']
].map(([id,role,text])=>({id,role,text,scope:id==='u-other'?'samples':'personal'}));
test('only a supporting turn tied to a retained core turn is passed, with literal evidence',async()=>{
 const {assess}=require('../ui/reference-relevance.cjs');
 const turns=[{id:'a1',role:'assistant',text:'목요일로 바꿀까요?'},{id:'u2',role:'user',text:'응, 그걸로 해.'},{id:'u3',role:'user',text:'담당은 민수야.'}];
 const result=await assess('최종 요일은?',turns,async phase=>phase==='reference_goal'?{deliverable:'최종 요일',fields:['time'],recording_request:false}:{
  core_keys:['T1','T2'],supporting:[{key:'T0',for_key:'T1'}],notes:{
   T0:{fields:['time'],reason:'동의의 대상',quote:'목요일'},T1:{fields:['time'],reason:'사용자 확정',quote:'응, 그걸로 해.'},
   T2:{fields:['person'],reason:'담당만 언급',quote:'민지'}
  }
 });
 assert.deepEqual(result.rows.map(r=>r.level),['supporting','core','exclude']);
 assert.equal(result.rows[2].quote,'');
});
test('general questions can proceed with no core or prior evidence',async()=>{
 const {assess}=require('../ui/reference-relevance.cjs');
 const result=await assess('비유를 쉽게 설명해 줘.',[],async phase=>{
  assert.equal(phase,'reference_goal');return {deliverable:'일반 설명',fields:['open'],recording_request:false};
 });
 assert.deepEqual(result.rows,[]);
});
for(const version of ['v3.1','v3.2']){
 test(version+' exposes relevance separately from delivered and cited turns',async t=>{
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());
  const service=new ActionService({db,read:()=>({records:[]}),assertWritable(){},isThreadPurged:()=>false});
  const data={thread_id:'r',request_id:'test',text:'최종 발표 일정으로 공지 한 줄 써줘.',analysis_version:version,inspect:true,collection_id:'personal',conversation_ids:history.slice(0,3).map(r=>r.id)};
  const runtime={async chat(messages,schema){
   assert.doesNotMatch(JSON.stringify(messages),/다른 자료함 전용/);
   const last=messages.at(-1).content;
   if(last.startsWith('{')){
    const input=JSON.parse(last);
    if(input.answer)return {parsed:{fulfilled:true,reason:'요청한 한 줄 공지를 작성함'}};
    if(input.exchange)return {parsed:{id:'C1',title:'발표',summary:'발표 일정과 담당'}};
    if(input.categories)return {parsed:{ids:['C1']}};
    if(input.items)return {parsed:{core_keys:['T1','T2'],supporting:[{key:'T0',for_key:'T1'}],notes:Object.fromEntries(input.items.map(item=>[item.key,{fields:[item.key==='T2'?'person':'time'],reason:'일정과의 관련성',quote:item.text}]))}};
    return {parsed:{deliverable:'최종 일정 공지 한 줄',fields:['time','person'],recording_request:false}};
   }
   const input=JSON.parse(messages.at(-2).content);
   assert.equal(last.endsWith(data.text),true);
   if(version==='v3.2'){
    assert.doesNotMatch(JSON.stringify(messages),/민수/);
    assert.equal(input.current_request_goal.deliverable,'최종 일정 공지 한 줄');
    assert.deepEqual(input.current_request_goal.references.map(r=>r.level),['supporting','core']);
   }else assert.match(JSON.stringify(messages),/민수/);
   if(input.phase==='goal_plan')return {parsed:{goal:data.text,context_summary:'일정',related_turn_ids:['u-new'],task_id:'',review_proposal_ids:[],reply_guidance:'한 줄',missing_input:'none',steps:[]}};
   assert.ok(schema.properties.used_turn_ids);
   return {parsed:{answer:'발표는 목요일입니다.',outcome:'answered',support:[],question:'',used_turn_ids:['u-new']}};
  }};
  const result=await respond({data,runtime,service,conversation:async()=>history,getScope:async()=>({id:'p',sources:[]}),retrieve:()=>[]});
  const rows=result.action_trace.reference_review.rows;
  assert.deepEqual(rows.map(r=>[r.id,r.delivered,r.used]),[['u-first',true,false],['u-new',true,true],['u-name',version==='v3.1',false]]);
  assert.equal(result.action_trace.reference_review.fulfillment.fulfilled,true);
  assert.equal(result.answer,'발표는 목요일입니다.');
 });
}
