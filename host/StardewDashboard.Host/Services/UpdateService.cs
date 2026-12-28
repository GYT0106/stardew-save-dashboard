using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Reflection;
using System.Text;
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
    private static readonly HttpClient DownloadClient = CreateDownloadClient();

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

    private static HttpClient CreateDownloadClient()
    {
        var client = new HttpClient { Timeout = TimeSpan.FromMinutes(10) };
        client.DefaultRequestHeaders.UserAgent.ParseAdd("StardewSaveDashboard/" + CurrentVersion);
        return client;
    }

    // 下载新的 exe 到临时目录，并启动后台脚本等待当前进程退出后替换并重启
    public static async Task InstallAsync(string url, CancellationToken token)
    {
        if (string.IsNullOrWhiteSpace(url) ||
            !Uri.TryCreate(url, UriKind.Absolute, out var uri) ||
            uri.Scheme != Uri.UriSchemeHttps ||
            !uri.Host.Equals("github.com", StringComparison.OrdinalIgnoreCase) ||
            !uri.AbsolutePath.StartsWith($"/{RepoOwner}/{RepoName}/releases/download/", StringComparison.OrdinalIgnoreCase) ||
            !uri.AbsolutePath.EndsWith(".exe", StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException("无效的更新下载地址");
        }

        var target = Environment.ProcessPath;
        if (string.IsNullOrEmpty(target) ||
            !target.EndsWith(".exe", StringComparison.OrdinalIgnoreCase) ||
            Path.GetFileNameWithoutExtension(target).Equals("dotnet", StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException("当前不是以发布版 exe 运行，无法自动替换");
        }

        var targetDir = Path.GetDirectoryName(target);
        if (string.IsNullOrEmpty(targetDir))
        {
            throw new InvalidOperationException("无法确定程序所在目录");
        }

        try
        {
            var probe = Path.Combine(targetDir, $".update-probe-{Guid.NewGuid():N}.tmp");
            File.WriteAllText(probe, string.Empty);
            File.Delete(probe);
        }
        catch
        {
            throw new InvalidOperationException("程序所在目录不可写，请将程序放到可写目录后重试");
        }

        var tempDir = Path.Combine(Path.GetTempPath(), "StardewDashboardUpdate");
        Directory.CreateDirectory(tempDir);
        var downloadPath = Path.Combine(tempDir, "update.exe");
        if (File.Exists(downloadPath))
        {
            File.Delete(downloadPath);
        }

        using (var response = await DownloadClient.GetAsync(uri, HttpCompletionOption.ResponseHeadersRead, token).ConfigureAwait(false))
        {
            response.EnsureSuccessStatusCode();
            await using var stream = await response.Content.ReadAsStreamAsync(token).ConfigureAwait(false);
            await using var file = File.Create(downloadPath);
            await stream.CopyToAsync(file, token).ConfigureAwait(false);
        }

        var info = new FileInfo(downloadPath);
        if (info.Length < 1024 * 1024)
        {
            try
            {
                File.Delete(downloadPath);
            }
            catch
            {
                // ignore
            }
            throw new InvalidOperationException("下载的更新文件无效");
        }

        var scriptPath = Path.Combine(tempDir, "apply-update.ps1");
        var script = """
$ErrorActionPreference = 'SilentlyContinue'
$target = '__TARGET__'
$source = '__SOURCE__'
$pidToWait = __PID__
for ($i = 0; $i -lt 120; $i++) {
    if (-not (Get-Process -Id $pidToWait -ErrorAction SilentlyContinue)) { break }
    Start-Sleep -Milliseconds 500
}
Start-Sleep -Milliseconds 500
for ($i = 0; $i -lt 60; $i++) {
    try {
        Copy-Item -LiteralPath $source -Destination $target -Force -ErrorAction Stop
        break
    } catch {
        Start-Sleep -Milliseconds 500
    }
}
Start-Process -FilePath $target
Remove-Item -LiteralPath $source -Force
Remove-Item -LiteralPath $PSCommandPath -Force
""";
        script = script
            .Replace("__TARGET__", target.Replace("'", "''"))
            .Replace("__SOURCE__", downloadPath.Replace("'", "''"))
            .Replace("__PID__", Environment.ProcessId.ToString());
        File.WriteAllText(scriptPath, script, new UTF8Encoding(true));

        Process.Start(new ProcessStartInfo(
            "powershell.exe",
            $"-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \"{scriptPath}\"")
        {
            UseShellExecute = false,
            CreateNoWindow = true,
        });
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
