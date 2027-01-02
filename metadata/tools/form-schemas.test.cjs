const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const Ajv = require('ajv');
const { checkFormSchema, formSchemaFiles, registeredForms, resolveRegisteredForm } = require('./form-schemas.cjs');
const { assertFormOutput } = require('./validate-form-output.cjs');
const fixtures = require('./fixtures/form-schemas.json');
const formFiles = new Set(require('../index.json').files.map(({ file }) => file).filter(file => file.startsWith('forms/')));

const ajv = new Ajv({ strict: true, strictTypes: false, allErrors: true, ownProperties: true });
const validators = new Map();
test('Morse supports native privacy floors and optional boolean or structured Veil settings', () => {
  const validate = validator('forms/morse/language.json');
  for (const min_privacy of ['anon', 'private', 'tee'])
    for (const privacy_veil of [false, true, { restore: 'none' }, { report: true, restore: 'prose' }])
      assert.equal(validate({ provider: { min_privacy }, privacy_veil }), true);
  assert.equal(validate({ privacy_veil: { restore: 'all' } }), false);
  assert.equal(validate({ provider: { allow_fallbacks: 'false' } }), false);
});

test('OpenAI language accepts native Persistent and Clock settings', () => {
  const validate = validator('forms/openai/language.json');
  const persistent = { deadline: '24h' };
  const output = reasoning => ({ reasoning, tools: [{ type: 'clock' }] });
  assert.equal(validate(output({ experimental: { persistent } })), true, JSON.stringify(validate.errors));
  assert.equal(validate(output({ experimental: { persistent: { deadline: '1h' } } })), false);
  assert.equal(validate(output({ experimental: { persistent }, effort: 'high' })), false);
});

function validator(file) {
  if (!validators.has(file)) {
    const schema = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8'));
    checkFormSchema(schema, file);
    validators.set(file, ajv.compile(schema));
  }
  return validators.get(file);
}

test('every published form has positive and negative validation fixtures', () => {
  assert.deepEqual(formFiles, new Set(Object.keys(fixtures.validation)));
});

for (const [file, { valid, invalid }] of Object.entries(fixtures.validation)) {
  test(`${file}: validates the editable subset without mutating the data`, () => {
    const validate = validator(file);
    for (const [example, expected] of [[{}, true], [valid, true], [invalid, false]]) {
      const input = structuredClone(example);
      assert.equal(validate(input), expected, JSON.stringify(validate.errors));
      assert.deepEqual(input, example);
    }
  });
}

test('the schema selection fixtures resolve against the published manifest', () => {
  const forms = registeredForms(require('../form-registrations.json'), formFiles);
  for (const { context, schema } of fixtures.selection) {
    assert.equal(resolveRegisteredForm(forms, context)?.id ?? null, schema, JSON.stringify(context));
  }
  for (const form of forms) for (const route of form.routes)
    assert.ok(fixtures.selection.some(({ context, schema }) => schema === form.id && context.route === route), `${form.id} is missing a selection fixture for ${route}`);
});

test('client output checks report the selected schema and failing field', () => {
  const context = { provider: 'anthropic', type: 'language', model: 'anthropic/fixture', route: '/api/chat' };
  assert.equal(assertFormOutput(context, { max_tokens: 2048 }), 'forms/anthropic/language.json');
  assert.throws(() => assertFormOutput(context, { max_tokens: '2048' }), /anthropic\/language\.json[\s\S]*\/max_tokens must be integer/);
  assert.throws(() => assertFormOutput({ ...context, type: 'video' }, {}), /No catalog form schema/);
});

test('client output checks apply the active model and realtime schemas', () => {
  const image = { provider: 'openai', type: 'image', model: 'openai/dall-e-3', route: '/api/images' };
  assert.equal(assertFormOutput(image, { quality: 'hd' }), 'forms/openai/image/model/dall-e-3.json');
  assert.throws(() => assertFormOutput(image, { quality: 'high' }), /\/quality must be equal/);

  const live = { provider: 'openai', type: 'transcription', model: 'openai/gpt-live-transcribe', tags: ['realtime'], route: 'websocket' };
  const output = languages => ({ audio: { input: { transcription: { languages } } } });
  assert.equal(assertFormOutput(live, output(['nl'])), 'forms/openai/transcription/model/gpt-live-transcribe.json');
  assert.throws(() => assertFormOutput(live, output('nl')), /\/audio\/input\/transcription\/languages must be array/);
});

