'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {analyze}=require('../ui/keyword-grammar.cjs');
const {initialKeywords}=require('../ui/record-keywords.cjs');
const {makeBackup,readBackup}=require('../ui/library.cjs');

test('Korean grammar retains nouns, predicate scope, roles and exact browser offsets through backup',async()=>{
 const body='😊 사과 한 개를 먹었다. 제주 바다 사진을 찍었다. 민수와 도서관에서 공부했다. 가위로 잘랐다. 서울로 갔다. 발표 자료를 못 고쳤다. 발표 자료를 수정할 예정이다. 덜 긴장됐다. 책을 읽었다.';
 const [rows]=await analyze([{body}]);
 assert.ok(rows.find(r=>r.label==='사과'));assert.ok(rows.find(r=>r.label==='제주 바다'));assert.ok(rows.find(r=>r.label==='책'));
 assert.ok(!initialKeywords({body:'사과 한 개를 먹었다.'}).length);
 assert.deepEqual(rows.find(r=>r.label==='발표 자료 수정').spans.map(s=>s.state),['미수행','예정']);
 for(const [name,role] of [['민수','동반·나열'],['도서관','장소'],['가위','수단'],['서울','방향']])assert.equal(rows.find(r=>r.label===name).spans[0].parts[0].role,role);
 assert.equal(rows.find(r=>r.label==='긴장').spans[0].quote,'덜 긴장됐다');
 for(const row of rows)for(const span of row.spans)for(const point of [span,...span.parts])assert.equal(body.slice(point.start,point.end),point.quote);
 const restored=readBackup(makeBackup({records:[{id:'g',body,keywords:rows}]}));
 assert.deepEqual(restored.records[0].keywords,rows);
});
