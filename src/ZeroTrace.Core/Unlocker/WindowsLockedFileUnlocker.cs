using System.ComponentModel;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Security.AccessControl;
using System.Security.Principal;
using ZeroTrace.Core.Abstractions;
using ZeroTrace.Core.Models;
using ZeroTrace.Core.Safety;

namespace ZeroTrace.Core.Unlocker;

public sealed record LockingProcessInfo(
    int ProcessId,
    string ProcessName,
    string AppTitle,
    bool IsCriticalSystemProcess,
    bool CanTerminateSafely);

public sealed record UnlockAndDeleteResult(
    bool DeletedImmediately,
    bool QueuedForReboot,
    IReadOnlyList<LockingProcessInfo> LockingProcesses,
    IReadOnlyList<string> TerminatedProcesses,
    string? Error);

public interface ILockedFileUnlocker
{
    IReadOnlyList<LockingProcessInfo> FindLockingProcesses(IEnumerable<string> paths);
    UnlockAndDeleteResult UnlockAndDelete(string path, bool terminateLockingProcesses, bool scheduleRebootFallback = true);
    bool QueueDeleteOnReboot(string path);
}

public sealed class WindowsLockedFileUnlocker : ILockedFileUnlocker
{
    private const int RmRebootReasonNone = 0;
    private const int CCH_RM_MAX_APP_NAME = 255;
    private const int CCH_RM_MAX_SVC_NAME = 63;
    private const uint MOVEFILE_DELAY_UNTIL_REBOOT = 0x00000004;

    [StructLayout(LayoutKind.Sequential)]
    private struct RM_UNIQUE_PROCESS
    {
        public int dwProcessId;
        public System.Runtime.InteropServices.ComTypes.FILETIME ProcessStartTime;
    }

