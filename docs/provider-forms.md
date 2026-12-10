# Provider form schemas

The catalog is the source of truth for the **editable subset** of provider-native options, not the complete provider API. Catalog schemas describe a form projection: the provider fields the client owns, using the same JSON names and values the existing adapter writes, not an entire request, protocol envelope, or preferences file. Application settings, media files, credentials, and transport behavior are outside the schema. Client adapters still own request construction and the gateway remains a pass-through.

## Lookup

Use the provider's catalog ID and the active form's type (`language`, `image`, `video`, `speech`, `transcription`, or `audio` for duplex voice). Use the **form surface**, not necessarily the model's raw type: a real-time-only `audio` model can have a `speech` form on the speech page. These files do not grant a model or route any capabilities.

Lookup proceeds in this order. A match selects **one** self-contained schema; do not merge schemas or layers.

| Priority | Manifest path | Match |
| --- | --- | --- |
| 1 | `forms/<provider>/<type>/model/<model suffix>.json` | Exact provider-qualified model ID; strip the matching provider prefix once. |
| 2 | `forms/<provider>/<type>/tag/<tag>.json` | An existing model tag, for example `realtime`. Two distinct matching tags are a configuration error, not a tie broken by array order. |
| 3 | `forms/<provider>/<type>/route/<route key>.json` | Existing active client route, e.g. `/v1/images/edits` becomes `v1/images/edits`; a protocol key such as `websocket` needs no transformation. |
| 4 | `forms/<provider>/<type>.json` | Base schema. |

Selectors match exactly. Route keys and model suffixes may have multiple slash-delimited segments consisting of letters, digits, periods, underscores and hyphens; unsafe/nonportable segments, URLs, and query strings are not selectors. Look up paths in the manifest, not the filesystem or network based on user input. A surface that exists only in real time can have a tag schema and no base. In contract tests, a missing or ambiguous match fails the covered case. Resolve per active model, not by unioning the schemas for all candidates in an agent or a global preferences tab.

Pass tags for the active operation. For example, a dual-mode transcription model may carry `realtime`, but pass that tag to the selector only when editing its real-time form. The file form must still resolve to the file schema. Only create an exact model override if it applies to all uses of that model on the selected form surface.

For example, Google transcription uses its [base schema](../metadata/forms/google/transcription.json) for file settings and the [real-time schema](../metadata/forms/google/transcription/tag/realtime.json) for models tagged `realtime`. No new provider/model metadata field or tag is needed. An exact override also works when the upstream model list is fetched dynamically and there is no static model entry to edit.

## Coverage inventory

| Form surface | Web | Windows | Catalog scope |
| --- | --- | --- | --- |
| Language | OpenAI, Anthropic, Google, Cerebras, Together | OpenAI, Anthropic | Provider tabs in chat and agents. OpenAI covers Responses and the managed session fields; Anthropic covers Messages fields and header controls. GPT-OSS and Google agent model eligibility still comes from the client. |
| Image | OpenAI, ImageRouter, OpenRouter | OpenAI | Output, generation/edit options, and the DALL·E 3 override. File pickers and route/model eligibility for input fidelity, GIF and SVG stay in the clients. |
| Video | Shared settings only | Shared settings only | No provider-specific form and no placeholder schema. |
| Speech | OpenAI, Google, Deepgram, ElevenLabs, PalabraAI | OpenAI, Google, Deepgram, ElevenLabs | OpenAI speech and real-time-only speech; Google speaker/voice mapping; Deepgram and ElevenLabs provider fields; PalabraAI real-time voice/language. Shared speech controls on other transports don't define a provider form. |
| File transcription | OpenAI, Deepgram, Gladia, Google | OpenAI | Includes Whisper and diarization overrides. Deepgram uses `keyterm` on Nova 3 and `keywords` on earlier models; validate the active field. |
| Real-time transcription | OpenAI, Google, Gladia, Deepgram, AssemblyAI, ElevenLabs, Soniox, Mistral, DeepL, PalabraAI | OpenAI language; Google and Mistral transport only | Google edits language codes, vocabulary, and mode. Other schemas describe only the language field the adapter sends. DeepL and AssemblyAI Universal Streaming do not send the generic live-language field and have no form schema for it. |
| Duplex real-time audio | OpenAI GPT Realtime and GPT Live, Google, SpaceXSI | No equivalent provider form | OpenAI uses the `live` protocol variant for GPT Live. Client model/agent pickers and gateway negotiation stay in the client. |

The existing controls and adapters remain the source of active-field selection and transport-specific mappings. For example, take the active OpenAI image model's `quality`, not both quality preferences, and map OpenAI's live transcription language control to `audio.input.transcription.language` or `languages` as its adapter does. Do not feed a preferences object directly to a schema.

## Authoring and adoption

- Use JSON Schema Draft 7. Describe only the options the forms edit, with short `title` annotations, types, choices, and constraints. Leave additional properties open at **every level**. Use local references under `definitions` only. An unstructured JSON editor can simply declare the shape it edits; don't enumerate the provider's entire contract.
- Validate a projection of the active form. In tests, also assert that edited keys are present and have the expected values: a schema that leaves unknown properties open cannot catch every dropped or renamed field.
- If interactive validation is added later, report field errors in place and block invalid edits, not an unrelated save with a pre-existing legacy value. Compare issues against the baseline and the edited fields, including fields coupled by a rule; don't revalidate inactive variants as though they were active.
- A form projection is not storage. Apply explicit leaf edits to the original draft; do not replace a branch with its projection, clear hidden fields, insert schema defaults, coerce types, or strip unknown keys, array items, or data from other providers. Untouched legacy values stay intact. An explicit disable or reset can clear the selected control's owned data, not an opaque sibling. Keep secrets, file pickers, dynamic catalogs, and workflow actions in client code.
- Regenerate the [catalog manifest](../metadata/index.json) after changing a schema. Add positive and negative examples to the [shared fixtures](../metadata/tools/fixtures/form-schemas.json).

## Client contract tests

Web and Windows use the [same validator](../metadata/tools/validate-form-output.cjs) in tests only. CI checks out the catalog's default branch; local tests read your sibling checkout (update it when you want the latest, or point `STREAIK_CATALOG_DIR` at another checkout). There are no pinned copies, provider calls, or changes to runtime validation or gateway pass-through. See the client READMEs for commands and coverage.
