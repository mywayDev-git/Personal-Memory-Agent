'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const {initialize,sync,status,processOne}=require('../ui/record-keywords.cjs');
function setup(t){
 const db=new DatabaseSync(':memory:');initialize(db);let records=[];t.after(()=>db.close());
 const library={db,read:()=>({records})};
 return {db,update(next){sync(db,records,next);records=next;},
   run:chat=>processOne(library,async()=>({chat})),read:id=>status(db,id)};
}
const result=(keywords)=>({parsed:{keywords}});
test('separate records share a topic ID, keep ambiguous people separate, and preserve repeated evidence',async t=>{
 const app=setup(t),a={id:'a',body:'발표 자료. 민수. 발표 자료.'},b={id:'b',body:'발표자료. 민수.'};
 app.update([a,b]);
 for(const quote of ['발표 자료','발표자료'])await app.run(()=>result([{label:quote,kind:'주제',quote},{label:'민수',kind:'인물',quote:'민수'}]));
 const [topic,person]=app.read('a').keywords,[linked,separate]=app.read('b').keywords;
 assert.equal(topic.spans.length,2);
 for(const span of topic.spans)assert.equal(a.body.slice(span.start,span.end),span.quote);
 assert.equal(linked.keyword_id,topic.keyword_id);assert.equal(linked.decision,'linked');
 assert.notEqual(person.keyword_id,separate.keyword_id);assert.equal(separate.decision,'separate');
 app.update([b]);assert.equal(app.read('a').status,'unindexed');
});
test('editing during inference invalidates the old job and failed evidence can never enter the graph',async t=>{
 const app=setup(t);app.update([{id:'a',body:'이전 본문'}]);
 await app.run(()=>{app.update([{id:'a',body:'수정한 본문'}]);return result([{label:'이전',kind:'주제',quote:'이전'}]);});
 const saved=app.read('a');assert.equal(saved.status,'pending');assert.ok(saved.keywords.length);
 for(const row of saved.keywords)for(const span of row.spans)assert.equal('수정한 본문'.slice(span.start,span.end),span.quote);
 await app.run(()=>result([{label:'이전',kind:'주제',quote:'없는 구절'}]));
 assert.equal(app.read('a').status,'failed');assert.deepEqual(app.read('a').keywords,saved.keywords);
});
