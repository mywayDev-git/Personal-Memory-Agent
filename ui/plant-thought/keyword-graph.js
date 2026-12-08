'use strict';
window.createKeywordGraph=function({api,getScope,setScope,openRecord}){
 const page=document.getElementById('eventGraph'),heading=page.querySelector('.eg-heading');
 const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
 const button=(text,fn,cls)=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b;};
 const tabs=el('div',null,'kg-tabs'),panel=el('section',null,'kg-panel');
 const eventButton=button('사건',()=>mode(false)),keywordButton=button('키워드',()=>{setView(true);mode(true);});
 tabs.setAttribute('aria-label','그래프 종류');tabs.append(eventButton,keywordButton);heading.after(tabs);page.append(panel);panel.hidden=true;
 const tools=el('div',null,'kg-toolbar'),scopeSelect=el('select'),search=el('input'),notice=el('p'),layout=el('div',null,'kg-layout');
 scopeSelect.setAttribute('aria-label','그래프 자료함');search.type='search';search.placeholder='기록 제목 또는 키워드 검색';search.setAttribute('aria-label',search.placeholder);
 tools.append(scopeSelect,search,button('새로고침',()=>load()));notice.setAttribute('role','status');
 const results=el('aside',null,'kg-results'),middle=el('div'),stage=el('div',null,'kg-stage'),pager=el('div',null,'kg-pager'),info=el('aside',null,'kg-info');
 middle.append(stage,pager);layout.append(results,middle,info);panel.append(tools,notice,layout);
 let full=true,dataSnapshot=null,projectedSnapshot=null;
 const overview=createRecordOverview({api,getScope,openRecord,concentrate(id){
   setView(false);choose(key('r',id));
 }});
 const views=el('div',null,'kg-tabs ro-modes'),wideButton=button('전체 보기',()=>setView(true)),focusButton=button('집중 보기',()=>setView(false));
 views.setAttribute('aria-label','키워드 그래프 표시 방식');views.append(wideButton,focusButton);panel.insertBefore(views,tools);panel.append(overview.panel);
 function setView(wide){
   full=wide;wideButton.setAttribute('aria-pressed',String(wide));focusButton.setAttribute('aria-pressed',String(!wide));
   overview.panel.hidden=!wide;layout.hidden=wide;notice.hidden=wide;search.hidden=wide;proofRequest++;overview.invalidate();
   if(wide){
    if(dataSnapshot&&projectedSnapshot!==dataSnapshot){projectedSnapshot=dataSnapshot;overview.set(dataSnapshot);}
    else overview.draw();
   }else if(dataSnapshot){list();draw();if(selected)void proof(selected);}
 }
 const palette={'인물':'#dceafb','장소':'#cce8df','프로젝트':'#e4dbf5','조직':'#f3ddcd','도구':'#f4e8ae','주제':'#dfe6d2','활동':'#d3e5ef','감정·상태':'#f3dce7'};
 let active=false,loadedScope='',request=0,proofRequest=0,focus='',selected=null,offset=0,limit=15;
 let nodes=new Map(),links=new Map();
 const key=(type,id)=>type+':'+id;
 const showing=()=>active&&page.classList.contains('active');
 const rec=e=>nodes.get(key('r',e.record)),kw=e=>nodes.get(key('k',e.keyword));
 const latest=(a,b)=>(b.date||b.created_at||'').localeCompare(a.date||a.created_at||'')||a.id.localeCompare(b.id);
 function clear(){dataSnapshot=projectedSnapshot=null;overview.set(null);nodes.clear();links.clear();results.replaceChildren();stage.replaceChildren();pager.replaceChildren();info.replaceChildren();}
 function mode(on,fetch=true){
  active=on;page.classList.toggle('kg-active',on);panel.hidden=!on;
  eventButton.setAttribute('aria-pressed',String(!on));keywordButton.setAttribute('aria-pressed',String(on));
  heading.querySelector('h1').textContent=on?'키워드 그래프':'사건 그래프';
  if(on&&fetch)void load();
  if(!on){request++;proofRequest++;overview.invalidate();}
 }
 setView(true);mode(false,false);
 function invalidateScope(){
  if(loadedScope!==getScope()){focus='';selected=null;offset=0;search.value='';limit=15;clear();}
 }
 scopeSelect.onchange=()=>setScope(scopeSelect.value);
 search.oninput=()=>{limit=15;list();};
 function neighbours(n){return links.get(n.key)||[];}
 function sub(n){return n.type==='r'?(n.date||'날짜 미상'):(n.kind+' · 기록 '+neighbours(n).length+'건');}
 function list(){
  const q=search.value.trim().toLocaleLowerCase();results.replaceChildren(el('strong',q?'검색 결과':'최근 기록'));
  const items=[...nodes.values()].filter(n=>q?n.label.toLocaleLowerCase().includes(q):n.type==='r');
  items.sort((a,b)=>a.type===b.type?(a.type==='r'?latest(a,b):neighbours(b).length-neighbours(a).length):a.type==='k'?-1:1);
  for(const n of items.slice(0,limit)){
   const b=button(n.label,()=>choose(n.key));b.setAttribute('aria-current',String(focus===n.key));
   const hint=n.kind==='인물'?rec(neighbours(n)[0])?.label:null;
   b.append(el('small',[sub(n),hint].filter(Boolean).join(' · ')));results.append(b);
  }
  if(!items.length)results.append(el('p','일치하는 기록이나 키워드가 없습니다.'));
  if(items.length>limit)results.append(button('더 보기',()=>{limit+=15;list();}));
 }
 function choose(id,edge=null){
  focus=id;selected=edge;offset=0;proofRequest++;list();draw();
  if(edge)void proof(edge);
 }
 function nodeCard(n,x,y,edge){
  const b=button(n.label,()=>choose(n.key,edge),'kg-node');b.dataset.type=n.type;
  b.title=n.label;b.style.left=x+'%';b.style.top=y+'%';b.append(el('small',sub(n)));
  if(n.type==='k'){
   b.style.background=palette[n.kind]||'#e7eae3';
   b.style.fontSize=(.78+Math.min(.22,Math.log2(neighbours(n).length+1)*.035))+'rem';
  }
  if(!edge)b.setAttribute('aria-current','true');
  if(edge&&selected?.record===edge.record&&selected.keyword===edge.keyword)b.classList.add('kg-selected');
  stage.append(b);
 }
 function draw(){
  stage.replaceChildren();pager.replaceChildren();info.replaceChildren();
  const n=nodes.get(focus);if(!n)return;
  const all=neighbours(n),rows=all.slice(offset,offset+8);
  notice.textContent=n.label+' · 연결 '+all.length+'개';
  const h=Math.max(215,Math.ceil(rows.length/2)*88);stage.style.height=h+'px';
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 100 100');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');stage.append(svg);
  rows.forEach((edge,i)=>{
   const peer=n.type==='k'?rec(edge):kw(edge),x=i%2?84:16,y=(Math.floor(i/2)+.5)*100/Math.ceil(rows.length/2);
   const line=document.createElementNS(ns,'line');line.setAttribute('x1','50');line.setAttribute('y1','50');line.setAttribute('x2',x);line.setAttribute('y2',y);line.setAttribute('vector-effect','non-scaling-stroke');svg.append(line);
   const hit=button('근거 '+edge.count,()=>{selected=edge;draw();void proof(edge);},'kg-wire');hit.style.left=(50+x)/2+'%';hit.style.top=(50+y)/2+'%';hit.setAttribute('aria-label',peer.label+' 연결 근거 '+edge.count+'곳');
   line.onclick=hit.onclick;stage.append(hit);nodeCard(peer,x,y,edge);
  });
  nodeCard(n,50,50,null);
  if(all.length>8){
   const prev=button('이전 연결',()=>{offset-=8;proofRequest++;selected=null;draw();}),next=button('다음 연결',()=>{offset+=8;proofRequest++;selected=null;draw();});
   prev.disabled=!offset;next.disabled=offset+8>=all.length;pager.append(prev,el('small',(offset+1)+'–'+Math.min(offset+8,all.length)+' / '+all.length),next);
  }
  info.append(el('strong',n.label),el('p',all.length?'연결선을 선택하면 원문 근거를 볼 수 있습니다.':'이 기록에 연결된 키워드가 없습니다.'));
 }
 async function proof(edge){
  const seq=++proofRequest,r=rec(edge),k=kw(edge),scope=getScope();
  if(!r||!k)return;
  info.replaceChildren(el('strong',k.label),el('p',r.label+' · '+sub(r)));
  try{
   const response=await api('keyword-proof',{collection:scope,recordId:r.id,keywordId:k.id,revision:r.revision});
   if(seq!==proofRequest||scope!==getScope()||!showing())return;
   for(const span of response.spans){
    const box=el('div',null,'kg-proof');box.append(el('blockquote',span.quote));
    if(span.state)box.append(el('b',span.state));
    if(span.parts?.length)box.append(el('small',span.parts.map(p=>p.quote+' ('+p.role+')').join(' · ')));
    box.append(button('원문 열기',async()=>{
      try{
       const fresh=await api('keyword-proof',{collection:scope,recordId:r.id,keywordId:k.id,revision:r.revision});
       if(seq!==proofRequest||!showing()||scope!==getScope())return;
       const exact=fresh.spans.find(s=>s.start===span.start&&s.end===span.end&&s.quote===span.quote);
       if(!exact)throw Error('근거가 변경되었습니다. 그래프를 새로고침해 주세요.');
       openRecord(fresh.record,exact);
      }catch(error){if(seq===proofRequest)info.append(el('p',error.message));}
    }));info.append(box);
   }
  }catch(error){if(seq===proofRequest)info.append(el('p',error.message));}
 }
 async function load(target,origin){
  if(!showing())return;
  invalidateScope();const scope=getScope(),seq=++request;proofRequest++;loadedScope=scope;
  scopeSelect.replaceChildren(new Option('개인 자료함','personal'));if(window.PlantTestMode.enabled)scopeSelect.add(new Option('가상 예시 자료함','samples'));scopeSelect.value=scope;
  clear();notice.textContent='키워드 연결을 읽는 중…';
  try{
   const data=await api('keyword-graph',{collection:scope});
   if(seq!==request||!showing()||scope!==getScope())return;
   function insert(type,n,label){const id=key(type,n.id);nodes.set(id,{...n,type,key:id,label});links.set(id,[]);}
   data.records.sort(latest).forEach(r=>insert('r',r,r.title||'제목 없음'));data.keywords.forEach(k=>insert('k',k,k.label));
   for(const e of data.edges){links.get(key('r',e.record)).push(e);links.get(key('k',e.keyword)).push(e);}
   for(const n of nodes.values())if(n.type==='k')neighbours(n).sort((a,b)=>latest(rec(a),rec(b)));
   focus=nodes.has(target)?target:nodes.has(focus)?focus:nodes.keys().next().value;
   if(origin&&focus===target)selected=neighbours(nodes.get(focus)).find(e=>e.record===origin);
   else selected=selected&&data.edges.find(e=>e.record===selected.record&&e.keyword===selected.keyword);
   if(selected&&focus&&!neighbours(nodes.get(focus)).includes(selected))selected=null;
   offset=selected?Math.floor(neighbours(nodes.get(focus)).indexOf(selected)/8)*8:0;
   dataSnapshot=data;if(full){projectedSnapshot=data;overview.set(data);}list();draw();if(!full&&selected)void proof(selected);
   if(!focus)notice.textContent='이 자료함에 표시할 기록이 없습니다.';
   else if(target&&!nodes.has(target))notice.textContent='선택한 키워드가 변경되었습니다. 현재 자료함에서 다시 선택해 주세요.';
  }catch(error){if(seq===request)notice.textContent=error.message;}
 }
 const observer=new MutationObserver(changes=>{if(page.classList.contains('active')&&!entering&&changes.some(c=>!(c.oldValue||'').split(/\s+/).includes('active'))){mode(false,false);}});
 let entering=false;observer.observe(page,{attributes:true,attributeFilter:['class'],attributeOldValue:true});if(showing())void load();
 return {openEvent(record,collection,quote){entering=true;go('eventGraph');mode(false,false);window.PlantEventNetwork.open(record,collection,quote);setTimeout(()=>{entering=false;},0);},changed:()=>{if(showing())void load();},open(id,origin){
   entering=true;go('eventGraph');setView(false);mode(true,false);void load(key('k',id),origin);
   setTimeout(()=>{entering=false;},0);
 }};
};
