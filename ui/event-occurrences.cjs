'use strict';

// A mention describes one occurrence. A shared activity only retrieves possible anchors.
const families=[
 ['회의',/회의(?!실|록)|논의|미팅/gu],['발표',/발표(?!자)/gu],['발치',/발치/gu],['진료',/진료|진찰/gu],
 ['모임',/모임|모였/gu],['경기',/경기/gu],['수업',/수업(?!료)|강의/gu],['공연',/공연/gu],
 ['여행',/여행/gu],['면접',/면접/gu],['행사',/행사/gu],['대회',/대회/gu],['점검',/점검/gu],
 ['관측회',/관측회/gu],['상담',/상담/gu],['방문',/방문/gu],['시험',/시험/gu]
];
const dayPattern=/(?:(20\d\d)년\s*)?(?:(\d{1,2})월\s*)?(\d{1,2})일(?![가-힣]*간)|(?:(이번|다음|지난)\s*주\s*)?([일월화수목금토])요일|오늘|어제|내일|그제|모레/gu;
function shift(date,delta){return new Date(Date.parse(date+'T00:00:00Z')+86400000*delta).toISOString().slice(0,10);}
function day(match,base,direction){
 const [,year,month,num,week,weekday]=match;
 if(num){
  const y=year||base?.slice(0,4),m=month?.padStart(2,'0')||base?.slice(5,7),d=num.padStart(2,'0');
  if(!m||!y)return Number(num)<=31&&Number(num)>0?(m||'??')+'-'+d:'';
  const value=y+'-'+m+'-'+d,ms=Date.parse(value+'T00:00:00Z');
  return Number.isFinite(ms)&&new Date(ms).toISOString().startsWith(value)?value:'';
 }
 if(!base)return '';
 if(weekday){
  const target=('월화수목금토일'.indexOf(weekday)),today=(new Date(base+'T00:00:00Z').getUTCDay()+6)%7;
  let delta=target-today;
  if(week)delta+=({'이번':0,'지난':-7,'다음':7})[week];
  else if(direction==='past'&&delta>0)delta-=7;
  else if(direction==='future'&&delta<0)delta+=7;
  else if(!direction&&delta!==0)return '';
  return shift(base,delta);
 }
 return shift(base,({오늘:0,어제:-1,내일:1,그제:-2,모레:2})[match[0]]);
}
function describe(text,record,start=0){
 const topics=families.flatMap(([name,re])=>{const hit=[...text.matchAll(re)][0];return hit?[{name,at:hit.index}]:[];}).sort((a,b)=>a.at-b.at);
 const indexed=(record.keywords||[]).filter(k=>k.spans?.some(s=>s.start>=start&&s.end<=start+text.length&&record.body.slice(s.start,s.end)===s.quote));
 if(!topics.length)for(const k of indexed.filter(k=>k.kind==='활동')){
  const span=k.spans.find(s=>s.start>=start&&s.end<=start+text.length&&record.body.slice(s.start,s.end)===s.quote);
  topics.push({name:k.label,at:span.start-start});
 }
 const ids=[...text.matchAll(/(신청|접수|계약|예약|주문|사건|이슈|티켓)\s*(?:번호|ID)\s*(?:는|은|이|가|[:：#])?\s*([A-Z0-9]+(?:[-_][A-Z0-9]+)*)/giu)]
  .filter(m=>/\d/u.test(m[2])).map(m=>m[1]+':'+m[2].toUpperCase());
 const relation=/미뤘|미루었|앞당겼|연기했|재예약|일정.{0,5}변경/.test(text)?'일정 변경':
  /바탕으로|이어서|토대로|에서\s*받은|(?:어제|그제)\s*받은\s*(?:질문|피드백)|(?:회의|발표|진료|수업|모임|면접|발치)\s*(?:뒤|후)|후속|회고/.test(text)?'후속 작업':
  /준비|가져갈|챙겼|에\s*쓸|예약했|대비/.test(text)?'준비':'';
 const base=/^\d{4}-\d\d-\d\d$/.test(record.date||'')&&Number.isFinite(Date.parse(record.date))?record.date:null;
 const dates=[...text.matchAll(dayPattern),...[...text.matchAll(/\b(20\d\d)-(\d\d)-(\d\d)/gu)].map(m=>Object.assign([m[0],m[1],m[2],m[3]],{index:m.index}))].sort((a,b)=>a.index-b.index);
 const first=topics[0],before=dates.filter(m=>first&&m.index<first.at);
 const adjacent=before.at(-1);
 const scoped=!first&&relation==='후속 작업'?dates[0]:adjacent&&first.at-adjacent.index-adjacent[0].length<=36?adjacent:null;
 const when=scoped?day(scoped,base,relation==='후속 작업'?'past':relation==='준비'?'future':null):'';
 // A diary date alone cannot turn a future or past event mention into an occurrence.
 const actual=/했다|했다가|열렸다|마쳤|끝났|참석했|다녀왔|받았다|들었다|치렀/.test(text);
 const clock=first&&text.slice(0,first.at).match(/(오전|오후)\s*(\d{1,2})시(?:\s*(\d{1,2})분)?[^.!?\d]{0,18}$/u);
 const hour=clock&&Number(clock[2])>=1&&Number(clock[2])<=12?Number(clock[2])%12+(clock[1]==='오후'?12:0):null;
 const minute=clock?.[3]?Number(clock[3]):null;
 const eventDate=when||(!relation&&!dates.length&&actual&&!/지난|다음|예정|계획|내주|지난주/.test(text)?base:'')||'';
 const projects=[...text.matchAll(/([A-Za-z0-9가-힣_-]+)\s*프로젝트/gu)].map(m=>m[1]+' 프로젝트');
 const qualifiers=new Set([...indexed.filter(k=>['장소','조직','프로젝트'].includes(k.kind)).map(k=>k.label),...projects,...[...text.matchAll(/([가-힣A-Za-z0-9_-]+)(?:에서|와|과)\s/gu)].map(m=>m[1])]);
 if(first){
  const prefix=text.slice(0,first.at).trimEnd();
  const mod=prefix.match(/(?:^|\s)([가-힣A-Za-z0-9_-]{2,})$/u)?.[1];
  if(mod&&!/(요일|프로젝트|월|일|지난|이번|다음|오늘|어제|내일|우리|같은|다른|다시|주간|정기|오전|오후|에서|으로|에는|와|과|의|은|는|을|를|에)$/.test(mod))qualifiers.add(mod);
 }
 for(const t of topics)qualifiers.delete(t.name);
 const scheduled=!!when&&/예약했|예정이다|예정이었/.test(text);
 return {hour,minute,scheduled,topics:topics.map(t=>t.name),ids,projects,qualifiers,eventDate,relation,
  uncertain:topics.length>1||/아니|않았|별개|별도의|다른\s|취소|못했/.test(text)};
}
function compare(a,b){
 const x=a.signals,y=b.signals,sharedId=x.ids.find(id=>y.ids.includes(id));
 if(x.ids.some(i=>y.ids.some(j=>i.split(':')[0]===j.split(':')[0]&&i!==j)))return;
 if(x.projects.length&&y.projects.length&&!x.projects.some(v=>y.projects.includes(v)))return;
 if(x.hour!==null&&y.hour!==null&&(x.hour!==y.hour||x.minute!==null&&y.minute!==null&&x.minute!==y.minute))return;
 const sameHour=x.hour!==null&&x.hour===y.hour;
 const topic=x.topics.find(t=>y.topics.includes(t));
 const dateReference=!x.topics.length&&x.relation==='후속 작업'&&x.eventDate;
 if(!sharedId&&!topic&&!dateReference)return;
 let date='';
 if(x.eventDate&&y.eventDate){
  const parts=d=>d.split('-').reverse();
  const left=parts(x.eventDate),right=parts(y.eventDate);
  if(left.some((v,i)=>right[i]&&v!=='??'&&right[i]!=='??'&&v!==right[i]))return;
  date=x.eventDate.length>=y.eventDate.length?x.eventDate:y.eventDate;
 }
 const clues=[...x.qualifiers].filter(s=>y.qualifiers.has(s));
 if(!sharedId&&!date&&!clues.length||dateReference&&!date)return;
 const direct=sharedId||date&&topic&&(clues.length||sameHour);
 const reasons=[sharedId&&'식별번호 '+sharedId.replace(':',' '),topic&&'사건 표현 ‘'+topic+'’',date&&'언급 날짜 '+date,sameHour&&'언급 시각 '+x.hour+'시',...clues.map(s=>'공통 단서 ‘'+s+'’')].filter(Boolean);
 return {strong:!!direct&&!x.uncertain&&!y.uncertain,reason:reasons.join(' · '),identifier:!!sharedId};
}
function connections(rows,edge){
 const groups=new Map(),options=new Map();
 for(const row of rows){
  if(row.signals.relation&&!row.signals.scheduled)continue;
  for(const k of [...row.signals.topics,...row.signals.ids,...(row.signals.eventDate?['date:'+row.signals.eventDate]:[])]){
   const key=JSON.stringify([row.owner,k]);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row);
  }
 }
 for(const row of rows){
  const pool=new Set([...row.signals.topics,...row.signals.ids,...(!row.signals.topics.length&&row.signals.relation==='후속 작업'?['date:'+row.signals.eventDate]:[])].flatMap(k=>groups.get(JSON.stringify([row.owner,k]))||[]));
  const matches=[];
  for(const anchor of pool){
   if(anchor.p.source===row.p.source||anchor.signals.scheduled&&!row.signals.relation)continue;
   const result=compare(row,anchor);if(result)matches.push({anchor,...result});
  }
  options.set(row,matches);
 }
 const sent=new Set();
 for(const [row,matches] of options){
  const decisive=matches.filter(m=>m.identifier);
  const plausible=decisive.length?decisive:matches;
  for(const m of plausible){
   const other=m.anchor,identity=[other.event.id,row.event.id].sort().join('|');
   if(sent.has(identity))continue;sent.add(identity);
   const reverseAmbiguous=!row.signals.relation&&options.get(other).filter(v=>!m.identifier||v.identifier).length>1;
   const ambiguous=plausible.length>1||reverseAmbiguous;
   const candidate=!m.strong||ambiguous;
   const type=row.signals.relation||(m.identifier?'관련 기록':row.signals.eventDate&&row.signals.eventDate===other.signals.eventDate?'당일 기록':'관련 기록');
   edge(other.event.id,row.event.id,type,'규칙 추정',[other.p,row.p],m.reason+'. '+(ambiguous?'여러 사건이 이 단서에 맞아 확인이 필요합니다.':candidate?'사건을 특정할 단서가 부족해 확인이 필요합니다.':'양쪽 원문에서 같은 사건을 가리키는 단서를 확인했습니다.'),candidate);
  }
 }
}
module.exports={describe,connections};
