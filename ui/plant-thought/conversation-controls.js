'use strict';
(()=>{
 const api=window.PlantConversationSettings;if(!api)return;
 const box=document.createElement('section');box.className='conversation-v1-controls';box.hidden=true;box.setAttribute('aria-label','V5 대화 설정');
 const fields={};const labels={mode:'사용 모드',tone:'말투',verbosity:'답변 길이',language:'언어'};
 const names={auto:'자동',general:'일반 · 개인 기록 미사용',memory:'기억 · 원문 근거만',polite:'존댓말',formal:'격식체',casual:'반말',short:'짧게',normal:'보통',detailed:'자세히',ko:'한국어',en:'English'};
 for(const [key,values]of Object.entries(api.choices)){const label=document.createElement('label'),select=document.createElement('select');label.textContent=labels[key];select.setAttribute('aria-label',labels[key]);for(const value of values){const o=document.createElement('option');o.value=value;o.textContent=names[value];select.append(o);}label.append(select);fields[key]=select;box.append(label);select.addEventListener('change',()=>{const value=api.normalize(Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value])));if(!previewThread())newChat();const thread=previewThread();if(!thread)return;thread.conversationSettings=value;sync();previewRemember();});}
 const note=document.createElement('small');note.textContent='실험 옵션 · 같은 모델의 별도 문장 검토이며 정확도 보증이 아닙니다.';box.append(note);document.querySelector('#chatMain .chat-topbar').after(box);
 function sync(){const active=['v5','conversational_v1'].includes(window.PlantChatVersion?.current());box.hidden=!active;if(!active)return;const value=api.normalize(previewThread()?.conversationSettings||{});for(const [key,select]of Object.entries(fields))select.value=value[key];}
 document.getElementById('chatVersionSelect')?.addEventListener('change',sync);document.addEventListener('plant:chat-visible',sync);document.addEventListener('plant:library-ready',sync);const open=previewOpenThread;previewOpenThread=function(...args){const result=open(...args);sync();return result;};const make=newChat;newChat=function(...args){const result=make(...args);sync();return result;};sync();
})();
