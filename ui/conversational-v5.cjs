'use strict';
// V5 retains the existing grounding/review pipeline and reuses V3 topic selection only.
const base=require('./conversational-v1.cjs'),context=require('./conversation-context-v5.cjs');
module.exports={...base,VERSION:'v5',respond:options=>base.respond({...options,outputVersion:'v5',contextProvider:args=>context.prepare({...args,db:options.contextDb})})};
