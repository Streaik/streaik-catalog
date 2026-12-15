## Architectural principles

Providers:
- Only add endpoint URLs to provider configurations when browser access (CORS) has been confirmed.
- Endpoints: only include standard API endpoints or provider-specific endpoints explicitly implemented in the Web and/or Windows clients.
- Keep provider display names simple, preferably matching the provider ID with proper capitalization and official brand casing.

Forms:
- The goal is not to reproduce complete provider API references. Only expose provider-specific options that are not already covered by our native protocols and provide meaningful value to client applications. Keep forms minimal, relevant, and focused on useful configuration options. Never duplicate native protocol parameters or expose internal implementation details.

Pricing:
- Only use the four existing properties when they accurately represent pricing. Complex or custom pricing belongs in the backend provider code.