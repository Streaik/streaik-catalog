# Provider form schemas

Every provider-specific editor requires a registered schema. The catalog describes the editable subset of a provider's native configuration, not the complete API, app preferences, request envelope, UI layout or workflow. Clients render standard JSON Schema fields by default. A client may explicitly override presentation for a registered form, for example to retain a skill picker or a native tool editor. An override cannot create a form where the catalog does not resolve one.

## Registration and selection

Register each form in [the form registrations](../metadata/form-registrations.json). The key is its stable manifest path and the value lists the exact logical endpoints or protocol keys that can use the form. Use the actual operation route, not a deployment URL or a route inferred from a model tag. For instance, `/api/transcriptions` is a batch request, `websocket` is a realtime request, and the OpenAI `live` and `realtime` duplex protocols are distinct. The form surface can differ from the model's catalog type: a realtime speech form is still a `speech` form.

After checking provider, surface, and route, selection uses the following order. A match selects one self-contained schema; schemas are not merged.

| Priority | Registration path | Selector |
| --- | --- | --- |
| 1 | `forms/<provider>/<surface>/model/<suffix>.json` | Exact qualified model ID. An explicit registration may also supply `models` and/or `modelPrefixes` alongside `routes` to share a schema within a model family. |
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

## Coverage checks

Each registered form/route pair must have a positive selection fixture. This checks applicability parity, not provider interoperability. A wire check must exercise the actual client serializer or native adapter, not simply validate sample JSON against the schema.

| Surface | Checked paths and remaining boundaries |
| --- | --- |
| Language | Web and Windows native-draft generic editors and chat overrides; captured Gateway/agent JSON for representative compatibility, native and scoped router paths. The combined managed-session and ordinary Responses form still uses execution-time field rules. |
| Image and video | Native and compatibility image requests and Web video scoping. Image overrides still project normalized size/count and some operation-specific controls. Their legacy typed settings are not a complete native draft. |
| HTTP speech | Every registered HTTP speech form/route reaches the Web client serializer without losing a future field. Speko tests additionally capture upstream JSON on native and compatibility ingress. |
| File transcription | Every registered file form/route is exercised against Web JSON or multipart serialization. Multipart encoding and gateway-owned output format remain wire concerns. Legacy model-specific keyword and timestamp rules still need catalog variants. |
| Realtime transcription | Selector parity on both clients; Google and OpenAI native setup receipts tested independently of the editor. Known query-based fields are serialized by their adapters. Multilingual Speechmatics variants expose region rather than a fixed language field. Unsupported runtime transports do not become available by adding a form. |
| Realtime speech and duplex audio | Transport code controls authentication, frame format, replay, and tool policy. EvomLabs HTTP controls are not exposed as direct WebSocket controls. Duplex overrides do not yet have exhaustive field-level edit-to-wire coverage. |
