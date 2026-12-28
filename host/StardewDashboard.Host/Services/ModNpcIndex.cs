using System.IO;
using System.Text.Json;

namespace StardewDashboard.Services;

public sealed class NpcGiftTastesDto
{
    public List<string> Loves { get; set; } = new();
    public List<string> Likes { get; set; } = new();
    public List<string> Neutrals { get; set; } = new();
}

// 扫描 Mods 目录：索引模组村民头像，并解析 Content Patcher 对 Data/NPCGiftTastes 的礼物偏好补丁
public static class ModNpcIndex
{
    private static readonly JsonDocumentOptions JsonOptions = new()
    {
        AllowTrailingCommas = true,
        CommentHandling = JsonCommentHandling.Skip,
    };

    private static readonly object Gate = new();
    private static string? _cachedModsDir;
    private static Dictionary<string, string>? _portraits;
    private static Dictionary<string, NpcGiftTastesDto>? _gifts;

    public static string? FindPortrait(GameInstall? game, string name)
    {
        var modsDir = ModItemIndex.FindModsDir(game);
        if (modsDir is null || string.IsNullOrWhiteSpace(name))
        {
            return null;
        }

        lock (Gate)
        {
            EnsureCache(modsDir);
            return _portraits!.TryGetValue(name.Trim().ToLowerInvariant(), out var path) ? path : null;
        }
    }

    public static Dictionary<string, NpcGiftTastesDto> GetGiftTastes(GameInstall? game)
    {
        var modsDir = ModItemIndex.FindModsDir(game);
        if (modsDir is null)
        {
            return new Dictionary<string, NpcGiftTastesDto>(StringComparer.OrdinalIgnoreCase);
        }

        lock (Gate)
        {
            EnsureCache(modsDir);
            return _gifts!;
        }
    }

