'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const hash=x=>crypto.createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex');
const CONFIG=Object.freeze({seed:42,context_tokens:8192,output_tokens:1536});
function write(file,data){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(data,null,2));}
function append(file,data){fs.appendFileSync(file,JSON.stringify(data)+'\n');}
async function fileHash(file){const h=crypto.createHash('sha256');for await(const bytes of fs.createReadStream(file))h.update(bytes);return h.digest('hex');}
async function connect(root,runDir){
 const status=await(await fetch('http://127.0.0.1:4319/api/baseline/status',{signal:AbortSignal.timeout(10000)})).json();
 if(status.busy||status.setup?.status==='RUNNING')throw Error('관리 서버가 다른 작업을 실행 중입니다.');
 const runtime=await require(path.join(root,'ui/chat-api.cjs')).existingRuntime(root),registry=require(path.join(root,'local/model-registry.cjs'));
 for(const [role,id]of [['generation','qwen35-4b-q4'],['embedding','qwen3-embedding-06b-q8']]){
  const state=status.runtime.states[role];if(state?.status!=='ready'||state.model_id!==id)throw Error('동일 모델 연결이 필요합니다: '+role);
  runtime.states[role]=state;runtime.keys[role]=fs.readFileSync(path.join(root,'.local/baseline/runtime',role+'.key'),'utf8').trim();
 }
 const args=runtime.states.generation.args,index=args.findIndex(x=>['-ngl','--gpu-layers'].includes(x));if(index<0||Number(args[index+1])!==24)throw Error('GPU 24레이어가 아닙니다.');
 runtime.logDir=path.join(runDir,'transport');fs.mkdirSync(runtime.logDir,{recursive:true});runtime.version=status.runtime.version||'existing-llama-server';
 const modelChecks=[];for(const model of registry.filter(m=>[runtime.states.generation.model_id,runtime.states.embedding.model_id].includes(m.id))){const digest=await fileHash(path.join(root,'.models',model.file));if(digest!==model.sha256)throw Error('모델 파일 해시 불일치');modelChecks.push({id:model.id,file:model.file,sha256:digest,verified:true});}
 const props=await(await fetch('http://127.0.0.1:18491/props',{headers:{Authorization:'Bearer '+runtime.keys.generation},signal:AbortSignal.timeout(10000)})).json();
 const observations={checked_at:new Date().toISOString(),modelChecks,gpu_layers:24,context_limit:runtime.contextLimit(),generation_settings:props.default_generation_settings?.params||props.default_generation_settings||null,hardware:status.runtime.hardware,version:runtime.version,existing_servers_reused:true};write(path.join(runDir,'environment.json'),observations);
 runtime.ensure=async(role,id)=>{if(runtime.states[role]?.status!=='ready'||runtime.states[role]?.model_id!==id)throw Error('허용된 기존 서버와 모델만 사용할 수 있습니다.');};runtime.allowStart=()=>{};
 runtime.stop=runtime.stopAll=runtime.start=async()=>{throw Error('평가 중 기존 모델 서버 시작·중지는 금지됩니다.');};
 return runtime;
}
function scoped(runtime,dir,{signal,caseId,onCall=()=>{},evidenceLimit=null}={}){
 fs.mkdirSync(dir,{recursive:true});const wrapped=Object.create(runtime);wrapped.logDir=path.join(dir,'transport');fs.mkdirSync(wrapped.logDir,{recursive:true});
 const stats={model_calls:0,embedding_calls:0,tokenization_calls:0,prompt_tokens:0,completion_tokens:0,total_tokens:0};
 const request=runtime.request.bind(wrapped);wrapped.request=async function(role,endpoint,body,extraSignal,info){
  const active=signal&&extraSignal?AbortSignal.any([signal,extraSignal]):signal||extraSignal;active?.throwIfAborted();
  if(endpoint==='/v1/chat/completions'){if(body.temperature!==0||body.seed!==42||body.max_tokens!==1536)throw Error('실제 생성 요청 설정이 계획과 다릅니다.');stats.model_calls++;onCall({endpoint,role});}
  else if(endpoint==='/v1/embeddings')stats.embedding_calls++;
  else stats.tokenization_calls++;
  const start=performance.now();append(path.join(dir,'requests.jsonl'),{at:new Date().toISOString(),case_id:caseId,role,endpoint,body});
  try{const result=await request(role,endpoint,body,active,info);for(const key of ['prompt_tokens','completion_tokens','total_tokens'])stats[key]+=Number(result.usage?.[key]||0);append(path.join(dir,'responses.jsonl'),{at:new Date().toISOString(),case_id:caseId,role,endpoint,result,elapsed_ms:performance.now()-start});return result;}catch(error){append(path.join(dir,'responses.jsonl'),{at:new Date().toISOString(),case_id:caseId,role,endpoint,error:error.message,raw:error.raw||null,elapsed_ms:performance.now()-start});throw error;}
 };
 const originalChat=runtime.chat;wrapped.chat=function(messages,schema,config,extraSignal){
  if(config.seed!==42||config.context_tokens!==8192)throw Error('실제 호출 구성 불일치');
  const generate=()=>originalChat.call(wrapped,messages,schema,{...config,...CONFIG},extraSignal);
  if(evidenceLimit==null)return generate();
  return (async()=>{for(const message of messages){let payload;try{payload=JSON.parse(message.content);}catch{continue;}if(Array.isArray(payload.evidence)&&payload.evidence.length){const tokens=await wrapped.tokenize(JSON.stringify(payload.evidence),extraSignal);stats.evidence_observations??=[];stats.evidence_observations.push({phase:payload.phase||'answer',tokens,limit:evidenceLimit});if(tokens>evidenceLimit)throw Object.assign(Error('실제 모델 입력의 근거가 '+evidenceLimit+'토큰 예산을 초과했습니다. 원문을 자르지 않습니다.'),{stage:'budget',budget_exceeded:true});}}return generate();})();
 };
 return {runtime:wrapped,stats};
}
module.exports={connect,scoped,CONFIG,hash,write,append};
