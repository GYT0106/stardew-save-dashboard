using System.IO;
using System.Windows;
using StardewDashboard.Services;

namespace StardewDashboard;

public partial class App : Application
{
    private HttpServer? _server;

    protected override void OnStartup(StartupEventArgs e)
    {
        base.OnStartup(e);

        _server = HttpServer.TryStart();
        if (_server is null)
        {
            MessageBox.Show(
                "无法启动本地服务（端口被占用或无权限）。",
                "星露谷存档仪表盘",
                MessageBoxButton.OK,
                MessageBoxImage.Error);
            Shutdown(1);
            return;
        }

        var args = Environment.GetCommandLineArgs();
        if (args.Any(arg => arg.Equals("--server-only", StringComparison.OrdinalIgnoreCase)))
        {
            ShutdownMode = ShutdownMode.OnExplicitShutdown;
            return;
        }

        var window = new MainWindow(_server);
        MainWindow = window;
        window.Show();
    }

    protected override void OnExit(ExitEventArgs e)
    {
        _server?.Dispose();
        base.OnExit(e);
    }
}
