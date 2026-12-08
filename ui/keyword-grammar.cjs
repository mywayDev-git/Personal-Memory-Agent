'use strict';
const path=require('node:path'),{execFile}=require('node:child_process');
const python=process.env.PMA_KIWI_PYTHON||path.resolve(__dirname,'../.local/keyword-venv',process.platform==='win32'?'Scripts/python.exe':'bin/python');
function analyze(records){
 return new Promise((resolve,reject)=>{
  const child=execFile(python,['-X','utf8',path.join(__dirname,'keyword-grammar.py')],{windowsHide:true,timeout:120000,maxBuffer:64*1024*1024},(error,output)=>{
    if(error){reject(Object.assign(Error('한국어 분석기를 사용할 수 없습니다. 설치 및 실행 상태를 확인해 주세요.'),{cause:error}));return;}
    try{resolve(JSON.parse(output));}catch(e){reject(e);}
  });
  child.stdin.on('error',()=>{});child.stdin.end(JSON.stringify(records.map(r=>r.body)));
 });
}
module.exports={analyze};
