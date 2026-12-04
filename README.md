# streaik-catalog

Shared JSON metadata for AI providers, models and pricing. A .NET library embeds the catalog so [streaik-providers](https://github.com/Streaik/streaik-providers) can read it without a separate service.

- [Providers](metadata/providers/) — provider profiles and capabilities
- [Models](metadata/models/providers/) — provider model catalogs
- [Pricing](metadata/pricing/providers/) — model prices and service tiers

Check the catalog manifest:

```bash
node metadata/tools/catalog.cjs --check
```
