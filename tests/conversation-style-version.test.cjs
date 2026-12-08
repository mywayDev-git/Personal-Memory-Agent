'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const chat = require('../ui/plant-thought/chat-state.js');
const {normalizeRequest} = require('../ui/dialogue-map.cjs');
const {makeBackup,readBackup} = require('../ui/library.cjs');

for (const version of ['v3','v4-tone','v4']) {
  test(version+' survives submission, API validation and a backup round trip', () => {
    const thread = {id:'test-thread',draft:'그냥 들어줘.',messages:[]};
    const submitted = chat.submission(thread,{profile:'personal',collectionId:'personal'},{version});
    const request = structuredClone(submitted);
    normalizeRequest(request);
    assert.equal(request.analysis_version,version);
    thread.messages.push({kind:'assistant',status:'pending',submission:submitted});
    const restored = readBackup(makeBackup({threads:[thread],records:[]}));
    assert.equal(restored.threads[0].messages[0].submission.analysis_version,version);
  });
}
