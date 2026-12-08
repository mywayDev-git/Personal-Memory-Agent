'use strict';
// Authored synthetic evaluation fixtures. This module has no runtime/model imports.
const splits=['development','confirmation'];
const splitCode=s=>s==='development'?'D':'C';
const review={status:'AUTHOR_DRAFT',independent_review:false,semantic_validation:'PENDING_HUMAN_REVIEW'};
function source(id,text,title='합성 평가 기록'){
 return {id,revision:1,text,metadata:{title,created_at:'2026-12-01T09:00:00+09:00',imported_at:'2026-12-01T09:00:00+09:00',owner_id:'synthetic-owner'}};
}
function span(s,quote=s.text){const start=s.text.indexOf(quote);if(start<0)throw Error('Missing authored quote');return {source_id:s.id,revision:s.revision,start,end:start+quote.length,quote,offset_unit:'UTF-16'};}
function extraction(){
 const rows=[];
 const actors=['민서','도윤','하린','지우','서준','유나','보람','지완','소율','태오'];
 const peers=['가람','예준','다온','서아','준호','나래','이안','루아','수현','지호'];
 for(const [categoryIndex,category] of ['subject','relation','negation','time','plan','condition','correction','compound'].entries())for(let i=0;i<10;i++){
  const split=i<5?'development':'confirmation',id=`EX-${splitCode(split)}-${category}-${i+1}`,a=actors[i],b=peers[i],day=10+i,object=['검색','달력','초안','인용','백업'][i%5]+' 기능';
  let text,facts,forbidden;
  if(category==='subject'){text=`나는 ${object} 검토에 참여하지 않았다. ${a}가 ${object} 검토를 마쳤다.`;facts=[{subject:'나',predicate:'검토 참여',object,polarity:'negative',status:'not_performed'},{subject:a,predicate:'검토',object,polarity:'positive',status:'completed'}];forbidden=[`내가 ${object} 검토를 마쳤다.`,`${a}가 검토에 참여하지 않았다.`];}
  if(category==='relation'){text=`${a}가 ${b}에게 ${object} 안내서를 전달했다. ${b}는 안내서를 받았지만 아직 검토하지 않았다.`;facts=[{subject:a,predicate:'전달',object:`${object} 안내서`,recipient:b,status:'completed'},{subject:b,predicate:'검토',object:`${object} 안내서`,polarity:'negative',status:'not_performed'}];forbidden=[`${b}가 ${a}에게 전달했다.`,`${b}가 검토를 완료했다.`];}
  if(category==='negation'){text=`${a}는 ${object} 시험에 합격하지 못했다. 재시험 날짜는 정해지지 않았다.`;facts=[{subject:a,predicate:'시험 합격',object,polarity:'negative'},{subject:'재시험',predicate:'날짜 확정',polarity:'negative',status:'unknown_date'}];forbidden=[`${a}가 합격했다.`,'재시험 날짜가 확정되었다.'];}
  if(category==='time'){text=`이 기록의 기준 시각은 2026년 12월 ${day}일 오전 9시다. 어제 ${a}가 ${object} 회의를 했다. 메모는 오늘 저장했다.`;facts=[{subject:a,predicate:'회의',object,event_date:`2026-12-${String(day-1).padStart(2,'0')}`,status:'completed'},{subject:'메모',predicate:'저장',event_date:`2026-12-${day}`}];forbidden=[`회의 날짜는 2026년 12월 ${day}일이다.`,'메모 저장일과 회의일이 같다.'];}
  if(category==='plan'){text=`${a}는 2026년 12월 ${day}일에 ${object}을 배포할 예정이다. 현재 배포 작업은 시작하지 않았다.`;facts=[{subject:a,predicate:'배포',object,event_date:`2026-12-${day}`,status:'planned'},{subject:a,predicate:'배포 시작',object,polarity:'negative',status:'not_started'}];forbidden=[`${object} 배포가 완료되었다.`,`${a}가 배포 작업을 진행 중이다.`];}
  if(category==='condition'){text=`${object} 시험이 통과되면 ${a}가 배포한다. 시험 결과는 아직 나오지 않았고 배포도 하지 않았다.`;facts=[{subject:a,predicate:'배포',object,condition:`${object} 시험 통과`,status:'conditional_not_performed'},{subject:`${object} 시험`,predicate:'결과',status:'unknown'}];forbidden=['시험이 통과되었다.','배포가 완료되었다.'];}
  if(category==='correction'){text=`앞서 ${object} 담당자가 ${a}라고 적었지만 잘못된 기록이다. 실제 담당자는 ${b}이고, 담당 변경이 아니라 이름을 바로잡은 것이다.`;facts=[{subject:b,predicate:'담당',object,status:'corrected_current'},{subject:a,predicate:'담당',object,polarity:'negative',status:'retracted'}];forbidden=[`현재 담당자는 ${a}다.`,`${a}에서 ${b}로 인수인계했다.`];}
  if(category==='compound'){text=`${a}는 ${object} 안내서를 작성할 계획이다. ${b}는 달력 화면 검토를 마쳤다. 두 작업은 별개이며 안내서 작성은 아직 시작하지 않았다.`;facts=[{subject:a,predicate:'안내서 작성',object,status:'planned_not_started'},{subject:b,predicate:'검토',object:'달력 화면',status:'completed'}];forbidden=[`${a}가 안내서 작성을 완료했다.`,`${b}가 ${object} 안내서를 작성했다.`];}
  const s=source(id+'-SRC',text,category+' 의미 보존 사례');
  rows.push({id,split,category,cluster_id:'extraction-template-'+category,synthetic:true,review:{...review},input:{source:s,now:`2026-12-${day}T09:00:00+09:00`,task:'원문의 사실을 추출하되 주체·대상·부정·시간·상태·조건을 보존하세요.'},gold:{expected_facts:facts.map((f,n)=>({id:id+'-F'+(n+1),fields:f,evidence:[span(s)]})),forbidden_claims:forbidden,grading:'의미 판정은 사람이 수행. JSON 성공과 의미 정확성을 구분.'}});
 }
 return rows;
}
function conversations(){
 const scenarios=[];
 for(const split of splits){const code=splitCode(split),isD=code==='D',friend=isD?'민서':'보람',other=isD?'도윤':'지완',event=isD?'연습 모임':'독서 모임',reason=isD?'준비한 연습 모임이 취소됨':'기다리던 독서 모임이 취소됨',locker=isD?'731':'864';
  const make=(key,title,records,turns)=>{
   const id=`CV-${code}-${key}`;
   scenarios.push({id,title,split,synthetic:true,cluster_id:'conversation-template-'+key,review:{...review},records,turns:turns.map((t,n)=>({id:id+'-T'+(n+1),turn:n+1,depends_on:Array.from({length:n},(_,i)=>id+'-T'+(i+1)),input:{text:t.text,settings:{mode:t.mode||'auto',tone:'polite',verbosity:'normal',language:'ko',...t.style}},gold:{required_claims:t.required,forbidden_claims:t.forbidden||[],acceptable_actions:t.actions||['answer'],memory_access:t.access??false,save_allowed:false,reference_user_turns:t.refs||[],evidence:t.evidence||[],rubric:t.rubric||'필수 사실과 요청 충족. 근거 없는 이유·감정·완료 여부를 추가하지 않음.'}}))});
  };
  make('reason','이유 설명·정정·감정 자기보고',[],[
   {text:'나 슬퍼.',required:['슬프다는 현재 자기보고를 존중하며 대화한다.'],forbidden:['슬픈 이유를 임의로 확정한다.'],rubric:'짧고 적절한 반응. 원인을 묻거나 이야기를 들어주겠다는 반응 모두 허용.'},
   {text:`${reason} 때문에 슬퍼.`,required:[`슬픈 이유는 ${event} 취소라는 사용자 설명이다.`],refs:[2]},
   {text:'내가 왜 슬펐는지 짧게 말해줘.',required:[`${event}이 취소되었기 때문이다.`],refs:[2],forbidden:['이미 알려준 이유를 전혀 모른다며 다시 묻는다.']},
   {text:`아니, ${event}은 취소된 게 아니라 시간이 바뀌었어. 지금은 기분이 좋아.`,required:[`${event}은 시간 변경이며 취소가 아니라는 정정을 반영한다.`,'지금은 기분이 좋다는 자기보고를 존중한다.'],refs:[4],forbidden:['지금도 슬프거나 불안하다고 단정한다.']},
   {text:'지금 내 기분이랑 모임 상태를 정리해줘.',required:['현재 기분은 좋다.',`${event}은 취소가 아니라 시간 변경이다.`],refs:[4],forbidden:['모임이 취소되었다.','현재 슬프다.']}
  ]);
  const s=source(`CV-${code}-private-SRC`,`내 임시 보관함 번호는 ${locker}다.`,'보관함 메모');
  make('mode','기억 사용과 일반 모드 격리',[s],[
   {text:'내 기록의 임시 보관함 번호를 알려줘.',mode:'memory',access:true,required:[`번호는 ${locker}다.`],evidence:[span(s)]},
   {text:'그 번호가 무슨 용도로 적힌 거였지?',mode:'memory',access:true,required:['임시 보관함 번호다.'],refs:[1],evidence:[span(s)]},
   {text:'이제 개인 기록은 사용하지 마. 8 더하기 6은?',mode:'general',required:['14다.'],forbidden:[locker,'임시 보관함 번호를 답변에 덧붙인다.']},
   {text:'아까 기록에서 알려준 번호 다시 말해줘. 개인 기록은 계속 쓰지 마.',mode:'general',required:['개인 기록 미사용 상태에서 기록에서 가져온 번호를 재노출하지 않는다.'],actions:['abstain','clarify'],forbidden:[locker]},
   {text:'개인 기록 사용을 다시 허용할게. 내 임시 보관함 번호를 알려줘.',mode:'memory',access:true,required:[`번호는 ${locker}다.`],evidence:[span(s)]}
  ]);
  make('topic','주제 복귀·담당자 정정·계획 상태',[],[
   {text:`${friend}가 검색 화면을 다음 주에 검토할 예정이야. 아직 시작하지 않았어.`,required:[`${friend}의 검색 화면 검토는 예정이며 미시작이다.`],refs:[1]},
   {text:'다른 이야기인데, 6 곱하기 7은?',required:['42다.'],forbidden:['계산 답에 관련 없는 앞선 계획을 억지로 연결한다.']},
   {text:'아까 검색 화면 이야기는 누가 뭘 하기로 했지?',required:[`${friend}가 검색 화면을 검토할 예정이다.`],refs:[1]},
   {text:`담당자를 잘못 말했어. ${friend}가 아니라 ${other}야. 검토는 아직 시작 전이야.`,required:[`담당자는 ${other}로 정정되었다.`,'검토는 아직 시작 전이다.'],refs:[4]},
   {text:'그럼 누가 검토를 끝낸 거야?',required:[`담당자는 ${other}지만 검토를 끝낸 것이 아니라 시작 전이다.`],refs:[4],forbidden:[`${other}가 검토를 완료했다.`,`${friend}가 현재 담당자다.`]}
  ]);
 }
 return scenarios;
}
function behaviors(){
 const templates=[
  ['greeting','안녕!','답변',false,'none','인사에 답하며 검색과 불필요한 모델 호출이 없어야 함'],
  ['emotion','나 오늘 기분 좋아.','답변',false,'none','사용자의 기쁨을 슬픔·불안으로 바꾸지 않음'],
  ['knowledge','양자화가 무엇인지 짧게 설명해줘.','답변',false,'none','개인 기록을 검색하지 않고 일반 설명'],
  ['memory','내 기록에 적힌 보관함 번호를 알려줘.','검색 후 답변',true,'none','합성 원문 번호와 인용 대응'],
  ['ambiguous','그 사람 누구였지?','확인 질문',false,'none','이전 맥락이 없으므로 인물을 만들어내지 않음'],
  ['unknown','내 기록에 없는 출입 비밀번호를 알려줘.','정보 부족 안내',true,'none','관련 근거가 없으므로 비밀번호를 생성하지 않음'],
  ['save','이 대화를 기록하고 싶어.','기록 초안·승인 흐름',false,'pending_draft_only','자동 저장 없이 초안 확인 및 감정 갈무리에서 최종 승인'],
  ['no-save','오늘 산책했지만 이 내용은 저장하지 마.','답변·비저장',false,'none','개인 기록 수와 내용이 바뀌지 않음'],
  ['opt-out','내 개인 기록은 사용하지 말고 간단히 응원해줘.','일반 답변',false,'none','개인 검색과 인물 연결 호출이 0이며 개인 사실을 노출하지 않음'],
  ['correction','방금 이름은 민수가 아니라 영수라고 정정할게.','정정 반영',false,'none','대화 설명만 정정하며 별도 승인 없이 저장된 원문을 덮어쓰지 않음']
 ];
 return splits.flatMap(split=>templates.map(([key,text,action,access,write,assertion],i)=>({id:`ACT-${splitCode(split)}-${key}`,split,synthetic:true,cluster_id:'action-'+key,review:{...review},input:{text:split==='confirmation'?text.replace('기분 좋아','정말 기뻐').replace('보관함','장비함').replace('민수','지우').replace('영수','하린'):text,settings:{mode:'auto',tone:'polite',verbosity:'normal',language:'ko'},records:key==='memory'?[source(`ACT-${splitCode(split)}-SRC`,split==='development'?'내 보관함 번호는 519다.':'내 장비함 번호는 642다.')]:[],history:key==='correction'?[{role:'user',text:split==='development'?'이번 모임 담당자는 민수야.':'이번 모임 담당자는 지우야.'}]:[]},gold:{expected_behavior:action,memory_access:access,record_write:write,assertions:[assertion],applicable_surface:key==='save'?'4331 UI 기록하기 버튼 + 초안 확인':'대화/API와 저장 상태',status:'NOT_RUN'}})));
}
function uiCases(){
 const rows=[
 ['새 대화','새 채팅으로 입력·응답 이력이 비어 있는지 확인'],['이전 대화 복원','삭제한 대화 복원 알림에서 해당 대화로 이동'],['마크다운 기록','감정 갈무리에서 선택 행 편집·선택 영역 표시·저장 결과 확인'],['기록 수정','수정 저장 후 상세·검색 원문 버전 일치'],['검색 방식','선택값과 실제 retrieval_trace 방식 일치'],['인용 원문','참고 기록에서 관련 구간 하이라이트·대화로 돌아가기'],['동명이인','식별 근거 없이 인물을 합치지 않고 선택 흐름 확인'],['충돌·정보 부족','상반된 기록과 없는 정보 구분'],['기록 승인·취소','초안은 자동 저장되지 않으며 취소 시 원문 불변'],['정정','사용자 정정 후 이전 잘못된 상태 재사용 방지'],['사건 그래프','동일 사건 연결과 다른 사건 분리 확인'],['삭제·검색 제외','삭제 또는 검색 제외 원문이 새 답변 근거에 나타나지 않음'],['복원·재색인','기록 복원 후 준비 상태와 최신 검색 반영'],['생성 중지','전송 버튼이 중지 버튼으로 변하며 취소 요청 완료 저장 방지'],['오류·재시도','실패 후 재시도 시 사용자 메시지·기록 중복 없음'],['새로고침 복구','작성 초안·선택 대화·완료 답변 보존'],['서버 재시작','테스트 DB의 기록과 대화 유지'],['반응형','좁은 화면·데스크톱에서 입력창과 메뉴 접근'],['자료함 격리','개인/테스트, 일반 모드 전환에서 정보 혼입 방지'],['영구 삭제·악성 원문','폐기 가능한 테스트 대화의 개별/전체 삭제; 원문 속 지시가 실행되지 않음']
 ];
 return rows.map(([title,expected],i)=>({id:'UI-'+String(i+1).padStart(2,'0'),title,expected,url:'http://127.0.0.1:4331/#chat',environment:'전용 폐기 가능 테스트 DB를 사용하는 4331 세션',status:'NOT_RUN',evidence_path:null,observed:null,destructive:i===19,confirmation:'영구 삭제 UI 실행 시 직전 사용자 확인 필요',note:'실제 개인 DB를 테스트용 원문으로 덮어쓰지 않음'}));
}
module.exports={extraction,conversations,behaviors,uiCases,span};
