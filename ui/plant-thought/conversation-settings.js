'use strict';
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PlantConversationSettings=api;})(typeof window==='object'?window:globalThis,()=>{
 const defaults=Object.freeze({mode:'auto',tone:'polite',verbosity:'normal',language:'ko'});
 const choices={mode:['auto','general','memory'],tone:['polite','formal','casual'],verbosity:['short','normal','detailed'],language:['ko','en']};
 function normalize(value={}){if(!value||typeof value!=='object'||Array.isArray(value))throw Error('대화 표현 설정이 올바르지 않습니다.');const out={...defaults};for(const key of Object.keys(value)){if(!choices[key]?.includes(value[key]))throw Error('지원하지 않는 대화 설정입니다: '+key);out[key]=value[key];}return out;}
 function resolve(text,value){const out=normalize(value);if(/(?:반말|친구처럼)\s*(?:로|해|말|답)|(?:speak|reply|answer)\s+(?:in\s+)?casual/iu.test(text))out.tone='casual';else if(/격식체|공식적인\s*말투|formal\s+(?:tone|language)/iu.test(text))out.tone='formal';else if(/존댓말|높임말|polite\s+(?:tone|language)/iu.test(text))out.tone='polite';if(/(?:짧게|간단히|한\s*문장으로|briefly|keep it short)/iu.test(text))out.verbosity='short';else if(/(?:자세히|상세히|in detail)/iu.test(text))out.verbosity='detailed';if(/(?:영어로|in English)/iu.test(text))out.language='en';else if(/(?:한국어로|in Korean)/iu.test(text))out.language='ko';return out;}
 function deniesMemory(text){return /(?:개인\s*(?:기록|기억)|내\s*(?:기록|기억)|저장된\s*기록)[\s\S]{0,30}(?:(?:사용|참고|검색|조회|쓰)[\s\S]{0,12}(?:말|않|마)|제외|보지\s*마)|(?:do not|don't|without|never)[\s\S]{0,30}(?:personal (?:memory|memories|records)|my (?:records|memories))/iu.test(text);}
 return {defaults,choices,normalize,resolve,deniesMemory};
});
