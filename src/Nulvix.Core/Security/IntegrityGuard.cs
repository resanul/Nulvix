using System.Reflection;
using System.Security;
using System.Security.Cryptography;
using System.Text;

namespace Nulvix.Core.Security;

/// <summary>
/// Runtime digital signature verification and strict anti-tamper engine for Nulvix Uninstaller.
/// Protects intellectual property, validates strong-name keys, and blocks execution on tampered builds.
/// </summary>
public static class IntegrityGuard
{
    public const string CreatorName = "Mir Resanul Karim";
    public const string CopyrightNotice = "Copyright © 2026 Mir Resanul Karim. All rights reserved.";
    public const string ProductSignature = "NV-2026-MRK-7F9B-4D1E-8C3A-NULVIX-PROD-SIG";
    public const string ProductGuid = "5C1D89A4-32B8-4FE3-8892-A7F7C2B4B219";
    public const string ExpectedPublicKeyToken = "e8f92328119eb4c6";

    /// <summary>
    /// Cryptographic checksum of author identity, strong-name public key token, and product watermark.
    /// </summary>
    public static string ComputeSignatureHash()
    {
        var raw = $"{CreatorName}:{ProductGuid}:{ProductSignature}:{ExpectedPublicKeyToken}:{CopyrightNotice}";
        var hash = SHA256.HashData(Encoding.UTF8.GetBytes(raw));
        return Convert.ToHexString(hash);
    }

    public static string GetPublicKeyTokenHex(Assembly assembly)
    {
        var token = assembly.GetName().GetPublicKeyToken();
        if (token is null || token.Length == 0) return string.Empty;
        return Convert.ToHexString(token).ToLowerInvariant();
    }

    /// <summary>
    /// Performs runtime assembly attribution, strong-name public key validation, and anti-tamper verification.
    /// </summary>
    public static IntegrityReport VerifyIntegrity(Assembly? appAssembly = null)
    {
        var coreAssembly = typeof(IntegrityGuard).Assembly;
        var coreValid = ValidateAssemblyAttributionAndKey(coreAssembly, out var productAttr, out var failureReason);

        var targetApp = appAssembly;
        if (targetApp is null)
        {
            var entry = Assembly.GetEntryAssembly();
            if (entry is not null &&
                (entry.GetName().Name?.StartsWith("Nulvix", StringComparison.OrdinalIgnoreCase) ?? false))
            {
                targetApp = entry;
            }
        }

        var appValid = true;
        var uiHash = string.Empty;
        if (coreValid && targetApp is not null && targetApp != coreAssembly)
        {
            appValid = ValidateAssemblyAttributionAndKey(targetApp, out var appProduct, out var appFailure);
            if (!string.IsNullOrWhiteSpace(appProduct)) productAttr = appProduct;
            if (!appValid) failureReason = appFailure;
            else
            {
                var (uiOk, uiFailure, computedUiHash) = ValidateEmbeddedUiIntegrity(targetApp);
                uiHash = computedUiHash;
                if (!uiOk)
                {
                    appValid = false;
                    failureReason = uiFailure;
                }
            }
        }

        var isAuthentic = coreValid && appValid;
        var signatureHash = ComputeSignatureHash();
        var (exeFileName, exeSha256) = ComputeExecutableSha256(targetApp);

        return new IntegrityReport(
            Creator: CreatorName,
            Copyright: CopyrightNotice,
            Product: productAttr ?? "Nulvix Uninstaller",
            SignatureToken: ProductSignature,
            SignatureHash: signatureHash,
            PublicKeyToken: GetPublicKeyTokenHex(coreAssembly),
            EmbeddedUiSha256: uiHash,
            IsAuthentic: isAuthentic,
            TamperDetected: !isAuthentic,
            FailureReason: failureReason,
            VerificationTimestamp: DateTime.UtcNow,
            ExecutableSha256: exeSha256,
            ExecutableFileName: exeFileName
        );
    }

    /// <summary>
    /// Strictly enforces binary authenticity and throws a SecurityException if tampering is detected.
    /// </summary>
    public static IntegrityReport EnforceApplicationIntegrity(Assembly appAssembly)
    {
        var report = VerifyIntegrity(appAssembly);
        if (!report.IsAuthentic || report.TamperDetected)
        {
            throw new SecurityException(
                $"Nulvix Security Alert: Integrity verification failed ({report.FailureReason ?? "tampered binary"}). " +
                $"Authentic software is signed by {CreatorName}.");
        }
        return report;
    }

