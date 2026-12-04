using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using Nulvix.Core.Models;
using Nulvix.Core.SystemHygiene;

namespace Nulvix.Core.Security;

/// <summary>
/// Inspects Authenticode digital signatures and computes SHA-256 digests
/// for installed desktop applications so suspicious unsigned binaries stand out.
/// </summary>
public static class BinaryTrustInspector
{
    public static BinaryTrustInfo InspectApp(InstalledApp app, string? executablePathOverride = null)
    {
        var candidate = executablePathOverride ?? ResolveExecutablePath(app);
        if (string.IsNullOrWhiteSpace(candidate))
        {
            return new BinaryTrustInfo(
                AppId: app.Id,
                AppName: app.DisplayName,
                ExecutablePath: null,
                Status: BinaryTrustStatus.Unknown,
                SignerSubject: null,
                SignerThumbprint: null,
                Sha256: null,
                Note: "No primary executable path could be resolved from metadata.");
        }

        if (!File.Exists(candidate))
        {
            return new BinaryTrustInfo(
                AppId: app.Id,
                AppName: app.DisplayName,
                ExecutablePath: candidate,
                Status: BinaryTrustStatus.MissingBinary,
                SignerSubject: null,
                SignerThumbprint: null,
                Sha256: null,
                Note: "Referenced executable no longer exists on disk.");
        }

        string? sha256 = null;
        try
        {
            using var fs = File.OpenRead(candidate);
            sha256 = Convert.ToHexString(SHA256.HashData(fs)).ToLowerInvariant();
        }
        catch
        {
            sha256 = null;
        }

        try
        {
            using var cert = new X509Certificate2(X509Certificate.CreateFromSignedFile(candidate));
            var subject = cert.GetNameInfo(X509NameType.SimpleName, forIssuer: false);
            if (string.IsNullOrWhiteSpace(subject)) subject = cert.Subject;

            return new BinaryTrustInfo(
                AppId: app.Id,
                AppName: app.DisplayName,
                ExecutablePath: candidate,
                Status: BinaryTrustStatus.VerifiedSigned,
                SignerSubject: subject,
                SignerThumbprint: cert.Thumbprint,
                Sha256: sha256,
                Note: "Embedded Authenticode digital signature found.");
        }
        catch
        {
            return new BinaryTrustInfo(
                AppId: app.Id,
                AppName: app.DisplayName,
                ExecutablePath: candidate,
                Status: BinaryTrustStatus.Unsigned,
                SignerSubject: null,
                SignerThumbprint: null,
                Sha256: sha256,
                Note: "No Authenticode signature embedded in executable.");
        }
    }

    public static string? ResolveExecutablePath(InstalledApp app)
    {
        var fromIcon = StartupManagerService.ExtractExecutablePath(app.DisplayIcon);
        if (!string.IsNullOrWhiteSpace(fromIcon) &&
            fromIcon.EndsWith(".exe", StringComparison.OrdinalIgnoreCase))
        {
            return fromIcon;
        }

        if (!string.IsNullOrWhiteSpace(app.InstallLocation) && Directory.Exists(app.InstallLocation))
        {
            try
            {
                var exes = Directory.EnumerateFiles(app.InstallLocation, "*.exe", SearchOption.TopDirectoryOnly)
                    .Where(p =>
                    {
                        var name = Path.GetFileName(p);
                        return !name.Contains("unins", StringComparison.OrdinalIgnoreCase)
                            && !name.Contains("setup", StringComparison.OrdinalIgnoreCase);
                    })
                    .ToList();

                if (exes.Count > 0)
                {
                    var match = exes.FirstOrDefault(p =>
                        Path.GetFileNameWithoutExtension(p)
                            .Contains(app.DisplayName.Split(' ')[0], StringComparison.OrdinalIgnoreCase));
                    return match ?? exes[0];
                }
            }
            catch
            {
                // Ignore restricted directory
            }
        }

        var fromUninstall = StartupManagerService.ExtractExecutablePath(app.UninstallString);
        if (!string.IsNullOrWhiteSpace(fromUninstall) &&
            !fromUninstall.EndsWith("msiexec.exe", StringComparison.OrdinalIgnoreCase))
        {
            return fromUninstall;
        }

        return fromIcon;
    }
}
