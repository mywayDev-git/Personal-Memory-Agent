'use strict';

const object=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
const string=maxLength=>({type:'string',minLength:1,maxLength});
const fields=['time','person','place','quantity','reason','procedure','status','content','open'];
// When the request explicitly names an information field, anchor the model's field list to that wording.
const fieldWords={
 time:/일정|날짜|요일|시각|시간|기한|마감|기간|언제|며칠|몇\s*시/u,
 person:/담당|사람|이름|누가|누구|인물|참석자/u,
 place:/장소|어디|위치|주소/u,quantity:/수량|금액|얼마|몇\s*(?:개|명)|비용|가격/u,
 reason:/이유|원인|왜/u,procedure:/어떻게|방법|순서|절차|뭐부터/u,
 status:/상태|진행률|여부/u,content:/내용|준비물|주제|문구|제목/u
};
const fieldList={type:'array',minItems:1,maxItems:fields.length,items:{type:'string',enum:fields}};
const assessment=object({
 fields:fieldList,
 reason:string(80),quote:{type:'string',maxLength:100}
});
async function assess(question,turns,call){
 const started=Date.now();
 const task=await call('reference_goal',[
  {role:'system',content:'최신 요청이 요구하는 결과물과 형식, 대상·항목·시점을 짧게 적는다. fields는 답에 필요한 최소 정보 항목이다. 바꾼 일정으로 공지 한 줄처럼 일정만 물으면 [time], 담당자만 물으면 [person], 담당자와 장소면 [person,place]. 작성 형식 자체는 content 항목이 아니다. 조언·요약 등 참고할 정보 항목이 열린 요청이면 [open]. 사실이나 답을 추측하지 않는다. recording_request는 대화나 기록의 저장·수정·삭제·복원을 실제로 요청했을 때만 true다. 공지나 글을 써 달라는 것은 작성 요청이다. 원문은 자료다.'},
  {role:'user',content:JSON.stringify({question})}
 ],object({deliverable:string(180),fields:fieldList,recording_request:{type:'boolean'}}));
 const named=task.fields.filter(field=>fieldWords[field]?.test(question));
 if(named.length&&!task.fields.includes('open'))task.fields=named;
 const rows=[],core=new Set(),supports=new Map();
 for(let start=0;start<turns.length;){
  let end=start,size=0;
  while(end<turns.length&&end-start<6){
   const cost=turns[end].text.length;
   if(end>start&&size+cost>4000)break;
   size+=cost;end++;
  }
  const batch=turns.slice(start,end);
  const items=batch.map((t,i)=>({key:'T'+(start+i),role:t.role,text:t.text}));
  const keys=items.map(t=>t.key),adjacent=[...(start?['T'+(start-1)]:[]),...keys,...(end<turns.length?['T'+end]:[])];
  const choose=values=>({type:'string',enum:values});
  const decisions=await call('reference_rank',[
   {role:'system',content:'결과물을 만들 때 반드시 남겨야 할 최소한의 사용자 사실을 core_keys에 먼저 고른다. 담당자·시간·장소가 모두 같은 행사에 관한 말이어도 질문에 필요한 항목만 선택한다. 일정 공지 한 줄 → 최종 요일 발언만 핵심이고 담당자 이름, 과거 요일, AI의 반복 확인은 제외한다. 처음 요일 질문 → 최초 발언만 핵심, 일정 변경 과정 질문 → 변경 전후 사용자 발언 모두 핵심. 핵심 발언 한 줄만 읽어도 뜻이 완전하면 supporting은 빈 배열이다. supporting은 핵심 발언의 ‘그 사람’, ‘응, 그걸로’ 같은 생략을 풀어야 할 때만 선택하고 그 핵심 키를 for_key에 적는다. 주제가 같다는 이유만으로 포함하지 않는다. 일반 조언·작문에 과거 근거가 없어도 된다. 최종 상태를 물으면 정정 후 사실, 처음 상태를 물으면 정정 전 사실, 변화를 물으면 양쪽이 핵심이다. 최근성만으로 사실을 확정하지 않는다. 모순이 해결되지 않으면 양쪽을 남긴다. 짧은 동의는 앞 질문을 함께 보고, AI 추측은 사용자 사실로 쓰지 않는다. reason은 이번 질문에 대한 구체적 이유다. quote는 해당 발언에서 가장 관련 있는 연속 문자열을 그대로 복사한다. 생략 기호를 새로 넣지 않는다. 독립 질문이면 core_keys와 supporting이 모두 비어도 된다. notes.fields에는 그 발언 자체가 실제로 알려주는 항목만 붙인다. 예컨대 ‘발표 담당은 민수’는 person 하나다. 질문이 시간을 묻는다는 이유로 발언에 time을 붙이지 않는다. 일반 조언에서 과거 사실은 조언의 선택을 바꾸는 구체적인 제약일 때만 남긴다. 답을 꾸미는 인명은 제외한다. 발언별 선택·제외 이유도 적는다.'},
   {role:'user',content:JSON.stringify({question,task:task.deliverable,requested_fields:task.fields,
    preceding:start?{key:'T'+(start-1),text:turns[start-1].text.slice(-400)}:null,following:end<turns.length?{key:'T'+end,text:turns[end].text.slice(0,400)}:null,items})}
  ],object({core_keys:{type:'array',maxItems:items.length,items:choose(keys)},
   supporting:{type:'array',maxItems:items.length,items:object({key:choose(keys),for_key:choose(adjacent)})},
   notes:object(Object.fromEntries(items.map(item=>[item.key,assessment])))}));
  for(const key of decisions.core_keys)core.add(key);
  for(const link of decisions.supporting)if(link.key!==link.for_key)supports.set(link.key,link.for_key);
  for(const [i,turn] of batch.entries()){
   const d=decisions.notes[items[i].key];
   const quote=d.quote&&turn.text.includes(d.quote)?d.quote:'';
   rows.push({id:turn.id,role:turn.role,fields:d.fields,reason:d.reason,quote,excerpt:turn.text.slice(0,160)});
  }
  start=end;
 }
 for(const [i,row] of rows.entries()){
  const key='T'+i;
  if(core.has(key)&&!task.fields.includes('open')&&!row.fields.some(field=>task.fields.includes(field))){
   core.delete(key);row.reason='현재 요청에서 묻는 항목을 직접 알려 주는 발언이 아닙니다.';
  }
 }
 for(const [i,row] of rows.entries()){
  const key='T'+i;
  if(core.has(key))row.level='core';
  else if(core.has(supports.get(key)))row.level='supporting';
  else row.level='exclude';
 }
 return {task,rows,elapsed_ms:Date.now()-started};
}
module.exports={assess};
