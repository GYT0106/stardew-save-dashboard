using System.IO;
using System.Threading;
using StardewDashboard.Models;

namespace StardewDashboard.Services;

public sealed class SaveStore : IDisposable
{
    private readonly object _gate = new();
    private readonly string _defaultRoot;
    private FileSystemWatcher? _watcher;
    private Timer? _debounce;
    private long _revision;

    public SaveStore()
    {
        var appData = Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData);
        _defaultRoot = Path.Combine(appData, "StardewValley", "Saves");
        var backupsRoot = Path.Combine(appData, "StardewValley", "Backed_Up_Saves");

        if (Directory.Exists(backupsRoot))
        {
            BackupsRoot = backupsRoot;
        }

        // 优先使用用户手动指定的存档根目录，否则使用默认存档目录
        var custom = AppSettingsStore.Load().SavesRoot;
        if (!string.IsNullOrWhiteSpace(custom) && Directory.Exists(custom))
        {
            ApplyRoot(custom, custom: true);
        }
        else if (Directory.Exists(_defaultRoot))
        {
            ApplyRoot(_defaultRoot, custom: false);
        }
    }

    public string? SavesRoot { get; private set; }

    public string? BackupsRoot { get; }

    public bool IsCustomRoot { get; private set; }

    public long Revision => Interlocked.Read(ref _revision);

    public event Action? Changed;

    // 切换存档根目录（自定义或恢复默认），重新建立文件监听并通知前端刷新
    public void SetRoot(string? root, bool custom)
    {
        lock (_gate)
        {
            ApplyRoot(root, custom);
        }

        NotifyChanged();
    }

    public void ResetToDefault()
    {
        SetRoot(Directory.Exists(_defaultRoot) ? _defaultRoot : null, false);
    }

    private void ApplyRoot(string? root, bool custom)
    {
        _watcher?.Dispose();
        _watcher = null;

        if (string.IsNullOrWhiteSpace(root) || !Directory.Exists(root))
        {
            SavesRoot = null;
            IsCustomRoot = false;
            return;
        }

        SavesRoot = Path.GetFullPath(root);
        IsCustomRoot = custom;

        try
        {
            _watcher = new FileSystemWatcher(SavesRoot)
            {
                IncludeSubdirectories = true,
                NotifyFilter = NotifyFilters.LastWrite | NotifyFilters.FileName | NotifyFilters.DirectoryName | NotifyFilters.Size,
            };

            _watcher.Changed += OnFsEvent;
            _watcher.Created += OnFsEvent;
            _watcher.Deleted += OnFsEvent;
            _watcher.Renamed += OnFsEvent;
            _watcher.EnableRaisingEvents = true;
        }
        catch
        {
            _watcher = null;
        }
    }

    public List<SaveDto> List()
    {
        var result = new List<SaveDto>();
        if (SavesRoot is null)
        {
            return result;
        }

        string[] dirs;
        try
        {
            dirs = Directory.GetDirectories(SavesRoot);
        }
        catch
        {
            return result;
        }

        foreach (var dir in dirs)
        {
            var entry = Describe(dir);
            if (entry is not null)
            {
                result.Add(entry);
            }
        }

        result.Sort((a, b) => b.LastWriteUnixMs.CompareTo(a.LastWriteUnixMs));
        return result;
    }

    public SaveDto? Find(string id)
    {
        if (SavesRoot is null || string.IsNullOrWhiteSpace(id))
        {
            return null;
        }

        var dir = Path.Combine(SavesRoot, id);
        if (!Directory.Exists(dir))
        {
            return null;
        }

        return Describe(dir);
    }

    private SaveDto? Describe(string dir)
    {
        try
        {
            var infoFile = Path.Combine(dir, "SaveGameInfo");
            if (!File.Exists(infoFile))
            {
                return null;
            }

            var folderName = Path.GetFileName(dir);
            var mainFile = Path.Combine(dir, folderName);
            if (!File.Exists(mainFile))
            {
                mainFile = null;
            }

            var lastWrite = File.GetLastWriteTimeUtc(infoFile);
            long size = 0;

            foreach (var file in Directory.GetFiles(dir))
            {
                var info = new FileInfo(file);
                if (info.LastWriteTimeUtc > lastWrite)
                {
                    lastWrite = info.LastWriteTimeUtc;
                }

                size += info.Length;
            }

            var backupCount = 0;
            if (BackupsRoot is not null)
            {
                var backupDir = Path.Combine(BackupsRoot, folderName);
                if (Directory.Exists(backupDir))
                {
                    backupCount = Directory.GetDirectories(backupDir).Length;
                }
            }

            return new SaveDto
            {
                Id = folderName,
                FolderName = folderName,
                Dir = dir,
                InfoFile = infoFile,
                MainFile = mainFile,
                LastWriteUnixMs = new DateTimeOffset(lastWrite).ToUnixTimeMilliseconds(),
                SizeBytes = size,
                HasBackup = backupCount > 0,
                BackupCount = backupCount,
            };
        }
        catch
        {
            return null;
        }
    }

    private void OnFsEvent(object sender, FileSystemEventArgs e)
    {
        lock (_gate)
        {
            _debounce ??= new Timer(_ => NotifyChanged(), null, Timeout.Infinite, Timeout.Infinite);
            _debounce.Change(450, Timeout.Infinite);
        }
    }

    public void NotifyChanged()
    {
        Interlocked.Increment(ref _revision);
        Changed?.Invoke();
    }

    public void Dispose()
    {
        _watcher?.Dispose();
        _debounce?.Dispose();
    }
}
