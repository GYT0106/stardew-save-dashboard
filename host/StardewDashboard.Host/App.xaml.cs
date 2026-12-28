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
                UiText.T(
                    "无法启动本地服务（端口被占用或无权限）。",
                    "Unable to start the local server (port in use or permission denied)."),
                UiText.AppName,
                MessageBoxButton.OK,
                MessageBoxImage.Error);
            Shutdown(1);
            return;
        }

        _server.ExitRequested = () => Dispatcher.BeginInvoke(new Action(() => Shutdown(0)));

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
