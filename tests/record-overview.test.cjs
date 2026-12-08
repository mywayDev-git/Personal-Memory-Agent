'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {projectRecords}=require('../ui/plant-thought/record-overview.js');
test('global overview includes isolated records and joins by shared keyword identity only',()=>{
 const records=['a','b','c','isolated'].map(id=>({id})),keywords=['task','place','p1','p2'].map(id=>({id,label:id.startsWith('p')?'민수':id}));
 const edges=[['a','task'],['a','task'],['b','task'],['a','place'],['b','place'],['c','place'],['a','p1'],['c','p2']].map(([record,keyword])=>({record,keyword,count:12}));
 const m=projectRecords({records,keywords,edges});
 assert.equal(m.total,3);assert.deepEqual(m.shared(0,1),['task','place']);assert.deepEqual(m.shared(0,2),['place']);assert.equal(m.top[0].count,2);assert.equal(m.positions.length,4);assert.deepEqual(m.adjacent(3),[]);
});
test('selection can reveal neighbours omitted from the default display',()=>{
 const records=Array.from({length:36},(_,i)=>({id:'r'+i})),keywords=[{id:'all',label:'공통'}],edges=records.map(r=>({record:r.id,keyword:'all'}));
 const m=projectRecords({records,keywords,edges});
 assert.equal(m.total,630);assert.ok(m.top.length<m.total);assert.equal(m.adjacent(35).length,35);
});

test('representative reasons use distinct record frequency and preserve separate identities with the same label',()=>{
 const records=['a','b','c'].map(id=>({id}));
 const keywords=[{id:'common',label:'산책',kind:'활동'},{id:'park1',label:'공원',kind:'장소'},{id:'park2',label:'공원',kind:'장소'}];
 const edges=[['c','common'],['b','common'],['a','common'],['a','park1'],['b','park1'],['a','park1'],['c','park2']].map(([record,keyword])=>({record,keyword}));
 const m=projectRecords({records,keywords,edges});
 assert.deepEqual(m.shared(0,1),['park1','common']);assert.deepEqual(m.shared(0,2),['common']);
 assert.equal(m.frequency('park1'),2);assert.equal(m.kinds.get('common'),'활동');
});
