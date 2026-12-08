'use strict';
// Calendar metadata selects originals; it is never prepended to a citable text span.
const normalize=value=>String(value||'').normalize('NFKC').toLowerCase().replace(/\s+/gu,' ').trim();
const compact=value=>normalize(value).replace(/\s+/gu,'');
function validDay(value){
 if(!/^\d{4}-\d{2}-\d{2}$/u.test(value||''))return false;
 const date=new Date(value+'T00:00:00Z');return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;
}
function koreaDay(value){
 const date=new Date(value);if(!value||!Number.isFinite(date.getTime()))return null;
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date).map(p=>[p.type,p.value]));
 return parts.year+'-'+parts.month+'-'+parts.day;
}
function recordDay(source){
 const metadata=source.metadata||{};
 // A personal record with no calendar date must not inherit its creation day.
 if(Object.hasOwn(metadata,'record_date'))return validDay(metadata.record_date)?metadata.record_date:null;
 return koreaDay(metadata.created_at);
}
function queryDays(query,now=new Date().toISOString()){
 const day=koreaDay(now),year=day?.slice(0,4),q=normalize(query),days=new Set();
 const add=(y,m,d)=>{const value=String(y)+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0');if(validDay(value))days.add(value);};
 for(const m of q.matchAll(/(?<!\d)(\d{4})-(\d{2})-(\d{2})(?!\d)/gu))add(m[1],m[2],m[3]);
 for(const m of q.matchAll(/(?:(\d{4})\s*년\s*)?(\d{1,2})\s*월\s*(\d{1,2})\s*일/gu))if(m[1]||year)add(m[1]||year,m[2],m[3]);
 if(day)for(const [word,offset]of [['오늘',0],['어제',-1],['그저께',-2],['내일',1]])if(q.includes(word)){const date=new Date(day+'T00:00:00Z');date.setUTCDate(date.getUTCDate()+offset);days.add(date.toISOString().slice(0,10));}
 return [...days];
}
function withCalendarDates(sources,recordDates){
 if(!recordDates)return sources;
 return sources.map(source=>Object.hasOwn(recordDates,source.id)?{...source,metadata:{...source.metadata,record_date:recordDates[source.id]}}:source);
}
function metadataMatches(sources,query,now,recordDates){
 const q=normalize(query),tight=compact(query),days=queryDays(query,now);
 const words=(q.match(/[\p{L}\p{N}]{2,}/gu)||[]).filter(w=>! /^(?:기록|기억|원문|검색|조회|알려줘|찾아줘|보여줘|오늘|어제|내일)$/u.test(w));
 return withCalendarDates(sources,recordDates).flatMap(source=>{
  if(!source.text?.trim())return [];
  const title=normalize(source.metadata?.title),date=recordDay(source),reasons=[];
  if(date&&days.includes(date))reasons.push('calendar_date');
  if(title&&(compact(title)===tight||(title.length>=2&&(tight.includes(compact(title))||words.some(word=>title.includes(word))))))reasons.push('title');
  return reasons.length?[{source,date,reasons,score:reasons.includes('calendar_date')?200:20}]:[];
 }).sort((a,b)=>b.score-a.score||a.source.id.localeCompare(b.source.id));
}
function supplement(result,scope,query){
 const sources=withCalendarDates(scope.sources,scope.record_dates),byId=new Map(sources.map(s=>[s.id,s]));
 const matches=metadataMatches(sources,query,scope.now);
 const selected=matches.map(({source})=>({source_id:source.id,revision:source.revision,start:0,end:Math.min(800,source.text.length),text:source.text.slice(0,800),metadata:source.metadata,origin:'raw'}));
 const seen=new Set(),evidence=[...selected,...result.evidence].filter(e=>{const key=e.source_id+'@'+e.start+':'+(e.end??e.start+e.text.length);if(seen.has(key))return false;seen.add(key);return true;}).map((e,i)=>({...e,metadata:byId.get(e.source_id)?.metadata||e.metadata,evidence_id:'E'+(i+1)}));
 return {...result,evidence,trace:{...result.trace,metadata_matches:matches.map(({source,date,reasons})=>({source_id:source.id,record_date:date,reasons})),metadata_evidence_count:selected.length,evidence_count:evidence.length,selected_source_ids:[...new Set(evidence.map(e=>e.source_id))]}};
}
module.exports={queryDays,recordDay,metadataMatches,supplement,withCalendarDates};