test('Google speech and live audio share single-speaker output but only TTS accepts multi-speaker output', () => {
  const tts = { provider: 'google', type: 'speech', model: 'google/gemini-3.8-flash-tts', route: '/api/speech' };
  const live = { provider: 'google', type: 'audio', model: 'google/gemini-live-1', tags: ['realtime'], route: 'google' };
  const output = speech_config => ({ generation_config: { speech_config } });
  const single = output([{ voice: 'voicekey_custom', language: 'nl-NL' }]);
  const multi = output({ speakers: [{ speaker: 'Alex', voice: 'Kore' }, { speaker: 'Jo', voice: 'Puck' }] });
  assert.equal(assertFormOutput(tts, single), 'forms/google/speech.json');
  assert.equal(assertFormOutput(live, single), 'forms/google/audio.json');
  assert.equal(assertFormOutput(tts, multi), 'forms/google/speech.json');
  assert.throws(() => assertFormOutput(live, multi), /speech_config must be array/);
  assert.throws(() => assertFormOutput(tts, output([{}, {}])), /speech_config/);
  const bidi = { bidiGenerateContentSetup: { generationConfig: { speechConfig: { voiceConfig: { voice: 'Kore' }, languageCode: 'nl-NL' } } } };
  assert.equal(assertFormOutput({ ...live, model: 'google/gemini-4-live' }, bidi), 'forms/google/audio.json');
});

test('OpenAI Video read accepts Server and Client execution', () => {
  const context = { provider: 'openai', type: 'language', route: '/api/chat' };
  const output = execution => ({ tools: [{ type: 'video_read', execution }] });
  for (const execution of ['server', 'client']) {
    assert.equal(assertFormOutput(context, output(execution)), 'forms/openai/language.json');
  }
  assert.throws(() => assertFormOutput(context, output('hosted')), /\/tools\/0\/execution must be equal/);
});

test('model, tag, route and base have deterministic precedence', () => {
  const root = 'forms/example/transcription';
  const model = `${root}/model/group/model.v2.json`;
  const realtime = `${root}/tag/realtime.json`;
  const other = `${root}/tag/other.json`;
  const route = `${root}/route/v1/audio/transcriptions.json`;
  const base = `${root}.json`;
  const files = new Set([model, realtime, other, route, base]);
  const context = { provider: 'example', type: 'transcription', model: 'example/group/model.v2', tags: ['realtime', 'other'], route: '/v1/audio/transcriptions' };
  assert.doesNotThrow(() => formSchemaFiles(files, new Set(['example'])));
  const forms = registeredForms(Object.fromEntries([...files].map(file => [file, [context.route]])), files);
  assert.equal(resolveRegisteredForm(forms, context)?.id, model);
  forms.splice(forms.findIndex(form => form.id === model), 1);
  for (const tags of [context.tags, [...context.tags].reverse()]) {
    assert.throws(() => resolveRegisteredForm(forms, { ...context, tags }), /Ambiguous.*realtime.*other/);
  }
  assert.equal(resolveRegisteredForm(forms, { ...context, tags: ['realtime'] })?.id, realtime);
  assert.equal(resolveRegisteredForm(forms, { ...context, tags: [] })?.id, route);
  assert.equal(resolveRegisteredForm(forms, { ...context, tags: [], route: '//v1/audio/transcriptions' }), undefined);
  assert.equal(resolveRegisteredForm(forms, { ...context, tags: [], route: '/v1/audio/transcriptions?stream=true' }), undefined);
});

test('catalog checks reject invalid, nonportable, or unknown bindings', () => {
  const providers = new Set(['example']);
  for (const file of [
    'forms/not-indexed/language.json', 'forms/example/language/tag/invalid/tag.json',
    'forms/example/language/model/../path.json', 'forms/example/language/model/CON.json',
    'forms/example/language/unsupported/name.json', 'forms/example/LANGUAGE.json',
  ]) assert.throws(() => formSchemaFiles([file], providers), /Invalid provider form schema path/);
  assert.throws(() => formSchemaFiles(['forms/example/language/model/a.json', 'forms/example/language/model/A.json'], providers), /collide/);
});

test('form schemas cannot close objects or use external references', () => {
  const good = { $schema: 'http://json-schema.org/draft-07/schema#', type: 'object' };
  assert.throws(() => checkFormSchema({ ...good, properties: { one: { type: 'object', additionalProperties: false } } }, 'fixture'), /leave unknown/);
  assert.throws(() => checkFormSchema({ ...good, properties: { one: { $ref: 'https://example.invalid/schema.json' } } }, 'fixture'), /local definitions/);
});

test('a leaf edit leaves legacy and unrelated data intact after validation', () => {
  const { schema, path: [provider, ...editPath], set, before, after } = fixtures.losslessEdit;
  const validate = validator(schema);
  const draft = structuredClone(before);
  assert.equal(validate(draft[provider]), false);
  const existingIssues = structuredClone(validate.errors);
  assert.deepEqual(existingIssues.map(error => error.instancePath), ['/service_tier']);
  assert.deepEqual(draft, before);

  const key = editPath.pop();
  const branch = editPath.reduce((object, part) => object[part], draft[provider]);
  branch[key] = set;
  assert.equal(validate(draft[provider]), false);
  assert.deepEqual(validate.errors, existingIssues);
  assert.deepEqual(draft, after);
});
