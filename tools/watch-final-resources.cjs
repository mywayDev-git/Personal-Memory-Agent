'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),home=path.join(root,'.local/final-evaluation-runs'),core=process.argv[2],extraction=process.argv[3];
const corePid=Number(process.argv[4]);if(!Number.isInteger(corePid)||corePid<1)throw Error('실험 프로세스 ID가 필요합니다.');
for(const dir of [core,extraction])if(!path.resolve(dir||'').startsWith(path.resolve(home)+path.sep))throw Error('평가 폴더가 아닙니다.');
const out=path.join(core,'resources.jsonl');let samples=0,peakVram=0,peakRss={};
function measure(){
 const a=JSON.parse(fs.readFileSync(path.join(core,'status.json'))),b=JSON.parse(fs.readFileSync(path.join(extraction,'status.json'))),row={at:new Date().toISOString(),phase:a.phase,case_id:a.current_case||b.current_case||null,system_available_ram_bytes:os.freemem(),system_total_ram_bytes:os.totalmem(),cpu_count:os.cpus().length};
 try{const csv=execFileSync('nvidia-smi',['--query-gpu=name,utilization.gpu,memory.used,memory.total,temperature.gpu','--format=csv,noheader,nounits'],{encoding:'utf8',windowsHide:true,timeout:5000}).trim().split(/,\s*/);row.gpu={name:csv[0],utilization_percent:Number(csv[1]),memory_used_mib:Number(csv[2]),memory_total_mib:Number(csv[3]),temperature_c:Number(csv[4])};peakVram=Math.max(peakVram,row.gpu.memory_used_mib);}catch(e){row.gpu_error=e.message;}
 try{const script='Get-Process -Id 12608,23004,'+corePid+' -ErrorAction SilentlyContinue | Select-Object Id,CPU,WorkingSet64 | ConvertTo-Json -Compress';const values=JSON.parse(execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],{encoding:'utf8',windowsHide:true,timeout:5000}));row.processes=Array.isArray(values)?values:[values];for(const p of row.processes)peakRss[p.Id]=Math.max(peakRss[p.Id]||0,p.WorkingSet64);}catch(e){row.process_error=e.message;}
 fs.appendFileSync(out,JSON.stringify(row)+'\n');samples++;
 fs.writeFileSync(path.join(core,'resource-summary.json'),JSON.stringify({samples,interval_seconds:30,peak_vram_used_mib:peakVram,peak_working_set_bytes_by_pid:peakRss,sampling_started_after_extraction_began:true,cpu_measurement:'process CPU cumulative seconds, not instantaneous utilization',note:'실제 모델 서버·실험 프로세스의 관측 표본. 전체 PC의 다른 부하를 제거한 통제 실험이라고 주장하지 않음'},null,2));
 if(['FAILED','CANCELLED','COMPLETED_PENDING_HUMAN_REVIEW'].includes(a.state)&&['FAILED','COMPLETED_PENDING_HUMAN_REVIEW'].includes(b.status))clearInterval(timer);
}
const timer=setInterval(()=>{try{measure();}catch(e){console.error(e.message);}},30000);measure();
