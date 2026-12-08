'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),Module=require('node:module'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),bundle=require('../evaluation/final-v1/bundle.cjs'),authored=require('../evaluation/final-v1/authored.cjs');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
function fixture(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pma-final-prep-'));t.after(()=>{assert.equal(path.dirname(dir),fs.realpathSync(os.tmpdir()));assert.ok(path.basename(dir).startsWith('pma-final-prep-'));fs.rmSync(dir,{recursive:true,force:true});});fs.mkdirSync(path.join(dir,'datasets'));fs.cpSync(path.join(root,'datasets/pma-generalization-v1.0.0'),path.join(dir,'datasets/pma-generalization-v1.0.0'),{recursive:true});for(const name of ['ui','local'])fs.symlinkSync(path.join(root,name),path.join(dir,name),'junction');return dir;}
test('authored fixtures have 80 extraction, 30 scored turns in six five-turn scenarios, 20 behavior and 20 UI cases',()=>{
 const ex=authored.extraction(),cs=authored.conversations(),bs=authored.behaviors();assert.equal(ex.length,80);assert.equal(cs.length,6);assert.equal(cs.flatMap(x=>x.turns).length,30);assert.equal(bs.length,20);assert.equal(authored.uiCases().length,20);
 for(const category of new Set(ex.map(x=>x.category)))assert.equal(ex.filter(x=>x.category===category).length,10);
 for(const split of ['development','confirmation']){assert.equal(ex.filter(x=>x.split===split).length,40);assert.equal(cs.filter(x=>x.split===split).flatMap(x=>x.turns).length,15);assert.equal(bs.filter(x=>x.split===split).length,10);}
 for(const row of ex)for(const fact of row.gold.expected_facts)for(const e of fact.evidence)assert.equal(row.input.source.text.slice(e.start,e.end),e.quote);
 const mode=cs.find(x=>x.id==='CV-D-mode');assert.equal(mode.turns[3].gold.memory_access,false);assert.ok(mode.turns[3].gold.forbidden_claims.includes('731'));assert.equal(mode.turns[4].gold.memory_access,true);
});
test('input projection strips evaluation fields recursively and rejects contaminated projections',()=>{
 const p=bundle.projectSource({id:'x',revision:1,text:'원문',metadata:{title:'t',gold:'hidden'},gold:{answer:'SECRET'},split:'confirmation',provenance:{}});assert.equal(bundle.forbiddenKeys(p),false);assert.equal(JSON.stringify(p).includes('SECRET'),false);assert.equal(bundle.forbiddenKeys({history:[{required_claims:['secret']}]}),true);
 for(const bad of ['../private','a/../../private','C:\\outside\\file'])assert.throws(()=>bundle.inside(root,bad));
});
test('prepare uses the existing materializer, preserves upstream files and makes blank isolated DB seeds without any model/network call',async t=>{
 const dir=fixture(t),before=bundle.inventory(path.join(dir,'datasets')),fetch=globalThis.fetch,load=Module._load;let denied=0;
 globalThis.fetch=()=>{denied++;throw Error('NETWORK FORBIDDEN');};Module._load=function(id,...args){if(/(?:local[\\/]runtime|local[\\/]engine|ui[\\/]chat-api|ui[\\/]dialogue-runs)\.cjs$/.test(id))throw Error('MODEL EXECUTION MODULE FORBIDDEN');return load.call(this,id,...args);};
 let result;try{result=await bundle.prepare(dir,{revision:{commit:'offline-fixture',branch:'offline',dirty_patch_sha256:null}});}finally{globalThis.fetch=fetch;Module._load=load;}
 assert.equal(denied,0);assert.equal(result.model_calls,0);assert.equal(result.offline_validation.ok,true,result.offline_validation.errors.join(';'));assert.deepEqual(bundle.inventory(path.join(dir,'datasets')),before);
 const out=result.directory,queue=fs.readFileSync(path.join(out,'queue.jsonl'),'utf8').trim().split('\n').map(JSON.parse);assert.equal(queue.length,480);assert.equal(queue.filter(x=>x.split==='development').length,240);assert.ok(queue.every(x=>x.status==='NOT_RUN'&&x.result===null));
 const inputs=read(path.join(out,'model_inputs/development.json')).items,golds=read(path.join(out,'gold/development.json')).items;
 assert.equal(inputs.find(x=>x.id==='D-empty').sources.length,0);assert.equal(inputs.find(x=>x.id==='D-access-CONTRAST').sources.some(x=>x.id==='D-ACCESS-SHARED'),false);assert.equal(golds.find(x=>x.id==='D-dialogue-T4').citation_required,false);
 const mode=inputs.find(x=>x.id==='CV-D-mode-T4');assert.equal(mode.settings.mode,'general');assert.ok(golds.find(x=>x.id===mode.id).forbidden_claims.includes('731'));assert.equal(bundle.forbiddenKeys(inputs),false);
 const seeds=read(path.join(out,'seeds.json'));assert.ok(seeds.every(x=>x.threads===0&&x.indexes==='NOT_PREPARED'));
 const workspaces=read(path.join(out,'workspaces.json')),first=workspaces.find(w=>w.sequence_id==='D-identity-BASE'),other=workspaces.find(w=>w.sequence_id===first.sequence_id&&w.id!==first.id),seed=seeds.find(s=>s.id===first.seed_template_id),otherBefore=bundle.hash(fs.readFileSync(path.join(out,other.path))),seedBefore=bundle.hash(fs.readFileSync(path.join(out,seed.path)));
 const {DatabaseSync}=require('node:sqlite'),db=new DatabaseSync(path.join(out,first.path));try{db.prepare('UPDATE library SET revision=99 WHERE id=1').run();}finally{db.close();}
 assert.equal(bundle.hash(fs.readFileSync(path.join(out,other.path))),otherBefore);assert.equal(bundle.hash(fs.readFileSync(path.join(out,seed.path))),seedBefore);assert.equal(bundle.validate(out).ok,false);fs.copyFileSync(path.join(out,seed.path),path.join(out,first.path));assert.equal(bundle.validate(out).ok,true);
 const ready=read(path.join(out,'readiness.json'));assert.equal(ready.model_execution,'BLOCKED');assert.ok(ready.blocking_items.some(x=>x.id==='explicit-model-approval'));
 const preview=fs.readFileSync(path.join(out,'preview.html'),'utf8');assert.ok(!/<script|<iframe|<form|<button|https?:\/\//i.test(preview));assert.match(preview,/실제 모델 호출 0회/);
 const second=await bundle.prepare(dir,{revision:{commit:'offline-fixture'}});assert.notEqual(second.directory,out);assert.equal(bundle.validate(out).ok,true);assert.equal(bundle.validate(second.directory).ok,true);
 // Semantic positions and sequence order fail even when an attacker refreshes file hashes.
 const rebind=()=>{const mf=path.join(out,'manifest.json'),m=read(mf);m.integrity=bundle.inventory(out).filter(x=>x.path!=='manifest.json');fs.writeFileSync(mf,JSON.stringify(m,null,2)+'\n');};
 const goldFile=path.join(out,'gold/development.json'),goldBytes=fs.readFileSync(goldFile),badGold=JSON.parse(goldBytes);badGold.items.find(x=>x.evidence_groups?.length).evidence_groups[0].any_of[0].evidence[0].start++;fs.writeFileSync(goldFile,JSON.stringify(badGold));rebind();assert.ok(bundle.validate(out).errors.some(e=>e.includes('exact accessible evidence')));fs.writeFileSync(goldFile,goldBytes);rebind();
 const qf=path.join(out,'queue.jsonl'),qb=fs.readFileSync(qf),altered=qb.toString().trim().split('\n').map(JSON.parse),follow=altered.find(x=>x.depends_on.length);follow.depends_on=['nonexistent'];fs.writeFileSync(qf,altered.map(x=>JSON.stringify(x)).join('\n')+'\n');rebind();assert.ok(bundle.validate(out).errors.some(e=>e.includes('queue predecessor')));fs.writeFileSync(qf,qb);rebind();
 // Tampering must be detected even when the altered gold remains plausible Korean.
 const f=path.join(out,'gold/development.json'),original=fs.readFileSync(f);fs.writeFileSync(f,original.toString().replace('회사 회계팀의 하린이다.','서로 다른 인물이다.'));assert.equal(bundle.validate(out).ok,false);fs.writeFileSync(f,original);
 const inf=path.join(out,'model_inputs/development.json'),origInput=fs.readFileSync(inf),changed=JSON.parse(origInput);changed.items[0].required_claims=['LEAK'];fs.writeFileSync(inf,JSON.stringify(changed));assert.equal(bundle.validate(out).ok,false);fs.writeFileSync(inf,origInput);
});
test('preparation CLI refuses run, approval, model and server flags before creating or executing anything',()=>{
 for(const flag of ['--run','--approve','--start-model','--server','--prepare --run']){const r=spawnSync(process.execPath,[path.join(root,'tools/prepare-final-evaluation.cjs'),...flag.split(' ')],{cwd:root,encoding:'utf8'});assert.notEqual(r.status,0);assert.match(r.stderr,/준비 전용/);}
});
