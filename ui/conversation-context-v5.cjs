'use strict';
const {DatabaseSync}=require('node:sqlite');
const categories=require('./category-context.cjs');
const VERSIONS=new Set(['v5','conversational_v1']);
function access(message){
 const r=message?.result,d=r?.conversation_diagnostics;
 if(typeof d?.memory_access==='boolean')return d.memory_access?'archive':'conversation';
 if(message?.submission?.conversation_settings?.mode==='memory')return 'archive';
 if(r?.dialogue_trace?.source==='archive'||r?.retrieval_trace?.status==='completed'||r?.action_trace?.observations?.some(o=>o.results?.length))return 'archive';
 if(r?.dialogue_trace?.source==='conversation'||r?.dialogue_trace?.source==='none'||r?.retrieval_trace?.status==='skipped'||r?.action_trace?.version==='goal-actions-v1')return 'conversation';
 if(VERSIONS.has(message?.submission?.analysis_version))return 'conversation';
 return 'unknown';
}
function collect(thread,data,mode){
 const rows=[],messages=thread?.messages||[];let excluded=0;
 for(let i=0;i<messages.length;i++){
  const user=messages[i];if(user.kind!=='user')continue;
  let receipt;for(let j=i+1;j<messages.length&&messages[j].kind!=='user';j++)if(messages[j].kind==='assistant'){receipt=messages[j];break;}
  const requestId=user.requestId||receipt?.submission?.request_id||'legacy-'+i;
  if(requestId===data.request_id)break;
  const scope=receipt?.submission?.collection_id||thread.sampleScope?.collectionId;
  if(scope!==(data.collection_id||'personal')){excluded++;continue;}
  const origin=access(receipt);
  if(mode==='general'&&origin!=='conversation'){excluded++;continue;}
  if(typeof user.text!=='string'||!user.text.trim()){excluded++;continue;}
  // User statements survive failed or clarification responses. AI errors are never conversation facts.
  rows.push({id:'u-'+requestId,role:'user',text:user.text,scope,origin:'user_message'});
  const r=receipt?.result,d=r?.conversation_diagnostics;
  if(receipt?.status==='success'&&!receipt.archived&&r&&!r.generation_failed&&!(d?.mode==='general'&&d.review?.status==='fallback')&&d?.review?.status!=='clarification'&&typeof r.answer==='string'&&r.answer.trim())rows.push({id:'a-'+requestId,role:'assistant',text:r.answer,scope,origin:'assistant_message'});
 }
 return {rows,excluded};
}
function pairs(rows){
 const out=[];let pair;
 for(const t of rows){if(t.role==='user'){pair={id:t.id.slice(2),user:{id:t.id,role:'user',text:t.text}};out.push(pair);}else if(pair)pair.assistant={id:t.id,role:'assistant',text:t.text};}
 return out;
}
async function prepare({thread,data,mode,call,db,signal}){
 signal?.throwIfAborted();const gathered=collect(thread,data,mode),base={strategy:'v3-category-selection',candidate_user_count:gathered.rows.filter(t=>t.role==='user').length,excluded_user_count:gathered.excluded,limit:6};
 if(!gathered.rows.length)return {pairs:[],diagnostic:{...base,status:'empty',topics:[],selected_user_ids:[]}};
 const owned=!db,store=db||new DatabaseSync(':memory:');
 try{
  const input={...data,collection_id:data.collection_id||'personal',conversation_ids:gathered.rows.map(t=>t.id)};
  const selected=await categories.prepare(input,gathered.rows,call,store,{table:'conversation_topics_v5',cacheScope:input.collection_id+':'+mode});signal?.throwIfAborted();
  const chosen=pairs(selected.turns).slice(-6);
  return {pairs:chosen,diagnostic:{...base,status:selected.categories.length?'selected':'independent',topics:selected.categories,selected_user_ids:chosen.map(p=>p.user.id)}};
 }catch(error){
  signal?.throwIfAborted();if(error.stage==='configuration'||error.stage==='connection')throw error;
  const chosen=pairs(gathered.rows).slice(-6);
  return {pairs:chosen,diagnostic:{...base,status:'fallback_recent',topics:[],selected_user_ids:chosen.map(p=>p.user.id),error:error.message}};
 }finally{if(owned)store.close();}
}
module.exports={access,collect,pairs,prepare};
