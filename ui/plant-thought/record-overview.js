'use strict';
// Store keyword memberships once. A dense keyword can connect thousands of records.
function projectRecords({records,keywords,edges},precomputed){
 const index=new Map(records.map((r,i)=>[r.id,i])),labels=new Map(keywords.map(k=>[k.id,k.label]));
 const kinds=new Map(keywords.map(k=>[k.id,k.kind]));
 const frequency=id=>members.get(id)?.size||0;
 const memberships=records.map(()=>[]),members=new Map();
 for(const {record,keyword} of edges){
  const i=index.get(record);if(i===undefined)continue;
  if(!members.has(keyword))members.set(keyword,new Set());
  if(members.get(keyword).has(i))continue;
  members.get(keyword).add(i);memberships[i].push(keyword);
 }
 function adjacent(i){
  const hits=new Map();
  for(const k of memberships[i]){
   const group=members.get(k),weight=1/(group.size-1);
   for(const j of group){
    if(i===j)continue;
    let p=hits.get(j);
    if(!p){p={a:Math.min(i,j),b:Math.max(i,j),count:0,weight:0};hits.set(j,p);}
    p.count++;p.weight+=weight;
   }
  }
  return [...hits.values()];
 }
 const rank=(a,b)=>b.count-a.count||b.weight-a.weight||a.a-b.a||a.b-b.b;
 function computeLayout(){
  const max=Math.min(480,Math.max(32,records.length*2));
  let total=0,top=[];
  for(let i=0;i<records.length;i++){
   const pairs=adjacent(i).filter(e=>e.b>i);
   total+=pairs.length;top=top.concat(pairs).sort(rank).slice(0,max);
  }
  // Start from a fixed spiral and bring strongly linked nodes closer. Selection never changes positions.
  const positions=records.map((r,i)=>{const radius=Math.sqrt((i+.5)/records.length)*.44;
   return {x:.5+radius*Math.cos(i*2.39996),y:.5+radius*Math.sin(i*2.39996)};});
  for(let step=0;step<35;step++){
   for(const {a,b} of top){
    const p=positions[a],q=positions[b],dx=(q.x-p.x)*.025,dy=(q.y-p.y)*.025;
    p.x+=dx;p.y+=dy;q.x-=dx;q.y-=dy;
   }
   const cells=new Map(),size=.52/Math.sqrt(records.length||1);
   for(const p of positions){
    const x=Math.floor(p.x/size),y=Math.floor(p.y/size);
    for(let h=x-1;h<=x+1;h++)for(let v=y-1;v<=y+1;v++)for(const q of cells.get(h+','+v)||[]){
     const dx=p.x-q.x,dy=p.y-q.y,d=Math.hypot(dx,dy)||.00001;
     if(d<size){const push=(size-d)*.35/d;p.x+=dx*push;p.y+=dy*push;q.x-=dx*push;q.y-=dy*push;}
    }
    const key=x+','+y;if(!cells.has(key))cells.set(key,[]);cells.get(key).push(p);
   }
  }
  return {positions,top,total};
 }
 const {positions,top,total}=precomputed||computeLayout();
 return {records,index,labels,kinds,frequency,memberships,positions,top,total,adjacent,rank,
  shared:(a,b)=>memberships[a].filter(k=>members.get(k).has(b)).sort((x,y)=>
   frequency(x)-frequency(y)||labels.get(x).localeCompare(labels.get(y),'ko')||x.localeCompare(y))};
}
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){
 self.onmessage=({data})=>{
  const {positions,top,total}=projectRecords(data);
  self.postMessage({positions,top,total});
 };
}
if(typeof module==='object'&&module.exports)module.exports={projectRecords};

