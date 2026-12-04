using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using Nulvix.Core.Models;
using Nulvix.Core.Safety;
using Nulvix.Core.SystemHygiene;

namespace Nulvix.App;

/// <summary>
/// Frameless floating Hunter Mode crosshair widget. Dragging the target over any desktop window
/// identifies its process, executable path, publisher, and matching installed application.
/// </summary>
public sealed class HunterOverlayForm : Form
{
    private readonly IReadOnlyList<InstalledApp> _installedApps;
    private readonly Label _statusLabel;
    private readonly Panel _crosshairBadge;
    private bool _dragging;

    public HunterTargetInfo? CapturedTarget { get; private set; }

    public HunterOverlayForm(IReadOnlyList<InstalledApp> installedApps)
    {
        _installedApps = installedApps;

        FormBorderStyle = FormBorderStyle.None;
        StartPosition = FormStartPosition.Manual;
        TopMost = true;
        ShowInTaskbar = false;
        Size = new Size(310, 86);
        BackColor = Color.FromArgb(15, 23, 42);
        ForeColor = Color.FromArgb(241, 245, 249);
        KeyPreview = true;

        var screen = Screen.PrimaryScreen?.WorkingArea ?? new Rectangle(0, 0, 1280, 720);
        Location = new Point(screen.Right - Width - 28, screen.Top + 28);

        var border = new Panel
        {
            Dock = DockStyle.Fill,
            Padding = new Padding(12),
            BackColor = Color.FromArgb(15, 23, 42)
        };
        border.Paint += (_, e) =>
        {
            using var pen = new Pen(Color.FromArgb(56, 189, 248), 2);
            e.Graphics.DrawRectangle(pen, 1, 1, border.Width - 2, border.Height - 2);
        };

        _crosshairBadge = new Panel
        {
            Size = new Size(46, 46),
            Location = new Point(14, 20),
            BackColor = Color.FromArgb(14, 116, 144),
            Cursor = Cursors.Cross
        };
        _crosshairBadge.Paint += (_, e) =>
        {
            e.Graphics.SmoothingMode = System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
            using var pen = new Pen(Color.White, 2);
            e.Graphics.DrawEllipse(pen, 10, 10, 26, 26);
            e.Graphics.DrawLine(pen, 23, 5, 23, 41);
            e.Graphics.DrawLine(pen, 5, 23, 41, 23);
        };
        _crosshairBadge.MouseDown += OnCrosshairMouseDown;
        _crosshairBadge.MouseMove += OnCrosshairMouseMove;
        _crosshairBadge.MouseUp += OnCrosshairMouseUp;

        var titleLabel = new Label
        {
            Text = "Nulvix Hunter Mode",
            Font = new Font("Segoe UI", 9.5f, FontStyle.Bold),
            ForeColor = Color.FromArgb(56, 189, 248),
            Location = new Point(72, 16),
            AutoSize = true
        };

        _statusLabel = new Label
        {
            Text = "Drag crosshair onto any window\nPress Esc to cancel",
            Font = new Font("Segoe UI", 8.2f),
            ForeColor = Color.FromArgb(203, 213, 225),
            Location = new Point(72, 36),
            Size = new Size(210, 36)
        };

        var closeBtn = new Button
        {
            Text = "×",
            FlatStyle = FlatStyle.Flat,
            ForeColor = Color.FromArgb(148, 163, 184),
            BackColor = Color.Transparent,
            Font = new Font("Segoe UI", 11f, FontStyle.Bold),
            Size = new Size(26, 26),
            Location = new Point(Width - 34, 8),
            Cursor = Cursors.Hand
        };
        closeBtn.FlatAppearance.BorderSize = 0;
        closeBtn.Click += (_, _) =>
        {
            DialogResult = DialogResult.Cancel;
            Close();
        };

        border.Controls.Add(_crosshairBadge);
        border.Controls.Add(titleLabel);
        border.Controls.Add(_statusLabel);
        border.Controls.Add(closeBtn);
        Controls.Add(border);

        KeyDown += (_, e) =>
        {
            if (e.KeyCode == Keys.Escape)
            {
                DialogResult = DialogResult.Cancel;
                Close();
            }
        };
    }

    private void OnCrosshairMouseDown(object? sender, MouseEventArgs e)
    {
        if (e.Button != MouseButtons.Left) return;
        _dragging = true;
        _crosshairBadge.Capture = true;
        Cursor = Cursors.Cross;
        _statusLabel.Text = "Release over target window...";
    }

    private void OnCrosshairMouseMove(object? sender, MouseEventArgs e)
    {
        if (!_dragging) return;
        var pt = Cursor.Position;
        var hwnd = ResolveRootWindowAt(pt);
        if (hwnd == IntPtr.Zero || hwnd == Handle)
        {
            _statusLabel.Text = "Move over any target window...";
            return;
        }

        GetWindowThreadProcessId(hwnd, out var pid);
        var title = ReadWindowTitle(hwnd);
        var procName = TryGetProcessName((int)pid) ?? $"PID {pid}";
        _statusLabel.Text = string.IsNullOrWhiteSpace(title)
            ? $"Target: {procName} (PID {pid})"
            : $"Target: {procName}\n{Truncate(title, 34)}";
    }

