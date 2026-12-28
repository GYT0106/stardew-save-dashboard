using System.Net;
using System.Net.Http;
using System.Reflection;
using System.Text.Json;

namespace StardewDashboard.Services;

public sealed class UpdateCheckResult
{
    public string CurrentVersion { get; set; } = "1.0.0";
    public string? LatestVersion { get; set; }
    public bool HasUpdate { get; set; }
    public string? ReleaseName { get; set; }
    public string? ReleaseUrl { get; set; }
    public string? DownloadUrl { get; set; }
    public string? ReleaseNotes { get; set; }
    public string? PublishedAt { get; set; }
    public string? Error { get; set; }
}

// 从 GitHub Releases 检查最新版本
public static class UpdateService
{
    public const string RepoOwner = "GYT0106";
    public const string RepoName = "stardew-save-dashboard";
    public static string RepoUrl => $"https://github.com/{RepoOwner}/{RepoName}";

    private static readonly HttpClient Http = CreateClient();

    public static string CurrentVersion
    {
        get
        {
            var overrideVersion = Environment.GetEnvironmentVariable("SDV_DASHBOARD_VERSION");
            if (!string.IsNullOrWhiteSpace(overrideVersion))
            {
                return NormalizeVersion(overrideVersion) ?? overrideVersion.Trim();
            }

            var version = typeof(UpdateService).Assembly.GetName().Version;
            return version is null ? "1.0.0" : $"{version.Major}.{version.Minor}.{Math.Max(0, version.Build)}";
        }
    }

    private static HttpClient CreateClient()
    {
        var client = new HttpClient { Timeout = TimeSpan.FromSeconds(12) };
        client.DefaultRequestHeaders.UserAgent.ParseAdd("StardewSaveDashboard/" + CurrentVersion);
        client.DefaultRequestHeaders.Accept.ParseAdd("application/vnd.github+json");
        return client;
    }

    public static async Task<UpdateCheckResult> CheckAsync(CancellationToken token)
    {
        var result = new UpdateCheckResult { CurrentVersion = CurrentVersion };
        try
        {
            var url = $"https://api.github.com/repos/{RepoOwner}/{RepoName}/releases/latest";
            using var response = await Http.GetAsync(url, token).ConfigureAwait(false);
            if (response.StatusCode == HttpStatusCode.NotFound)
            {
                return result;
            }

            response.EnsureSuccessStatusCode();
            var json = await response.Content.ReadAsStringAsync(token).ConfigureAwait(false);
            using var doc = JsonDocument.Parse(json);
            var root = doc.RootElement;

            var tag = GetString(root, "tag_name");
            result.LatestVersion = NormalizeVersion(tag);
            result.ReleaseName = GetString(root, "name");
            result.ReleaseUrl = GetString(root, "html_url");
            result.ReleaseNotes = GetString(root, "body");
            result.PublishedAt = GetString(root, "published_at");

            if (root.TryGetProperty("assets", out var assets) && assets.ValueKind == JsonValueKind.Array)
            {
                foreach (var asset in assets.EnumerateArray())
                {
                    var assetName = GetString(asset, "name");
                    var assetUrl = GetString(asset, "browser_download_url");
                    if (!string.IsNullOrEmpty(assetName) &&
                        assetName.EndsWith(".exe", StringComparison.OrdinalIgnoreCase) &&
                        !string.IsNullOrEmpty(assetUrl))
                    {
                        result.DownloadUrl = assetUrl;
                        break;
                    }
                }
            }

            result.DownloadUrl ??= result.ReleaseUrl;
            if (result.LatestVersion is not null)
            {
                result.HasUpdate = CompareVersions(result.LatestVersion, result.CurrentVersion) > 0;
            }
        }
        catch (Exception ex)
        {
            result.Error = ex.Message;
        }

        return result;
    }

    private static string? GetString(JsonElement element, string name)
    {
        return element.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String
            ? value.GetString()
            : null;
    }

    private static string? NormalizeVersion(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
        {
            return null;
        }

        var text = raw.Trim();
        if (text.StartsWith('v') || text.StartsWith('V'))
        {
            text = text[1..];
        }

        var cut = text.IndexOfAny(new[] { '-', '+', ' ' });
        if (cut >= 0)
        {
            text = text[..cut];
        }

        return text.Length > 0 ? text : null;
    }

    private static int CompareVersions(string left, string right)
    {
        var leftParts = left.Split('.');
        var rightParts = right.Split('.');
        var count = Math.Max(leftParts.Length, rightParts.Length);
        for (var i = 0; i < count; i++)
        {
            var a = i < leftParts.Length && int.TryParse(leftParts[i], out var parsedA) ? parsedA : 0;
            var b = i < rightParts.Length && int.TryParse(rightParts[i], out var parsedB) ? parsedB : 0;
            if (a != b)
            {
                return a.CompareTo(b);
            }
        }

        return 0;
    }
}
