'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..');
const live=require('./live-runtime.cjs'),{Store}=require('../../local/store.cjs'),{Engine}=require('../../local/engine.cjs');
const {Library}=require('../../ui/library.cjs'),{ActionService}=require('../../ui/action-service.cjs'),{createChatApi}=require('../../ui/chat-api.cjs');
const chatState=require('../../ui/plant-thought/chat-state.js'),maps=require('../../ui/plant-thought/dialogue-map.js');
const {originalEvidence}=require('../../local/chat-retrieval.cjs'),{prepareSummaryBatch}=require('../../local/summary-batch.cjs');
const {backup,DatabaseSync}=require('node:sqlite');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
function engineConfig(engine,route){const c=engine.config({route,dataset:'pma-dev-v0.1.0',top_k:5});Object.assign(c,live.CONFIG,{answer_output_tokens:1536,extraction_output_tokens:1536,answer_evidence_tokens:3000,evidence_char_budget:200000});return c;}
function setupDataset(inputs,split){
 const byId=new Map();for(const input of inputs)for(const s of input.sources){const original=byId.get(s.id);if(original){const {gold,...raw}=original;if(live.hash(raw)!==live.hash(s))throw Error('동일 source ID의 내용이 다릅니다.');}byId.set(s.id,{...s,gold:{facts:[]}});}
 const contexts=inputs.map(input=>({id:input.id+'-CTX',actor_id:input.actor_id||'synthetic-owner',now:input.now,conversation:[],source_ids:input.sources.map(s=>s.id)}));
 const questions=inputs.map(input=>({id:input.id,context_id:input.id+'-CTX',text:input.text,gold:{evidence_groups:[]}}));
 return {fingerprint:live.hash({split,source_snapshots:[...byId.values()].map(({gold,...s})=>s)}),d:{sources:{records:[...byId.values()]},contexts:{contexts},questions:{questions}},lib:{materialize:c=>({accessible:c.source_ids.map(id=>byId.get(id))})}};
}
async function prepareRoute(runDir,runtime,route,split,inputs,progress,signal){
 const dir=path.join(runDir,'indexes',split,route);fs.mkdirSync(dir,{recursive:true});const store=new Store(dir),engine=new Engine(dir,store,runtime),config=engineConfig(engine,route),ds=setupDataset(inputs,split),prepared={};
 const unique=new Map();for(const input of inputs){const key=live.hash(input.sources);if(!unique.has(key))unique.set(key,input);}
 const run={id:'prepare-'+split+'-'+route,transient:true,config,created_at:new Date().toISOString(),results:[],question_ids:[],events:[]};
 const normalUpdate=engine.update.bind(engine);engine.update=(r,message,detail)=>{normalUpdate(r,message,detail);progress({phase:'INDEX_PREPARATION',route,split,message});};
 try{
  for(const [scopeHash,input]of unique){signal?.throwIfAborted();const started=performance.now(),localDir=path.join(dir,'preparation',scopeHash.slice(0,16)),calls=live.scoped(runtime,localDir,{signal,caseId:'prepare-'+input.id});engine.runtime=calls.runtime;
   const context=ds.d.contexts.contexts.find(c=>c.id===input.id+'-CTX'),sources=ds.lib.materialize(context).accessible;run.question_ids=[input.id];
   const result={scope_hash:scopeHash,source_ids:sources.map(s=>s.id),status:'PREPARING'};
   try{
    let extraction=null;
    if(sources.length&&['M0','M1','G1'].includes(route))extraction=(await prepareSummaryBatch(engine,run,ds,signal)).get(context.id);
    // Warm every document representation, using a constant non-evaluation query.
    // This prepares embeddings/graphs before answer timing; gold and actual questions are not consulted.
    if(sources.length&&route!=='R0-Full')await engine.retrieve(run,ds,{id:'index-warmup',context_id:context.id,text:'기억 원문',gold:{evidence_groups:[]}},context,sources,extraction,signal);
    result.status='PREPARED';result.extraction=extraction;result.context=context;
   }catch(error){result.status=signal?.aborted?'CANCELLED':'PREPARATION_FAILED';result.error=error.message;result.raw=error.raw||null;}
   result.elapsed_ms=performance.now()-started;result.stats=calls.stats;prepared[scopeHash]=result;live.write(path.join(dir,'prepared.json'),prepared);progress({phase:'INDEX_PREPARATION',route,split,prepared_scopes:Object.keys(prepared).length,total_scopes:unique.size,last_status:result.status});
  }
  store.db.exec('PRAGMA wal_checkpoint(TRUNCATE); PRAGMA journal_mode=DELETE');return {dir,prepared,config,dataset_fingerprint:ds.fingerprint};
 }finally{store.db.close();}
}
async function snapshotIndex(index,workspace){
 const from=path.join(index.dir,'.local/baseline'),to=path.join(workspace,'.local/baseline');fs.mkdirSync(to,{recursive:true});
 const source=new DatabaseSync(path.join(from,'lab.sqlite'),{readOnly:true});try{await backup(source,path.join(to,'lab.sqlite'));}finally{source.close();}
 fs.cpSync(path.join(from,'artifacts'),path.join(to,'artifacts'),{recursive:true,errorOnExist:true,force:false});
}
async function session({workspace,input,index,runtime,signal,logs}){
 const library=new Library(workspace),store=new Store(workspace),engine=new Engine(workspace,store,runtime),config=index.config,context=index.prepared[live.hash(input.sources)]?.context;
 const originalSources=input.sources.map(s=>({...s,gold:{facts:[]}})),ds={fingerprint:index.dataset_fingerprint,d:{sources:{records:originalSources}},lib:{materialize:()=>({accessible:originalSources})}};
 const initialized=library.read();let thread=initialized.threads[0];if(!thread){thread={id:'t-'+crypto.randomUUID(),title:'전용 평가 대화',draft:'',messages:[],inputVersion:0,createdAt:input.now};
  for(const [i,t]of input.history.entries()){if(t.role!=='user')throw Error('고정 AI 이력은 별도 검토가 필요합니다.');thread.messages.push({kind:'user',requestId:'fixture-'+i,text:t.text,createdAt:input.now});}
  library.save(initialized.revision,s=>({...s,threads:[thread]}));
 }
 const service=new ActionService(library);let currentInput=input,currentSignal=signal,currentRuntime=runtime;const searches=[];
 const getScope=()=>({id:'personal',now:currentInput.now,record_dates:Object.fromEntries(currentInput.sources.map(s=>[s.id,null])),sources:currentInput.sources});
 async function search(data,scope,query,active){
  const started=performance.now(),expected=index.prepared[live.hash(currentInput.sources)];if(expected?.status!=='PREPARED')throw Error('준비 실패한 검색 범위: '+expected?.error);
  if(live.hash(scope.sources)!==live.hash(currentInput.sources))throw Error('검색 범위가 fixture와 다릅니다.');
  const run={id:'search-'+data.request_id,transient:true,config,results:[],question_ids:[data.request_id],events:[]};engine.runtime=currentRuntime;
  const ctx={...expected.context,now:currentInput.now,conversation:[]},sources=currentInput.sources.map(s=>({...s,gold:{facts:[]}}));
  const q={id:data.request_id,text:query,context_id:ctx.id,gold:{evidence_groups:[]}},r=sources.length?await engine.retrieve(run,ds,q,ctx,sources,expected.extraction,active||currentSignal):{evidence:[]};
  const candidates=originalEvidence(r,sources),selected=[];let tokens=0;
  if(data.search_mode==='R0-Full'){
   tokens=await currentRuntime.tokenize(JSON.stringify(candidates),active||currentSignal);if(tokens>3000)throw Object.assign(Error('R0-Full 전체 근거 3000토큰 예산 초과; 원문 절단 없음'),{stage:'budget',budget_exceeded:true});selected.push(...candidates);
  }else for(const e of candidates){const measured=await currentRuntime.tokenize(JSON.stringify([...selected,e]),active||currentSignal);if(measured>3000)continue;selected.push(e);tokens=measured;}
  const trace={mode:data.search_mode,route:config.route,status:'completed',query,accessible_count:sources.length,native_evidence_count:r.evidence.length,evidence_count:selected.length,selected_source_ids:[...new Set(selected.map(e=>e.source_id))],preparation_reused:true,index_policy:'prepared_before_timing',elapsed_ms:performance.now()-started,answer_grounding:'originals',evidence_tokens:tokens,evidence_budget:3000,summary_expanded_to_originals:!!r.evidence.some(e=>e.origin==='summary')};
  const result={evidence:selected,trace};searches.push(result);live.append(path.join(logs,'searches.jsonl'),{query,search_mode:data.search_mode,...result,retrieval_artifact_id:r.artifact_id||null});return result;
 }
 const api=createChatApi(root,{actions:service,runtime:async()=>currentRuntime,scope:async()=>getScope(),conversation:data=>{const t=library.read().threads.find(t=>t.id===data.thread_id);return t?maps.turns(t,data.collection_id):null;},search,now:()=>currentInput.now});
 const server=http.createServer((req,res)=>api.handle(req,res,new URL(req.url,'http://127.0.0.1')));await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port,boot=await(await fetch(url+'/api/chat/bootstrap')).json();
 return {searches,async answer(next,row,scopedRuntime,activeSignal){
  currentInput=next;currentRuntime=scopedRuntime;currentSignal=activeSignal;const state=library.read();thread=state.threads[0];thread.draft=next.text;thread.conversationSettings=next.settings||{mode:'auto',tone:'polite',verbosity:'normal',language:'ko'};
  const submitted=chatState.submission(thread,{collectionId:'personal',profile:'personal'},{version:row.dialogue_version,text:next.text,inspect:true});submitted.request_id;
  const data={...submitted,request_id:row.id.replace(/[^\w-]/g,'_').slice(0,75),search_mode:row.search_mode,analysis_version:row.dialogue_version,inspect:true,storage_epoch:library.storageInfo().storage_epoch};
  thread.messages.push({kind:'user',text:next.text,requestId:data.request_id,createdAt:next.now});thread.contextRequest=data.request_id;thread.draft='';thread.inputVersion++;library.save(state.revision,s=>({...s,threads:[thread]}));
  const beforeRecords=live.hash(library.read().records);const response=await fetch(url+'/api/chat/respond',{method:'POST',headers:{'Content-Type':'application/json','X-Plant-Token':boot.token},body:JSON.stringify(data),signal:activeSignal});const result=await response.json();
  if(!response.ok){const failed=library.read(),failedThread=failed.threads[0];failedThread.messages.push({kind:'assistant',status:'error',submission:data,error:result.error,stage:result.stage||'model',createdAt:new Date().toISOString()});library.save(failed.revision,s=>({...s,threads:[failedThread]}));throw Object.assign(Error(result.error),{stage:result.stage,inspection:result.inspection});}
  const saved=library.read();thread=saved.threads[0];thread.messages.push({kind:'assistant',status:'success',submission:data,result,createdAt:new Date().toISOString()});chatState.applyContext(thread,data,result.context,result.map_context);library.save(saved.revision,s=>({...s,threads:[thread]}));
  if(beforeRecords!==live.hash(library.read().records))throw Error('답변만으로 원문이 변경되었습니다.');return {result,submission:data,original_records_unchanged:true};
 },async close(){api.close?.();await new Promise(r=>server.close(r));store.db.close();library.close();}};
}
module.exports={engineConfig,setupDataset,prepareRoute,snapshotIndex,session};
