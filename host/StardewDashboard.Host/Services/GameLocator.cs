using System.IO;
using System.Text.RegularExpressions;
using Microsoft.Win32;

namespace StardewDashboard.Services;

public sealed record GameInstall(string Root, string ContentDir);

public static class GameLocator
{
    public static GameInstall? Find()
    {
        foreach (var candidate in EnumerateCandidates())
        {
            var install = TryValidate(candidate);
            if (install is not null)
            {
                return install;
            }
        }

        return null;
    }

    private static IEnumerable<string> EnumerateCandidates()
    {
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        foreach (var library in EnumerateSteamLibraries())
        {
            var path = Path.Combine(library, "steamapps", "common", "Stardew Valley");
            if (seen.Add(path))
            {
                yield return path;
            }
        }

        foreach (var path in new[]
                 {
                     @"C:\Program Files (x86)\Steam\steamapps\common\Stardew Valley",
                     @"C:\Program Files\Steam\steamapps\common\Stardew Valley",
                     @"D:\Program Files (x86)\Steam\steamapps\common\Stardew Valley",
                     @"D:\Steam\steamapps\common\Stardew Valley",
                     @"E:\Steam\steamapps\common\Stardew Valley",
                 })
        {
            if (seen.Add(path))
            {
                yield return path;
            }
        }
    }

    private static IEnumerable<string> EnumerateSteamLibraries()
    {
        var steamRoots = new List<string>();

        try
        {
            using var key = Registry.CurrentUser.OpenSubKey(@"Software\Valve\Steam");
            if (key?.GetValue("SteamPath") is string steamPath && !string.IsNullOrWhiteSpace(steamPath))
            {
                steamRoots.Add(steamPath);
            }
        }
        catch
        {
            // registry unavailable, fall back to fixed paths
        }

        foreach (var root in steamRoots)
        {
            yield return root;

            var vdf = Path.Combine(root, "steamapps", "libraryfolders.vdf");
            if (!File.Exists(vdf))
            {
                continue;
            }

            string text;
            try
            {
                text = File.ReadAllText(vdf);
            }
            catch
            {
                continue;
            }

            foreach (Match match in Regex.Matches(text, "\"path\"\\s*\"([^\"]+)\""))
            {
                var value = match.Groups[1].Value.Replace("\\\\", "\\");
                if (!string.IsNullOrWhiteSpace(value))
                {
                    yield return value;
                }
            }
        }
    }

    private static GameInstall? TryValidate(string dir)
    {
        try
        {
            if (!Directory.Exists(dir))
            {
                return null;
            }

            var content = Path.Combine(dir, "Content");
            if (!Directory.Exists(content))
            {
                return null;
            }

            return new GameInstall(dir, content);
        }
        catch
        {
            return null;
        }
    }
}
