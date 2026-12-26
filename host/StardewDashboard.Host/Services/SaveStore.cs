using System.IO;
using System.Threading;
using StardewDashboard.Models;

namespace StardewDashboard.Services;

public sealed class SaveStore : IDisposable
{
    private readonly FileSystemWatcher? _watcher;
    private readonly object _gate = new();
    private Timer? _debounce;
    private long _revision;

    public SaveStore()
    {
        var appData = Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData);
        var savesRoot = Path.Combine(appData, "StardewValley", "Saves");
        var backupsRoot = Path.Combine(appData, "StardewValley", "Backed_Up_Saves");

        if (Directory.Exists(savesRoot))
        {
            SavesRoot = savesRoot;
        }

        if (Directory.Exists(backupsRoot))
        {
            BackupsRoot = backupsRoot;
        }

        if (SavesRoot is null)
        {
            return;
        }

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

    public string? SavesRoot { get; }

    public string? BackupsRoot { get; }

    public long Revision => Interlocked.Read(ref _revision);

    public event Action? Changed;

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
