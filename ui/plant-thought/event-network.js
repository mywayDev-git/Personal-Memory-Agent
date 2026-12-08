'use strict';
(()=>{
 const $=id=>document.getElementById(id), svg=$('egCanvas'),info=$('egInfo'),page=$('eventGraph');
 const colors={event:'#c8aff3',claim:'#edce91',statement:'#98d1b0',person:'#94c8ed',project:'#ebb292',place:'#9ed5d0'};
 const names={event:'사건',claim:'상태·주장',statement:'원문 진술',person:'인물',project:'프로젝트',place:'장소'};
 let overview=true,listed=[];
 const isPrimary=n=>n?.kind==='event'||n?.kind==='claim';
 let sourceVisit=0,sourceFilter='',visiblePage=false;
 let data,root,selection,request=0,zoom=1,x=0,y=0,layer,drag,shown=[],expanded=new Map(),pos=new Map(),byId=new Map(),busy=false;
 const add=(p,t,text)=>{const a=document.createElement(t);a.textContent=text;p.append(a);return a};
 const button=(p,t,fn)=>{const b=add(p,'button',t);b.type='button';b.onclick=fn;return b};
 function shape(p,t,attrs){const a=document.createElementNS('http://www.w3.org/2000/svg',t);for(const [k,v]of Object.entries(attrs))a.setAttribute(k,v);p.append(a);return a}
 let linkCounts=new Map();
 const latest=e=>e.history?.at(-1),label=e=>latest(e)?.label||e.type;
 const href=()=>'/api/event-explorer?'+new URLSearchParams({mode:$('egMode').value,scope:$('egScope').value});
 function active(e){const last=latest(e);if($('egMode').value!=='lab'&&!$('egContext').checked&&e.origin==='원문 명시')return false;return (!e.candidate||last?.status==='확인'||$('egCandidates').checked)&&
 (last?.status!=='거절'||$('egRejected').checked)&&(!$('egRelation').value||label(e)===$('egRelation').value);}
 const around=id=>data.view.edges.filter(e=>(e.a===id||e.b===id)&&active(e));
 async function source(p){
   const s=data.view.sources[p.source],dialog=$('egSource');dialog.querySelector('h2').textContent=s?.title||p.source;
   const body=dialog.querySelector('p');body.replaceChildren();const exact=s?.revision===p.revision && s.text.slice(p.start,p.end)===p.quote;
   dialog.querySelector('small').textContent='v'+p.revision+' · '+(exact?(s.partial?'저장된 발췌':'원문')+' · '+p.start+'–'+p.end:'원문 버전 또는 구간이 달라졌습니다');
   if(exact){body.append(s.text.slice(0,p.start));add(body,'mark',p.quote);body.append(s.text.slice(p.end));}else add(body,'blockquote',p.quote);
   dialog.showModal();body.querySelector('mark')?.scrollIntoView({block:'nearest'});
   if($('egMode').value==='personal'){
     const ticket=String(++sourceVisit);dialog.dataset.visit=ticket;
     try{const response=await fetch(href(),{cache:'no-store'});if(!response.ok)throw Error();
       const current=(await response.json()).view.sources[p.source];
       if(dialog.open && dialog.dataset.visit===ticket && current?.revision!==p.revision)dialog.querySelector('small').textContent+=' · '+(current?'현재 v'+current.revision+'으로 수정됨':'현재 자료함에서 삭제됨');
     }catch{if(dialog.open&&dialog.dataset.visit===ticket)dialog.querySelector('small').textContent+=' · 최신 버전 확인 실패';}
   }
 }
 $('egClose').onclick=()=>$('egSource').close();
 function proofs(rows){for(const p of rows||[]){add(info,'blockquote',p.quote);button(info,'원문 열기 · v'+p.revision,()=>source(p))}}
 function detail(item){
   selection=item;info.replaceChildren();if(!item){if(overview&&shown.length)add(info,'p','사건을 선택하면 주변 연결을, 선을 선택하면 양쪽 근거를 볼 수 있습니다.');return;}
   if(item.a){add(info,'small',item.candidate&&!latest(item)?'검토가 필요한 연결 후보':'연결 상세');add(info,'h2',label(item));
     add(info,'p',byId.get(item.a).label+' → '+byId.get(item.b).label);
     add(info,'small',item.origin+' · '+(latest(item)?.status||'미검토')+(item.changed?' · 새 근거 재검토':''));
     add(info,'p',item.reason);proofs(item.proof);
     const actions=add(info,'div','');actions.className='eg-actions';
     for(const [title,status] of [['확인','확인'],['연결 거절','거절']])button(actions,title,()=>review(item,status,label(item)));
     if(item.history?.length)button(actions,'되돌리기',()=>review(item,'undo',item.type));
     const form=add(info,'details','');add(form,'summary','관계 유형 수정');const input=add(form,'input','');input.value=label(item);input.maxLength=60;input.setAttribute('aria-label','관계 이름');button(form,'수정 저장',()=>review(item,'수정',input.value));
     if(item.history?.length){const log=add(info,'details','');add(log,'summary','검토 이력 '+item.history.length+'건');for(const row of item.history.slice().reverse())add(log,'p',row.at.slice(0,10)+' · '+row.status+' · '+row.label);}
   }else{add(info,'small',names[item.kind]);add(info,'h2',item.label);if(item.description)add(info,'p',item.description);
     if(overview&&isPrimary(item))button(info,'이 사건 중심으로 보기',()=>changeView(false,item.id));
     const incident=around(item.id).filter(e=>!overview||visibleIds.has(e.a)&&visibleIds.has(e.b));
     if($('egMode').value!=='lab'&&['claim','event'].includes(item.kind)){
       const count=data.view.edges.filter(e=>e.candidate&&(e.a===item.id||e.b===item.id)&&!['확인','거절'].includes(latest(e)?.status)).length;
       if(!incident.length)add(info,'p','현재 표시할 사건 연결이 없습니다.');
       if(count&&!$('egCandidates').checked)button(info,'연결 후보 '+count+'개 보기',()=>{$('egCandidates').checked=true;draw()});
     }
     const hidden=incident.filter(e=>!shown.includes(e.a)||!shown.includes(e.b)).length;
     if(!overview&&hidden)button(info,'주변 펼치기 · 추가 연결 '+hidden+'개',()=>{expanded.set(item.id,(expanded.get(item.id)||0)+24);draw()});
     for(const e of incident){button(info,label(e)+' · '+byId.get(e.a===item.id?e.b:e.a).label,()=>detail(e))}
     if(item.proof?.length)add(info,'h3','원문 근거');proofs(item.proof);
   }
   svg.querySelectorAll('.eg-node[aria-pressed=true],.eg-wire[aria-pressed=true]').forEach(n=>n.setAttribute('aria-pressed','false'));
   svg.querySelectorAll('[data-id="'+CSS.escape(item.id)+'"]').forEach(n=>n.setAttribute('aria-pressed',String(n.dataset.id===item.id)));
 }
 async function review(e,status,name){if(busy||!name.trim())return;busy=true;
   try{const response=await fetch(href(),{method:'POST',headers:{'Content-Type':'application/json','X-Graph-Token':data.token},body:JSON.stringify({edge:e.id,status,label:name,revision:latest(e)?.seq||0,storage_epoch:window.PlantLibraryPersistence?.epoch?.()})});
   const d=await response.json();if(!response.ok)throw Error(d.error);e.history=d.history;filters();list(false);draw();if(!overview)detail(e);
   }catch(err){$('egStatus').textContent=err.message}finally{busy=false}}
 function filters(){
   linkCounts=new Map();
   for(const e of data.view.edges){
     if(e.origin!=='규칙 추정'||latest(e)?.status==='거절')continue;
     for(const id of [e.a,e.b]){
       const count=linkCounts.get(id)||{direct:0,candidates:0};
       if(e.candidate&&latest(e)?.status!=='확인')count.candidates++;else count.direct++;
       linkCounts.set(id,count);
     }
   }
   const sel=$('egRelation'),prev=sel.value;sel.replaceChildren(new Option('모든 관계',''),...Array.from(new Set(data.view.edges.map(label))).sort().map(t=>new Option(t,t)));sel.value=prev;if(sel.selectedIndex<0)sel.selectedIndex=0}
 function enter(id){root=id;expanded=new Map([[id,24]]);pos.clear();zoom=1;x=0;y=0;selection=byId.get(id);list(false);draw()}
 function list(recenter=true){
   const target=$('egResults');target.replaceChildren();const q=$('egQuery').value.trim().toLowerCase(),from=$('egFrom').value,to=$('egTo').value;
   const rows=data.view.nodes.filter(n=>['claim','event'].includes(n.kind)&&(!sourceFilter||n.proof?.some(p=>p.source===sourceFilter))&&(!from||n.date>=from)&&(!to||n.date&&n.date<=to)&&[n.label,n.description,...(n.proof||[]).map(p=>p.quote)].join(' ').toLowerCase().includes(q)).sort((a,b)=>(linkCounts.get(b.id)?.direct||0)-(linkCounts.get(a.id)?.direct||0)||
     (linkCounts.has(b.id)-linkCounts.has(a.id))||(b.date||'').localeCompare(a.date||''));
   listed=rows;$('egAllSources').hidden=!sourceFilter;
   for(const n of rows){const b=button(target,n.label,()=>overview?detail(n):enter(n.id));
    const count=linkCounts.get(n.id);if(count)add(b,'small',[count.direct&&'연결 '+count.direct+'개',count.candidates&&'후보 '+count.candidates+'개'].filter(Boolean).join(' · '));
    b.setAttribute('aria-current',String(root===n.id))}
   if(!rows.length)add(target,'p','조건에 맞는 기억이 없습니다.');
   if(overview){if(recenter)draw();return;}
   if(recenter&&!rows.some(n=>n.id===root))enter(rows[0]?.id);
 }
 function camera(){layer?.setAttribute('transform','translate('+x+' '+y+') scale('+zoom+')')}
 function point(e){return new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse())}
 function magnify(f,p={x:400,y:270}){const z=Math.max(.3,Math.min(5,zoom*f));x=p.x-(p.x-x)*z/zoom;y=p.y-(p.y-y)*z/zoom;zoom=z;camera()}
 // Group connected nodes together and give isolated nodes their own area within the same map.
 function overviewPositions(ids,edges){
   const neighbours=new Map(ids.map(id=>[id,[]]));
   for(const e of edges){neighbours.get(e.a).push(e.b);neighbours.get(e.b).push(e.a);}
   const seen=new Set(),groups=[],isolated=[];
   for(const id of ids){
     if(seen.has(id))continue;
     if(!neighbours.get(id).length){isolated.push(id);continue;}
     const group=[id];seen.add(id);
     for(let i=0;i<group.length;i++)for(const next of neighbours.get(group[i])){
       if(!seen.has(next)){seen.add(next);group.push(next);}
     }
     groups.push(group);
   }
   groups.sort((a,b)=>b.length-a.length);
   const linked=groups.flat(),positions=new Map();
   function grid(rows,top,height){
     if(!rows.length)return;
     const width=720,cols=Math.min(rows.length,Math.max(1,Math.ceil(Math.sqrt(rows.length*width/height))));
     const lines=Math.ceil(rows.length/cols),dx=width/cols,dy=height/lines;
     rows.forEach((id,i)=>{
       const line=Math.floor(i/cols),column=line%2?cols-1-i%cols:i%cols;
       positions.set(id,{x:40+(column+.5)*dx,y:top+(line+.5)*dy});
     });
   }
   const height=464,split=linked.length&&isolated.length?Math.min(350,Math.max(130,height*linked.length/ids.length)):height;
   grid(linked,22,split);
   grid(isolated,linked.length?split+26:22,linked.length?height-split:height);
   return positions;
 }
 function overviewEdges(){
   const seeds=new Set(listed.map(n=>n.id)),visible=new Set(seeds);
   const edges=data.view.edges.filter(active);
   for(const e of edges){
     if(seeds.has(e.a)&&!isPrimary(byId.get(e.b)))visible.add(e.b);
     if(seeds.has(e.b)&&!isPrimary(byId.get(e.a)))visible.add(e.a);
   }
   return {visible,edges:edges.filter(e=>visible.has(e.a)&&visible.has(e.b))};
 }
 function changeView(wide,id){
   overview=wide;$('egView').value=wide?'all':'focus';
   zoom=1;x=0;y=0;pos.clear();
   if(!data)return;
   if(wide){sourceFilter='';root=null;selection=null;list(false);draw();}
   else enter(id||listed[0]?.id);
 }
 let visibleIds=new Set();
 function draw(){
   svg.classList.toggle('eg-overview',overview);svg.setAttribute('aria-label',overview?'전체 사건과 연결':'선택한 사건의 주변 연결');
   svg.replaceChildren();layer=shape(svg,'g',{});camera();let visible,edges;
   if(overview){({visible,edges}=overviewEdges());pos=overviewPositions([...visible],edges);}else{
   visible=new Set(root?[root]:[]);
   for(const [id,limit]of expanded){if(!visible.has(id))continue;const links=around(id).sort((a,b)=>Number(byId.get(a.b)?.kind==='statement')-Number(byId.get(b.b)?.kind==='statement'));for(const e of links.slice(0,limit)){visible.add(e.a);visible.add(e.b)}}
   edges=data.view.edges.filter(e=>active(e)&&visible.has(e.a)&&visible.has(e.b));
   if(root&&!pos.has(root))pos.set(root,{x:400,y:255});
   for(const [i,id]of [...visible].entries()){if(pos.has(id))continue;const angle=(i-1)*2.4-.6,r=100+18*Math.sqrt(i);pos.set(id,{x:400+Math.cos(angle)*r,y:255+Math.sin(angle)*r})}
   }
   shown=[...visible];visibleIds=visible;
   const redraw=[];for(const e of edges){
     const g=shape(layer,'g',{class:'eg-wire',role:'button',tabindex:0,'aria-label':label(e),'data-id':e.id});
     const stroke=shape(g,'line',{stroke:e.candidate&&latest(e)?.status!=='확인'?'#d8b187':'#a397bc','stroke-width':2,'stroke-dasharray':e.candidate&&latest(e)?.status!=='확인'?'5 4':'none'});
     const caption=shape(g,'text',{'font-size':10,fill:'#dad5e3','text-anchor':'middle','paint-order':'stroke',stroke:'#292a35','stroke-width':3});caption.textContent=(e.type==='후속 작업'?'→ ':'')+label(e);
     const hit=shape(g,'line',{stroke:'transparent','stroke-width':overview?7:16});const title=shape(g,'title',{});title.textContent=label(e);
     redraw.push(()=>{const a=pos.get(e.a),b=pos.get(e.b);caption.setAttribute('x',(a.x+b.x)/2);caption.setAttribute('y',(a.y+b.y)/2-4);for(const l of [hit,stroke])for(const [k,v]of Object.entries({x1:a.x,y1:a.y,x2:b.x,y2:b.y}))l.setAttribute(k,v)});
     g.onpointerdown=ev=>ev.stopPropagation();g.onclick=()=>detail(e);g.onkeydown=ev=>{if(['Enter',' '].includes(ev.key)){ev.preventDefault();detail(e)}};
   }
   for(const id of shown){const n=byId.get(id),g=shape(layer,'g',{class:'eg-node',role:'button',tabindex:0,'data-id':id,'aria-label':names[n.kind]+' '+n.label});
     shape(g,'circle',{r:overview?Math.max(2,Math.min(6,120/Math.sqrt(shown.length))):id===root?10:7,fill:colors[n.kind]});const t=shape(g,'text',{x:13,y:4});t.textContent=n.label.length>17?n.label.slice(0,16)+'…':n.label;
     shape(g,'title',{}).textContent=names[n.kind]+' · '+n.label;
     redraw.push(()=>g.setAttribute('transform','translate('+pos.get(id).x+' '+pos.get(id).y+')'));
     g.onpointerdown=ev=>{ev.stopPropagation();start(ev,id)};g.onkeydown=ev=>{if(['Enter',' '].includes(ev.key)){ev.preventDefault();detail(n)}};
   }
   update=()=>redraw.forEach(fn=>fn());update();
   const timeline=$('egTime');timeline.replaceChildren();timeline.hidden=overview;if(!overview){add(timeline,'strong','시간순 기록');for(const n of shown.map(id=>byId.get(id)).filter(n=>['event','claim'].includes(n.kind)).sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999')))button(timeline,(n.date?n.date+' '+n.dateKind:'날짜 미확인')+' · '+n.label.slice(0,22),()=>detail(n));}
   if(overview){
     const candidates=edges.filter(e=>e.candidate&&!['확인','거절'].includes(latest(e)?.status)).length;
     $('egStatus').textContent='전체 보기 · 사건·진술 '+listed.length+'개 · 표시 연결 '+edges.length+'개 (검토 후보 '+candidates+'개)';
     if(selection&&!(selection.a?edges.includes(selection):visible.has(selection.id)))selection=null;
   }else $('egStatus').textContent='표시 '+shown.length+'개 · 연결 '+edges.length+'개';
   detail(selection||byId.get(root));
 }
 let update=()=>{};
 function start(e,id){if(e.button!==0)return;const p=point(e);drag={id,p,start:p};svg.setPointerCapture(e.pointerId)}
 svg.onpointerdown=e=>start(e,null);svg.onpointermove=e=>{if(!drag)return;const p=point(e),dx=p.x-drag.p.x,dy=p.y-drag.p.y;drag.p=p;if(drag.id){const n=pos.get(drag.id);n.x+=dx/zoom;n.y+=dy/zoom;update()}else{x+=dx;y+=dy;camera()}};
 svg.onpointerup=()=>{if(drag?.id&&Math.hypot(drag.p.x-drag.start.x,drag.p.y-drag.start.y)<5)detail(byId.get(drag.id));drag=null};svg.onpointercancel=()=>drag=null;
 svg.addEventListener('wheel',e=>{e.preventDefault();magnify(e.deltaY<0?1.12:.89,point(e))},{passive:false});
 $('egPlus').onclick=()=>magnify(1.25);$('egMinus').onclick=()=>magnify(.8);$('egReset').onclick=()=>{zoom=1;x=0;y=0;camera()};
 async function load(reset=false,preferredQuote=''){const id=++request;info.replaceChildren();svg.replaceChildren();$('egResults').replaceChildren();$('egTime').replaceChildren();$('egStatus').textContent='기억을 읽는 중…';try{const response=await fetch(href(),{cache:'no-store'});if(!response.ok)throw Error();const result=await response.json();if(request!==id)return;
   data=result;byId=new Map(data.view.nodes.map(n=>[n.id,n]));const scope=$('egScope');scope.hidden=$('egMode').value!=='lab';scope.replaceChildren(...data.scopes.map(s=>new Option(s.label,s.id)));if(data.scope)scope.value=data.scope;
   filters();if(reset||!byId.has(root)){root=null;selection=null;expanded.clear();pos.clear()}else selection=byId.get(root);
   if(sourceFilter&&preferredQuote){const matches=data.view.nodes.filter(n=>['event','claim'].includes(n.kind)&&n.proof?.some(p=>p.source===sourceFilter&&p.quote.includes(preferredQuote)));if(matches.length===1)enter(matches[0].id);}
   list(false);if(!overview&&!root)enter(listed[0]?.id);else draw();
 }catch{if(request===id){data=null;root=null;selection=null;byId.clear();svg.replaceChildren();info.replaceChildren();$('egResults').replaceChildren();$('egTime').replaceChildren();$('egStatus').textContent='기억을 불러오지 못했습니다. 새로고침해 주세요.';}}}
 for(const id of ['egQuery','egFrom','egTo'])$(id).oninput=()=>data&&list();
 for(const id of ['egRelation','egCandidates','egRejected','egContext'])$(id).onchange=()=>data&&draw();
 $('egView').onchange=()=>changeView($('egView').value==='all',isPrimary(selection)?selection.id:selection?.a&&isPrimary(byId.get(selection.a))?selection.a:null);
 $('egAllSources').onclick=()=>{sourceFilter='';list();};
 $('egMode').onchange=()=>{sourceFilter='';$('egScope').replaceChildren();load(true)};$('egScope').onchange=()=>load(true);$('egRefresh').onclick=()=>load();
 function syncSamples(){
   const mode=$('egMode'),option=mode.querySelector('option[value=samples]');
   if(window.PlantTestMode?.enabled&&!option)mode.add(new Option('가상 예시 자료함','samples'));
   if(!window.PlantTestMode?.enabled&&option){const selected=mode.value==='samples';option.remove();if(selected){mode.value='personal';mode.onchange();}}
 }
 document.addEventListener('plant:test-mode-changed',syncSamples);syncSamples();
 window.PlantEventNetwork={open(record,collection,quote){
   syncSamples();overview=false;$('egView').value='focus';$('egMode').value=collection;sourceFilter=record;
   for(const key of ['egQuery','egFrom','egTo','egRelation'])$(key).value='';
   $('egCandidates').checked=false;visiblePage=true;void load(true,quote);
 }};
 const check=()=>{const visible=page.classList.contains('active')&&!page.classList.contains('kg-active');
   if(visible&&!visiblePage){sourceFilter='';overview=true;$('egView').value='all';zoom=1;x=0;y=0;load(true);}visiblePage=visible;};new MutationObserver(check).observe(page,{attributes:true,attributeFilter:['class']});check();
})();