    private enum RM_APP_TYPE
    {
        RmUnknownApp = 0,
        RmMainWindow = 1,
        RmOtherWindow = 2,
        RmService = 3,
        RmExplorer = 4,
        RmConsole = 5,
        RmCritical = 1000
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct RM_PROCESS_INFO
    {
        public RM_UNIQUE_PROCESS Process;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = CCH_RM_MAX_APP_NAME + 1)]
        public string strAppName;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = CCH_RM_MAX_SVC_NAME + 1)]
        public string strServiceShortName;
        public RM_APP_TYPE ApplicationType;
        public uint AppStatus;
        public uint TSSessionId;
        [MarshalAs(UnmanagedType.Bool)]
        public bool bRestartable;
    }

    [DllImport("rstrtmgr.dll", CharSet = CharSet.Unicode)]
    private static extern int RmStartSession(out uint pSessionHandle, int dwSessionFlags, string strSessionKey);

    [DllImport("rstrtmgr.dll")]
    private static extern int RmEndSession(uint pSessionHandle);

    [DllImport("rstrtmgr.dll", CharSet = CharSet.Unicode)]
    private static extern int RmRegisterResources(
        uint pSessionHandle,
        uint nFiles,
        string[]? rgsFileNames,
        uint nApplications,
        RM_UNIQUE_PROCESS[]? rgApplications,
        uint nServices,
        string[]? rgsServiceNames);

    [DllImport("rstrtmgr.dll")]
    private static extern int RmGetList(
        uint dwSessionHandle,
        out uint pnProcInfoNeeded,
        ref uint pnProcInfo,
        [In, Out] RM_PROCESS_INFO[]? rgAffectedApps,
        ref uint lpdwRebootReasons);

    [DllImport("rstrtmgr.dll")]
    private static extern int RmShutdown(uint pSessionHandle, uint lActionFlags, IntPtr fnStatus);

    [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool MoveFileExW(string lpExistingFileName, string? lpNewFileName, uint dwFlags);

    private readonly IFileSystem _fs;
    private readonly SafetyGuard _safety;

    public WindowsLockedFileUnlocker(IFileSystem fs, SafetyGuard safety)
    {
        _fs = fs;
        _safety = safety;
    }

    public IReadOnlyList<LockingProcessInfo> FindLockingProcesses(IEnumerable<string> paths)
    {
        var fileList = ExpandTargetFiles(paths).Take(256).ToArray();
        if (fileList.Length == 0) return Array.Empty<LockingProcessInfo>();

        var results = new List<LockingProcessInfo>();
        var sessionKey = Guid.NewGuid().ToString("N");
        if (RmStartSession(out var handle, 0, sessionKey) != 0)
            return results;

        try
        {
            if (RmRegisterResources(handle, (uint)fileList.Length, fileList, 0, null, 0, null) != 0)
                return results;

            uint needed = 0, count = 0, rebootReason = RmRebootReasonNone;
            var rc = RmGetList(handle, out needed, ref count, null, ref rebootReason);
            if (rc == 234 && needed > 0) // ERROR_MORE_DATA
            {
                var infos = new RM_PROCESS_INFO[needed];
                count = needed;
                rc = RmGetList(handle, out needed, ref count, infos, ref rebootReason);
                if (rc == 0)
                {
                    for (int i = 0; i < count; i++)
                    {
                        var info = infos[i];
                        var procName = ResolveProcessName(info.Process.dwProcessId, info.strAppName);
                        var isCritical = info.ApplicationType == RM_APP_TYPE.RmCritical
                            || SafetyGuard.IsCriticalProcess(procName);
                        results.Add(new LockingProcessInfo(
                            info.Process.dwProcessId,
                            procName,
                            info.strAppName,
                            isCritical,
                            CanTerminateSafely: !isCritical));
                    }
                }
            }
        }
        finally
        {
            _ = RmEndSession(handle);
        }

        return results.DistinctBy(p => p.ProcessId).ToList();
    }

    public UnlockAndDeleteResult UnlockAndDelete(
        string path,
        bool terminateLockingProcesses,
        bool scheduleRebootFallback = true)
    {
        var eval = _safety.EvaluateFileSystemPath(path);
        if (eval.IsProtected)
        {
            return new UnlockAndDeleteResult(false, false, [], [], $"Blocked protected path: {eval.ProtectionReason}");
        }

        var terminated = new List<string>();
        var locking = FindLockingProcesses([path]);

        if (TryDeleteNow(path))
        {
            return new UnlockAndDeleteResult(true, false, locking, terminated, null);
        }

        // Step 1: Attempt ACL ownership repair for access-denied files/directories
        TryGrantAdminOwnership(path);
        if (TryDeleteNow(path))
        {
            return new UnlockAndDeleteResult(true, false, locking, terminated, null);
        }

        // Step 2: Terminate non-critical locking processes if approved
        if (terminateLockingProcesses && locking.Count > 0)
        {
            foreach (var proc in locking.Where(p => p.CanTerminateSafely))
            {
                try
                {
                    using var p = Process.GetProcessById(proc.ProcessId);
                    if (!p.HasExited)
                    {
                        p.CloseMainWindow();
                        if (!p.WaitForExit(2000))
                        {
                            p.Kill(entireProcessTree: true);
                            p.WaitForExit(3000);
                        }
                        terminated.Add($"{proc.ProcessName} (PID {proc.ProcessId})");
                    }
                }
                catch { }
            }

            if (TryDeleteNow(path))
            {
                return new UnlockAndDeleteResult(true, false, locking, terminated, null);
            }
        }

        // Step 3: Schedule boot-time deletion via MoveFileExW(MOVEFILE_DELAY_UNTIL_REBOOT)
        if (scheduleRebootFallback && QueueDeleteOnReboot(path))
        {
            return new UnlockAndDeleteResult(false, true, locking, terminated, null);
        }

        return new UnlockAndDeleteResult(false, false, locking, terminated, $"Unable to delete or schedule deletion for '{path}'.");
    }

    public bool QueueDeleteOnReboot(string path)
    {
        var eval = _safety.EvaluateFileSystemPath(path);
        if (eval.IsProtected) return false;

        if (_fs.DirectoryExists(path))
        {
            var allQueued = true;
            foreach (var file in _fs.EnumerateFiles(path, "*", recursive: true))
            {
                if (!MoveFileExW(file, null, MOVEFILE_DELAY_UNTIL_REBOOT))
                    allQueued = false;
            }
            // Queue subdirectories bottom-up before root directory
            foreach (var sub in _fs.EnumerateDirectories(path, "*", recursive: true)
                .OrderByDescending(d => d.Length))
            {
                _ = MoveFileExW(sub, null, MOVEFILE_DELAY_UNTIL_REBOOT);
            }
            if (!MoveFileExW(path, null, MOVEFILE_DELAY_UNTIL_REBOOT))
                allQueued = false;
            return allQueued;
        }

        return _fs.FileExists(path) && MoveFileExW(path, null, MOVEFILE_DELAY_UNTIL_REBOOT);
    }

    private bool TryDeleteNow(string path)
    {
        try
        {
            if (_fs.FileExists(path))
            {
                _fs.DeleteFile(path);
                return !_fs.FileExists(path);
            }
            if (_fs.DirectoryExists(path))
            {
                _fs.DeleteDirectory(path, recursive: true);
                return !_fs.DirectoryExists(path);
            }
            return true;
        }
        catch
        {
            return false;
        }
    }

    private IEnumerable<string> ExpandTargetFiles(IEnumerable<string> paths)
    {
        foreach (var p in paths)
        {
            if (_fs.FileExists(p))
            {
                yield return p;
            }
            else if (_fs.DirectoryExists(p))
            {
                foreach (var f in _fs.EnumerateFiles(p, "*", recursive: true))
                {
                    if (f.EndsWith(".exe", StringComparison.OrdinalIgnoreCase)
                        || f.EndsWith(".dll", StringComparison.OrdinalIgnoreCase)
                        || f.EndsWith(".sys", StringComparison.OrdinalIgnoreCase)
                        || f.EndsWith(".dat", StringComparison.OrdinalIgnoreCase)
                        || f.EndsWith(".db", StringComparison.OrdinalIgnoreCase))
                    {
                        yield return f;
                    }
                }
            }
        }
    }

    private static string ResolveProcessName(int pid, string fallback)
    {
        try
        {
            using var p = Process.GetProcessById(pid);
            return p.ProcessName;
        }
        catch
        {
            return fallback;
        }
    }

    private static void TryGrantAdminOwnership(string path)
    {
        try
        {
            var admins = new SecurityIdentifier(WellKnownSidType.BuiltinAdministratorsSid, null);
            if (File.Exists(path))
            {
                var fi = new FileInfo(path);
                var sec = fi.GetAccessControl();
                sec.AddAccessRule(new FileSystemAccessRule(admins, FileSystemRights.FullControl, AccessControlType.Allow));
                fi.SetAccessControl(sec);
            }
            else if (Directory.Exists(path))
            {
                var di = new DirectoryInfo(path);
                var sec = di.GetAccessControl();
                sec.AddAccessRule(new FileSystemAccessRule(
                    admins,
                    FileSystemRights.FullControl,
                    InheritanceFlags.ContainerInherit | InheritanceFlags.ObjectInherit,
                    PropagationFlags.None,
                    AccessControlType.Allow));
                di.SetAccessControl(sec);
            }
        }
        catch
        {
            // Ignore if non-elevated or locked by SYSTEM
        }
    }
}
