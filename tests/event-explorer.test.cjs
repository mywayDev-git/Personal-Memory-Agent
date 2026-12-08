'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http');
const {DatabaseSync}=require('node:sqlite'),{personal,api}=require('../ui/event-explorer.cjs');
const records=[
 ['a','11월 12일 민수와 A프로젝트 UI를 논의했다.'],
 ['b','11월 14일 12일 논의를 바탕으로 A프로젝트 첫 화면을 수정했다.'],
 ['c','11월 15일 민수와 B프로젝트 UI를 논의했다.'],
 ['d','조용한 카페를 선호한다.']
].map(([id,body])=>({id,title:id,revision:1,body,date:null}));
test('follow-up requires project and explicit reference, and each quote resolves to its source',()=>{
 const v=personal(records),links=v.edges.filter(e=>e.type==='후속 작업');
 assert.equal(links.length,1);assert.deepEqual(links[0].proof.map(p=>p.source),['a','b']);
 assert.equal(v.nodes.filter(n=>n.kind==='person'&&n.label==='민수').length,2);
 assert.ok(v.nodes.some(n=>n.kind==='claim'&&n.label.includes('선호')));
 for(const e of v.edges)for(const p of e.proof)assert.equal(v.sources[p.source].text.slice(p.start,p.end),p.quote);
});
test('review persists across rebuilding the graph and stale edits cannot replace it',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 const library={db,read:()=>({records}),assertEpoch(epoch){assert.equal(epoch,'test-epoch');}};const handler=api(library,'');
 const server=http.createServer((req,res)=>handler(req,res,new URL(req.url,'http://localhost')));
 await new Promise(done=>server.listen(0,'127.0.0.1',done));t.after(()=>new Promise(done=>server.close(done)));
 const url='http://127.0.0.1:'+server.address().port+'/api/event-explorer';
 const state=()=>fetch(url).then(r=>r.json());const initial=await state(),edge=initial.view.edges.find(e=>e.type==='후속 작업');
 const post=(status,revision,label)=>fetch(url,{method:'POST',headers:{'X-Graph-Token':initial.token,'Content-Type':'application/json'},body:JSON.stringify({edge:edge.id,status,revision,label,storage_epoch:'test-epoch'})});
 const one=await (await post('수정',0,'이전 논의 참조')).json();
 assert.equal((await post('거절',0,edge.type)).status,409);
 const two=await (await post('거절',one.history.at(-1).seq,'이전 논의 참조')).json();
 assert.equal((await state()).view.edges.find(e=>e.id===edge.id).history.at(-1).status,'거절');
 const undo=await (await post('undo',two.history.at(-1).seq,'')).json();assert.equal(undo.history.at(-1).label,'이전 논의 참조');assert.equal(undo.history.at(-1).status,'수정');
});

function eventLinks(texts,options={}){
 const input=texts.map(([id,body,date,extra])=>({id,title:id,body,date,revision:1,...extra}));
 return personal(input,options.collection).edges.filter(e=>e.origin==='규칙 추정');
}
test('distinguishes reservation day, occurrence day, rescheduling and the next weekly instance',()=>{
 const links=eventLinks([
  ['visit','12월 4일 사랑니 발치를 받았다.','2026-12-04'],
  ['prep','월요일에 금요일 사랑니 발치 때 가져갈 동의서를 챙겼다.','2026-11-30'],
  ['change','12월 4일 사랑니 발치를 다음 주로 미뤘다.','2026-12-02'],
  ['later','12월 11일 사랑니 발치를 받았다.','2026-12-11']
 ]);
 assert.deepEqual(links.map(e=>[e.type,e.candidate,e.proof.map(p=>p.source)]),[
  ['준비',false,['visit','prep']],['일정 변경',false,['visit','change']]]);
});
test('ambiguous references stay candidates; a shared activity alone and conflicting projects do not link',()=>{
 const links=eventLinks([
  ['alpha','12월 3일 A프로젝트 회의를 마쳤다.','2026-12-03'],
  ['beta','12월 3일 B프로젝트 회의를 마쳤다.','2026-12-03'],
  ['review','어제 회의에서 받은 질문을 정리했다.','2026-12-04'],
  ['implicit','어제 받은 질문을 정리했다.','2026-12-04'],
  ['generic','회의에 갈까 생각 중이다.',null]
 ]);
 assert.equal(links.length,4);assert.ok(links.every(e=>e.candidate&&e.reason.includes('여러 사건')));
});
test('shared identifiers distinguish unrelated activities while scope and owner conflicts block links',()=>{
 const links=eventLinks([
  ['a','예약번호 BK-221을 받았다.',null,{owner_id:'one'}],
  ['b','예약번호 BK-221 서류를 준비했다.',null,{owner_id:'one'}],
  ['c','예약번호 BK-222 서류를 준비했다.',null,{owner_id:'one'}],
  ['d','예약번호 BK-221 서류를 준비했다.',null,{owner_id:'two'}]
 ]);
 assert.equal(links.length,1);assert.equal(links[0].candidate,false);assert.match(links[0].reason,/BK-221/);
});
test('event source dates alone do not disambiguate an otherwise generic meeting',()=>{
 const links=eventLinks([['a','오늘 회의를 마쳤다.','2026-12-03'],['b','어제 회의에서 받은 질문을 정리했다.','2026-12-04']]);
 assert.equal(links.length,1);assert.equal(links[0].candidate,true);
});
test('a date-bound scheduled visit can anchor preparation even before the visit occurs',()=>{
 const links=eventLinks([['visit','12월 4일 사랑니 발치를 예약했다.','2026-11-30'],
 ['prep','금요일 사랑니 발치 때 가져갈 서류를 챙겼다.','2026-12-02']]);
 assert.equal(links.length,1);assert.equal(links[0].candidate,false);assert.equal(links[0].type,'준비');
});
test('valid saved activity spans extend matching to event types outside the built-in examples',()=>{
 const records=['12월 4일 멘토링을 마쳤다.','12월 4일 멘토링에 쓸 자료를 준비했다.'].map((body,i)=>{
  const text='멘토링',start=body.indexOf(text);
  return [String(i),body,'2026-12-04',{keywords:[{label:text,kind:'활동',spans:[{start,end:start+text.length,quote:text}]}]}];
 });
 const links=eventLinks(records);assert.equal(links.length,1);assert.equal(links[0].candidate,true);
});

test('separate sessions on the same day are distinguished by explicit meeting times',()=>{
 const links=eventLinks([['am','12월 3일 오전 10시 팀 회의를 마쳤다.','2026-12-03'],
 ['pm','12월 3일 오후 3시 팀 회의를 마쳤다.','2026-12-03'],
 ['next','어제 오후 3시 회의에서 받은 질문을 정리했다.','2026-12-04']]);
 assert.equal(links.length,1);assert.equal(links[0].candidate,false);assert.deepEqual(links[0].proof.map(p=>p.source),['pm','next']);
});
