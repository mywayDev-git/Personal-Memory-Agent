'use strict';

// Each mention is a record–keyword pair. Only evidence that still matches the original can form an edge.
function validSpans(record,spans){
 return spans.filter(s=>Number.isSafeInteger(s.start)&&Number.isSafeInteger(s.end)&&s.start>=0&&s.end>s.start&&
   s.end<=record.body.length&&record.body.slice(s.start,s.end)===s.quote);
}
function graph(db,records){
 const active=new Map(records.filter(r=>!r.deleted_at).map(r=>[r.id,r]));
 const keywords=new Map(),edges=[];
 for(const row of db.prepare('SELECT record_id,keyword_id,label,kind,spans FROM keyword_mentions').iterate()){
   const record=active.get(row.record_id);
   if(!record)continue;
   const count=validSpans(record,JSON.parse(row.spans)).length;
   if(!count)continue;
   if(!keywords.has(row.keyword_id))keywords.set(row.keyword_id,{id:row.keyword_id,label:row.label,kind:row.kind});
   edges.push({record:record.id,keyword:row.keyword_id,count});
 }
 return {records:[...active.values()].map(({id,title,date,revision,created_at})=>({id,title,date,revision,created_at})),
   keywords:[...keywords.values()],edges};
}
function evidence(db,records,recordId,keywordId,revision){
 const record=records.find(r=>r.id===recordId&&!r.deleted_at);
 const row=db.prepare('SELECT spans FROM keyword_mentions WHERE record_id=? AND keyword_id=?').get(recordId,keywordId);
 if(!row||!record||revision!==record.revision)return null;
 const spans=validSpans(record,JSON.parse(row.spans));
 return spans.length?{record,spans}:null;
}
module.exports={graph,evidence};
