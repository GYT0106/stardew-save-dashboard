using System.IO;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace StardewDashboard.Services;

public sealed class ModItemDto
{
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string? Texture { get; set; }
    public int SpriteIndex { get; set; }
    public bool BigCraftable { get; set; }
}

// 扫描 Mods 目录中的 Content Patcher 物品定义（Data/Objects、Data/BigCraftables）与本地化文本，
// 用于在物品提示和图标中还原模组物品的显示效果
public static class ModItemIndex
{
    private static readonly JsonDocumentOptions JsonOptions = new()
    {
        AllowTrailingCommas = true,
        CommentHandling = JsonCommentHandling.Skip,
    };

    private static readonly Regex I18nToken = new(@"\{\{\s*i18n\s*:\s*([^}]+?)\s*\}\}", RegexOptions.Compiled);
    private static readonly Regex AnyToken = new(@"\{\{[^{}]*\}\}", RegexOptions.Compiled);

    private static readonly object Gate = new();
    private static string? _cachedModsDir;
    private static Dictionary<string, ModItemDto>? _cache;

    public static string? FindModsDir(GameInstall? game)
    {
        if (game is null)
        {
            return null;
        }

        var dir = Path.Combine(game.Root, "Mods");
        return Directory.Exists(dir) ? dir : null;
    }

    public static Dictionary<string, ModItemDto> GetItems(GameInstall? game)
    {
        var modsDir = FindModsDir(game);
        if (modsDir is null)
        {
            return new Dictionary<string, ModItemDto>(StringComparer.OrdinalIgnoreCase);
        }

        lock (Gate)
        {
            if (_cache is not null && string.Equals(_cachedModsDir, modsDir, StringComparison.OrdinalIgnoreCase))
            {
                return _cache;
            }

            _cache = Build(modsDir);
            _cachedModsDir = modsDir;
            return _cache;
        }
    }

    public static bool IsUnderMods(GameInstall? game, string fullPath)
    {
        var modsDir = FindModsDir(game);
        if (modsDir is null)
        {
            return false;
        }

        var root = Path.GetFullPath(modsDir);
        var full = Path.GetFullPath(fullPath);
        return full.StartsWith(root + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase);
    }

    private static Dictionary<string, ModItemDto> Build(string modsDir)
    {
        var result = new Dictionary<string, ModItemDto>(StringComparer.OrdinalIgnoreCase);
        IEnumerable<string> modDirs;
        try
        {
            modDirs = Directory.EnumerateDirectories(modsDir);
        }
        catch
        {
            return result;
        }

        foreach (var modDir in modDirs)
        {
            try
            {
                IndexMod(modDir, result);
            }
            catch
            {
                // 单个模组解析失败不影响其他模组
            }
        }

        return result;
    }

    private static void IndexMod(string modDir, Dictionary<string, ModItemDto> result)
    {
        // 一个模组文件夹里可能包含多个内容包（各自有 manifest.json / i18n），逐个内容包解析
        var packDirs = new List<string>();
        try
        {
            foreach (var manifest in Directory.EnumerateFiles(modDir, "manifest.json", SearchOption.AllDirectories))
            {
                var dir = Path.GetDirectoryName(manifest);
                if (!string.IsNullOrEmpty(dir))
                {
                    packDirs.Add(dir);
                }
            }
        }
        catch
        {
            // 忽略无法访问的目录
        }

        if (packDirs.Count == 0)
        {
            packDirs.Add(modDir);
        }

        foreach (var packDir in packDirs)
        {
            try
            {
                IndexPack(packDir, result);
            }
            catch
            {
                // 单个内容包解析失败不影响其他内容包
            }
        }
    }

