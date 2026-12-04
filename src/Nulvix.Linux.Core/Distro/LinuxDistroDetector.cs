using Nulvix.Linux.Core.Models;
using Nulvix.Linux.Core.Utilities;

namespace Nulvix.Linux.Core.Distro;

public static class LinuxDistroDetector
{
    private static readonly HashSet<string> DebianIds = new(StringComparer.OrdinalIgnoreCase)
    {
        "debian", "ubuntu", "linuxmint", "pop", "elementary", "zorin", "kali", "raspbian", "mx"
    };

    private static readonly HashSet<string> RhelIds = new(StringComparer.OrdinalIgnoreCase)
    {
        "rocky", "rhel", "almalinux", "fedora", "centos", "ol", "oracle"
    };

    public static LinuxDistroInfo Detect(string? osReleasePathOverride = null, string? pathEnvOverride = null)
    {
        var tools = ProbeAvailableTools(pathEnvOverride);
        var path = osReleasePathOverride
            ?? (File.Exists("/etc/os-release") ? "/etc/os-release" : "/usr/lib/os-release");

        var content = File.Exists(path) ? File.ReadAllText(path) : string.Empty;
        return ParseOsRelease(content, tools);
    }

    public static LinuxDistroInfo ParseOsRelease(string content, LinuxToolAvailability? toolsOverride = null)
    {
        var map = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);

        foreach (var rawLine in (content ?? string.Empty).Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            if (rawLine.StartsWith('#'))
            {
                continue;
            }

            var eqIdx = rawLine.IndexOf('=');
            if (eqIdx <= 0)
            {
                continue;
            }

            var key = rawLine[..eqIdx].Trim();
            var value = Unquote(rawLine[(eqIdx + 1)..].Trim());
            map[key] = value;
        }

        var id = map.GetValueOrDefault("ID", "unknown").ToLowerInvariant();
        var idLikeRaw = map.GetValueOrDefault("ID_LIKE", string.Empty);
        var idLike = idLikeRaw
            .Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(x => x.ToLowerInvariant())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();

        var prettyName = map.GetValueOrDefault("PRETTY_NAME", string.Empty);
        if (string.IsNullOrWhiteSpace(prettyName))
        {
            prettyName = map.GetValueOrDefault("NAME", id);
        }

        var versionId = map.GetValueOrDefault("VERSION_ID", string.Empty);
        var tools = toolsOverride ?? EmptyTools();
        var family = ClassifyFamily(id, idLike, tools);
        var primaryPm = ResolvePrimaryPackageManager(family, tools);

        return new LinuxDistroInfo(
            Id: id,
            IdLike: idLike,
            PrettyName: prettyName,
            VersionId: versionId,
            Family: family,
            PrimaryPackageManager: primaryPm,
            AvailableTools: tools);
    }

    public static LinuxToolAvailability ProbeAvailableTools(string? pathEnvOverride = null)
    {
        return new LinuxToolAvailability(
            AptGet: ProcessCommandRunner.IsExecutableOnPath("apt-get", pathEnvOverride),
            DpkgQuery: ProcessCommandRunner.IsExecutableOnPath("dpkg-query", pathEnvOverride),
            Dnf: ProcessCommandRunner.IsExecutableOnPath("dnf", pathEnvOverride),
            Yum: ProcessCommandRunner.IsExecutableOnPath("yum", pathEnvOverride),
            Rpm: ProcessCommandRunner.IsExecutableOnPath("rpm", pathEnvOverride),
            Flatpak: ProcessCommandRunner.IsExecutableOnPath("flatpak", pathEnvOverride),
            Snap: ProcessCommandRunner.IsExecutableOnPath("snap", pathEnvOverride),
            Pkexec: ProcessCommandRunner.IsExecutableOnPath("pkexec", pathEnvOverride),
            Sudo: ProcessCommandRunner.IsExecutableOnPath("sudo", pathEnvOverride),
            Systemctl: ProcessCommandRunner.IsExecutableOnPath("systemctl", pathEnvOverride),
            Lsof: ProcessCommandRunner.IsExecutableOnPath("lsof", pathEnvOverride),
            Fuser: ProcessCommandRunner.IsExecutableOnPath("fuser", pathEnvOverride));
    }

    private static LinuxDistroFamily ClassifyFamily(string id, IReadOnlyList<string> idLike, LinuxToolAvailability tools)
    {
        if (DebianIds.Contains(id) || idLike.Any(DebianIds.Contains))
        {
            return LinuxDistroFamily.Debian;
        }

        if (RhelIds.Contains(id) || idLike.Any(RhelIds.Contains))
        {
            return LinuxDistroFamily.Rhel;
        }

        if (tools.AptGet || tools.DpkgQuery)
        {
            return LinuxDistroFamily.Debian;
        }

        if (tools.Dnf || tools.Yum || tools.Rpm)
        {
            return LinuxDistroFamily.Rhel;
        }

        return LinuxDistroFamily.Other;
    }

    private static string ResolvePrimaryPackageManager(LinuxDistroFamily family, LinuxToolAvailability tools)
    {
        return family switch
        {
            LinuxDistroFamily.Debian => tools.AptGet ? "apt-get" : "dpkg",
            LinuxDistroFamily.Rhel => tools.Dnf ? "dnf" : (tools.Yum ? "yum" : "rpm"),
            _ => tools.Flatpak ? "flatpak" : (tools.Snap ? "snap" : "unknown")
        };
    }

    private static string Unquote(string value)
    {
        if (value.Length >= 2 &&
            ((value.StartsWith('"') && value.EndsWith('"')) ||
             (value.StartsWith('\'') && value.EndsWith('\''))))
        {
            return value[1..^1];
        }

        return value;
    }

    private static LinuxToolAvailability EmptyTools() =>
        new(false, false, false, false, false, false, false, false, false, false, false, false);
}
