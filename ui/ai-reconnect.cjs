'use strict';
const path=require('node:path');

const address='http://127.0.0.1:4319/api/baseline/';
const model='qwen35-4b-q4';

async function baseline(route,options){
 const response=await fetch(address+route,{signal:AbortSignal.timeout(10000),redirect:'error',...options});
 if(!response.ok){
  const data=await response.json().catch(()=>({}));
  throw Error(data.error||'로컬 AI 관리 서버가 요청을 처리하지 못했습니다.');
 }
 return response.json();
}
function createReconnect(root,{request=baseline}={}){
 let pending=null;
 async function reconnect(){
  let access;
  try{access=await request('bootstrap');}
  catch(error){
   if(error.cause?.code==='ECONNREFUSED')throw Error('로컬 AI 관리 서버가 꺼져 있습니다. 관리 서버를 먼저 실행해 주세요.');
   throw error;
  }
  const runtime=access.runtime,entry=runtime?.models?.find(m=>m.id===model);
  const expected=path.join(root,'.models','Qwen3.5-4B-Q4_K_M.gguf');
  if(!entry||path.relative(expected,entry.path)!==''||!access.token)throw Error('이 프로젝트의 로컬 AI 관리 서버를 확인할 수 없습니다.');
  if(access.busy||runtime.terminating)throw Error('진행 중인 모델 작업을 마친 뒤 다시 시도해 주세요.');
  if(access.setup?.status==='RUNNING'){
   if(access.setup.progress==='모델 서버 로드')return;
   throw Error('다른 모델 설정을 마친 뒤 다시 시도해 주세요.');
  }
  if(runtime.states.generation?.model_id===model&&runtime.states.generation.status==='ready')return;
  if(!entry.present)throw Error('Qwen3.5 4B 모델 파일을 찾지 못했습니다. Memory Lab에서 모델을 준비해 주세요.');
  const embedding=runtime.states.embedding;
  if(embedding&&!['stopped','ready','error'].includes(embedding.status))throw Error('검색 모델 준비가 끝난 뒤 다시 시도해 주세요.');
  // The manager reuses a ready embedding model on R0 and leaves it unloaded on R0-Full.
  const route=embedding?.status==='ready'?'R0':'R0-Full';
  await request('runtime/start',{method:'POST',headers:{'Content-Type':'application/json','X-Memory-Lab-Token':access.token},
   body:JSON.stringify({model,route})});
 }
 return function connect(){
  if(!pending)pending=reconnect().finally(()=>{pending=null;});
  return pending;
 };
}
module.exports={createReconnect};
