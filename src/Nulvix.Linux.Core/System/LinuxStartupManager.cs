using Nulvix.Linux.Core.Distro;
using Nulvix.Linux.Core.Models;
using Nulvix.Linux.Core.Utilities;

namespace Nulvix.Linux.Core.System;

public static class LinuxStartupManager
{
    public static async Task<IReadOnlyList<LinuxStartupItem>> EnumerateAllAsync(
        string? autostartDirOverride = null,
        CancellationToken ct = default)
    {
        var items = new List<LinuxStartupItem>();
        items.AddRange(EnumerateAutostartEntries(autostartDirOverride));

        var distro = LinuxDistroDetector.Detect();
        if (distro.AvailableTools.Systemctl)
        {
            var userUnits = await ProcessCommandRunner.RunAsync(
                "systemctl",
                ["--user", "list-unit-files", "--type=service", "--no-legend", "--no-pager"],
                ct).ConfigureAwait(false);

            if (userUnits.ExitCode == 0)
            {
                items.AddRange(ParseSystemdUnitFiles(userUnits.StdOut, isUserScope: true));
            }

            var sysUnits = await ProcessCommandRunner.RunAsync(
                "systemctl",
                ["list-unit-files", "--type=service", "--no-legend", "--no-pager"],
                ct).ConfigureAwait(false);

            if (sysUnits.ExitCode == 0)
            {
                items.AddRange(ParseSystemdUnitFiles(sysUnits.StdOut, isUserScope: false));
            }
        }

        return items
            .OrderBy(i => i.Source)
            .ThenBy(i => i.Name, StringComparer.OrdinalIgnoreCase)
            .ToArray();
    }

    public static IReadOnlyList<LinuxStartupItem> EnumerateAutostartEntries(string? autostartDirOverride = null)
    {
        var dir = string.IsNullOrWhiteSpace(autostartDirOverride)
            ? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), ".config", "autostart")
            : autostartDirOverride;

        if (!Directory.Exists(dir))
        {
            return Array.Empty<LinuxStartupItem>();
        }

        var items = new List<LinuxStartupItem>();
        foreach (var file in Directory.EnumerateFiles(dir, "*.desktop"))
        {
            try
            {
                var content = File.ReadAllText(file);
                var parsed = ParseDesktopAutostart(file, content);
                if (parsed is not null)
                {
                    items.Add(parsed);
                }
            }
            catch
            {
                // Ignore unreadable desktop entries
            }
        }

        return items;
    }

    public static LinuxStartupItem? ParseDesktopAutostart(string filePath, string content)
    {
        if (string.IsNullOrWhiteSpace(content))
        {
            return null;
        }

        var inDesktopEntry = false;
        string? name = null;
        string? exec = null;
        var hidden = false;
        var gnomeEnabled = true;

        foreach (var rawLine in content.Split(['\r', '\n'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            if (rawLine.StartsWith('#'))
            {
                continue;
            }

            if (rawLine.StartsWith('[') && rawLine.EndsWith(']'))
            {
                inDesktopEntry = rawLine.Equals("[Desktop Entry]", StringComparison.OrdinalIgnoreCase);
                continue;
            }

            if (!inDesktopEntry)
            {
                continue;
            }

            var eq = rawLine.IndexOf('=');
            if (eq <= 0)
            {
                continue;
            }

            var key = rawLine[..eq].Trim();
            var value = rawLine[(eq + 1)..].Trim();

            if (key.Equals("Name", StringComparison.Ordinal) && name is null)
            {
                name = value;
            }
            else if (key.Equals("Exec", StringComparison.Ordinal) && exec is null)
            {
                exec = value;
            }
            else if (key.Equals("Hidden", StringComparison.OrdinalIgnoreCase))
            {
                hidden = value.Equals("true", StringComparison.OrdinalIgnoreCase);
            }
            else if (key.Equals("X-GNOME-Autostart-enabled", StringComparison.OrdinalIgnoreCase))
            {
                gnomeEnabled = !value.Equals("false", StringComparison.OrdinalIgnoreCase);
            }
        }

        if (string.IsNullOrWhiteSpace(exec) && string.IsNullOrWhiteSpace(name))
        {
            return null;
        }

        var fileName = Path.GetFileName(filePath);
        return new LinuxStartupItem(
            Id: $"xdg:{fileName}",
            Name: string.IsNullOrWhiteSpace(name) ? Path.GetFileNameWithoutExtension(filePath) : name,
            Source: LinuxStartupSource.XdgAutostart,
            CommandOrUnit: exec ?? string.Empty,
            Enabled: !hidden && gnomeEnabled,
            FilePath: filePath);
    }

    public static IReadOnlyList<LinuxStartupItem> ParseSystemdUnitFiles(string stdout, bool isUserScope)
    {
        var items = new List<LinuxStartupItem>();
        var source = isUserScope ? LinuxStartupSource.SystemdUser : LinuxStartupSource.SystemdSystem;

        foreach (var line in (stdout ?? string.Empty).Split(['\r', '\n'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            var cols = line.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);
            if (cols.Length < 2)
            {
                continue;
            }

            var unit = cols[0].Trim();
            var state = cols[1].Trim().ToLowerInvariant();
            if (state is not ("enabled" or "disabled" or "enabled-runtime"))
            {
                continue;
            }

            var filePath = isUserScope
                ? $"/etc/systemd/user/{unit}"
                : $"/etc/systemd/system/{unit}";

            items.Add(new LinuxStartupItem(
                Id: $"{(isUserScope ? "systemd-user" : "systemd-sys")}:{unit}",
                Name: unit,
                Source: source,
                CommandOrUnit: unit,
                Enabled: state.StartsWith("enabled", StringComparison.Ordinal),
                FilePath: filePath));
        }

        return items;
    }
}
