'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {createReconnect}=require('../ui/ai-reconnect.cjs');
const root=process.cwd();
function access(status='stopped'){
 return {token:'test',runtime:{models:[{id:'qwen35-4b-q4',path:path.join(root,'.models','Qwen3.5-4B-Q4_K_M.gguf'),present:true}],
  states:{generation:{model_id:'qwen35-4b-q4',status}}}};
}
test('offline manager is reported without a start request',async()=>{
 const calls=[];
 const connect=createReconnect(root,{request:async route=>{calls.push(route);throw Object.assign(Error('offline'),{cause:{code:'ECONNREFUSED'}});}});
 await assert.rejects(connect,/관리 서버가 꺼져/);assert.deepEqual(calls,['bootstrap']);
});
test('concurrent reconnects request one model start and preserve the embedding state',async()=>{
 for(const status of ['ready','stopped']){
  const state=access(),starts=[];state.runtime.states.embedding={status};
  const connect=createReconnect(root,{request:async(route,options)=>{
   if(route==='bootstrap')return state;
   starts.push(JSON.parse(options.body));
  }});
  await Promise.all([connect(),connect()]);assert.deepEqual(starts,[{model:'qwen35-4b-q4',route:status==='ready'?'R0':'R0-Full'}]);
 }
});
test('an existing manager is reused, running models and busy work are respected, and errors can be retried',async()=>{
 let state=access('ready'),starts=0;
 const connect=createReconnect(root,{request:async route=>{
  if(route==='bootstrap')return state;
  starts++;
 }});
 await connect();state=access();state.busy=true;await assert.rejects(connect,/작업/);
 state.busy=false;await connect();assert.equal(starts,1);
});
