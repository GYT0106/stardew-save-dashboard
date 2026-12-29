using System.Windows;
using Microsoft.Win32;

namespace StardewDashboard.Services;

// 在 UI 线程弹出系统文件夹选择对话框
public static class FolderPicker
{
    public static string? Pick(string title)
    {
        var app = Application.Current;
        if (app is null)
        {
            return null;
        }

        string? selected = null;
        app.Dispatcher.Invoke(() =>
        {
            var dialog = new OpenFolderDialog { Title = title, Multiselect = false };
            var owner = app.MainWindow;
            var confirmed = owner is not null && owner.IsVisible ? dialog.ShowDialog(owner) : dialog.ShowDialog();
            if (confirmed == true)
            {
                selected = dialog.FolderName;
            }
        });
        return selected;
    }
}
