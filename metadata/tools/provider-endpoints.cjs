const assert = require('node:assert/strict');
const schema = require('../provider.schema.json');

const modelType = new RegExp(schema.properties.endpoints.propertyNames.pattern);
const endpointPath = new RegExp(schema.definitions.endpointPaths.items.pattern);

function validateProviderEndpoints(provider, file) {
  function checkPaths(paths, field) {
    assert.ok(Array.isArray(paths), `${file}: ${field} must be an array`);
    for (const path of paths) {
      assert.ok(typeof path === 'string' && endpointPath.test(path) && path === path.trim(),
        `${file}: ${field} must contain only provider API paths`);
    }
    assert.equal(new Set(paths).size, paths.length, `${file}: ${field} must not contain duplicate paths`);
  }

  const { endpoints, chatEndpoints } = provider;
  if (Object.hasOwn(provider, 'chatEndpoints')) checkPaths(chatEndpoints, 'chatEndpoints');
  if (!Object.hasOwn(provider, 'endpoints')) return;
  assert.ok(endpoints && typeof endpoints === 'object' && !Array.isArray(endpoints), `${file}: endpoints must be an object`);
  for (const [type, paths] of Object.entries(endpoints)) {
    assert.ok(modelType.test(type) && type === type.trim(), `${file}: invalid endpoint model type '${type}'`);
    checkPaths(paths, `endpoints.${type}`);
  }
  if (Object.hasOwn(endpoints, 'language') && Object.hasOwn(provider, 'chatEndpoints')) {
    assert.deepEqual(endpoints.language, chatEndpoints, `${file}: endpoints.language and chatEndpoints must match`);
  }
}

module.exports = { validateProviderEndpoints };
