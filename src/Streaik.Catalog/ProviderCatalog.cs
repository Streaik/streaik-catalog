using System.Text.Json.Nodes;

namespace Streaik.Catalog;

public static class ProviderCatalog
{
    private static readonly Lazy<Dictionary<string, string>> HeaderOwners = new(() =>
        ReadProviderIndex().SelectMany(entry =>
        {
            var id = entry!["id"]!.GetValue<string>();
            var settings = Read($"providers/{entry["file"]!.GetValue<string>()}")?["headers"] as JsonObject;
            return (settings?.Select(field => KeyValuePair.Create($"X-{id}-{field.Key}", id)) ?? []);
        }).ToDictionary(StringComparer.OrdinalIgnoreCase));

    /// <summary>Gateway-only request headers and the providers that own them.</summary>
    public static string? HeaderProvider(string name) => HeaderOwners.Value.GetValueOrDefault(name);

    /// <summary>All required HeaderAuth setting header names for a provider.</summary>
    public static IEnumerable<string> RequiredHeaders(string providerId) =>
        HeaderOwners.Value.Where(entry => entry.Value == providerId).Select(entry => entry.Key);

    public static JsonArray ReadProviderIndex() => Read("providers/index.json")?.AsArray()
        ?? throw new InvalidOperationException("The catalog provider index was not embedded.");

    public static JsonObject? ReadProvider(string providerId)
    {
        var entry = ReadProviderIndex().FirstOrDefault(item => item?["id"]?.GetValue<string>() == providerId);
        return entry?["file"]?.GetValue<string>() is { } file ? Read($"providers/{file}")?.AsObject() : null;
    }

    public static JsonObject? ReadPricing(string providerId) => Read($"pricing/providers/{providerId}.json")?.AsObject();

    public static JsonObject? ReadModels(string providerId) => Read($"models/providers/{providerId}.json")?.AsObject();

    public static JsonObject? ReadModelForm(string providerId, string type, string model) =>
        Read($"forms/{providerId}/{type}/model/{model}.json")?.AsObject();

    private static JsonNode? Read(string resource)
    {
        using var stream = typeof(ProviderCatalog).Assembly.GetManifestResourceStream(resource);
        return stream is null ? null : JsonNode.Parse(stream);
    }
}
