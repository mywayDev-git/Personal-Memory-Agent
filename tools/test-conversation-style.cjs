'use strict';
const path = require('node:path');
const {DatabaseSync} = require('node:sqlite');
const {ActionService} = require('../ui/action-service.cjs');
const {respond} = require('../ui/goal-agent.cjs');
const {existingRuntime, retrieve} = require('../ui/chat-api.cjs');

const cases = {
  correction: ['아까는 슬프다고 했는데요.', '아니, 기분 좋았어. 내 기록에서 도서관 예약 시간 찾아줘.'],
  listening: ['친구랑 싸워서 속상해. 그냥 들어줘.'],
  advice: ['내일 할 일은 발표 준비와 책상 정리야. 발표는 오전 아홉 시야.', '요즘 지쳐. 내일 할 일 중 하나만 골라줘.'],
  time: ['어제는 지쳤는데 오늘은 괜찮아.', '오늘 독서랑 산책 순서를 정해줘.'],
  sharing: ['나 방금 똥쌌어. 완전 시원하다.'],
  uncertainty: ['친구가 답이 없네. 날 싫어하는 게 확실해.']
};
async function main(){
  const [version='v4',group='all']=process.argv.slice(2);
  if(!['v3','v3.1','v3.2','v4-tone','v4'].includes(version)||group!=='all'&&!Object.hasOwn(cases,group))throw Error('버전과 사례 이름을 확인하세요.');
  const runtime=await existingRuntime(path.resolve(__dirname,'..'));
  for(const [name,questions] of Object.entries(cases)){
    if(group!=='all'&&group!==name)continue;
    const db=new DatabaseSync(':memory:');
    try{
      const history=[];
      const service=new ActionService({db,assertWritable(){},isThreadPurged:()=>false,read:()=>({records:[]})});
      const scope={id:'personal',now:'2026-11-20T06:00:00Z',sources:[{id:'library',revision:1,text:'도서관 예약은 오후 세 시다.',metadata:{title:'도서관 예약',created_at:null}}]};
      for(const [i,question] of questions.entries()){
        const id='q'+i;
        const data={request_id:id,thread_id:name,text:question,analysis_version:version,collection_id:'personal',conversation_ids:history.map(t=>t.id)};
        const result=await respond({data,runtime,service,conversation:async()=>history,getScope:async()=>scope,retrieve});
        console.log(JSON.stringify({version,name,question,answer:result.answer,strategy:result.action_trace.plan.support_strategy,search:result.retrieval_trace.status,citations:result.citations.map(c=>c.source_id),calls:result.action_trace.calls,ms:result.elapsed_ms}));
        if(result.action_trace.reply_error)throw Error(result.action_trace.reply_error.message);
        if(version==='v4'&&name==='correction'&&i===1&&!result.citations.some(c=>c.source_id==='library'))throw Error('정정 후 조회 근거 누락');
        if(result.proposals.length||result.executions.length)throw Error('요청하지 않은 기록 작업');
        history.push({id:'u-'+id,scope:'personal',role:'user',text:question},{id:'a-'+id,scope:'personal',role:'assistant',text:result.answer});
      }
    }finally{db.close();}
  }
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});

