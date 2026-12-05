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
            Text = "Drag crosshair onto any window\nor Desktop icon (Esc cancels)",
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
        var rawHwnd = WindowFromPoint(new POINT { X = pt.X, Y = pt.Y });
        if (rawHwnd == IntPtr.Zero || rawHwnd == Handle)
        {
            _statusLabel.Text = "Move over a window or Desktop icon...";
            return;
        }

        if (IsDesktopListView(rawHwnd))
        {
            var iconLabel = TryReadDesktopIconLabelAt(rawHwnd, pt);
            _statusLabel.Text = !string.IsNullOrWhiteSpace(iconLabel)
                ? $"Shortcut: {Truncate(iconLabel, 32)}"
                : "Move over a window or Desktop icon...";
            return;
        }

        var hwnd = ResolveRootWindow(rawHwnd);
        if (hwnd == IntPtr.Zero || hwnd == Handle)
        {
            _statusLabel.Text = "Move over a window or Desktop icon...";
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
        var rawHwnd = WindowFromPoint(new POINT { X = pt.X, Y = pt.Y });
        if (rawHwnd == IntPtr.Zero || rawHwnd == Handle)
        {
            _statusLabel.Text = "No target selected. Drag again.";
            return;
        }

        if (IsDesktopListView(rawHwnd))
        {
            var iconLabel = TryReadDesktopIconLabelAt(rawHwnd, pt);
            if (string.IsNullOrWhiteSpace(iconLabel))
            {
                _statusLabel.Text = "Drop onto an app window or Desktop icon.";
                return;
            }

            CapturedTarget = InspectDesktopShortcut(iconLabel);
            if (CapturedTarget is not null)
            {
                DialogResult = DialogResult.OK;
                Close();
            }
            else
            {
                _statusLabel.Text = "Could not inspect shortcut target.";
            }
            return;
        }

        var hwnd = ResolveRootWindow(rawHwnd);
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

    private HunterTargetInfo InspectDesktopShortcut(string iconLabel)
    {
        var shortcutPath = HunterTargetResolver.ResolveDesktopShortcutFile(iconLabel);
        var targetExe = HunterTargetResolver.ResolveShortcutTarget(shortcutPath);
        string? publisher = null;
        string? fileDesc = null;

        var inspectFile = !string.IsNullOrWhiteSpace(targetExe) && File.Exists(targetExe)
            ? targetExe
            : (!string.IsNullOrWhiteSpace(shortcutPath) && File.Exists(shortcutPath) ? shortcutPath : null);

        if (!string.IsNullOrWhiteSpace(inspectFile) && File.Exists(inspectFile))
        {
            try
            {
                var vi = FileVersionInfo.GetVersionInfo(inspectFile);
                publisher = string.IsNullOrWhiteSpace(vi.CompanyName) ? null : vi.CompanyName.Trim();
                fileDesc = string.IsNullOrWhiteSpace(vi.FileDescription) ? null : vi.FileDescription.Trim();
            }
            catch { }
        }

        var matched = HunterTargetResolver.MatchShortcutOrFileToInstalledApp(targetExe, iconLabel, publisher, _installedApps);
        var sha256 = HunterTargetResolver.ComputeFileSha256(inspectFile);
        var primaryPath = targetExe ?? shortcutPath;
        var cleanName = !string.IsNullOrWhiteSpace(primaryPath)
            ? Path.GetFileNameWithoutExtension(primaryPath)
            : iconLabel;

        return new HunterTargetInfo
        {
            ProcessId = 0,
            ProcessName = cleanName,
            WindowTitle = !string.IsNullOrWhiteSpace(fileDesc) ? $"{iconLabel} ({fileDesc})" : iconLabel,
            ExecutablePath = primaryPath,
            InstallDirectory = matched?.InstallLocation ?? (string.IsNullOrWhiteSpace(primaryPath) ? null : Path.GetDirectoryName(primaryPath)),
            Publisher = publisher ?? matched?.Publisher,
            FileDescription = fileDesc,
            Sha256 = sha256,
            IsCriticalProcess = false,
            MatchedAppId = matched?.Id,
            MatchedAppName = matched?.DisplayName
        };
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

    private static IntPtr ResolveRootWindow(IntPtr hwnd)
    {
        if (hwnd == IntPtr.Zero) return IntPtr.Zero;
        var root = GetAncestor(hwnd, GA_ROOT);
        return root != IntPtr.Zero ? root : hwnd;
    }

    private static bool IsDesktopListView(IntPtr hwnd)
    {
        if (hwnd == IntPtr.Zero) return false;
        if (!ReadWindowClass(hwnd).Equals("SysListView32", StringComparison.Ordinal))
            return false;
        var parent = GetParent(hwnd);
        return parent != IntPtr.Zero &&
               ReadWindowClass(parent).Equals("SHELLDLL_DefView", StringComparison.Ordinal);
    }

    private static string ReadWindowClass(IntPtr hwnd)
    {
        var sb = new StringBuilder(128);
        _ = GetClassName(hwnd, sb, sb.Capacity);
        return sb.ToString();
    }

    private static string? TryReadDesktopIconLabelAt(IntPtr listViewHwnd, Point screenPt)
    {
        GetWindowThreadProcessId(listViewHwnd, out var pid);
        if (pid == 0) return null;

        var clientPt = new POINT { X = screenPt.X, Y = screenPt.Y };
        if (!ScreenToClient(listViewHwnd, ref clientPt)) return null;

        var hProc = OpenProcess(PROCESS_VM_OPERATION | PROCESS_VM_READ | PROCESS_VM_WRITE, false, pid);
        if (hProc == IntPtr.Zero) return null;

        IntPtr remoteHt = IntPtr.Zero;
        IntPtr remoteLvItem = IntPtr.Zero;
        IntPtr remoteText = IntPtr.Zero;

        try
        {
            var ht = new LVHITTESTINFO { pt = clientPt };
            var htSize = Marshal.SizeOf<LVHITTESTINFO>();
            remoteHt = VirtualAllocEx(hProc, IntPtr.Zero, (nuint)htSize, MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE);
            if (remoteHt == IntPtr.Zero) return null;

            WriteStructToRemote(hProc, remoteHt, ht);
            var itemIndex = (int)SendMessage(listViewHwnd, LVM_HITTEST, IntPtr.Zero, remoteHt);
            if (itemIndex < 0) return null;

            const int maxChars = 260;
            const int textBytesLen = maxChars * 2;
            remoteText = VirtualAllocEx(hProc, IntPtr.Zero, textBytesLen, MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE);
            var lvSize = Marshal.SizeOf<LVITEMW>();
            remoteLvItem = VirtualAllocEx(hProc, IntPtr.Zero, (nuint)lvSize, MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE);
            if (remoteText == IntPtr.Zero || remoteLvItem == IntPtr.Zero) return null;

            var lvItem = new LVITEMW
            {
                mask = LVIF_TEXT,
                iItem = itemIndex,
                iSubItem = 0,
                pszText = remoteText,
                cchTextMax = maxChars
            };
            WriteStructToRemote(hProc, remoteLvItem, lvItem);
            _ = SendMessage(listViewHwnd, LVM_GETITEMTEXTW, new IntPtr(itemIndex), remoteLvItem);

            var buffer = new byte[textBytesLen];
            if (!ReadProcessMemory(hProc, remoteText, buffer, (nuint)buffer.Length, out _))
                return null;

            var decoded = Encoding.Unicode.GetString(buffer);
            var nulIdx = decoded.IndexOf('\0');
            if (nulIdx >= 0) decoded = decoded[..nulIdx];
            return string.IsNullOrWhiteSpace(decoded) ? null : decoded.Trim();
        }
        catch
        {
            return null;
        }
        finally
        {
            if (remoteHt != IntPtr.Zero) VirtualFreeEx(hProc, remoteHt, 0, MEM_RELEASE);
            if (remoteLvItem != IntPtr.Zero) VirtualFreeEx(hProc, remoteLvItem, 0, MEM_RELEASE);
            if (remoteText != IntPtr.Zero) VirtualFreeEx(hProc, remoteText, 0, MEM_RELEASE);
            CloseHandle(hProc);
        }
    }

    private static void WriteStructToRemote<T>(IntPtr hProc, IntPtr remotePtr, T value) where T : struct
    {
        var size = Marshal.SizeOf<T>();
        var local = Marshal.AllocHGlobal(size);
        try
        {
            Marshal.StructureToPtr(value, local, false);
            var bytes = new byte[size];
            Marshal.Copy(local, bytes, 0, size);
            _ = WriteProcessMemory(hProc, remotePtr, bytes, (nuint)size, out _);
        }
        finally
        {
            Marshal.FreeHGlobal(local);
        }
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
    private const uint PROCESS_VM_OPERATION = 0x0008;
    private const uint PROCESS_VM_READ = 0x0010;
    private const uint PROCESS_VM_WRITE = 0x0020;
    private const uint MEM_COMMIT = 0x1000;
    private const uint MEM_RESERVE = 0x2000;
    private const uint MEM_RELEASE = 0x8000;
    private const uint PAGE_READWRITE = 0x04;
    private const uint LVM_HITTEST = 0x1012;
    private const uint LVM_GETITEMTEXTW = 0x1073;
    private const uint LVIF_TEXT = 0x0001;

    [StructLayout(LayoutKind.Sequential)]
    private struct POINT { public int X; public int Y; }

    [StructLayout(LayoutKind.Sequential)]
    private struct LVHITTESTINFO
    {
        public POINT pt;
        public uint flags;
        public int iItem;
        public int iSubItem;
        public int iGroup;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct LVITEMW
    {
        public uint mask;
        public int iItem;
        public int iSubItem;
        public uint state;
        public uint stateMask;
        public IntPtr pszText;
        public int cchTextMax;
        public int iImage;
        public IntPtr lParam;
        public int iIndent;
        public int iGroupId;
        public uint cColumns;
        public IntPtr puColumns;
    }

    [DllImport("user32.dll")]
    private static extern IntPtr WindowFromPoint(POINT point);

    [DllImport("user32.dll")]
    private static extern IntPtr GetAncestor(IntPtr hwnd, uint gaFlags);

    [DllImport("user32.dll")]
    private static extern IntPtr GetParent(IntPtr hWnd);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int GetClassName(IntPtr hWnd, StringBuilder lpClassName, int nMaxCount);

    [DllImport("user32.dll")]
    private static extern bool ScreenToClient(IntPtr hWnd, ref POINT lpPoint);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern IntPtr SendMessage(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam);

    [DllImport("user32.dll")]
    private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern IntPtr OpenProcess(uint dwDesiredAccess, bool bInheritHandle, uint dwProcessId);

    [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    private static extern bool QueryFullProcessImageName(IntPtr hProcess, uint dwFlags, StringBuilder lpExeName, ref uint lpdwSize);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern IntPtr VirtualAllocEx(IntPtr hProcess, IntPtr lpAddress, nuint dwSize, uint flAllocationType, uint flProtect);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool VirtualFreeEx(IntPtr hProcess, IntPtr lpAddress, nuint dwSize, uint dwFreeType);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool WriteProcessMemory(IntPtr hProcess, IntPtr lpBaseAddress, byte[] lpBuffer, nuint nSize, out nuint lpNumberOfBytesWritten);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool ReadProcessMemory(IntPtr hProcess, IntPtr lpBaseAddress, [Out] byte[] lpBuffer, nuint nSize, out nuint lpNumberOfBytesRead);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool CloseHandle(IntPtr hObject);
}