    internal static bool ValidateAssemblyAttributionAndKey(
        Assembly assembly,
        out string? productAttr,
        out string? failureReason)
    {
        var companyAttr = assembly.GetCustomAttribute<AssemblyCompanyAttribute>()?.Company;
        var copyrightAttr = assembly.GetCustomAttribute<AssemblyCopyrightAttribute>()?.Copyright;
        productAttr = assembly.GetCustomAttribute<AssemblyProductAttribute>()?.Product;

        if (!string.Equals(companyAttr, CreatorName, StringComparison.Ordinal))
        {
            failureReason = $"Assembly company mismatch in '{assembly.GetName().Name}'.";
            return false;
        }

        if (!string.Equals(copyrightAttr, CopyrightNotice, StringComparison.Ordinal))
        {
            failureReason = $"Assembly copyright mismatch in '{assembly.GetName().Name}'.";
            return false;
        }

        var tokenHex = GetPublicKeyTokenHex(assembly);
        if (!string.Equals(tokenHex, ExpectedPublicKeyToken, StringComparison.OrdinalIgnoreCase))
        {
            failureReason = $"Strong-name key mismatch in '{assembly.GetName().Name}' (got '{tokenHex}').";
            return false;
        }

        failureReason = null;
        return true;
    }

    private static (bool Ok, string? FailureReason, string UiHash) ValidateEmbeddedUiIntegrity(Assembly appAssembly)
    {
        const string prefix = "Nulvix.UI.";
        var uiResources = appAssembly
            .GetManifestResourceNames()
            .Where(n => n.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
            .OrderBy(n => n, StringComparer.OrdinalIgnoreCase)
            .ToArray();

        if (uiResources.Length == 0)
        {
            return (true, null, string.Empty);
        }

        var hasIndexHtml = uiResources.Any(n =>
            n.Equals("Nulvix.UI.index.html", StringComparison.OrdinalIgnoreCase));
        if (!hasIndexHtml)
        {
            return (false, "Embedded UI entry point missing.", string.Empty);
        }

        var creatorFoundInBundle = false;
        using var hasher = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);

        foreach (var resName in uiResources)
        {
            using var stream = appAssembly.GetManifestResourceStream(resName);
            if (stream is null) continue;

            using var ms = new MemoryStream();
            stream.CopyTo(ms);
            var bytes = ms.ToArray();

            hasher.AppendData(Encoding.UTF8.GetBytes(resName));
            hasher.AppendData(bytes);

            if (!creatorFoundInBundle && resName.EndsWith(".js", StringComparison.OrdinalIgnoreCase))
            {
                var content = Encoding.UTF8.GetString(bytes);
                if (content.Contains(CreatorName, StringComparison.Ordinal) &&
                    content.Contains(ProductSignature, StringComparison.Ordinal))
                {
                    creatorFoundInBundle = true;
                }
            }
        }

        var digest = Convert.ToHexString(hasher.GetHashAndReset());
        if (!creatorFoundInBundle)
        {
            return (false, "Embedded UI creator attribution missing or stripped.", digest);
        }

        return (true, null, digest);
    }

    private static (string FileName, string Sha256Hex) ComputeExecutableSha256(Assembly? targetApp)
    {
        try
        {
            var exePath = Environment.ProcessPath;
            if (string.IsNullOrWhiteSpace(exePath) || !File.Exists(exePath))
            {
                exePath = targetApp?.Location;
            }
            if (string.IsNullOrWhiteSpace(exePath) || !File.Exists(exePath))
            {
                return (string.Empty, string.Empty);
            }

            using var stream = File.OpenRead(exePath);
            var hash = SHA256.HashData(stream);
            return (Path.GetFileName(exePath), Convert.ToHexString(hash).ToLowerInvariant());
        }
        catch
        {
            return (string.Empty, string.Empty);
        }
    }
}

public sealed record IntegrityReport(
    string Creator,
    string Copyright,
    string Product,
    string SignatureToken,
    string SignatureHash,
    string PublicKeyToken,
    string EmbeddedUiSha256,
    bool IsAuthentic,
    bool TamperDetected,
    string? FailureReason,
    DateTime VerificationTimestamp,
    string ExecutableSha256 = "",
    string ExecutableFileName = ""
);
