using System.IO;
using System.Text;
using System.Xml;
using System.Xml.Linq;

namespace StardewDashboard.Services;

public sealed class ColorPatch
{
    public int R { get; set; }
    public int G { get; set; }
    public int B { get; set; }
}

public sealed class SaveEditRequest
{
    public long? Money { get; set; }
    public string? FavoriteThing { get; set; }
    public string? Gender { get; set; }
    public int? Hair { get; set; }
    public int? Skin { get; set; }
    public int? Shoes { get; set; }
    public int? Accessory { get; set; }
    public int? FacialHair { get; set; }
    public ColorPatch? HairColor { get; set; }
    public ColorPatch? PantsColor { get; set; }
    public ColorPatch? EyeColor { get; set; }
}

public static class SaveEditor
{
    public static string Apply(string mainFile, string infoFile, string backupsRoot, SaveEditRequest request)
    {
        Validate(request);

        var backupDir = CreateBackup(mainFile, infoFile, backupsRoot);

        EditFile(mainFile, request);
        if (!string.IsNullOrWhiteSpace(infoFile) && File.Exists(infoFile))
        {
            EditFile(infoFile, request);
        }

        return backupDir;
    }

    private static void Validate(SaveEditRequest request)
    {
        if (request.Money is < 0 or > 999_999_999)
        {
            throw new ArgumentException(UiText.T(
                "金币数必须在 0 到 999,999,999 之间",
                "Gold must be between 0 and 999,999,999"));
        }

        if (request.FavoriteThing is not null && request.FavoriteThing.Length > 60)
        {
            throw new ArgumentException(UiText.T(
                "「最爱」不能超过 60 个字符",
                "\"Favorite Thing\" cannot exceed 60 characters"));
        }

        if (request.Gender is not null && request.Gender != "Male" && request.Gender != "Female")
        {
            throw new ArgumentException(UiText.T("性别只能是 Male 或 Female", "Gender must be Male or Female"));
        }

        CheckRange(request.Hair, 0, 200, UiText.T("发型编号", "Hairstyle ID"));
        CheckRange(request.Skin, 0, 23, UiText.T("肤色编号", "Skin Tone ID"));
        CheckRange(request.Shoes, 0, 20, UiText.T("鞋子编号", "Shoe Color ID"));
        CheckRange(request.Accessory, -1, 40, UiText.T("配饰编号", "Accessory ID"));
        CheckRange(request.FacialHair, -1, 20, UiText.T("胡须编号", "Facial Hair ID"));

        CheckColor(request.HairColor, UiText.T("发色", "Hair Color"));
        CheckColor(request.PantsColor, UiText.T("裤色", "Pants Color"));
        CheckColor(request.EyeColor, UiText.T("瞳色", "Eye Color"));
    }

    private static void CheckRange(int? value, int min, int max, string label)
    {
        if (value is not null && (value < min || value > max))
        {
            throw new ArgumentException(UiText.T(
                $"{label}必须在 {min} 到 {max} 之间",
                $"{label} must be between {min} and {max}"));
        }
    }

    private static void CheckColor(ColorPatch? color, string label)
    {
        if (color is null)
        {
            return;
        }
        if (color.R is < 0 or > 255 || color.G is < 0 or > 255 || color.B is < 0 or > 255)
        {
            throw new ArgumentException(UiText.T(
                $"{label}的 RGB 值必须在 0 到 255 之间",
                $"RGB values of {label} must be between 0 and 255"));
        }
    }

    private static string CreateBackup(string mainFile, string infoFile, string backupsRoot)
    {
        var folderName = Path.GetFileName(Path.GetDirectoryName(mainFile)) ?? "save";
        var dir = Path.Combine(backupsRoot, folderName, $"dashboard-{DateTime.Now:yyyyMMdd-HHmmss}");
        Directory.CreateDirectory(dir);

        if (File.Exists(mainFile))
        {
            File.Copy(mainFile, Path.Combine(dir, Path.GetFileName(mainFile)), true);
        }
        if (!string.IsNullOrWhiteSpace(infoFile) && File.Exists(infoFile))
        {
            File.Copy(infoFile, Path.Combine(dir, Path.GetFileName(infoFile)), true);
        }

        return dir;
    }

