## Architectural principles

Providers:
- Only add endpoint URLs to provider configurations after verifying that the API allows direct cross-origin browser requests from external origins, including all required HTTP methods and request headers.
- Only include standard API endpoints or provider-specific endpoints explicitly implemented in the Web and/or Windows clients.
- Use official provider documentation as the source of truth. Never assume endpoint compatibility, capabilities or inference locations.
- Keep provider display names simple, preferably matching the provider ID with proper capitalization and official brand casing.
- Provider country: use the provider's country of origin as an ISO 3166-1 alpha-2 country code, independent of inference locations.
- Category: select the category that best represents the provider's primary offering:
  - `model_provider`
  - `gateway_router`
  - `inference_compute`
  - `media_voice`
  - `search_data`
  - `app_tools`
- Inference regions: only include confirmed inference hosting regions using the following values:
  - `World`
  - `Americas`
  - `Europe`
  - `Asia`
  - `Africa`
  - `Oceania`
  Never use `World` as a fallback for unknown inference locations.

Forms:
- The goal is not to reproduce complete provider API references. Only expose provider-specific options that are not already covered by our native protocols and provide meaningful value for end users in client applications. Keep forms minimal, relevant, and focused on useful configuration options. Never duplicate native protocol parameters or expose internal implementation details.
- Expose only provider-specific settings with meaningful end-user value. Broader forms are justified by genuinely useful capabilities, never by API completeness alone.

Pricing:
- Only use the four existing properties when they accurately represent pricing. Complex or custom pricing belongs in the backend provider code.
- Only add catalog pricing when the provider does not return actual costs in its inference usage responses.
- Store pricing in [providerId].json and optionally tier-specific pricing in [providerId]/[tier].json. Do not introduce custom filenames or directory structures.

Models:
- Only add static models when dynamic model discovery is not supported by the provider.
- Do not add deprecated, retired or discontinued models.

Keep the catalog declarative. Provider-specific runtime logic belongs in the backend.