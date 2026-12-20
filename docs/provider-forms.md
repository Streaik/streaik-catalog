# Provider form schemas

Every provider-specific editor requires a registered schema. The catalog describes the editable subset of a provider's native configuration, not the complete API, app preferences, request envelope, UI layout or workflow. Clients render standard JSON Schema fields by default. A client may explicitly override presentation for a registered form, for example to retain a skill picker or a native tool editor. An override cannot create a form where the catalog does not resolve one.

## Registration and selection

Register each form in [the form registrations](../metadata/form-registrations.json). The key is its stable manifest path and the value lists the exact logical endpoints or protocol keys that can use the form. Use the actual operation route, not a deployment URL or a route inferred from a model tag. For instance, `/api/transcriptions` is a batch request, `websocket` is a realtime request, and the OpenAI `live` and `realtime` duplex protocols are distinct. The form surface can differ from the model's catalog type: a realtime speech form is still a `speech` form.

After checking provider, surface, and route, selection uses the following order. A match selects one self-contained schema; schemas are not merged.

| Priority | Registration path | Selector |
| --- | --- | --- |
| 1 | `forms/<provider>/<surface>/model/<suffix>.json` | Exact qualified model ID. A base-path registration can also supply `models` and/or `modelPrefixes` alongside `routes` for a model family. |
| 2 | `forms/<provider>/<surface>/tag/<tag>.json` | Exact catalog tag for the active model. |
| 3 | `forms/<provider>/<surface>/route/<route key>.json` | A route-specific override; the registered route must agree with the path. |
| 4 | `forms/<provider>/<surface>.json` | An explicitly registered default on those routes only. |

A missing match means no provider editor. Ambiguous registrations, unresolved schema references, and unregistered schema files fail catalog checks. Do not select by capability guesses, filename probing, route URL prefixes, or array order. Bulk editing should use the same schema for every edited target; model-specific settings stay with the applicable model. Forms do not grant capabilities or negotiate transports.

## Authoring

- Use Draft 7, short titles, native property names and values, and local references under `definitions`. Use standard schema keywords only; don't add UI extensions.
- Leave unknown properties open. Patch the original configuration when the user explicitly edits a value. Do not project the entire draft into the schema, auto-fill its defaults, coerce provider values, or delete unknown siblings and inactive fields.
- Keep normalization of shared request primitives and protocol work such as multipart encoding, session and header negotiation, tool policies, and replay in the existing adapters. Keep credentials, attachments, device controls, and app workflow outside the provider schema. The gateway must neither load form applicability nor validate native requests against form schemas.
- A new generic field for an already-supported route should require a catalog change and the normal directory sync, not a gateway release. Adding a new native transport is a separate adapter change.

## Publication and tests

Regenerate the [catalog manifest](../metadata/index.json) after catalog edits. The existing Web and Windows provider-directory sync scripts include the same registrations and schemas in their existing snapshots; there is no separate runtime download. Add selection cases and positive/negative output examples to [the shared fixtures](../metadata/tools/fixtures/form-schemas.json). The client tests run the selection cases against the bundled directory and use [the shared validator](../metadata/tools/validate-form-output.cjs) to check edited projections. Tests should also check exact values at the request boundary so a missing field cannot appear to pass solely because schemas are open.
