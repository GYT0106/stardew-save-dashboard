using System.IO;
using System.Windows;
using Microsoft.Web.WebView2.Core;
using StardewDashboard.Services;

namespace StardewDashboard;

public partial class MainWindow : Window
{
    private readonly HttpServer _server;

    public MainWindow(HttpServer server)
    {
        _server = server;
        InitializeComponent();
        Title = UiText.AppTitle;
        LoadingText.Text = UiText.T("正在加载仪表盘…", "Loading dashboard…");
        Loaded += OnLoaded;
        Closed += (_, _) => _server.Dispose();
    }

    private async void OnLoaded(object sender, RoutedEventArgs e)
    {
        try
        {
            // 用户数据放到 LocalAppData，避免 exe 所在目录不可写时 WebView2 初始化失败
            var userDataFolder = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "StardewDashboard",
                "WebView2");
            var environment = await CoreWebView2Environment.CreateAsync(null, userDataFolder);
            await Web.EnsureCoreWebView2Async(environment);
            Web.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
            Web.CoreWebView2.Settings.AreDevToolsEnabled = true;
            Web.CoreWebView2.Settings.IsStatusBarEnabled = false;
            Web.CoreWebView2.NavigationCompleted += (_, args) =>
            {
                if (args.IsSuccess)
                {
                    LoadingOverlay.Visibility = Visibility.Collapsed;
                }
            };
            Web.CoreWebView2.Navigate(_server.BaseUrl);
        }
        catch (Exception ex)
        {
            MessageBox.Show(
                UiText.T($"WebView2 初始化失败：{ex.Message}", $"Failed to initialize WebView2: {ex.Message}"),
                UiText.AppName,
                MessageBoxButton.OK,
                MessageBoxImage.Error);
        }
    }
}
