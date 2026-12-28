using System.Globalization;

namespace StardewDashboard.Services;

// 界面语言跟随系统：中文系统显示中文，英文（或其他）系统显示英文
public static class UiText
{
    public static string DetectLanguage()
    {
        var overrideLang = Environment.GetEnvironmentVariable("SDV_DASHBOARD_LANG");
        if (!string.IsNullOrWhiteSpace(overrideLang))
        {
            return overrideLang.StartsWith("en", StringComparison.OrdinalIgnoreCase) ? "en" : "zh";
        }

        var ui = CultureInfo.InstalledUICulture;
        return ui.TwoLetterISOLanguageName.Equals("zh", StringComparison.OrdinalIgnoreCase) ? "zh" : "en";
    }

    public static bool IsEnglish => DetectLanguage() == "en";

    public static string T(string zh, string en) => IsEnglish ? en : zh;

    public static string AppTitle => T("星露谷存档仪表盘-byGYT0106", "Stardew Valley Save Dashboard by GYT0106");

    public static string AppName => T("星露谷存档仪表盘", "Stardew Valley Save Dashboard");
}
