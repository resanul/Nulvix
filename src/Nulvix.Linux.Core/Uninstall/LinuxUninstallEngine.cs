using System.Text.RegularExpressions;
using Nulvix.Linux.Core.Distro;
using Nulvix.Linux.Core.Models;
using Nulvix.Linux.Core.Quarantine;
using Nulvix.Linux.Core.Residuals;
using Nulvix.Linux.Core.Utilities;

namespace Nulvix.Linux.Core.Uninstall;

public static partial class LinuxUninstallEngine
{
    [GeneratedRegex(@"^[a-zA-Z0-9][a-zA-Z0-9.+:@_-]{0,127}$", RegexOptions.Compiled)]
    private static partial Regex PackageNameRegex();

    public static bool IsValidPackageName(string? name)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            return false;
        }

        if (name.Contains("..", StringComparison.Ordinal) ||
            name.Contains('/') ||
            name.Contains('\\'))
        {
            return false;
        }

        return PackageNameRegex().IsMatch(name);
    }

    public static (string FileName, IReadOnlyList<string> Arguments) BuildUninstallCommand(
        string packageName,
        LinuxPackageSource source,
        bool useElevation,
        bool preferPkexec,
        bool autoRemove = true,
        bool preferDnf = true)
    {
        if (source != LinuxPackageSource.AppImage && !IsValidPackageName(packageName))
        {
            throw new ArgumentException($"Unsafe or invalid package identifier: '{packageName}'.", nameof(packageName));
        }

        string baseCmd;
        List<string> baseArgs;

        switch (source)
        {
            case LinuxPackageSource.Apt:
                baseCmd = "apt-get";
                baseArgs = autoRemove
                    ? ["purge", "-y", "--auto-remove", packageName]
                    : ["purge", "-y", packageName];
                break;

            case LinuxPackageSource.Rpm:
                baseCmd = preferDnf ? "dnf" : "yum";
                baseArgs = ["remove", "-y", packageName];
                break;

            case LinuxPackageSource.Flatpak:
                baseCmd = "flatpak";
                baseArgs = ["uninstall", "-y", "--delete-data", packageName];
                break;

            case LinuxPackageSource.Snap:
                baseCmd = "snap";
                baseArgs = ["remove", "--purge", packageName];
                break;

            case LinuxPackageSource.AppImage:
                baseCmd = "nulvix-quarantine";
                baseArgs = [packageName];
                break;

            default:
                throw new ArgumentOutOfRangeException(nameof(source), source, null);
        }

        var needsRoot = source is LinuxPackageSource.Apt or LinuxPackageSource.Rpm or LinuxPackageSource.Snap;
        if (useElevation && needsRoot)
        {
            var elevator = preferPkexec ? "pkexec" : "sudo";
            var wrapped = new List<string> { baseCmd };
            wrapped.AddRange(baseArgs);
            return (elevator, wrapped);
        }

        return (baseCmd, baseArgs);
    }

    public static async Task<LinuxUninstallResult> UninstallAsync(
        string packageName,
        LinuxPackageSource? sourceOverride = null,
        bool purgeLeftovers = false,
        bool dryRun = true,
        bool useElevation = false,
        bool preferPkexec = false,
        string? homeOverride = null,
        CancellationToken ct = default)
    {
        var distro = LinuxDistroDetector.Detect();
        var source = sourceOverride ?? ResolveDefaultSource(packageName, distro);

        if (source == LinuxPackageSource.AppImage)
        {
            return await UninstallAppImageAsync(packageName, purgeLeftovers, dryRun, homeOverride, ct).ConfigureAwait(false);
        }

        if (!IsValidPackageName(packageName))
        {
            return new LinuxUninstallResult(
                Success: false,
                PackageName: packageName,
                Source: source,
                CommandPreview: string.Empty,
                ExitCode: 2,
                StdOut: string.Empty,
                StdErr: $"Rejected invalid or unsafe package identifier '{packageName}'.",
                DryRun: dryRun,
                QuarantinedLeftoversCount: 0);
        }

        var preferDnf = distro.AvailableTools.Dnf || !distro.AvailableTools.Yum;
        var isAlreadyRoot = string.Equals(Environment.UserName, "root", StringComparison.Ordinal);
        var effectiveElevation = useElevation && !isAlreadyRoot;

        var (fileName, args) = BuildUninstallCommand(
            packageName,
            source,
            useElevation: effectiveElevation,
            preferPkexec: preferPkexec && distro.AvailableTools.Pkexec,
            autoRemove: true,
            preferDnf: preferDnf);

        var preview = ProcessCommandRunner.FormatCommandPreview(fileName, args);

        if (dryRun)
        {
            var simulatedCount = purgeLeftovers
                ? LinuxResidualScanner.ScanForApp(packageName, homeOverride).Count
                : 0;

            return new LinuxUninstallResult(
                Success: true,
                PackageName: packageName,
                Source: source,
                CommandPreview: preview,
                ExitCode: 0,
                StdOut: $"[dry-run] Would execute: {preview}",
                StdErr: string.Empty,
                DryRun: true,
                QuarantinedLeftoversCount: simulatedCount);
        }

        var output = await ProcessCommandRunner.RunAsync(fileName, args, ct).ConfigureAwait(false);
        var quarantined = 0;

        if (output.ExitCode == 0 && purgeLeftovers)
        {
            var leftovers = LinuxResidualScanner.ScanForApp(packageName, homeOverride);
            if (leftovers.Count > 0)
            {
                var batch = await LinuxQuarantineService.QuarantinePathsAsync(
                    packageName,
                    leftovers.Select(l => l.Path),
                    homeOverride: homeOverride,
                    ct: ct).ConfigureAwait(false);
                quarantined = batch.Entries.Count;
            }
        }

        return new LinuxUninstallResult(
            Success: output.ExitCode == 0,
            PackageName: packageName,
            Source: source,
            CommandPreview: preview,
            ExitCode: output.ExitCode,
            StdOut: output.StdOut,
            StdErr: output.StdErr,
            DryRun: false,
            QuarantinedLeftoversCount: quarantined);
    }

    private static async Task<LinuxUninstallResult> UninstallAppImageAsync(
        string targetPath,
        bool purgeLeftovers,
        bool dryRun,
        string? homeOverride,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(targetPath) || !File.Exists(targetPath))
        {
            return new LinuxUninstallResult(
                Success: false,
                PackageName: targetPath,
                Source: LinuxPackageSource.AppImage,
                CommandPreview: $"quarantine {targetPath}",
                ExitCode: 1,
                StdOut: string.Empty,
                StdErr: $"AppImage file not found: {targetPath}",
                DryRun: dryRun,
                QuarantinedLeftoversCount: 0);
        }

        var fullPath = Path.GetFullPath(targetPath);
        var appName = Path.GetFileNameWithoutExtension(fullPath);
        var pathsToQuarantine = new List<string> { fullPath };

        if (purgeLeftovers)
        {
            pathsToQuarantine.AddRange(
                LinuxResidualScanner.ScanForApp(appName, homeOverride).Select(l => l.Path));
        }

        var preview = $"quarantine {string.Join(' ', pathsToQuarantine)}";
        if (dryRun)
        {
            return new LinuxUninstallResult(
                Success: true,
                PackageName: appName,
                Source: LinuxPackageSource.AppImage,
                CommandPreview: preview,
                ExitCode: 0,
                StdOut: $"[dry-run] Would quarantine {pathsToQuarantine.Count} item(s).",
                StdErr: string.Empty,
                DryRun: true,
                QuarantinedLeftoversCount: pathsToQuarantine.Count);
        }

        var batch = await LinuxQuarantineService.QuarantinePathsAsync(
            appName,
            pathsToQuarantine,
            homeOverride: homeOverride,
            ct: ct).ConfigureAwait(false);

        return new LinuxUninstallResult(
            Success: batch.Entries.Count > 0,
            PackageName: appName,
            Source: LinuxPackageSource.AppImage,
            CommandPreview: preview,
            ExitCode: batch.Entries.Count > 0 ? 0 : 1,
            StdOut: $"Quarantined {batch.Entries.Count} AppImage item(s) in batch {batch.BatchId}.",
            StdErr: string.Empty,
            DryRun: false,
            QuarantinedLeftoversCount: batch.Entries.Count);
    }

    private static LinuxPackageSource ResolveDefaultSource(string packageName, LinuxDistroInfo distro)
    {
        if (packageName.EndsWith(".AppImage", StringComparison.OrdinalIgnoreCase) || File.Exists(packageName))
        {
            return LinuxPackageSource.AppImage;
        }

        return distro.Family switch
        {
            LinuxDistroFamily.Debian => LinuxPackageSource.Apt,
            LinuxDistroFamily.Rhel => LinuxPackageSource.Rpm,
            _ => distro.AvailableTools.Flatpak ? LinuxPackageSource.Flatpak : LinuxPackageSource.Snap
        };
    }
}
