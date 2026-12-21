const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { validateProviderEndpoints } = require('./provider-endpoints.cjs');
const { checkFormSchema, formSchemaFiles, registeredForms } = require('./form-schemas.cjs');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n');

function files(directory) {
  const full = path.join(root, directory);
  if (!fs.existsSync(full)) return [];
  return fs.readdirSync(full, { withFileTypes: true }).flatMap((entry) => {
    assert.ok(!entry.isSymbolicLink(), `Metadata symlink: ${entry.name}`);
    const name = `${directory}/${entry.name}`;
    return entry.isDirectory() ? files(name) : name.endsWith('.json') ? [name] : [];
  });
}

const providers = JSON.parse(read('providers/index.json'));
assert.ok(Array.isArray(providers) && providers.length > 0, 'Expected a non-empty provider index');
const ids = new Set();
const references = new Set(['providers/index.json']);
for (const { id, file } of providers) {
  assert.match(id, /^[a-z][a-z0-9_-]*$/);
  assert.match(file, /^[a-z0-9][a-z0-9-]*\.json$/);
  assert.ok(!ids.has(id) && !references.has(`providers/${file}`), `Duplicate provider ${id}/${file}`);
  ids.add(id);
  references.add(`providers/${file}`);
}
const display = files('providers').sort();
assert.deepEqual(display, [...references].sort(), 'Unindexed or missing provider files');
const forms = files('forms');
formSchemaFiles(forms, ids);
const registrations = 'form-registrations.json';
const entries = registeredForms(JSON.parse(read(registrations)), forms);
// Selectors at the same priority must be disjoint for any eligible operation.
for (const [index, a] of entries.entries()) for (const b of entries.slice(index + 1)) {
  if (a.provider !== b.provider || a.type !== b.type || a.priority !== b.priority || !a.routes.some(route => b.routes.includes(route))) continue;
  const matches = (entry, model) => entry.models?.includes(model) || entry.modelPrefixes?.some(prefix => model.startsWith(prefix));
  if (a.priority === 3 && ![...(a.models ?? []), ...(a.modelPrefixes ?? [])].some(model => matches(b, model)) &&
      ![...(b.models ?? []), ...(b.modelPrefixes ?? [])].some(model => matches(a, model))) continue;
  assert.fail(`Ambiguous form registrations: ${a.id}, ${b.id}`);
}
const names = ['provider.schema.json', registrations, ...display, ...files('models'), ...files('pricing'), ...forms].sort();
const manifest = { version: 1, files: names.map((file) => {
  const content = read(file);
  const value = JSON.parse(content);
  assert.ok(value && typeof value === 'object', `Invalid JSON document: ${file}`);
  if (file.startsWith('providers/') && file !== 'providers/index.json') {
    validateProviderEndpoints(value, file);
    if (Object.hasOwn(value, 'headers')) {
      assert.ok(value.headers && typeof value.headers === 'object' && !Array.isArray(value.headers), `Invalid headers in ${file}`);
      const seen = new Set(['key', 'token', 'secret', 'authorization', 'cookie', 'apikey']);
      for (const [name, hint] of Object.entries(value.headers)) {
        assert.match(name, /^[A-Za-z][A-Za-z0-9]{0,63}$/, `Invalid header field in ${file}`);
        assert.ok(typeof hint === 'string' && !seen.has(name.toLowerCase()), `Invalid or reserved header field ${name} in ${file}`);
        seen.add(name.toLowerCase());
      }
    }
  }
  if (file.startsWith('forms/')) checkFormSchema(value, file);
  return { file, sha256: createHash('sha256').update(content).digest('hex') };
}) };
const output = JSON.stringify(manifest, null, 2) + '\n';
if (process.argv.includes('--check')) assert.equal(read('index.json'), output, 'Stale catalog manifest');
else fs.writeFileSync(path.join(root, 'index.json'), output);
console.log(`Catalog manifest ${process.argv.includes('--check') ? 'verified' : 'generated'}.`);