function createRecordOverview({api,getScope,openRecord,concentrate}){
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
 const btn=(text,fn)=>{const b=el('button',text);b.type='button';b.onclick=fn;return b;};
 const panel=el('section',null,'ro-panel'),bar=el('div',null,'ro-bar'),search=el('input'),all=el('input');
 search.type='search';search.placeholder='기록 제목 또는 공통 키워드';search.setAttribute('aria-label',search.placeholder);
 all.type='checkbox';const label=el('label');label.append(all,' 모든 연결 표시');
 const stage=el('div',null,'ro-stage'),canvas=el('canvas'),tip=el('span',null,'ro-tip'),status=el('p'),results=el('div',null,'ro-results'),info=el('section',null,'ro-info');
 canvas.setAttribute('aria-label','기록 간 연결 지도. 기록 목록에서도 각 연결을 탐색할 수 있습니다.');
 status.setAttribute('role','status');stage.append(canvas,tip);
 const main=el('div',null,'ro-main');main.append(results,stage);
 bar.append(search,label,btn('확대',()=>zoom(1.4)),btn('축소',()=>zoom(1/1.4)),btn('전체 맞춤',()=>{resetCamera();draw();}));
 panel.append(bar,status,main,info);
 let m=null,selected=-1,edge=null,match=null,limit=15,zoomLevel=1,px=0,py=0,proofSeq=0,frame=0,points=[],visible=[],near=[],hover=-1,stamp=0;
 function resetCamera(){zoomLevel=1;px=py=0;}
 let worker=null,recheck=null;
 window.addEventListener('focus',()=>recheck?.());
 function set(data){
  worker?.terminate();worker=null;
  recheck=null;proofSeq++;stamp++;cancelAnimationFrame(frame);m=null;selected=-1;edge=null;near=[];match=null;hover=-1;
  search.value='';all.checked=false;limit=15;points=[];visible=[];tip.hidden=true;info.replaceChildren();status.textContent='';resetCamera();list();draw();
  if(!data)return;
  function ready(summary){m=projectRecords(data,summary);list();draw();}
  if(data.records.length<350){ready();return;}
  status.textContent='기록 간 연결을 계산하는 중…';
  const job=new Worker('/plant-thought/record-overview.js');worker=job;
  job.onmessage=event=>{if(worker===job){job.terminate();worker=null;ready(event.data);}};
  job.onerror=()=>{if(worker===job){job.terminate();worker=null;status.textContent='연결을 계산하지 못했습니다. 새로고침해 주세요.';}};
  job.postMessage(data);
 }
 function bounds(){
  const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(window.devicePixelRatio||1,2);
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
  const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  return {ctx,w,h};
 }
 function draw(){
  const seq=++stamp;cancelAnimationFrame(frame);
  if(!panel.isConnected||panel.hidden||!canvas.clientWidth)return;
  const {ctx,w,h}=bounds();if(!m)return;
  const maxX=Math.max(.5,...m.positions.map(p=>Math.abs(p.x-.5))),maxY=Math.max(.5,...m.positions.map(p=>Math.abs(p.y-.5)));
  points=m.positions.map(p=>({x:w/2+px+(p.x-.5)*(w-38)/(2*maxX)*zoomLevel,y:h/2+py+(p.y-.5)*(h-38)/(2*maxY)*zoomLevel}));
  const neighbours=new Set();for(const e of near){neighbours.add(e.a);neighbours.add(e.b);}
  const isNear=e=>e.a===selected||e.b===selected;
  visible=[...m.top.filter(e=>!isNear(e)),...near];
  status.textContent='기록 '+points.length+'개 · 표시 연결 '+(all.checked?m.total:visible.length)+' / 전체 '+m.total+(selected>=0?' · 선택한 기록의 직접 연결 '+near.length+'개':'');
  function line(e,emphasis){
   const a=points[e.a],b=points[e.b];ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);
   ctx.strokeStyle=emphasis?'#367254':selected>=0?'#c8d3ca68':'#819d8b85';ctx.lineWidth=Math.min(5,.55+Math.log2(e.count+1)*.72)+(emphasis?.65:0);ctx.stroke();
  }
  function dots(){
   for(let i=0;i<points.length;i++){
    const p=points[i],chosen=i===selected,found=match?.has(i);
    ctx.fillStyle=chosen?'#af521f':found?'#964794':selected>=0&&!neighbours.has(i)||match&&!found?'#b8c8bc':'#326449';
    ctx.beginPath();ctx.arc(p.x,p.y,chosen?7:found?5:4,0,Math.PI*2);ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=1;ctx.stroke();
   }
   if(selected>=0){const p=points[selected],t=m.records[selected].title||'제목 없음';ctx.font='bold 13px sans-serif';ctx.fillStyle='#163926';ctx.strokeStyle='#f6faf6';ctx.lineWidth=4;ctx.strokeText(t.slice(0,22),p.x+9,p.y-6);ctx.fillText(t.slice(0,22),p.x+9,p.y-6);}
  }
  function finish(){for(const e of near)line(e,true);if(edge)line(edge,true);dots();}
  if(!all.checked){for(const e of visible)if(!isNear(e))line(e,false);finish();return;}
  // Draw large collections in batches so switching mode or zooming can cancel a frame.
  let i=0;function batch(){
   if(seq!==stamp||panel.hidden)return;
   const until=performance.now()+12;
   while(i<points.length&&performance.now()<until){for(const e of m.adjacent(i))if(e.a===i&&!isNear(e))line(e,false);i++;}
   if(i<points.length){dots();frame=requestAnimationFrame(batch);}else finish();
  }batch();
 }
 function list(){
  results.replaceChildren();if(!m)return;
  const q=search.value.trim().toLocaleLowerCase();match=q?new Set():null;
  const ids=[];m.records.forEach((r,i)=>{if(!q||(r.title||'').toLocaleLowerCase().includes(q)||m.memberships[i].some(k=>m.labels.get(k)?.toLocaleLowerCase().includes(q))){ids.push(i);match?.add(i);}});
  if(!ids.length)results.append(el('p',q?'검색 결과가 없습니다.':'표시할 기록이 없습니다.'));
  for(const i of ids.slice(0,limit)){
   const r=m.records[i],b=btn(r.title||'제목 없음',()=>{pick(i);center(i);});b.append(el('small',r.date||'날짜 미상'));b.setAttribute('aria-pressed',String(i===selected));results.append(b);
  }
  if(ids.length>limit)results.append(btn('더 보기',()=>{limit+=15;list();}));
 }
 function center(i){const p=points[i];if(!p)return;px+=canvas.clientWidth/2-p.x;py+=canvas.clientHeight/2-p.y;draw();}
 function pick(i){
  recheck=null;proofSeq++;selected=i;edge=null;near=i<0?[]:m.adjacent(i).sort(m.rank);
  info.replaceChildren();list();draw();if(i<0)return;
  const r=m.records[i];info.append(el('h3',r.title||'제목 없음'),btn('이 기록 집중 보기',()=>concentrate(r.id)));
  if(!near.length){info.append(el('p','같은 키워드로 연결된 다른 기록이 없습니다.'));return;}
  const group=el('div',null,'ro-neighbours');info.append(group);let limit=0;
  function more(){const end=Math.min(limit+12,near.length);for(;limit<end;limit++){
    const e=near[limit],other=e.a===i?e.b:e.a;
    group.append(btn((m.records[other].title||'제목 없음')+' · 공통 '+e.count+'개',()=>compare(e)));
   }if(limit<near.length){const b=btn('연결 더 보기',()=>{b.remove();more();});group.append(b);}}
  more();
 }
 async function compare(e,keyword,restoreFocus=false){
  edge=e;draw();
  const seq=++proofSeq,scope=getScope(),keys=m.shared(e.a,e.b),k=keyword||keys[0];
  const pair=[m.records[e.a],m.records[e.b]];
  const valid=()=>seq===proofSeq&&scope===getScope()&&panel.getClientRects().length>0&&panel.closest('.page')?.classList.contains('active');
  const fetchProof=r=>api('keyword-proof',{collection:scope,recordId:r.id,keywordId:k,revision:r.revision});
  const heading=el('h3','왜 연결되었나요?'),message=el('p','두 기록의 원문을 확인하고 있습니다.');
  message.setAttribute('role','status');info.replaceChildren(heading,message);
  function failed(error){
   if(!valid())return;
   recheck=null;message.textContent=error.message;
   info.replaceChildren(heading,message);
  }
  recheck=()=>{if(valid())void compare(e,k);};
  try{
   const data=await Promise.all(pair.map(fetchProof));if(!valid())return;
   const label=m.labels.get(k),kind=m.kinds.get(k)||'키워드';
   message.textContent='두 기록 모두 '+kind+' 키워드 ‘'+label+'’에 연결되어 있습니다.';
   const select=el('select');select.setAttribute('aria-label','비교할 공통 키워드');
   for(const id of keys){
    const name=m.labels.get(id)+' · '+(m.kinds.get(id)||'키워드');
    select.add(new Option(name+' · 자료함 기록 '+m.frequency(id)+'개',id));
   }
   select.value=k;select.onchange=()=>compare(e,select.value,true);
   const controls=el('label',null,'ro-reasons');controls.append('공통 키워드 '+keys.length+'개 ',select);info.append(controls);
   if(restoreFocus)select.focus();
   const columns=el('div',null,'ro-columns');info.append(columns);
   data.forEach(({record,spans})=>{
    const col=el('article');col.append(el('strong',record.title||'제목 없음'),el('small',record.date||'날짜 미상'));columns.append(col);
    for(const s of spans){
     const box=el('div',null,'kg-proof');box.append(el('blockquote',s.quote));if(s.state)box.append(el('b',s.state));
     box.append(btn('원문 열기',async()=>{
      try{
       const fresh=await Promise.all(pair.map(fetchProof));if(!valid())return;
       const source=fresh.find(p=>p.record.id===record.id);
       const exact=source.spans.find(x=>x.start===s.start&&x.end===s.end&&x.quote===s.quote&&x.state===s.state);
       if(!exact)throw Error('근거가 변경되었습니다. 그래프를 새로고침해 주세요.');
       openRecord(source.record,exact);
      }catch(error){failed(error);}
     }));col.append(box);
    }
   });
   const states=data.map(({spans})=>[...new Set(spans.map(s=>s.state).filter(Boolean))]);
   if(states.every(list=>list.length)&&new Set(states.flat()).size>1){
    const descriptions=data.map(({record},i)=>(record.title||'제목 없음')+' — '+states[i].join(', '));
    info.append(el('p','본문에 나타난 상태 · '+descriptions.join(' / ')));
   }
   const details=el('details');details.append(el('summary','연결 표시 순서'));
   details.append(el('p','공통 키워드가 많은 연결을 먼저 표시합니다. 개수가 같으면 더 적은 기록에 등장한 키워드에 높은 가중치를 주어 합산합니다. 이 연결의 공통 키워드는 '+keys.length+'개이며, ‘'+label+'’은 이 자료함 기록 '+m.records.length+'개 중 '+m.frequency(k)+'개에 등장합니다.'));
   info.append(details);
  }catch(error){failed(error);}
 }
 function zoom(f,x=canvas.clientWidth/2,y=canvas.clientHeight/2){
  const next=Math.max(.45,Math.min(15,zoomLevel*f)),ratio=next/zoomLevel;
  px=(px+canvas.clientWidth/2-x)*ratio+x-canvas.clientWidth/2;py=(py+canvas.clientHeight/2-y)*ratio+y-canvas.clientHeight/2;
  zoomLevel=next;draw();
 }
 function pointer(ev){const rect=canvas.getBoundingClientRect();return {x:ev.clientX-rect.left,y:ev.clientY-rect.top};}
 function hitPoint(p){let best=10,index=-1;points.forEach((q,i)=>{const d=Math.hypot(p.x-q.x,p.y-q.y);if(d<best){index=i;best=d;}});return index;}
 function hitEdge(p){
  let best=5,found=null;function test(e){const a=points[e.a],b=points[e.b],dx=b.x-a.x,dy=b.y-a.y;
   const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));
   const d=Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);if(d<best){best=d;found=e;}}
  if(all.checked){for(let i=0;i<points.length;i++)for(const e of m.adjacent(i))if(e.a===i)test(e);}else visible.forEach(test);
  return found;
 }
 let drag;
 canvas.onpointerdown=ev=>{if(!m||ev.button!==0)return;drag={...pointer(ev),px,py,moved:false};canvas.setPointerCapture(ev.pointerId);};
 canvas.onpointermove=ev=>{if(!m)return;const p=pointer(ev);
  if(drag){const dx=p.x-drag.x,dy=p.y-drag.y;if(Math.hypot(dx,dy)>4)drag.moved=true;if(drag.moved){px=drag.px+dx;py=drag.py+dy;tip.hidden=true;draw();}return;}
  hover=hitPoint(p);tip.hidden=hover<0;if(hover>=0){tip.textContent=m.records[hover].title||'제목 없음';tip.style.left=Math.min(p.x+8,canvas.clientWidth*.65)+'px';tip.style.top=Math.max(0,p.y-26)+'px';}
 };
 canvas.onpointerleave=()=>{tip.hidden=true;};canvas.onpointercancel=()=>{drag=null;};
 canvas.onpointerup=ev=>{if(!drag)return;const moved=drag.moved;drag=null;if(moved)return;const p=pointer(ev),i=hitPoint(p);
  if(i>=0){pick(i);return;}const e=hitEdge(p);if(e)compare(e);else pick(-1);
 };
 canvas.onwheel=ev=>{ev.preventDefault();const p=pointer(ev);zoom(ev.deltaY<0?1.15:1/1.15,p.x,p.y);};
 search.oninput=()=>{limit=15;list();draw();};all.onchange=draw;new ResizeObserver(draw).observe(stage);tip.hidden=true;
 return {panel,set,draw,invalidate(){recheck=null;proofSeq++;stamp++;cancelAnimationFrame(frame);if(edge){edge=null;info.replaceChildren();}}};
}
