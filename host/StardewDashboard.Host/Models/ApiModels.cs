namespace StardewDashboard.Models;

public sealed class GameDto
{
    public string? Root { get; set; }
    public string? ContentDir { get; set; }
    public bool HasAssets { get; set; }
}

public sealed class SaveDto
{
    public string Id { get; set; } = string.Empty;
    public string FolderName { get; set; } = string.Empty;
    public string Dir { get; set; } = string.Empty;
    public string InfoFile { get; set; } = string.Empty;
    public string? MainFile { get; set; }
    public long LastWriteUnixMs { get; set; }
    public long SizeBytes { get; set; }
    public bool HasBackup { get; set; }
    public int BackupCount { get; set; }
}

public sealed class StateDto
{
    public GameDto Game { get; set; } = new();
    public string? SavesRoot { get; set; }
    public bool CustomSavesRoot { get; set; }
    public string CurrentVersion { get; set; } = string.Empty;
    public string? BackupsRoot { get; set; }
    public List<SaveDto> Saves { get; set; } = new();
    public long Revision { get; set; }
    public long ServerTimeUnixMs { get; set; }
    public string WebRoot { get; set; } = string.Empty;
}
