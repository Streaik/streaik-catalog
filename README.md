# streaik-catalog

Shared JSON metadata for AI providers, models and pricing. A .NET library embeds the catalog so [streaik-providers](https://github.com/Streaik/streaik-providers) can read it without a separate service.

- [Providers](metadata/providers/) - provider profiles and capabilities
- [Models](metadata/models/providers/) - provider model catalogs
- [Pricing](metadata/pricing/providers/) - model prices and service tiers
- [Forms](docs/provider-forms.md) - shared validation for the provider settings

Check the catalog manifest:

```bash
node metadata/tools/catalog.cjs --check
```

To regenerate the manifest after metadata changes, run the same command without `--check`.
For schema compilation and regression tests, run `npm ci` and then `npm test`.
