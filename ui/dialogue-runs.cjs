'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {DatabaseSync,backup}=require('node:sqlite');
const {Library,hash}=require('./library.cjs');
const {respond}=require('./conversational-v5.cjs');
const settings=require('./plant-thought/conversation-settings.js');
const uuid=()=>crypto.randomUUID();
const fail=(message,status=400)=>Object.assign(Error(message),{status});
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const atomic=(file,value)=>{const tmp=file+'.'+uuid()+'.tmp';fs.writeFileSync(tmp,JSON.stringify(value,null,2),{flag:'wx'});fs.renameSync(tmp,file);};
function folderHash(root){
 const out=[];function visit(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){if(e.isSymbolicLink())throw fail('테스트 묶음의 심볼릭 링크는 지원하지 않습니다.');const file=path.join(dir,e.name);if(e.isDirectory())visit(file);else out.push({path:path.relative(root,file).replaceAll('\\','/'),sha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')});}}if(fs.existsSync(root))visit(root);return out;
}
async function copyDatabase(from,to){const source=new DatabaseSync(from,{readOnly:true});try{await backup(source,to);}finally{source.close();}}
function originalHash(file){const db=new DatabaseSync(file,{readOnly:true});try{const row=db.prepare('SELECT payload FROM library WHERE id=1').get();return hash(JSON.parse(row.payload).records);}finally{db.close();}}
const chatTables=new Set(['library','action_tasks','action_proposals','action_receipts','action_requests','action_goal_plans','category_context_v3','conversation_topics_v5','conversation_requests_v1','conversation_failures_v1','thread_tombstones']);
function preservedTables(file,excludeChats=false){
 const db=new DatabaseSync(file,{readOnly:true});try{return db.prepare("SELECT name,sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().filter(t=>!excludeChats||!chatTables.has(t.name)).map(t=>({table:t.name,schema:t.sql,rows_hash:hash(db.prepare('SELECT * FROM "'+t.name.replaceAll('"','""')+'"').all().map(row=>JSON.stringify(row,(_,v)=>typeof v==='bigint'?v.toString():v)).sort())}));}finally{db.close();}
}
function createManager(root,{getRuntime=()=>require('./chat-api.cjs').existingRuntime(root),runtimeCheck=true,meaning,search}={}){
 const home=path.join(root,'.local','dialogue-lab'),dbHome=path.join(root,'.local','dialogue-test-dbs'),runHome=path.join(home,'runs');fs.mkdirSync(runHome,{recursive:true});fs.mkdirSync(dbHome,{recursive:true});
 const jobs=new Map(),active=new Map();
 const id=value=>{if(typeof value!=='string'||!/^[-\w]{1,100}$/u.test(value))throw fail('테스트 자료 ID가 올바르지 않습니다.');return value;};
 const dbDir=value=>path.join(dbHome,id(value)),runDir=value=>path.join(runHome,id(value));
 function database(value){const dir=dbDir(value),manifestFile=path.join(dir,'manifest.json');if(!fs.existsSync(manifestFile))throw fail('선택한 테스트 DB가 없습니다.',404);if(fs.lstatSync(dir).isSymbolicLink())throw fail('링크된 DB는 사용할 수 없습니다.');const m=read(manifestFile);if(m.format!=='pma-dialogue-test-db-v1')throw fail('개인 DB가 아닌 전용 테스트 묶음을 선택해 주세요.');return {...m,id:value,dir};}
 function run(value){const file=path.join(runDir(value),'run.json');if(!fs.existsSync(file))throw fail('실행 기록이 없습니다.',404);return read(file);}
 function saveRun(value){atomic(path.join(runDir(value.id),'run.json'),value);}
 function listDatabases(){return fs.readdirSync(dbHome,{withFileTypes:true}).filter(e=>e.isDirectory()&&!e.isSymbolicLink()&&fs.existsSync(path.join(dbHome,e.name,'manifest.json'))).map(e=>{const {dir,...m}=database(e.name);return m;});}
 function listRuns(){return fs.readdirSync(runHome,{withFileTypes:true}).filter(e=>e.isDirectory()&&!e.isSymbolicLink()&&fs.existsSync(path.join(runHome,e.name,'run.json'))).map(e=>run(e.name)).sort((a,b)=>b.created_at.localeCompare(a.created_at));}
 async function createDatabase({dataset,label,profile='all'}){
  if(typeof dataset!=='string'||!/^pma-[-\w.]+$/u.test(dataset)||typeof profile!=='string'||profile.length>100)throw fail('테스트 데이터셋과 프로필을 확인해 주세요.');
  const input=path.join(root,'datasets',dataset,'sources.json');if(!fs.existsSync(input))throw fail('선택한 데이터셋이 없습니다.');
  const sources=read(input).records;if(!Array.isArray(sources))throw fail('원문 데이터셋을 읽지 못했습니다.');
  const key=uuid(),dir=dbDir(key);fs.mkdirSync(dir);const stage=path.join(dir,'seed'),library=new Library(stage);
  try{library.save(0,()=>({threads:[],records:sources.map(s=>({id:s.id,revision:s.revision,title:s.metadata?.title||s.id,body:s.text,date:require('./record-search.cjs').recordDay(s),created_at:s.metadata?.created_at,search_enabled:true,synthetic:true}))}));}finally{library.close();}
  await copyDatabase(path.join(stage,'.local','library','library.sqlite'),path.join(dir,'library.sqlite'));
  const manifest={format:'pma-dialogue-test-db-v1',id:key,label:String(label||dataset).slice(0,100),dataset,profile,created_at:new Date().toISOString(),original_hash:originalHash(path.join(dir,'library.sqlite')),source_files_hash:hash(sources),note:'모델 추출·평가를 실행하지 않은 원문 테스트 DB입니다. lab.sqlite와 artifacts를 함께 둔 기존 테스트 묶음도 실행 복사 시 보존합니다.'};atomic(path.join(dir,'manifest.json'),manifest);return manifest;
 }
 async function createRun(input){
  const db=database(input.database_id);if(!['dialogue_control','dialogue_v1','dialogue_v5'].includes(input.path))throw fail('비교할 대화 경로를 선택해 주세요.');
  const model=input.model||'qwen35-4b-q4';if(model!=='qwen35-4b-q4')throw fail('동일 모델 Qwen3.5 4B를 선택해 주세요.');
  const runId=uuid(),dir=runDir(runId);fs.mkdirSync(dir);const runtimeRoot=path.join(dir,'workspace');fs.mkdirSync(path.join(runtimeRoot,'.local','library'),{recursive:true});
  const sourceFile=path.join(db.dir,'library.sqlite');if(fs.lstatSync(sourceFile).isSymbolicLink()||fs.existsSync(path.join(db.dir,'lab.sqlite'))&&fs.lstatSync(path.join(db.dir,'lab.sqlite')).isSymbolicLink())throw fail('링크된 DB는 사용할 수 없습니다.');const beforeHash=originalHash(sourceFile);await copyDatabase(sourceFile,path.join(runtimeRoot,'.local','library','library.sqlite'));
  const artifacts=folderHash(path.join(db.dir,'artifacts')),preserved_state={library_tables:preservedTables(sourceFile,true),lab_tables:fs.existsSync(path.join(db.dir,'lab.sqlite'))?preservedTables(path.join(db.dir,'lab.sqlite')):[]};
  if(fs.existsSync(path.join(db.dir,'lab.sqlite'))){fs.mkdirSync(path.join(runtimeRoot,'.local','baseline'),{recursive:true});await copyDatabase(path.join(db.dir,'lab.sqlite'),path.join(runtimeRoot,'.local','baseline','lab.sqlite'));}
  if(artifacts.length)fs.cpSync(path.join(db.dir,'artifacts'),path.join(runtimeRoot,'.local','baseline','artifacts'),{recursive:true,errorOnExist:true,force:false});
  const library=new Library(runtimeRoot);
  try{
   // Preserve records, extraction/index tables and artifacts; clear conversation-derived state only.
   const current=library.read();library.save(current.revision,state=>({...state,threads:[]}));
   const tables=new Set(library.db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(r=>r.name));
   for(const table of ['action_tasks','action_proposals','action_receipts','action_requests','action_goal_plans','category_context_v3','conversation_topics_v5','conversation_requests_v1','conversation_failures_v1','thread_tombstones'])if(tables.has(table))library.db.exec('DELETE FROM "'+table+'"');
   if(originalHash(path.join(runtimeRoot,'.local','library','library.sqlite'))!==beforeHash||originalHash(sourceFile)!==beforeHash)throw fail('복사 전후 원문 해시가 달라 실행을 준비하지 않았습니다.');
  }finally{library.close();}
  const copiedState={library_tables:preservedTables(path.join(runtimeRoot,'.local','library','library.sqlite'),true),lab_tables:fs.existsSync(path.join(runtimeRoot,'.local','baseline','lab.sqlite'))?preservedTables(path.join(runtimeRoot,'.local','baseline','lab.sqlite')):[]};
  if(hash(preserved_state)!==hash(copiedState)||hash(artifacts)!==hash(folderHash(path.join(runtimeRoot,'.local','baseline','artifacts'))))throw fail('추출·색인·산출물의 복사본 해시가 일치하지 않습니다.');
  const registry=require('../local/model-registry.cjs').find(m=>m.id===model);
  const value={id:runId,path:input.path,analysis_version:'v5',context_strategy:'v3-category-selection',database_id:db.id,database_label:db.label,dataset:db.dataset,profile:String(input.profile||db.profile||'all').slice(0,100),created_at:new Date().toISOString(),status:'prepared',original_hash:beforeHash,artifacts,preserved_state,preserved_state_hash:hash(preserved_state),initial_presentation:settings.normalize(input.presentation||{}),profile_role:'experiment_label_not_access_filter',model:{id:model,sha256:registry?.sha256||null,sha256_source:'model-registry',gpu_layers:24,request_timeout_seconds:300,seed:42,context_tokens:8192,output_tokens:1536},presentation:settings.normalize(input.presentation||{}),retrieval:{mode:'legacy',note:'전용 복사본의 기존 원문 키워드 검색을 재사용합니다. 고급 색인은 보존되며 이 경로에서 재구축하지 않습니다.'},evaluations:{accuracy:'not_evaluated',question_fulfillment:'not_evaluated',unnecessary_abstention:'not_evaluated',naturalness:'not_evaluated',latency:'not_evaluated'},independent_verification:false,model_evaluation_started:false};saveRun(value);return value;
 }
 async function answer(runId,input){
  const value=run(runId);if(input.confirm_model_evaluation!==true)throw fail('실제 모델 대화 실행을 별도로 승인해 주세요.',403);
  if(typeof input.text!=='string'||!input.text.trim()||input.text.length>8000)throw fail('질문은 1~8000자로 입력해 주세요.');
  if(active.size)throw fail('진행 중인 대화 실험을 기다리거나 중지해 주세요.',409);
  const controller=new AbortController(),reqId=input.request_id? id(input.request_id):uuid();active.set(runId,{controller,requestId:reqId});
  const library=new Library(path.join(runDir(runId),'workspace'));
  try{
   const presentation=settings.normalize(input.presentation||value.presentation),state=library.read();let thread=state.threads[0];
   if(!thread){thread={id:uuid(),title:'대화 비교',draft:'',inputVersion:1,messages:[],conversationSettings:presentation};library.save(state.revision,s=>({...s,threads:[thread]}));}
   const data={request_id:reqId,thread_id:thread.id,text:input.text,analysis_version:'v5',conversation_settings:presentation,dialogue_path:value.path};
   const cache=require('./conversation-cache.cjs').createCache(library);
   const getScope=async()=>{const records=library.read().records.filter(r=>r.search_enabled&&!r.deleted_at);return {id:'personal',record_dates:Object.fromEntries(records.map(r=>[r.id,r.date??null])),sources:records.map(r=>({id:r.id,revision:r.revision,text:r.body,metadata:{title:r.title,created_at:r.created_at}}))};};
   const runtimeProvider=async()=>{const connected=await getRuntime(),runtime=Object.create(connected);runtime.logDir=path.join(runDir(runId),'workspace','.local','baseline','runtime');fs.mkdirSync(runtime.logDir,{recursive:true});if(runtimeCheck){const state=runtime.states?.generation,args=state?.args||[],at=args.findIndex(x=>['-ngl','--gpu-layers','--n-gpu-layers'].includes(x));if(state?.model_id!==value.model.id||at<0||Number(args[at+1])!==24)throw Object.assign(fail('평가에는 동일 모델·GPU 24 레이어로 준비한 서버가 필요합니다.',409),{stage:'configuration'});}value.model_evaluation_started=true;saveRun(value);return runtime;};
   value.status='running';saveRun(value);
   const result=await respond({data,thread,contextDb:library.db,getRuntime:runtimeProvider,getScope,search:search||((scope,query)=>require('./chat-api.cjs').retrieve(scope.sources,query,[],[],{recordDates:scope.record_dates})),...(meaning?{meaning}:{}),signal:controller.signal,cache:(id,h)=>cache.read(id,h),commit:(id,h,r)=>cache.write(id,h,r),onFailure:d=>cache.failure(d)});
   controller.signal.throwIfAborted();
   const current=library.read(),next=current.threads[0],previous=next.messages.find(m=>m.kind==='assistant'&&m.submission?.request_id===reqId);if(previous?.result?.generation_failed||(previous?.result?.conversation_diagnostics?.mode==='general'&&previous.result.conversation_diagnostics.review?.status==='fallback')){previous.result=result;previous.status='success';}if(!next.messages.some(m=>m.submission?.request_id===reqId))next.messages.push({kind:'user',text:data.text,requestId:reqId,createdAt:new Date().toISOString()},{kind:'assistant',status:'success',submission:{...data,input_version:1,profile:'personal',collection_id:'personal',example_id:'',history:[],conversation_ids:[]},result,createdAt:new Date().toISOString()});next.conversationSettings=presentation;
   library.save(current.revision,s=>({...s,threads:[next]}));value.status='ready';value.last_diagnostics=result.conversation_diagnostics;value.presentation=presentation;saveRun(value);return result;
  }catch(error){value.status=controller.signal.aborted?'cancelled':error.stage==='timeout'?'timeout':'failed';value.last_error=error.message;saveRun(value);throw error;}finally{active.delete(runId);library.close();}
 }
 function state(runId){const value=run(runId),file=path.join(runDir(runId),'workspace','.local','library','library.sqlite'),db=new DatabaseSync(file,{readOnly:true});try{const row=db.prepare('SELECT payload FROM library WHERE id=1').get();return {...value,threads:JSON.parse(row.payload).threads};}finally{db.close();}}
 function editRecord(runId,input){if(active.has(runId))throw fail('답변 생성 중에는 원문을 수정할 수 없습니다.',409);const library=new Library(path.join(runDir(runId),'workspace'));try{const before=library.read();if(typeof input.body!=='string'||input.body.length>200000)throw fail('원문 내용이 올바르지 않습니다.');if(!before.records.some(r=>r.id===input.record_id))throw fail('복사본 원문을 찾지 못했습니다.');library.save(before.revision,s=>({...s,records:s.records.map(r=>r.id===input.record_id?{...r,body:input.body,revision:r.revision+1}:r)}));return {edited_copy_only:true};}finally{library.close();}}
 function records(runId){run(runId);const db=new DatabaseSync(path.join(runDir(runId),'workspace','.local','library','library.sqlite'),{readOnly:true});try{return JSON.parse(db.prepare('SELECT payload FROM library WHERE id=1').get().payload).records;}finally{db.close();}}
 function cancel(runId){run(runId);const job=active.get(runId);if(job)job.controller.abort(Object.assign(Error('사용자가 실행을 중지했습니다.'),{stage:'cancelled',status:499}));return {cancelled:!!job};}
 return {datasets:()=>fs.existsSync(path.join(root,'datasets'))?fs.readdirSync(path.join(root,'datasets'),{withFileTypes:true}).filter(e=>e.isDirectory()&&/^pma-[-\w.]+$/u.test(e.name)&&fs.existsSync(path.join(root,'datasets',e.name,'sources.json'))).map(e=>e.name):[],listDatabases,listRuns,createDatabase,createRun,answer,state,records,editRecord,cancel,async close(){for(const a of active.values())a.controller.abort();}};
}
function createDialogueLab(root,options={}){
 let manager;const get=()=>manager||(manager=createManager(root,options)),token=uuid();
 return {async handle(req,res,url){if(!url.pathname.startsWith('/api/dialogue-lab/'))return false;const json=(code,value)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(value));};try{
  const host=req.headers.host||'';if(!/^(127\.0\.0\.1|localhost):\d+$/u.test(host)||req.headers.origin&&req.headers.origin!=='http://'+host)throw fail('로컬 화면에서만 사용할 수 있습니다.',403);
  const route=url.pathname.slice('/api/dialogue-lab'.length);
  if(req.method==='GET'){
   if(route==='/bootstrap'){json(200,{token,dialogue_version:'v5',context_strategy:'v3-category-selection',datasets:get().datasets(),databases:get().listDatabases(),runs:get().listRuns(),evaluation_policy:{automatic_start:false,gpu_layers:24,timeout_seconds:300,independent_verification:false}});return true;}
   const match=route.match(/^\/runs\/([-\w]+)(\/records)?$/u);if(match){json(200,match[2]?{records:get().records(match[1])}:get().state(match[1]));return true;}throw fail('조회 경로가 없습니다.',404);
  }
  if(req.method!=='POST')throw fail('지원하지 않는 메서드입니다.',405);if(req.headers['x-dialogue-lab-token']!==token)throw fail('실험 화면을 새로고침해 주세요.',403);
  let bytes=0,parts=[];for await(const part of req){bytes+=part.length;if(bytes>1000000)throw fail('요청 크기 초과',413);parts.push(part);}const input=JSON.parse(Buffer.concat(parts).toString()||'{}');
  if(route==='/databases'){json(201,await get().createDatabase(input));return true;}if(route==='/runs'){json(201,await get().createRun(input));return true;}
  const match=route.match(/^\/runs\/([-\w]+)\/(respond|cancel|record)$/u);if(!match)throw fail('실험 경로가 없습니다.',404);
  json(200,match[2]==='respond'?await get().answer(match[1],input):match[2]==='cancel'?get().cancel(match[1]):get().editRecord(match[1],input));
 }catch(error){json(error.status||500,{error:error.message,stage:error.stage||'experiment'});}return true;},close:()=>manager?.close()};
}
module.exports={createManager,createDialogueLab,folderHash};