    private void OnCrosshairMouseUp(object? sender, MouseEventArgs e)
    {
        if (!_dragging) return;
        _dragging = false;
        _crosshairBadge.Capture = false;
        Cursor = Cursors.Default;

        var pt = Cursor.Position;
        var hwnd = ResolveRootWindowAt(pt);
        if (hwnd == IntPtr.Zero || hwnd == Handle)
        {
            _statusLabel.Text = "No window selected. Drag again.";
            return;
        }

        CapturedTarget = InspectWindow(hwnd);
        if (CapturedTarget is not null)
        {
            DialogResult = DialogResult.OK;
            Close();
        }
        else
        {
            _statusLabel.Text = "Could not inspect target process.";
        }
    }

    private HunterTargetInfo? InspectWindow(IntPtr hwnd)
    {
        GetWindowThreadProcessId(hwnd, out var pid);
        if (pid == 0 || pid == (uint)Environment.ProcessId) return null;

        var windowTitle = ReadWindowTitle(hwnd);
        string processName = $"PID-{pid}";
        string? exePath = null;
        string? publisher = null;
        string? fileDesc = null;

        try
        {
            using var proc = Process.GetProcessById((int)pid);
            processName = proc.ProcessName;
            try { exePath = proc.MainModule?.FileName; } catch { }
        }
        catch
        {
            return null;
        }

        if (string.IsNullOrWhiteSpace(exePath))
        {
            exePath = TryQueryFullProcessImageName((int)pid);
        }

        if (!string.IsNullOrWhiteSpace(exePath) && File.Exists(exePath))
        {
            try
            {
                var vi = FileVersionInfo.GetVersionInfo(exePath);
                publisher = string.IsNullOrWhiteSpace(vi.CompanyName) ? null : vi.CompanyName.Trim();
                fileDesc = string.IsNullOrWhiteSpace(vi.FileDescription) ? null : vi.FileDescription.Trim();
            }
            catch { }
        }

        var matched = HunterTargetResolver.MatchProcessToInstalledApp(exePath, processName, publisher, _installedApps);
        var sha256 = HunterTargetResolver.ComputeFileSha256(exePath);

        return new HunterTargetInfo
        {
            ProcessId = (int)pid,
            ProcessName = processName,
            WindowTitle = string.IsNullOrWhiteSpace(windowTitle) ? fileDesc : windowTitle,
            ExecutablePath = exePath,
            InstallDirectory = matched?.InstallLocation ?? (string.IsNullOrWhiteSpace(exePath) ? null : Path.GetDirectoryName(exePath)),
            Publisher = publisher ?? matched?.Publisher,
            FileDescription = fileDesc,
            Sha256 = sha256,
            IsCriticalProcess = SafetyGuard.IsCriticalProcess(processName),
            MatchedAppId = matched?.Id,
            MatchedAppName = matched?.DisplayName
        };
    }

    private IntPtr ResolveRootWindowAt(Point pt)
    {
        var hwnd = WindowFromPoint(new POINT { X = pt.X, Y = pt.Y });
        if (hwnd == IntPtr.Zero) return IntPtr.Zero;
        var root = GetAncestor(hwnd, GA_ROOT);
        return root != IntPtr.Zero ? root : hwnd;
    }

    private static string ReadWindowTitle(IntPtr hwnd)
    {
        var sb = new StringBuilder(256);
        _ = GetWindowText(hwnd, sb, sb.Capacity);
        return sb.ToString().Trim();
    }

    private static string? TryGetProcessName(int pid)
    {
        try
        {
            using var p = Process.GetProcessById(pid);
            return p.ProcessName;
        }
        catch
        {
            return null;
        }
    }

    private static string? TryQueryFullProcessImageName(int pid)
    {
        var hProc = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, (uint)pid);
        if (hProc == IntPtr.Zero) return null;
        try
        {
            var sb = new StringBuilder(1024);
            var size = (uint)sb.Capacity;
            return QueryFullProcessImageName(hProc, 0, sb, ref size) ? sb.ToString() : null;
        }
        finally
        {
            CloseHandle(hProc);
        }
    }

    private static string Truncate(string s, int max) =>
        s.Length <= max ? s : s[..(max - 1)] + "…";

    private const uint GA_ROOT = 2;
    private const uint PROCESS_QUERY_LIMITED_INFORMATION = 0x1000;

    [StructLayout(LayoutKind.Sequential)]
    private struct POINT { public int X; public int Y; }

    [DllImport("user32.dll")]
    private static extern IntPtr WindowFromPoint(POINT point);

    [DllImport("user32.dll")]
    private static extern IntPtr GetAncestor(IntPtr hwnd, uint gaFlags);

    [DllImport("user32.dll")]
    private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern IntPtr OpenProcess(uint dwDesiredAccess, bool bInheritHandle, uint dwProcessId);

    [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    private static extern bool QueryFullProcessImageName(IntPtr hProcess, uint dwFlags, StringBuilder lpExeName, ref uint lpdwSize);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool CloseHandle(IntPtr hObject);
}