    private static void EditFile(string path, SaveEditRequest request)
    {
        XDocument doc;
        try
        {
            doc = XDocument.Load(path, LoadOptions.None);
        }
        catch (Exception ex)
        {
            throw new InvalidOperationException(UiText.T($"读取存档失败：{ex.Message}", $"Failed to read save: {ex.Message}"), ex);
        }

        var root = doc.Root ?? throw new InvalidOperationException(UiText.T("存档格式无效", "Invalid save format"));
        var player = root.Name.LocalName == "SaveGame" ? root.Element("player") : root;
        if (player is null)
        {
            throw new InvalidOperationException(UiText.T("存档中找不到玩家数据", "Player data not found in save"));
        }

        if (request.Money is not null)
        {
            SetValue(player, "money", request.Money.Value.ToString());
        }

        if (request.FavoriteThing is not null)
        {
            SetValue(player, "favoriteThing", request.FavoriteThing.Trim());
        }

        if (request.Gender is not null)
        {
            SetValue(player, "Gender", request.Gender);
        }

        if (request.Hair is not null)
        {
            SetValue(player, "hair", request.Hair.Value.ToString());
        }

        if (request.Skin is not null)
        {
            SetValue(player, "skin", request.Skin.Value.ToString());
        }

        if (request.Shoes is not null)
        {
            SetValue(player, "shoes", request.Shoes.Value.ToString());
        }

        if (request.Accessory is not null)
        {
            SetValue(player, "accessory", request.Accessory.Value.ToString());
        }

        if (request.FacialHair is not null)
        {
            SetValue(player, "facialHair", request.FacialHair.Value.ToString());
        }

        if (request.HairColor is not null)
        {
            SetColor(player, "hairstyleColor", request.HairColor);
        }

        if (request.PantsColor is not null)
        {
            SetColor(player, "pantsColor", request.PantsColor);
        }

        if (request.EyeColor is not null)
        {
            SetColor(player, "newEyeColor", request.EyeColor);
        }

        doc.Declaration = new XDeclaration("1.0", "utf-8", null);

        var tempFile = path + ".dashboard-tmp";
        var settings = new XmlWriterSettings
        {
            Encoding = new UTF8Encoding(false),
            Indent = false,
            OmitXmlDeclaration = false,
            NewLineHandling = NewLineHandling.None,
        };

        try
        {
            using (var stream = File.Create(tempFile))
            using (var writer = XmlWriter.Create(stream, settings))
            {
                doc.Save(writer);
            }

            File.Move(tempFile, path, true);
        }
        catch (Exception ex)
        {
            try
            {
                if (File.Exists(tempFile))
                {
                    File.Delete(tempFile);
                }
            }
            catch
            {
                // 忽略清理失败
            }

            throw new InvalidOperationException(UiText.T($"写入存档失败，请确认游戏已完全退出：{ex.Message}", $"Failed to write save; make sure the game is fully closed: {ex.Message}"), ex);
        }
    }

    private static void SetValue(XElement parent, string name, string value)
    {
        var element = parent.Element(name);
        if (element is null)
        {
            parent.Add(new XElement(name, value));
            return;
        }
        element.Value = value;
    }

    private static void SetColor(XElement parent, string name, ColorPatch color)
    {
        var element = parent.Element(name);
        if (element is null)
        {
            element = new XElement(name);
            parent.Add(element);
        }

        SetValue(element, "B", color.B.ToString());
        SetValue(element, "G", color.G.ToString());
        SetValue(element, "R", color.R.ToString());
        SetValue(element, "A", "255");
        var packed = ((uint)color.R) | ((uint)color.G << 8) | ((uint)color.B << 16) | (255u << 24);
        SetValue(element, "PackedValue", packed.ToString());
    }
}
