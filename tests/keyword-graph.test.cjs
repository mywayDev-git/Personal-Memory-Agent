'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{DatabaseSync}=require('node:sqlite');
const {initialize,sync}=require('../ui/record-keywords.cjs');
const {graph,evidence}=require('../ui/keyword-graph.cjs');
test('edges count distinct records, retain occurrence states, isolate names and discard stale evidence',t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());initialize(db);
 function make(id){
  return {id,revision:1,body:'민수 수정 수정',keywords:[
   {kind:'활동',label:'수정',spans:[{start:3,end:5,quote:'수정',state:'미수행'},{start:6,end:8,quote:'수정',state:'예정'}]},
   {kind:'인물',label:'민수',spans:[{start:0,end:2,quote:'민수'}]}]};
 }
 const records=[make('a'),make('b')];sync(db,[],records);
 const g=graph(db,records),k=g.keywords.find(n=>n.label==='수정').id;
 assert.equal(g.edges.filter(e=>e.keyword===k).length,2);assert.equal(g.edges.find(e=>e.keyword===k).count,2);
 assert.equal(g.keywords.filter(n=>n.label==='민수').length,2);
 assert.deepEqual(evidence(db,records,'a',k,1).spans.map(s=>s.state),['미수행','예정']);
 assert.equal(evidence(db,records,'a',k,2),null);
 const changed=[{...records[0],body:'민수',revision:2},{...records[1],deleted_at:'2026-12-04'}];
 assert.equal(graph(db,changed).edges.length,1);
 assert.equal(evidence(db,changed,'b',k,1),null);
});
