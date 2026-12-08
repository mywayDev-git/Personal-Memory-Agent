'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root='D:/development/personal-memory-agent',prepared=path.join(root,'.local/final-evaluation/prep-2026-12-07T12-18-14-645Z-04b12bc8');
const live=require(path.join(root,'evaluation/final-v1/live-runtime.cjs'));
async function main(){
 if(process.argv[2]!=='--authorized-local-model-evaluation')throw Error('명시적 모델 평가 승인이 필요합니다.');
 const dir=path.join(root,'.local/final-evaluation-runs','extraction-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+crypto.randomUUID().slice(0,8));fs.mkdirSync(dir,{recursive:true});
 const status={id:path.basename(dir),directory:dir,suite:'extraction',status:'PREFLIGHT',authorized_by:'2026-12-07 사용자: 실제 모델에서 로컬 환경에서 해당 테스트를 진행하자',planned:80,completed:0,results:[],model_calls:0,semantic_scoring:'PENDING_HUMAN_REVIEW',started_at:new Date().toISOString()};live.write(path.join(dir,'status.json'),status);console.log(JSON.stringify({directory:dir}));
 const runtime=await live.connect(root,dir),rows=JSON.parse(fs.readFileSync(path.join(prepared,'datasets/extraction.json'))),prompts=require(path.join(root,'local/prompts.cjs')),{sentences,validateNative}=require(path.join(root,'local/core.cjs'));
 for(const row of rows){const started=performance.now(),controller=new AbortController(),timer=setTimeout(()=>controller.abort(Error('REQUEST_TIMEOUT_300_SECONDS')),300000),destination=path.join(dir,'cases',row.id),scoped=live.scoped(runtime,destination,{signal:controller.signal,caseId:row.id});
  status.current_case=row.id;status.status='RUNNING';live.write(path.join(dir,'status.json'),status);
  const source={...row.input.source,gold:{facts:[]}},result={id:row.id,split:row.split,category:row.category,status:'RUNNING',semantic_verdict:'PENDING_HUMAN_REVIEW'};
  try{const messages=prompts.extractMessages({method:'triples',structure_version:'v1',extraction_prompt:'extract-conservative-v1'},source,sentences(source.text)),response=await scoped.runtime.chat(messages,prompts.schemas.triples,live.CONFIG,controller.signal);const validated=validateNative('triples',response.parsed,source);result.status=validated.valid?'COMPLETED_PENDING_REVIEW':'FORMAT_OR_GROUNDING_FAILURE';result.errors=validated.errors;result.output=response.parsed;result.validated=validated;result.usage=response.usage;}
  catch(error){result.status=controller.signal.aborted?'TIMEOUT':'ERROR';result.error=error.message;result.raw=error.raw||null;}
  finally{clearTimeout(timer);result.elapsed_ms=performance.now()-started;result.stats=scoped.stats;status.model_calls+=scoped.stats.model_calls;status.results.push(result);status.completed++;live.write(path.join(destination,'result.json'),result);live.write(path.join(dir,'status.json'),status);console.log(JSON.stringify({case:row.id,status:result.status,completed:status.completed,total:80,seconds:Math.round(result.elapsed_ms/100)/10}));}
 }
 status.status='COMPLETED_PENDING_HUMAN_REVIEW';status.finished_at=new Date().toISOString();delete status.current_case;live.write(path.join(dir,'status.json'),status);live.write(path.join(dir,'report.json'),status);
}
main().catch(error=>{console.error(error.stack);process.exitCode=1;});
