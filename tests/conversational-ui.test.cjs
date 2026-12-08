'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
class Node{
 constructor(tag){this.tag=tag;this.children=[];this.events={};this.value='';this.checked=false;this.textContent='';this.classList={toggle(){}};}
 setAttribute(k,v){this[k]=v;}
 append(...nodes){this.children.push(...nodes);}
 prepend(...nodes){this.children.unshift(...nodes);}
 replaceChildren(...nodes){this.children=[...nodes];if(this.tag==='select')this.value=this.children[0]?.value||'';}
 get options(){return this.tag==='select'?this.children:[];}
 addEventListener(type,fn){this.events[type]=fn;}
}
test('test management UI initial load only reads inventory; refresh does not start or approve models',async()=>{
 const host=new Node('section'),requests=[],nodes=[];const context=vm.createContext({window:{PlantConversationSettings:require('../ui/plant-thought/conversation-settings.js')},document:{createElement:t=>{const n=new Node(t);nodes.push(n);return n;},getElementById:id=>id==='workspace-page'?host:null},MutationObserver:class{observe(){}},fetch:async(url,options)=>{requests.push({url,options});return {ok:true,json:async()=>({token:'offline',datasets:['pma-fake'],databases:[],runs:[]})};},crypto:{randomUUID:()=>{throw Error('No request should be created');}},performance,setInterval,clearInterval});
 vm.runInContext(fs.readFileSync(path.join(root,'dialogue-lab.js'),'utf8'),context);await new Promise(r=>setImmediate(r));assert.equal(requests.length,1);assert.equal(requests[0].url,'/api/dialogue-lab/bootstrap');assert.equal(requests[0].options.method,undefined);assert.ok(nodes.filter(n=>n.type==='checkbox').every(n=>n.checked===false));
 nodes.find(n=>n.textContent==='목록 새로고침').events.click();await new Promise(r=>setImmediate(r));assert.equal(requests.length,2);assert.ok(requests.every(r=>r.options.method===undefined));assert.equal(host.children[0].id,'dialogue-lab');
});

test('existing default version remains v2 and connected HTML includes opt-in controls in dependency order',()=>{
 const {handleUi}=require('../ui/routes.cjs');let html;handleUi({method:'GET'},{writeHead(){},end(value){html=value;}},new URL('http://127.0.0.1:4331/'),root,{connected:true});
 assert.ok(html.indexOf('/plant-thought/conversation-settings.js')<html.indexOf('/plant-thought/chat-state.js'));assert.ok(html.includes('/plant-thought/conversation-controls.js'));const source=fs.readFileSync(path.join(root,'ui/plant-thought/chat-version.js'),'utf8');assert.match(source,/let selected='v2'/);assert.match(source,/'conversational_v1'/);assert.match(source,/bar.dataset.testOnly/);
});
