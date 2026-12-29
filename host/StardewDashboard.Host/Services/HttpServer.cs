using System.Diagnostics;
using System.IO;
using System.Net;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Xml;
using System.Xml.Linq;
using StardewDashboard.Models;

namespace StardewDashboard.Services;

public sealed class HttpServer : IDisposable
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
    };

    private static readonly Dictionary<string, string> ContentTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        [".html"] = "text/html; charset=utf-8",
        [".js"] = "text/javascript; charset=utf-8",
        [".mjs"] = "text/javascript; charset=utf-8",
        [".css"] = "text/css; charset=utf-8",
        [".json"] = "application/json; charset=utf-8",
        [".map"] = "application/json; charset=utf-8",
        [".png"] = "image/png",
        [".jpg"] = "image/jpeg",
        [".jpeg"] = "image/jpeg",
        [".gif"] = "image/gif",
        [".svg"] = "image/svg+xml",
        [".webp"] = "image/webp",
        [".ico"] = "image/x-icon",
        [".woff"] = "font/woff",
        [".woff2"] = "font/woff2",
        [".ttf"] = "font/ttf",
        [".otf"] = "font/otf",
        [".txt"] = "text/plain; charset=utf-8",
        [".wasm"] = "application/wasm",
    };

    private readonly HttpListener _listener = new();
    private readonly SaveStore _saves = new();
    private readonly GameInstall? _game;
    private readonly string _webRoot;
    private readonly List<SseClient> _clients = new();
    private readonly object _clientsGate = new();
    private readonly CancellationTokenSource _cts = new();
    private readonly int _port;

    public Action? ExitRequested { get; set; }

    private HttpServer(int port, string webRoot, GameInstall? game)
    {
        _port = port;
        _webRoot = webRoot;
        _game = game;
        _listener.Prefixes.Add($"http://127.0.0.1:{port}/");
        _saves.Changed += OnSavesChanged;
    }

    public string BaseUrl => $"http://127.0.0.1:{_port}/";

    public static HttpServer? TryStart()
    {
        var webRoot = ResolveWebRoot();
        var game = GameLocator.Find();

        for (var port = 51880; port < 51900; port++)
        {
            var server = new HttpServer(port, webRoot, game);
            try
            {
                server._listener.Start();
                _ = server.AcceptLoopAsync(server._cts.Token);
                TryWriteUrlFile(server.BaseUrl);
                return server;
            }
            catch
            {
                server.Dispose();
            }
        }

        return null;
    }

    public void Dispose()
    {
        try
        {
            _cts.Cancel();
        }
        catch
        {
            // ignored
        }

        _saves.Changed -= OnSavesChanged;
        _saves.Dispose();

        List<SseClient> clients;
        lock (_clientsGate)
        {
            clients = _clients.ToList();
            _clients.Clear();
        }

        foreach (var client in clients)
        {
            try
            {
                client.Response.Abort();
            }
            catch
            {
                // ignored
            }
        }

        try
        {
            _listener.Close();
        }
        catch
        {
            // ignored
        }

        _cts.Dispose();
    }

    private async Task AcceptLoopAsync(CancellationToken token)
    {
        while (!token.IsCancellationRequested)
        {
            HttpListenerContext context;
            try
            {
                context = await _listener.GetContextAsync().ConfigureAwait(false);
            }
            catch
            {
                break;
            }

            _ = Task.Run(() => HandleAsync(context, token), token);
        }
    }

    private async Task HandleAsync(HttpListenerContext context, CancellationToken token)
    {
        var request = context.Request;
        var response = context.Response;
        var keepOpen = false;

        try
        {
            var rawPath = request.Url?.AbsolutePath ?? "/";
            var path = Uri.UnescapeDataString(rawPath);

            if (path.StartsWith("/api/", StringComparison.OrdinalIgnoreCase))
            {
                keepOpen = await HandleApiAsync(path, request, response, token).ConfigureAwait(false);
            }
            else
            {
                await ServeStaticAsync(path, response).ConfigureAwait(false);
            }
        }
        catch (Exception ex)
        {
            if (!keepOpen)
            {
                try
                {
                    await WriteErrorAsync(response, 500, ex.Message).ConfigureAwait(false);
                }
                catch
                {
                    // ignored
                }
            }
        }
        finally
        {
            if (!keepOpen)
            {
                try
                {
                    response.Close();
                }
                catch
                {
                    // ignored
                }
            }
        }
    }

    private async Task<bool> HandleApiAsync(string path, HttpListenerRequest request, HttpListenerResponse response, CancellationToken token)
    {
        response.Headers["Cache-Control"] = "no-store";

        var segments = path.Split('/', StringSplitOptions.RemoveEmptyEntries);

        switch (segments.Length >= 2 ? segments[1].ToLowerInvariant() : string.Empty)
        {
            case "state":
                await WriteJsonAsync(response, BuildState()).ConfigureAwait(false);
                return false;

            case "ping":
                await WriteJsonAsync(response, new { ok = true, revision = _saves.Revision }).ConfigureAwait(false);
                return false;

            case "language":
                await WriteJsonAsync(response, new { language = DetectLanguage() }).ConfigureAwait(false);
                return false;

            case "save":
                return await HandleSaveAsync(segments, request, response).ConfigureAwait(false);

            case "asset":
                await HandleAssetAsync(request, response).ConfigureAwait(false);
                return false;

            case "assets":
                await HandleAssetListAsync(request, response).ConfigureAwait(false);
                return false;

            case "mods":
                await HandleModItemsAsync(response).ConfigureAwait(false);
                return false;

            case "npcgifts":
                await HandleNpcGiftsAsync(response).ConfigureAwait(false);
                return false;

            case "modportrait":
                await HandleModPortraitAsync(request, response).ConfigureAwait(false);
                return false;

            case "modasset":
                await HandleModAssetAsync(request, response).ConfigureAwait(false);
                return false;

            case "events":
                await HandleEventsAsync(response, token).ConfigureAwait(false);
                return true;

            case "open":
                await HandleOpenAsync(request, response).ConfigureAwait(false);
                return false;

            case "update":
                if (segments.Length >= 3)
                {
                    var action = segments[2].ToLowerInvariant();
                    if (action == "install")
                    {
                        await HandleUpdateInstallAsync(request, response, token).ConfigureAwait(false);
                        return false;
                    }

                    if (action == "cancel")
                    {
                        await HandleUpdateCancelAsync(request, response).ConfigureAwait(false);
                        return false;
                    }

                    if (action == "progress")
                    {
                        await WriteJsonAsync(response, UpdateService.GetProgress()).ConfigureAwait(false);
                        return false;
                    }
                }

                await HandleUpdateCheckAsync(response, token).ConfigureAwait(false);
                return false;

            case "openurl":
                await HandleOpenUrlAsync(request, response).ConfigureAwait(false);
                return false;

            case "savefolder":
                await HandleSaveFolderAsync(segments, request, response).ConfigureAwait(false);
                return false;

            default:
                await WriteErrorAsync(response, 404, "unknown api").ConfigureAwait(false);
                return false;
        }
    }

    // 界面语言跟随系统：中文系统显示中文，英文（或其他）系统显示英文
    private static string DetectLanguage() => UiText.DetectLanguage();

    private StateDto BuildState()
    {
        return new StateDto
        {
            Game = new GameDto
            {
                Root = _game?.Root,
                ContentDir = _game?.ContentDir,
                HasAssets = _game is not null,
            },
            SavesRoot = _saves.SavesRoot,
            CustomSavesRoot = _saves.IsCustomRoot,
            CurrentVersion = UpdateService.CurrentVersion,
            BackupsRoot = _saves.BackupsRoot,
            Saves = _saves.List(),
            Revision = _saves.Revision,
            ServerTimeUnixMs = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),
            WebRoot = _webRoot,
        };
    }

    private static readonly HashSet<string> SummaryFields = new(StringComparer.OrdinalIgnoreCase)
    {
        "currentSeason",
        "dayOfMonth",
        "year",
        "isRaining",
        "isSnowing",
        "isLightning",
        "isDebrisWeather",
        "weatherForTomorrow",
        "whichFarm",
        "goldenWalnutsFound",
        "farmPerfect",
        "dailyLuck",
        "countdownToWedding",
        "weddingToday",
        "gameVersion",
        "uniqueIDForThisGame",
        "lostBooksFound",
        "mine_lowestLevelReached",
        "skullCavesDifficulty",
        "highestPlayerLimit",
    };

    private async Task<bool> HandleSaveAsync(string[] segments, HttpListenerRequest request, HttpListenerResponse response)
    {
        if (segments.Length < 4)
        {
            await WriteErrorAsync(response, 400, "bad save request").ConfigureAwait(false);
            return false;
        }

        var id = segments[2];
        var kind = segments[3].ToLowerInvariant();

        if (kind == "summary")
        {
            await HandleSaveSummaryAsync(id, response).ConfigureAwait(false);
            return false;
        }

        if (kind == "chests")
        {
            await HandleSaveChestsAsync(id, response).ConfigureAwait(false);
            return false;
        }

        if (kind == "inventory")
        {
            await HandleSaveInventoryAsync(id, response).ConfigureAwait(false);
            return false;
        }

        if (kind == "farm")
        {
            await HandleSaveFarmAsync(id, response).ConfigureAwait(false);
            return false;
        }

        if (kind == "weather")
        {
            await HandleSaveWeatherAsync(id, response).ConfigureAwait(false);
            return false;
        }

        if (kind == "edit")
        {
            await HandleSaveEditAsync(id, request, response).ConfigureAwait(false);
            return false;
        }

        var entry = _saves.Find(id);

        if (entry is null)
        {
            await WriteErrorAsync(response, 404, "save not found").ConfigureAwait(false);
            return false;
        }

        var file = kind switch
        {
            "info" => entry.InfoFile,
            "main" => entry.MainFile,
            _ => null,
        };

        if (file is null || !File.Exists(file))
        {
            await WriteErrorAsync(response, 404, "save file not found").ConfigureAwait(false);
            return false;
        }

        var bytes = await File.ReadAllBytesAsync(file).ConfigureAwait(false);
        response.ContentType = "text/plain; charset=utf-8";
        response.ContentLength64 = bytes.Length;
        await response.OutputStream.WriteAsync(bytes).ConfigureAwait(false);
        return false;
    }

    private async Task HandleSaveSummaryAsync(string id, HttpListenerResponse response)
    {
        var entry = _saves.Find(id);
        if (entry?.MainFile is null || !File.Exists(entry.MainFile))
        {
            await WriteJsonAsync(response, new { available = false, fields = new Dictionary<string, string>() }).ConfigureAwait(false);
            return;
        }

        var mainFile = entry.MainFile;
        var fields = await Task.Run(() => ReadRootFields(mainFile)).ConfigureAwait(false);
        await WriteJsonAsync(response, new { available = true, fields }).ConfigureAwait(false);
    }

    private static Dictionary<string, string> ReadRootFields(string file)
    {
        var result = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);

        try
        {
            using var stream = File.OpenRead(file);
            using var reader = XmlReader.Create(stream, new XmlReaderSettings
            {
                IgnoreWhitespace = true,
                DtdProcessing = DtdProcessing.Ignore,
                XmlResolver = null,
            });

            reader.MoveToContent();
            if (reader.NodeType != XmlNodeType.Element || reader.IsEmptyElement)
            {
                return result;
            }

            reader.Read();

            while (reader.NodeType != XmlNodeType.EndElement && reader.NodeType != XmlNodeType.None)
            {
                if (reader.NodeType == XmlNodeType.Element && reader.Depth == 1)
                {
                    var name = reader.LocalName;
                    if (SummaryFields.Contains(name) && !reader.IsEmptyElement)
                    {
                        result[name] = reader.ReadElementContentAsString();
                    }
                    else
                    {
                        reader.Skip();
                    }
                }
                else
                {
                    reader.Read();
                }
            }
        }
        catch
        {
            // partially read is fine
        }

        return result;
    }

    private async Task HandleSaveChestsAsync(string id, HttpListenerResponse response)
    {
        var entry = _saves.Find(id);
        if (entry?.MainFile is null || !File.Exists(entry.MainFile))
        {
            await WriteJsonAsync(response, new { available = false, chests = Array.Empty<ChestDto>() }).ConfigureAwait(false);
            return;
        }

        var mainFile = entry.MainFile;
        try
        {
            var chests = await Task.Run(() => SaveInspector.ReadChests(mainFile)).ConfigureAwait(false);
            await WriteJsonAsync(response, new { available = true, chests }).ConfigureAwait(false);
        }
        catch (Exception ex)
        {
            await WriteErrorAsync(response, 500, UiText.T($"读取箱子数据失败：{ex.Message}", $"Failed to read chest data: {ex.Message}")).ConfigureAwait(false);
        }
    }

    private async Task HandleSaveInventoryAsync(string id, HttpListenerResponse response)
    {
        var entry = _saves.Find(id);
        if (entry?.MainFile is null || !File.Exists(entry.MainFile))
        {
            await WriteJsonAsync(response, new { available = false, maxItems = 0, slots = Array.Empty<InventoryItemDto>() }).ConfigureAwait(false);
            return;
        }

        var mainFile = entry.MainFile;
        try
        {
            var inventory = await Task.Run(() => SaveInspector.ReadInventory(mainFile)).ConfigureAwait(false);
            await WriteJsonAsync(response, new { available = true, maxItems = inventory.MaxItems, slots = inventory.Slots }).ConfigureAwait(false);
        }
        catch (Exception ex)
        {
            await WriteErrorAsync(response, 500, UiText.T($"读取物品栏失败：{ex.Message}", $"Failed to read inventory: {ex.Message}")).ConfigureAwait(false);
        }
    }

    private async Task HandleSaveWeatherAsync(string id, HttpListenerResponse response)
    {
        var entry = _saves.Find(id);
        if (entry?.MainFile is null || !File.Exists(entry.MainFile))
        {
            await WriteJsonAsync(response, new { available = false, today = string.Empty, tomorrow = string.Empty }).ConfigureAwait(false);
            return;
        }

        try
        {
            var weather = await Task.Run(() => SaveInspector.ReadWeather(entry.MainFile)).ConfigureAwait(false);
            await WriteJsonAsync(response, new { available = true, today = weather.Today, tomorrow = weather.Tomorrow }).ConfigureAwait(false);
        }
        catch (Exception ex)
        {
            await WriteErrorAsync(response, 500, UiText.T($"读取天气失败：{ex.Message}", $"Failed to read weather: {ex.Message}")).ConfigureAwait(false);
        }
    }

    private async Task HandleSaveFarmAsync(string id, HttpListenerResponse response)
    {
        var entry = _saves.Find(id);
        if (entry?.MainFile is null || !File.Exists(entry.MainFile))
        {
            await WriteJsonAsync(response, new
            {
                available = false,
                buildings = Array.Empty<FarmBuildingDto>(),
                interiorMaps = new Dictionary<string, string>(),
            }).ConfigureAwait(false);
            return;
        }

        var mainFile = entry.MainFile;
        try
        {
            var (buildings, interiorMaps) = await Task.Run(() =>
            {
                var b = SaveInspector.ReadFarmBuildings(mainFile);
                var m = SaveInspector.ReadInteriorMaps(mainFile);
                return (b, m);
            }).ConfigureAwait(false);
            await WriteJsonAsync(response, new { available = true, buildings, interiorMaps }).ConfigureAwait(false);
        }
        catch (Exception ex)
        {
            await WriteErrorAsync(response, 500, UiText.T($"读取农场建筑失败：{ex.Message}", $"Failed to read farm buildings: {ex.Message}")).ConfigureAwait(false);
        }
    }

    private async Task HandleSaveEditAsync(string id, HttpListenerRequest request, HttpListenerResponse response)
    {
        if (!string.Equals(request.HttpMethod, "POST", StringComparison.OrdinalIgnoreCase))
        {
            await WriteErrorAsync(response, 405, UiText.T("仅支持 POST", "POST only")).ConfigureAwait(false);
            return;
        }

        var entry = _saves.Find(id);
        if (entry?.MainFile is null || !File.Exists(entry.MainFile))
        {
            await WriteErrorAsync(response, 404, UiText.T("找不到存档文件", "Save file not found")).ConfigureAwait(false);
            return;
        }

        SaveEditRequest? payload;
        try
        {
            using var reader = new StreamReader(request.InputStream, Encoding.UTF8);
            var body = await reader.ReadToEndAsync().ConfigureAwait(false);
            payload = JsonSerializer.Deserialize<SaveEditRequest>(body, EditJsonOptions);
        }
        catch (Exception ex)
        {
            await WriteErrorAsync(response, 400, UiText.T($"请求格式错误：{ex.Message}", $"Invalid request format: {ex.Message}")).ConfigureAwait(false);
            return;
        }

        if (payload is null)
        {
            await WriteErrorAsync(response, 400, UiText.T("请求内容为空", "Request body is empty")).ConfigureAwait(false);
            return;
        }

        var backupsRoot = _saves.BackupsRoot
            ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "StardewValley", "Backed_Up_Saves");

        try
        {
            var backupDir = await Task.Run(() => SaveEditor.Apply(entry.MainFile, entry.InfoFile, backupsRoot, payload))
                .ConfigureAwait(false);
            _saves.NotifyChanged();
            await WriteJsonAsync(response, new { ok = true, backup = backupDir }).ConfigureAwait(false);

        }
        catch (ArgumentException ex)
        {
            await WriteErrorAsync(response, 400, ex.Message).ConfigureAwait(false);
        }
        catch (Exception ex)
        {
            await WriteErrorAsync(response, 500, ex.Message).ConfigureAwait(false);
        }
    }

    private static readonly JsonSerializerOptions EditJsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
    };

    private async Task HandleAssetAsync(HttpListenerRequest request, HttpListenerResponse response)
    {
        var rel = request.QueryString["path"];
        if (_game is null || string.IsNullOrWhiteSpace(rel))
        {
            await WriteErrorAsync(response, 404, "asset not available").ConfigureAwait(false);
            return;
        }

        if (!rel.EndsWith(".xnb", StringComparison.OrdinalIgnoreCase))
        {
            await WriteErrorAsync(response, 400, "only .xnb assets are served").ConfigureAwait(false);
            return;
        }

        var full = ResolveContentPath(rel);
        if (full is null || !File.Exists(full))
        {
            await WriteErrorAsync(response, 404, "asset not found").ConfigureAwait(false);
            return;
        }

        var bytes = await File.ReadAllBytesAsync(full).ConfigureAwait(false);
        response.ContentType = "application/octet-stream";
        response.ContentLength64 = bytes.Length;
        await response.OutputStream.WriteAsync(bytes).ConfigureAwait(false);
    }

    private async Task HandleModItemsAsync(HttpListenerResponse response)
    {
        try
        {
            var items = await Task.Run(() => ModItemIndex.GetItems(_game)).ConfigureAwait(false);
            await WriteJsonAsync(response, new { available = items.Count > 0, items }).ConfigureAwait(false);
        }
        catch (Exception ex)
        {
            await WriteErrorAsync(response, 500, UiText.T($"读取模组物品失败：{ex.Message}", $"Failed to read mod items: {ex.Message}")).ConfigureAwait(false);
        }
    }

    private async Task HandleNpcGiftsAsync(HttpListenerResponse response)
    {
        try
        {
            var gifts = await Task.Run(() => ModNpcIndex.GetGiftTastes(_game)).ConfigureAwait(false);
            await WriteJsonAsync(response, new { available = gifts.Count > 0, gifts }).ConfigureAwait(false);
        }
        catch (Exception ex)
        {
            await WriteErrorAsync(response, 500, UiText.T($"读取模组礼物偏好失败：{ex.Message}", $"Failed to read mod gift tastes: {ex.Message}")).ConfigureAwait(false);
        }
    }

    private async Task HandleModPortraitAsync(HttpListenerRequest request, HttpListenerResponse response)
    {
        var name = request.QueryString["name"];
        if (_game is null || string.IsNullOrWhiteSpace(name))
        {
            await WriteErrorAsync(response, 404, "portrait not available").ConfigureAwait(false);
            return;
        }

        var full = ModNpcIndex.FindPortrait(_game, name);
        if (full is null || !File.Exists(full))
        {
            await WriteErrorAsync(response, 404, "portrait not found").ConfigureAwait(false);
            return;
        }

        var bytes = await File.ReadAllBytesAsync(full).ConfigureAwait(false);
        response.ContentType = "image/png";
        response.ContentLength64 = bytes.Length;
        await response.OutputStream.WriteAsync(bytes).ConfigureAwait(false);
    }

    private async Task HandleModAssetAsync(HttpListenerRequest request, HttpListenerResponse response)
    {
        var path = request.QueryString["path"];
        if (_game is null || string.IsNullOrWhiteSpace(path))
        {
            await WriteErrorAsync(response, 404, "mod asset not available").ConfigureAwait(false);
            return;
        }

        var ext = Path.GetExtension(path);
        if (!ext.Equals(".png", StringComparison.OrdinalIgnoreCase) &&
            !ext.Equals(".jpg", StringComparison.OrdinalIgnoreCase) &&
            !ext.Equals(".jpeg", StringComparison.OrdinalIgnoreCase))
        {
            await WriteErrorAsync(response, 400, "only image assets are served").ConfigureAwait(false);
            return;
        }

        string full;
        try
        {
            full = Path.GetFullPath(path);
        }
        catch
        {
            await WriteErrorAsync(response, 400, "invalid path").ConfigureAwait(false);
            return;
        }

        if (!ModItemIndex.IsUnderMods(_game, full) || !File.Exists(full))
        {
            await WriteErrorAsync(response, 404, "mod asset not found").ConfigureAwait(false);
            return;
        }

        var bytes = await File.ReadAllBytesAsync(full).ConfigureAwait(false);
        await WriteStaticAsync(response, full, bytes).ConfigureAwait(false);
    }

    private async Task HandleAssetListAsync(HttpListenerRequest request, HttpListenerResponse response)
    {
        var rel = request.QueryString["dir"];
        if (_game is null || string.IsNullOrWhiteSpace(rel))
        {
            await WriteJsonAsync(response, new { files = Array.Empty<string>() }).ConfigureAwait(false);
            return;
        }

        var dir = ResolveContentPath(rel);
        if (dir is null || !Directory.Exists(dir))
        {
            await WriteJsonAsync(response, new { files = Array.Empty<string>() }).ConfigureAwait(false);
            return;
        }

        var files = Directory.GetFiles(dir, "*.xnb")
            .Select(Path.GetFileName)
            .Where(name => !string.IsNullOrEmpty(name))
            .Select(name => name!)
            .OrderBy(name => name, StringComparer.OrdinalIgnoreCase)
            .ToArray();

        await WriteJsonAsync(response, new { files }).ConfigureAwait(false);
    }

    private string? ResolveContentPath(string relative)
    {
        if (_game is null)
        {
            return null;
        }

        var normalized = relative.Replace('\\', '/').TrimStart('/');
        if (normalized.Length == 0 || normalized.Contains("..", StringComparison.Ordinal))
        {
            return null;
        }

        var root = Path.GetFullPath(_game.ContentDir);
        var full = Path.GetFullPath(Path.Combine(root, normalized.Replace('/', Path.DirectorySeparatorChar)));

        if (!full.StartsWith(root + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
        {
            return null;
        }

        return full;
    }

    private async Task HandleOpenAsync(HttpListenerRequest request, HttpListenerResponse response)
    {
        var target = request.QueryString["path"];
        var id = request.QueryString["id"];

        string? dir = null;
        if (!string.IsNullOrWhiteSpace(id))
        {
            dir = _saves.Find(id)?.Dir;
        }
        else if (!string.IsNullOrWhiteSpace(target))
        {
            var full = Path.GetFullPath(target);
            var allowed = new List<string>();
            if (_saves.SavesRoot is not null)
            {
                allowed.Add(Path.GetFullPath(_saves.SavesRoot));
            }

            if (_game is not null)
            {
                allowed.Add(Path.GetFullPath(_game.Root));
            }

            if (allowed.Any(root => full.StartsWith(root, StringComparison.OrdinalIgnoreCase)))
            {
                dir = full;
            }
        }

        if (dir is null || !Directory.Exists(dir))
        {
            await WriteErrorAsync(response, 404, "folder not found").ConfigureAwait(false);
            return;
        }

        try
        {
            Process.Start(new ProcessStartInfo("explorer.exe", $"\"{dir}\"") { UseShellExecute = true });
        }
        catch (Exception ex)
        {
            await WriteErrorAsync(response, 500, ex.Message).ConfigureAwait(false);
            return;
        }

        await WriteJsonAsync(response, new { ok = true }).ConfigureAwait(false);
    }

    private async Task HandleUpdateCheckAsync(HttpListenerResponse response, CancellationToken token)
    {
        var result = await UpdateService.CheckAsync(token).ConfigureAwait(false);
        await WriteJsonAsync(response, result).ConfigureAwait(false);
    }

    private async Task HandleUpdateInstallAsync(HttpListenerRequest request, HttpListenerResponse response, CancellationToken token)
    {
        try
        {
            var url = request.QueryString["url"];
            if (string.IsNullOrWhiteSpace(url))
            {
                await WriteErrorAsync(response, 400, UiText.T("缺少更新下载地址", "Missing update download URL")).ConfigureAwait(false);
                return;
            }

            await UpdateService.InstallAsync(url, token).ConfigureAwait(false);
            await WriteJsonAsync(response, new { ok = true }).ConfigureAwait(false);
            _ = Task.Run(async () =>
            {
                await Task.Delay(700).ConfigureAwait(false);
                try
                {
                    ExitRequested?.Invoke();
                }
                catch
                {
                    // ignore
                }
            });
        }
        catch (OperationCanceledException)
        {
            await WriteJsonAsync(response, new { ok = false, cancelled = true }).ConfigureAwait(false);
        }
        catch (Exception ex)
        {
            await WriteErrorAsync(response, 500, ex.Message).ConfigureAwait(false);
        }
    }

    private async Task HandleUpdateCancelAsync(HttpListenerRequest request, HttpListenerResponse response)
    {
        if (!string.Equals(request.HttpMethod, "POST", StringComparison.OrdinalIgnoreCase))
        {
            await WriteErrorAsync(response, 405, UiText.T("仅支持 POST", "POST only")).ConfigureAwait(false);
            return;
        }

        var cancelled = UpdateService.CancelInstall();
        await WriteJsonAsync(response, new { ok = true, cancelled }).ConfigureAwait(false);
    }

    private async Task HandleOpenUrlAsync(HttpListenerRequest request, HttpListenerResponse response)
    {
        var raw = request.QueryString["url"];
        if (string.IsNullOrWhiteSpace(raw) ||
            !Uri.TryCreate(raw, UriKind.Absolute, out var uri) ||
            uri.Scheme != Uri.UriSchemeHttps ||
            !uri.Host.Equals("github.com", StringComparison.OrdinalIgnoreCase) ||
            !uri.AbsolutePath.StartsWith($"/{UpdateService.RepoOwner}/{UpdateService.RepoName}", StringComparison.OrdinalIgnoreCase))
        {
            await WriteErrorAsync(response, 400, "invalid url").ConfigureAwait(false);
            return;
        }

        try
        {
            Process.Start(new ProcessStartInfo(uri.AbsoluteUri) { UseShellExecute = true });
        }
        catch (Exception ex)
        {
            await WriteErrorAsync(response, 500, ex.Message).ConfigureAwait(false);
            return;
        }

        await WriteJsonAsync(response, new { ok = true }).ConfigureAwait(false);
    }

    private async Task HandleSaveFolderAsync(string[] segments, HttpListenerRequest request, HttpListenerResponse response)
    {
        if (!string.Equals(request.HttpMethod, "POST", StringComparison.OrdinalIgnoreCase))
        {
            await WriteErrorAsync(response, 405, UiText.T("仅支持 POST", "POST only")).ConfigureAwait(false);
            return;
        }

        var action = segments.Length >= 3 ? segments[2].ToLowerInvariant() : string.Empty;
        if (action == "reset")
        {
            AppSettingsStore.Save(new AppSettings());
            _saves.ResetToDefault();
            await WriteJsonAsync(response, new
            {
                ok = true,
                root = _saves.SavesRoot,
                count = _saves.List().Count,
                custom = false,
            }).ConfigureAwait(false);
            return;
        }

        if (action != "choose")
        {
            await WriteErrorAsync(response, 404, "unknown action").ConfigureAwait(false);
            return;
        }

        string? selected;
        try
        {
            selected = FolderPicker.Pick(UiText.T("选择存档文件夹", "Select Saves Folder"));
        }
        catch (Exception ex)
        {
            await WriteErrorAsync(response, 500, ex.Message).ConfigureAwait(false);
            return;
        }

        if (string.IsNullOrWhiteSpace(selected))
        {
            await WriteJsonAsync(response, new { ok = false, cancelled = true }).ConfigureAwait(false);
            return;
        }

        var root = ResolveSavesRoot(selected);
        if (root is null)
        {
            await WriteErrorAsync(response, 400, UiText.T(
                "所选文件夹中没有找到存档，请选择包含存档文件夹（内含 SaveGameInfo）的目录",
                "No saves were found in the selected folder. Choose a folder that contains save folders (folders with SaveGameInfo).")).ConfigureAwait(false);
            return;
        }

        AppSettingsStore.Save(new AppSettings { SavesRoot = root });
        _saves.SetRoot(root, custom: true);
        await WriteJsonAsync(response, new
        {
            ok = true,
            root,
            count = _saves.List().Count,
            custom = true,
        }).ConfigureAwait(false);
    }

    // 把用户选择的文件夹解析为存档根目录：支持选中存档根、单个存档目录，或 StardewValley 目录
    private static string? ResolveSavesRoot(string selected)
    {
        string full;
        try
        {
            full = Path.GetFullPath(selected);
        }
        catch
        {
            return null;
        }

        if (!Directory.Exists(full))
        {
            return null;
        }

        if (IsSaveFolder(full))
        {
            var parent = Directory.GetParent(full)?.FullName;
            return parent is not null && Directory.Exists(parent) ? parent : null;
        }

        if (HasSaveFolders(full))
        {
            return full;
        }

        var nested = Path.Combine(full, "Saves");
        if (Directory.Exists(nested) && HasSaveFolders(nested))
        {
            return nested;
        }

        return null;
    }

    private static bool IsSaveFolder(string dir) => File.Exists(Path.Combine(dir, "SaveGameInfo"));

    private static bool HasSaveFolders(string dir)
    {
        try
        {
            return Directory.GetDirectories(dir).Any(IsSaveFolder);
        }
        catch
        {
            return false;
        }
    }

    private async Task HandleEventsAsync(HttpListenerResponse response, CancellationToken token)
    {
        response.ContentType = "text/event-stream";
        response.Headers["Cache-Control"] = "no-store";
        response.SendChunked = true;

        var client = new SseClient(response);
        lock (_clientsGate)
        {
            _clients.Add(client);
        }

        await SendEventAsync(client, JsonSerializer.Serialize(new { type = "hello", revision = _saves.Revision }, JsonOptions))
            .ConfigureAwait(false);

        try
        {
            while (!token.IsCancellationRequested)
            {
                await Task.Delay(TimeSpan.FromSeconds(20), token).ConfigureAwait(false);
                await SendRawAsync(client, ": keep-alive\n\n").ConfigureAwait(false);
            }
        }
        catch
        {
            // client disconnected or server stopping
        }
        finally
        {
            lock (_clientsGate)
            {
                _clients.Remove(client);
            }

            try
            {
                response.Close();
            }
            catch
            {
                // ignored
            }
        }
    }

    private void OnSavesChanged()
    {
        var payload = JsonSerializer.Serialize(new { type = "saves-changed", revision = _saves.Revision }, JsonOptions);

        List<SseClient> targets;
        lock (_clientsGate)
        {
            targets = _clients.ToList();
        }

        foreach (var client in targets)
        {
            _ = SendEventAsync(client, payload);
        }
    }

    private static async Task SendEventAsync(SseClient client, string json)
    {
        await SendRawAsync(client, $"data: {json}\n\n").ConfigureAwait(false);
    }

    private static async Task SendRawAsync(SseClient client, string text)
    {
        try
        {
            await client.Lock.WaitAsync().ConfigureAwait(false);
            var bytes = Encoding.UTF8.GetBytes(text);
            await client.Response.OutputStream.WriteAsync(bytes).ConfigureAwait(false);
            await client.Response.OutputStream.FlushAsync().ConfigureAwait(false);
        }
        catch
        {
            // client gone
        }
        finally
        {
            try
            {
                client.Lock.Release();
            }
            catch
            {
                // ignored
            }
        }
    }

    private async Task ServeStaticAsync(string path, HttpListenerResponse response)
    {
        var relative = path.TrimStart('/');
        if (relative.Length == 0)
        {
            relative = "index.html";
        }

        var assets = EmbeddedAssets.Value;
        if (assets.TryGetValue(relative, out var embedded))
        {
            await WriteStaticAsync(response, relative, embedded).ConfigureAwait(false);
            return;
        }

        if (assets.TryGetValue("index.html", out var embeddedIndex))
        {
            await WriteStaticAsync(response, "index.html", embeddedIndex).ConfigureAwait(false);
            return;
        }

        var root = Path.GetFullPath(_webRoot);
        var full = Path.GetFullPath(Path.Combine(root, relative.Replace('/', Path.DirectorySeparatorChar)));

        if (!full.StartsWith(root, StringComparison.OrdinalIgnoreCase) || !File.Exists(full))
        {
            full = Path.Combine(root, "index.html");
            if (!File.Exists(full))
            {
                await WriteErrorAsync(response, 404, "web assets missing").ConfigureAwait(false);
                return;
            }
        }

        var bytes = await File.ReadAllBytesAsync(full).ConfigureAwait(false);
        await WriteStaticAsync(response, full, bytes).ConfigureAwait(false);
    }

    private static async Task WriteStaticAsync(HttpListenerResponse response, string pathOrName, byte[] bytes)
    {
        response.ContentType = ContentTypes.TryGetValue(Path.GetExtension(pathOrName), out var contentType)
            ? contentType
            : "application/octet-stream";
        response.ContentLength64 = bytes.Length;
        await response.OutputStream.WriteAsync(bytes).ConfigureAwait(false);
    }

    private static readonly Lazy<Dictionary<string, byte[]>> EmbeddedAssets = new(LoadEmbeddedAssets);

    private static Dictionary<string, byte[]> LoadEmbeddedAssets()
    {
        var result = new Dictionary<string, byte[]>(StringComparer.OrdinalIgnoreCase);
        var assembly = typeof(HttpServer).Assembly;

        foreach (var name in assembly.GetManifestResourceNames())
        {
            var normalized = name.Replace('\\', '/');
            var marker = normalized.IndexOf("web/", StringComparison.OrdinalIgnoreCase);
            if (marker < 0)
            {
                continue;
            }

            var relative = normalized[(marker + 4)..];
            using var stream = assembly.GetManifestResourceStream(name);
            if (stream is null)
            {
                continue;
            }

            using var buffer = new MemoryStream();
            stream.CopyTo(buffer);
            result[relative] = buffer.ToArray();
        }

        return result;
    }

    private static async Task WriteJsonAsync(HttpListenerResponse response, object payload)
    {
        var json = JsonSerializer.Serialize(payload, JsonOptions);
        var bytes = Encoding.UTF8.GetBytes(json);
        response.ContentType = "application/json; charset=utf-8";
        response.ContentLength64 = bytes.Length;
        await response.OutputStream.WriteAsync(bytes).ConfigureAwait(false);
    }

    private static async Task WriteErrorAsync(HttpListenerResponse response, int status, string message)
    {
        response.StatusCode = status;
        var bytes = Encoding.UTF8.GetBytes(JsonSerializer.Serialize(new { error = message }, JsonOptions));
        response.ContentType = "application/json; charset=utf-8";
        response.ContentLength64 = bytes.Length;
        await response.OutputStream.WriteAsync(bytes).ConfigureAwait(false);
    }

    private static void TryWriteUrlFile(string baseUrl)
    {
        try
        {
            var path = Path.Combine(Path.GetTempPath(), "sdv-dashboard.url");
            File.WriteAllText(path, baseUrl);
        }
        catch
        {
            // 调试辅助，失败无影响
        }
    }

    private static string ResolveWebRoot()
    {
        var env = Environment.GetEnvironmentVariable("SDV_DASHBOARD_WEB");
        if (!string.IsNullOrWhiteSpace(env) && Directory.Exists(env))
        {
            return Path.GetFullPath(env);
        }

        var published = Path.Combine(AppContext.BaseDirectory, "web");
        if (File.Exists(Path.Combine(published, "index.html")))
        {
            return Path.GetFullPath(published);
        }

        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null)
        {
            var candidate = Path.Combine(dir.FullName, "web", "dist");
            if (File.Exists(Path.Combine(candidate, "index.html")))
            {
                return Path.GetFullPath(candidate);
            }

            dir = dir.Parent;
        }

        return Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", "..", "web", "dist"));
    }

    private sealed class SseClient
    {
        public SseClient(HttpListenerResponse response)
        {
            Response = response;
        }

        public HttpListenerResponse Response { get; }

        public SemaphoreSlim Lock { get; } = new(1, 1);
    }
}
