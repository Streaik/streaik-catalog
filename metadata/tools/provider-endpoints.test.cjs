const assert = require('node:assert/strict');
const { test } = require('node:test');
const { validateProviderEndpoints } = require('./provider-endpoints.cjs');

const check = provider => validateProviderEndpoints(provider, 'providers/example.json');

test('endpoint metadata accepts legacy, grouped, matching, and empty declarations', () => {
  const language = ['/v1/responses', 'chat/completions', '/v1beta/interactions'];
  for (const provider of [
    {}, { chatEndpoints: language }, { endpoints: { language, image: ['/v1/images/edits'] } },
    { chatEndpoints: language, endpoints: { language } },
    { chatEndpoints: language, endpoints: { decision: ['/v1/decisions'] } },
    { endpoints: { language: [] } },
  ]) check(provider);
});

test('endpoint metadata rejects conflicts and malformed paths or groups', () => {
  for (const language of [[], ['/chat/completions']]) {
    assert.throws(() => check({ chatEndpoints: ['/v1/responses'], endpoints: { language } }), /must match/);
  }
  assert.throws(() => check({ endpoints: [] }), /must be an object/);
  assert.throws(() => check({ endpoints: { Language: [] } }), /invalid endpoint model type/);
  assert.throws(() => check({ endpoints: { language: '/v1/responses' } }), /must be an array/);
  assert.throws(() => check({ endpoints: { language: ['/v1/responses', '/v1/responses'] } }), /duplicate paths/);
  for (const path of ['', 0, '//api.example.test/v1/responses', 'https://api.example.test/v1/responses', '/v1/responses?key=secret']) {
    assert.throws(() => check({ endpoints: { language: [path] } }), /only provider API paths/);
  }
});
