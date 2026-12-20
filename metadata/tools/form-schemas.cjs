const assert = require('node:assert/strict');

const draft7 = 'http://json-schema.org/draft-07/schema#';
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

function registeredForms(registrations, files, readSchema) {
  assert.deepEqual(Object.keys(registrations).sort(), [...files].sort(), 'Unregistered or missing form schemas');
  return Object.entries(registrations).map(([id, registration]) => {
    const [, provider, type, scope, ...tail] = id.slice(0, -5).split('/');
    const selector = tail.join('/');
    const { routes, models, modelPrefixes } = Array.isArray(registration) ? { routes: registration } : registration;
    assert.ok(Array.isArray(routes) && routes.length && routes.every(route => portablePath(routeKey(route))) &&
      new Set(routes).size === routes.length, `Invalid routes for ${id}`);
    assert.ok(scope !== 'route' || routes.length === 1 && routeKey(routes[0]) === selector, `Route selector does not match ${id}`);
    for (const list of [models, modelPrefixes]) {
      assert.ok(list === undefined || (scope === undefined || scope === 'model') && Array.isArray(list) && list.length && list.every(model =>
        typeof model === 'string' && model.startsWith(`${provider}/`) && portablePath(list === modelPrefixes ? `${model}0` : model)), `Invalid model scope for ${id}`);
    }
    return { id, provider, type, routes, models: scope === 'model' ? [`${provider}/${selector}`, ...(models ?? [])] : models, modelPrefixes,
      tag: scope === 'tag' ? selector : undefined, priority: scope === 'model' || models || modelPrefixes ? 3 : scope === 'tag' ? 2 : scope === 'route' ? 1 : 0,
      ...(readSchema && { schema: readSchema(id) }) };
  });
}

function resolveRegisteredForm(forms, { provider, type, model, tags = [], route }) {
  if (!route || (model && !model.startsWith(`${provider}/`))) return;
  const matches = forms.filter(form => form.provider === provider && form.type === type && form.routes.includes(route) &&
    (!form.tag || tags.includes(form.tag)) && (!form.models && !form.modelPrefixes || form.models?.includes(model) ||
      form.modelPrefixes?.some(prefix => model?.startsWith(prefix))));
  const priority = Math.max(...matches.map(form => form.priority));
  const winners = matches.filter(form => form.priority === priority);
  assert.ok(winners.length <= 1, `Ambiguous provider form for ${provider}/${type}/${route}: ${winners.map(form => form.id).join(', ')}`);
  return winners[0];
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

module.exports = { checkFormSchema, formSchemaFiles, registeredForms, resolveRegisteredForm };
