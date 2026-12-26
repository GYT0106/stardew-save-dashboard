using System.Windows;
using StardewDashboard.Services;

namespace StardewDashboard;

public partial class MainWindow : Window
{
    private readonly HttpServer _server;

    public MainWindow(HttpServer server)
    {
        _server = server;
        InitializeComponent();
        Loaded += OnLoaded;
        Closed += (_, _) => _server.Dispose();
    }

    private async void OnLoaded(object sender, RoutedEventArgs e)
    {
        try
        {
            await Web.EnsureCoreWebView2Async();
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
                $"WebView2 初始化失败：{ex.Message}",
                "星露谷存档仪表盘",
                MessageBoxButton.OK,
                MessageBoxImage.Error);
        }
    }
}
