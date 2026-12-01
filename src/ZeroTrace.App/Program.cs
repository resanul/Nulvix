using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Security;
using ZeroTrace.Core.Security;

namespace ZeroTrace.App;

internal static class Program
{
    [DllImport("user32.dll")]
    private static extern bool SetForegroundWindow(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

    private const int SW_RESTORE = 9;

    [STAThread]
    private static void Main(string[] args)
    {
        var isSmokeTest = args.Any(a => a.Equals("--smoke-test", StringComparison.OrdinalIgnoreCase));

        Mutex? mutex = null;
        if (!isSmokeTest)
        {
            mutex = new Mutex(initiallyOwned: true, @"Local\ZeroTrace.Uninstaller.SingleInstance", out var createdNew);
            if (!createdNew)
            {
                BringExistingInstanceToFront();
                mutex.Dispose();
                return;
            }
        }

        try
        {
            ApplicationConfiguration.Initialize();

            try
            {
                IntegrityGuard.EnforceApplicationIntegrity(typeof(Program).Assembly);
            }
            catch (SecurityException secEx)
            {
                MainForm.Log($"SECURITY BLOCK: {secEx.Message}");
                MessageBox.Show(
                    secEx.Message,
                    "ZeroTrace Integrity Protection",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Stop);
                return;
            }

            Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException);
            Application.ThreadException += (_, exArgs) =>
            {
                MainForm.Log($"ThreadException: {exArgs.Exception}");
                MessageBox.Show(
                    $"Unexpected UI error:\n\n{exArgs.Exception.Message}",
                    "ZeroTrace Uninstaller",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error);
            };
            Application.Run(new MainForm(isSmokeTest));
        }
        finally
        {
            mutex?.Dispose();
        }
    }

    private static bool BringExistingInstanceToFront()
    {
        var current = Process.GetCurrentProcess();
        foreach (var proc in Process.GetProcessesByName(current.ProcessName))
        {
            if (proc.Id == current.Id) continue;
            var hwnd = proc.MainWindowHandle;
            if (hwnd != IntPtr.Zero)
            {
                ShowWindow(hwnd, SW_RESTORE);
                SetForegroundWindow(hwnd);
                return true;
            }
        }
        return false;
    }
}