    private static void EnsureCache(string modsDir)
    {
        if (_portraits is not null && _gifts is not null &&
            string.Equals(_cachedModsDir, modsDir, StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        _portraits = BuildPortraitIndex(modsDir);
        _gifts = BuildGiftTastes(modsDir);
        _cachedModsDir = modsDir;
    }

    private static Dictionary<string, string> BuildPortraitIndex(string modsDir)
    {
        var result = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        IEnumerable<string> files;
        try
        {
            files = Directory.EnumerateFiles(modsDir, "*.png", SearchOption.AllDirectories);
        }
        catch
        {
            return result;
        }

        foreach (var file in files)
        {
            try
            {
                var lowerPath = file.ToLowerInvariant();
                if (!lowerPath.Contains("portrait", StringComparison.Ordinal))
                {
                    continue;
                }

                var baseName = Path.GetFileNameWithoutExtension(file);
                if (string.IsNullOrWhiteSpace(baseName))
                {
                    continue;
                }

                var key = baseName.ToLowerInvariant();
                if (!result.TryGetValue(key, out var existing) || ScorePortrait(file) > ScorePortrait(existing))
                {
                    result[key] = file;
                }
            }
            catch
            {
                // 忽略单个文件
            }
        }

        return result;
    }

    private static int ScorePortrait(string path)
    {
        var lower = path.ToLowerInvariant();
        var score = 0;

        var segments = lower.Split(new[] { '\\', '/' }, StringSplitOptions.RemoveEmptyEntries);
        if (segments.Any(segment => segment == "portraits"))
        {
            score += 100;
        }
        else if (segments.Any(segment => segment.Contains("portrait", StringComparison.Ordinal)))
        {
            score += 40;
        }

        if (segments.Any(segment => segment.Contains("beach", StringComparison.Ordinal)) ||
            segments.Any(segment => segment.Contains("winter", StringComparison.Ordinal)) ||
            segments.Any(segment => segment.Contains("festival", StringComparison.Ordinal)) ||
            segments.Any(segment => segment.Contains("outfit", StringComparison.Ordinal)))
        {
            score -= 50;
        }

        // 文件夹名与文件名一致的目录结构（如 Portraits/Andy/Andy.png）更可靠
        var parent = Path.GetFileName(Path.GetDirectoryName(path));
        var name = Path.GetFileNameWithoutExtension(path);
        if (!string.IsNullOrEmpty(parent) && parent.Equals(name, StringComparison.OrdinalIgnoreCase))
        {
            score += 20;
        }

        return score;
    }

    private static Dictionary<string, NpcGiftTastesDto> BuildGiftTastes(string modsDir)
    {
        var result = new Dictionary<string, NpcGiftTastesDto>(StringComparer.OrdinalIgnoreCase);
        IEnumerable<string> files;
        try
        {
            files = Directory.EnumerateFiles(modsDir, "*.json", SearchOption.AllDirectories);
        }
        catch
        {
            return result;
        }

        foreach (var file in files)
        {
            try
            {
                var fileName = Path.GetFileName(file);
                if (fileName.Equals("manifest.json", StringComparison.OrdinalIgnoreCase) ||
                    fileName.Equals("config.json", StringComparison.OrdinalIgnoreCase) ||
                    fileName.Equals("configSchema.json", StringComparison.OrdinalIgnoreCase) ||
                    file.Contains($"{Path.DirectorySeparatorChar}i18n{Path.DirectorySeparatorChar}", StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }

                var info = new FileInfo(file);
                if (info.Length > 8 * 1024 * 1024)
                {
                    continue;
                }

                var text = File.ReadAllText(file);
                if (!text.Contains("NPCGiftTastes", StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }

                using var doc = JsonDocument.Parse(text, JsonOptions);
                CollectGiftPatches(doc.RootElement, result);
            }
            catch
            {
                // 忽略无法解析的模组文件
            }
        }

        return result;
    }

    private static void CollectGiftPatches(JsonElement element, Dictionary<string, NpcGiftTastesDto> result)
    {
        if (element.ValueKind == JsonValueKind.Object)
        {
            if (element.TryGetProperty("Target", out var targetEl) &&
                targetEl.ValueKind == JsonValueKind.String &&
                targetEl.GetString() is string target &&
                target.Contains("NPCGiftTastes", StringComparison.OrdinalIgnoreCase) &&
                element.TryGetProperty("Entries", out var entriesEl) &&
                entriesEl.ValueKind == JsonValueKind.Object)
            {
                foreach (var entry in entriesEl.EnumerateObject())
                {
                    if (entry.Value.ValueKind != JsonValueKind.String)
                    {
                        continue;
                    }

                    var parsed = ParseGiftTastes(entry.Value.GetString() ?? string.Empty);
                    if (parsed.Loves.Count > 0 || parsed.Likes.Count > 0 || parsed.Neutrals.Count > 0)
                    {
                        result[entry.Name] = parsed;
                    }
                }
            }

            foreach (var prop in element.EnumerateObject())
            {
                if (prop.Value.ValueKind is JsonValueKind.Object or JsonValueKind.Array)
                {
                    CollectGiftPatches(prop.Value, result);
                }
            }
        }
        else if (element.ValueKind == JsonValueKind.Array)
        {
            foreach (var item in element.EnumerateArray())
            {
                CollectGiftPatches(item, result);
            }
        }
    }

    private static NpcGiftTastesDto ParseGiftTastes(string raw)
    {
        var parts = raw.Split('/');
        string[] Tokens(int index)
        {
            if (index >= parts.Length)
            {
                return Array.Empty<string>();
            }

            return parts[index]
                .Split(new[] { ' ', '\t', '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries)
                .Where(token => !token.Contains("{{", StringComparison.Ordinal) && !token.StartsWith('-'))
                .ToArray();
        }

        return new NpcGiftTastesDto
        {
            Loves = Tokens(1).Distinct(StringComparer.OrdinalIgnoreCase).ToList(),
            Likes = Tokens(3).Distinct(StringComparer.OrdinalIgnoreCase).ToList(),
            Neutrals = Tokens(9).Distinct(StringComparer.OrdinalIgnoreCase).ToList(),
        };
    }
}
