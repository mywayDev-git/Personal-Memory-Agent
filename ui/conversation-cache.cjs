'use strict';
const {hash}=require('./library.cjs');
function createCache(library){
 const db=library.db;db.exec('CREATE TABLE IF NOT EXISTS conversation_requests_v1(id TEXT PRIMARY KEY,fingerprint TEXT NOT NULL,result TEXT NOT NULL); CREATE TABLE IF NOT EXISTS conversation_failures_v1(id INTEGER PRIMARY KEY AUTOINCREMENT,at TEXT NOT NULL,diagnostic TEXT NOT NULL)');
 return {
  read(id,fingerprint){const row=db.prepare('SELECT * FROM conversation_requests_v1 WHERE id=?').get(id);if(!row)return null;if(row.fingerprint!==fingerprint)throw Object.assign(Error('같은 요청 ID의 설정 또는 내용이 달라졌습니다.'),{status:409,stage:'validation'});const result=JSON.parse(row.result);return result.generation_failed?null:result;},
  write(id,fingerprint,result){library.assertWritable();if(library.isThreadPurged(result.thread_id))throw Object.assign(Error('완전히 삭제된 대화입니다.'),{status:410,stage:'validation'});db.exec('BEGIN IMMEDIATE');try{
    const old=this.read(id,fingerprint);if(old){db.exec('COMMIT');return;}
    const d=result.conversation_diagnostics;if(d?.memory_access&&d.collection_id==='personal'){
      const records=library.read().records.filter(r=>r.search_enabled&&!r.deleted_at),sources=records.map(r=>({id:r.id,revision:r.revision,text:r.body,metadata:{title:r.title,created_at:r.created_at}}));
      if(require('./conversational-v1.cjs').scopeHash({sources,record_dates:Object.fromEntries(records.map(r=>[r.id,r.date??null]))})!==d.source_hash)throw Object.assign(Error('저장 직전에 원문이 변경됐습니다.'),{stage:'sources',status:409});
    }
    db.prepare('INSERT INTO conversation_requests_v1 VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET result=excluded.result').run(id,fingerprint,JSON.stringify(result));db.exec('COMMIT');
   }catch(error){db.exec('ROLLBACK');throw error;}},
  failure(diagnostic){db.prepare('INSERT INTO conversation_failures_v1(at,diagnostic) VALUES(?,?)').run(new Date().toISOString(),JSON.stringify(diagnostic));},
  clearThread(id){db.prepare("DELETE FROM conversation_requests_v1 WHERE json_extract(result,'$.thread_id')=?").run(id);db.prepare("DELETE FROM conversation_failures_v1 WHERE json_extract(diagnostic,'$.thread_id')=?").run(id);}
 };
}
module.exports={createCache};
