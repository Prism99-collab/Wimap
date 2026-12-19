using System.Net.Http;
using System.Text.Json;

namespace Wimap;

internal static class Updates
{
    internal static readonly Version Installed = typeof(Updates).Assembly.GetName().Version!;
#if WIMAP_PREVIEW
    internal const string Channel = "preview";
#elif WIMAP_STORE
    internal const string Channel = "store";
#else
    internal const string Channel = "github";
    private const string Endpoint = "https://api.github.com/repos/Prism99-collab/Wimap/releases/latest";
    private static readonly HttpClient Client = new(new HttpClientHandler
    {
        AllowAutoRedirect = false,
        UseCookies = false
    }) { Timeout = TimeSpan.FromSeconds(10), MaxResponseContentBufferSize = 512 * 1024 };

    // Only advertise complete stable releases. Never execute a file or follow a URL from a response.
    internal static string ReadRelease(string json)
    {
        using var doc = JsonDocument.Parse(json);
        var release = doc.RootElement;
        var tag = release.GetProperty("tag_name").GetString();
        if (release.GetProperty("draft").GetBoolean() || release.GetProperty("prerelease").GetBoolean()
            || tag is null || !tag.StartsWith('v') || !Version.TryParse(tag[1..], out var version)
            || version.Build < 0 || version.Revision >= 0 || tag != "v" + version)
            throw new InvalidDataException("Invalid stable release");
        var assets = release.GetProperty("assets").EnumerateArray()
            .Where(a => a.GetProperty("state").GetString() == "uploaded" && a.GetProperty("size").GetInt64() > 0)
            .Select(a => a.GetProperty("name").GetString()).ToHashSet();
        if (!assets.Contains("Wimap.exe") || !assets.Contains($"WimapSetup-{version}.exe"))
            throw new InvalidDataException("Release files incomplete");
        return version.ToString();
    }

    internal static async Task<string> LatestAsync()
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, Endpoint);
        request.Headers.UserAgent.ParseAdd("Wimap-Release-Check");
        using var response = await Client.SendAsync(request);
        response.EnsureSuccessStatusCode();
        return ReadRelease(await response.Content.ReadAsStringAsync());
    }
#endif
}
