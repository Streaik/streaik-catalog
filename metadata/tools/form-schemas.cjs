const assert = require('node:assert/strict');

const draft7 = 'http://json-schema.org/draft-07/schema#';
const providerId = /^[a-z][a-z0-9_-]*$/;
const formType = /^[a-z][a-z0-9-]*$/;
const safeSegment = /^(?!con(?:\.|$)|prn(?:\.|$)|aux(?:\.|$)|nul(?:\.|$)|(?:com|lpt)[1-9](?:\.|$))[a-z0-9](?:[a-z0-9._-]*[a-z0-9_-])?$/i;
const portablePath = value => typeof value === 'string' && value.split('/').every(part => safeSegment.test(part));
const routeKey = route => typeof route === 'string' && (route.startsWith('/') ? route.slice(1) : route);

function formSchemaFiles(files, providers) {
  const seen = new Set();
  for (const file of files) {
    const [, provider, type, scope, ...tail] = file.slice(0, -5).split('/');
    const selector = tail.join('/');
    assert.ok(file.startsWith('forms/') && file.endsWith('.json') && providers.has(provider) && formType.test(type ?? '') &&
      portablePath(provider) && portablePath(type) && (!scope || (portablePath(selector) && (
        scope === 'model' || scope === 'route' || (scope === 'tag' && formType.test(selector))
      ))), `Invalid provider form schema path: ${file}`);
    const key = file.toLowerCase();
    assert.ok(!seen.has(key), `Provider form schema paths collide on Windows: ${file}`);
    seen.add(key);
  }
}

function resolveFormSchema(files, { provider, type, model, tags = [], route }) {
  if (typeof provider !== 'string' || !providerId.test(provider) || typeof type !== 'string' || !formType.test(type)) return;
  const root = `forms/${provider}/${type}`;
  const prefix = `${provider}/`;
  const modelKey = typeof model === 'string' && model.startsWith(prefix) && model.slice(prefix.length);
  if (portablePath(modelKey) && files.has(`${root}/model/${modelKey}.json`)) return `${root}/model/${modelKey}.json`;

  const matchedTags = [...new Set(tags)].filter(tag => typeof tag === 'string' && formType.test(tag) && files.has(`${root}/tag/${tag}.json`));
  assert.ok(matchedTags.length <= 1, `Ambiguous provider form schema for ${provider}/${type}: ${matchedTags.sort().join(', ')}`);
  if (matchedTags.length) return `${root}/tag/${matchedTags[0]}.json`;

  const path = routeKey(route);
  if (portablePath(path) && files.has(`${root}/route/${path}.json`)) return `${root}/route/${path}.json`;
  if (files.has(`${root}.json`)) return `${root}.json`;
}

function checkFormSchema(schema, file) {
  assert.ok(schema?.$schema === draft7 && schema.type === 'object' && Object.keys(schema.properties ?? {}).length,
    `Expected a Draft 7 form schema with object properties: ${file}`);
  // Walk schema positions, not instance values in enum/const/examples or property names.
  function inspect(node) {
    if (!node || typeof node !== 'object') return;
    assert.ok(!Object.hasOwn(node, '$id') && (!Object.hasOwn(node, '$ref') ||
      typeof node.$ref === 'string' && node.$ref.startsWith('#/definitions/')), `Use only local definitions: ${file}`);
    assert.ok(node.additionalProperties === undefined || node.additionalProperties === true,
      `Form schemas must leave unknown properties open: ${file}`);
    for (const key of ['properties', 'patternProperties', 'definitions', 'dependencies']) {
      for (const child of Object.values(node[key] ?? {})) inspect(child);
    }
    for (const key of ['items', 'allOf', 'anyOf', 'oneOf']) {
      const children = node[key];
      if (Array.isArray(children)) children.forEach(inspect);
      else inspect(children);
    }
    for (const key of ['additionalItems', 'propertyNames', 'contains', 'if', 'then', 'else', 'not']) inspect(node[key]);
  }
  inspect(schema);
}

module.exports = { checkFormSchema, formSchemaFiles, resolveFormSchema };