    private static void IndexPack(string packDir, Dictionary<string, ModItemDto> result)
    {
        var modId = ReadModId(packDir);
        var i18n = ReadI18n(packDir);
        Dictionary<string, List<string>>? pngIndex = null;

        List<string> EnumerateJsonFiles()
        {
            try
            {
                return Directory.EnumerateFiles(packDir, "*.json", SearchOption.AllDirectories).ToList();
            }
            catch
            {
                return new List<string>();
            }
        }

        foreach (var file in EnumerateJsonFiles())
        {
            var fileName = Path.GetFileName(file);
            if (fileName.Equals("manifest.json", StringComparison.OrdinalIgnoreCase) ||
                fileName.Equals("config.json", StringComparison.OrdinalIgnoreCase) ||
                fileName.Equals("configSchema.json", StringComparison.OrdinalIgnoreCase) ||
                file.Contains($"{Path.DirectorySeparatorChar}i18n{Path.DirectorySeparatorChar}", StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            // 只读取可能包含物品数据的文件，避免扫描大量无关 JSON
            if (!fileName.Contains("content", StringComparison.OrdinalIgnoreCase) &&
                !fileName.Contains("object", StringComparison.OrdinalIgnoreCase) &&
                !fileName.Contains("item", StringComparison.OrdinalIgnoreCase) &&
                !fileName.Contains("craftable", StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            string text;
            try
            {
                var info = new FileInfo(file);
                if (info.Length > 32 * 1024 * 1024)
                {
                    continue;
                }

                text = File.ReadAllText(file);
            }
            catch
            {
                continue;
            }

            var mentionsObjects = text.Contains("Data/Objects", StringComparison.OrdinalIgnoreCase) ||
                                  text.Contains("Data\\Objects", StringComparison.OrdinalIgnoreCase) ||
                                  text.Contains("Data/BigCraftables", StringComparison.OrdinalIgnoreCase) ||
                                  text.Contains("Data\\BigCraftables", StringComparison.OrdinalIgnoreCase);
            var looksLikeObjectsFile = fileName.Contains("object", StringComparison.OrdinalIgnoreCase);
            if (!mentionsObjects && !looksLikeObjectsFile)
            {
                continue;
            }

            JsonDocument doc;
            try
            {
                doc = JsonDocument.Parse(text, JsonOptions);
            }
            catch
            {
                continue;
            }

            using (doc)
            {
                var root = doc.RootElement;
                var foundPatch = false;

                void Visit(JsonElement element)
                {
                    if (element.ValueKind == JsonValueKind.Object)
                    {
                        if (element.TryGetProperty("Target", out var targetEl) &&
                            targetEl.ValueKind == JsonValueKind.String &&
                            element.TryGetProperty("Entries", out var entriesEl) &&
                            entriesEl.ValueKind == JsonValueKind.Object)
                        {
                            var target = targetEl.GetString() ?? string.Empty;
                            var isObjects = target.Equals("Data/Objects", StringComparison.OrdinalIgnoreCase);
                            var isBig = target.Equals("Data/BigCraftables", StringComparison.OrdinalIgnoreCase);
                            if (isObjects || isBig)
                            {
                                foundPatch = true;
                                AddEntries(entriesEl, isBig, packDir, modId, i18n, ref pngIndex, result);
                            }
                        }

                        foreach (var prop in element.EnumerateObject())
                        {
                            Visit(prop.Value);
                        }
                    }
                    else if (element.ValueKind == JsonValueKind.Array)
                    {
                        foreach (var item in element.EnumerateArray())
                        {
                            Visit(item);
                        }
                    }
                }

                Visit(root);

                // 直接存放 Data/Objects 字典的独立文件（Action: Load 引用的情况）
                if (!foundPatch && looksLikeObjectsFile && root.ValueKind == JsonValueKind.Object)
                {
                    var looksLikeEntries = root.EnumerateObject().Take(5).Any(p =>
                        p.Value.ValueKind == JsonValueKind.Object &&
                        (p.Value.TryGetProperty("Name", out _) || p.Value.TryGetProperty("Texture", out _) ||
                         p.Value.TryGetProperty("DisplayName", out _)));
                    if (looksLikeEntries)
                    {
                        AddEntries(root, false, packDir, modId, i18n, ref pngIndex, result);
                    }
                }
            }
        }
    }

    private static void AddEntries(
        JsonElement entries,
        bool bigCraftable,
        string modDir,
        string? modId,
        Dictionary<string, string> i18n,
        ref Dictionary<string, List<string>>? pngIndex,
        Dictionary<string, ModItemDto> result)
    {
        foreach (var prop in entries.EnumerateObject())
        {
            if (prop.Value.ValueKind != JsonValueKind.Object)
            {
                continue;
            }

            var value = prop.Value;
            var rawDisplayName = GetString(value, "DisplayName");
            var rawName = GetString(value, "Name");
            var rawDescription = GetString(value, "Description");
            var rawTexture = GetString(value, "Texture");
            var spriteIndex = GetInt(value, "SpriteIndex", 0);

            var name = ResolveText(rawDisplayName, i18n, modId);
            if (string.IsNullOrWhiteSpace(name))
            {
                name = ResolveText(rawName, i18n, modId);
            }
            if (string.IsNullOrWhiteSpace(name))
            {
                name = rawName ?? prop.Name;
            }

            var description = ResolveText(rawDescription, i18n, modId) ?? string.Empty;
            var texture = ResolveTexture(modDir, rawTexture, bigCraftable, ref pngIndex);

            var dto = new ModItemDto
            {
                Name = name.Trim(),
                Description = description.Trim(),
                Texture = texture,
                SpriteIndex = spriteIndex,
                BigCraftable = bigCraftable,
            };

            result[prop.Name] = dto;
            if (!string.IsNullOrWhiteSpace(rawName))
            {
                result.TryAdd(rawName, dto);
            }
            if (!string.IsNullOrWhiteSpace(dto.Name))
            {
                result.TryAdd(dto.Name, dto);
            }
        }
    }

    private static string? GetString(JsonElement obj, string property)
    {
        if (obj.TryGetProperty(property, out var el) && el.ValueKind == JsonValueKind.String)
        {
            return el.GetString();
        }
        return null;
    }

    private static int GetInt(JsonElement obj, string property, int fallback)
    {
        if (obj.TryGetProperty(property, out var el))
        {
            if (el.ValueKind == JsonValueKind.Number && el.TryGetInt32(out var num))
            {
                return num;
            }
            if (el.ValueKind == JsonValueKind.String && int.TryParse(el.GetString(), out var parsed))
            {
                return parsed;
            }
        }
        return fallback;
    }

    private static string? ReadModId(string modDir)
    {
        var manifest = Path.Combine(modDir, "manifest.json");
        if (!File.Exists(manifest))
        {
            return null;
        }

        try
        {
            using var doc = JsonDocument.Parse(File.ReadAllText(manifest), JsonOptions);
            return GetString(doc.RootElement, "UniqueID");
        }
        catch
        {
            return null;
        }
    }

    private static Dictionary<string, string> ReadI18n(string modDir)
    {
        var result = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        var dir = Path.Combine(modDir, "i18n");
        if (!Directory.Exists(dir))
        {
            return result;
        }

        // 先加载英文默认文本，再用中文覆盖
        foreach (var candidate in new[] { "default.json", "zh.json", "zh-CN.json" })
        {
            var file = Path.Combine(dir, candidate);
            if (!File.Exists(file))
            {
                continue;
            }

            try
            {
                using var doc = JsonDocument.Parse(File.ReadAllText(file), JsonOptions);
                FlattenI18n(doc.RootElement, string.Empty, result);
            }
            catch
            {
                // 忽略损坏的本地化文件
            }
        }

        return result;
    }

    private static void FlattenI18n(JsonElement element, string prefix, Dictionary<string, string> result)
    {
        if (element.ValueKind != JsonValueKind.Object)
        {
            return;
        }

        foreach (var prop in element.EnumerateObject())
        {
            var key = prefix.Length == 0 ? prop.Name : $"{prefix}.{prop.Name}";
            if (prop.Value.ValueKind == JsonValueKind.String)
            {
                result[key] = prop.Value.GetString() ?? string.Empty;
            }
            else if (prop.Value.ValueKind == JsonValueKind.Object)
            {
                FlattenI18n(prop.Value, key, result);
            }
        }
    }

    private static string? ResolveText(string? raw, Dictionary<string, string> i18n, string? modId)
    {
        if (string.IsNullOrWhiteSpace(raw))
        {
            return null;
        }

        var text = raw;
        if (modId is not null)
        {
            text = text.Replace("{{ModId}}", modId, StringComparison.OrdinalIgnoreCase);
        }

        text = I18nToken.Replace(text, match =>
        {
            var token = match.Groups[1].Value;
            var bar = token.IndexOf('|');
            var key = (bar >= 0 ? token[..bar] : token).Trim();
            var fallback = bar >= 0 ? token[(bar + 1)..].Trim() : string.Empty;

            if (i18n.TryGetValue(key, out var value))
            {
                return value;
            }

            // 键名可能被拆成多级对象，尝试按点号逐级拼接
            if (i18n.TryGetValue(key.Replace('-', '_'), out var alt))
            {
                return alt;
            }

            return fallback;
        });

        if (text.Contains("{{", StringComparison.Ordinal))
        {
            // 仍有无法解析的 token，放弃本地化文本
            var stripped = AnyToken.Replace(text, string.Empty).Trim();
            return stripped.Length > 0 ? stripped : null;
        }

        return text;
    }

    private static string? ResolveTexture(
        string modDir,
        string? raw,
        bool bigCraftable,
        ref Dictionary<string, List<string>>? pngIndex)
    {
        if (string.IsNullOrWhiteSpace(raw))
        {
            return null;
        }

        var normalized = raw.Replace('\\', '/').Trim();
        var relative = normalized;
        if (normalized.StartsWith("Mods/", StringComparison.OrdinalIgnoreCase))
        {
            var parts = normalized.Split('/', 3);
            relative = parts.Length == 3 ? parts[2] : normalized;
        }

        foreach (var candidate in new[]
                 {
                     Path.Combine(modDir, relative.Replace('/', Path.DirectorySeparatorChar)),
                     Path.Combine(modDir, relative.Replace('/', Path.DirectorySeparatorChar) + ".png"),
                     Path.Combine(modDir, "assets", relative.Replace('/', Path.DirectorySeparatorChar) + ".png"),
                 })
        {
            try
            {
                if (File.Exists(candidate))
                {
                    return Path.GetFullPath(candidate);
                }
            }
            catch
            {
                // 非法路径字符等，继续尝试
            }
        }

        // 按文件名在模组目录内查找贴图
        pngIndex ??= BuildPngIndex(modDir);
        var baseName = Path.GetFileName(relative);
        if (!baseName.EndsWith(".png", StringComparison.OrdinalIgnoreCase))
        {
            baseName += ".png";
        }

        if (!pngIndex.TryGetValue(baseName, out var matches) || matches.Count == 0)
        {
            return null;
        }

        var preferred = matches.FirstOrDefault(m =>
            m.Contains("items", StringComparison.OrdinalIgnoreCase) ||
            m.Contains(bigCraftable ? "bigcraftable" : "objects", StringComparison.OrdinalIgnoreCase));
        return preferred ?? matches[0];
    }

    private static Dictionary<string, List<string>> BuildPngIndex(string modDir)
    {
        var index = new Dictionary<string, List<string>>(StringComparer.OrdinalIgnoreCase);
        try
        {
            foreach (var file in Directory.EnumerateFiles(modDir, "*.png", SearchOption.AllDirectories))
            {
                var name = Path.GetFileName(file);
                if (!index.TryGetValue(name, out var list))
                {
                    list = new List<string>();
                    index[name] = list;
                }
                list.Add(file);
            }
        }
        catch
        {
            // 忽略无法访问的目录
        }
        return index;
    }
}
