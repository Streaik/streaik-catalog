const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const Ajv = require('ajv');
const { checkFormSchema, registeredForms, resolveRegisteredForm } = require('./form-schemas.cjs');

const forms = new Set(require('../index.json').files.map(({ file }) => file).filter(file => file.startsWith('forms/')));
const ajv = new Ajv({ strict: true, strictTypes: false, allErrors: true, ownProperties: true });
const validators = new Map();

const registrations = registeredForms(require('../form-registrations.json'), forms);

function assertFormOutput(context, output) {
  const file = resolveRegisteredForm(registrations, context)?.id;
  assert.ok(file, `No catalog form schema for ${JSON.stringify(context)}`);

  let validate = validators.get(file);
  if (!validate) {
    const schema = JSON.parse(readFileSync(join(__dirname, '..', file), 'utf8'));
    checkFormSchema(schema, file);
    validate = ajv.compile(schema);
    validators.set(file, validate);
  }

  if (!validate(output)) {
    const issues = validate.errors.map(({ instancePath, message }) => `${instancePath || '/'} ${message}`);
    throw new Error(`${file} (${context.model ?? `${context.provider}/${context.type}`}):\n${issues.join('\n')}`);
  }
  return file;
}

module.exports = { assertFormOutput };

if (require.main === module) {
  try {
    const { context, output } = JSON.parse(readFileSync(0, 'utf8'));
    assertFormOutput(context, output);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
