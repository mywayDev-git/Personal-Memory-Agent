'use strict';
// Intentionally no run/approve/model/start command. Preparation cannot call inference.
const path=require('node:path'),bundle=require('../evaluation/final-v1/bundle.cjs');
async function main(args=process.argv.slice(2)){
 const root=path.resolve(__dirname,'..');
 if(args.length===1&&args[0]==='--prepare')return bundle.prepare(root);
 if(args.length===2&&args[0]==='--validate')return bundle.validate(bundle.selectedBundle(root,args[1]));
 throw Error('준비 전용 도구입니다. --prepare 또는 --validate <준비ID>만 지원합니다. 모델 실행은 지원하지 않습니다.');
}
if(require.main===module)main().then(result=>{process.stdout.write(JSON.stringify(result,null,2)+'\n');if(result.ok===false)process.exitCode=1;}).catch(error=>{process.stderr.write(error.message+'\n');process.exitCode=1;});
module.exports={main};
