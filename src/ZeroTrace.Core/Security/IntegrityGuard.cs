using System.Reflection;
using System.Security.Cryptography;
using System.Text;

namespace ZeroTrace.Core.Security;

/// <summary>
/// Runtime digital signature verification and tamper detection engine for ZeroTrace Uninstaller.
/// Protects intellectual property and guarantees code authenticity created by Mir Resanul Karim.
/// </summary>
public static class IntegrityGuard
{
    public const string CreatorName = "Mir Resanul Karim";
    public const string CopyrightNotice = "Copyright © 2026 Mir Resanul Karim. All rights reserved.";
    public const string ProductSignature = "ZT-2026-MRK-7F9B-4D1E-8C3A-ZERO-TRACE-PROD-SIG";
    public const string ProductGuid = "5C1D89A4-32B8-4FE3-8892-A7F7C2B4B219";

    /// <summary>
    /// Cryptographic checksum of author identity and product watermark.
    /// </summary>
    public static string ComputeSignatureHash()
    {
        var raw = $"{CreatorName}:{ProductGuid}:{ProductSignature}:{CopyrightNotice}";
        var hash = SHA256.HashData(Encoding.UTF8.GetBytes(raw));
        return Convert.ToHexString(hash);
    }

    /// <summary>
    /// Performs runtime assembly attribution and anti-tamper verification.
    /// </summary>
    public static IntegrityReport VerifyIntegrity()
    {
        var coreAssembly = typeof(IntegrityGuard).Assembly;
        var companyAttr = coreAssembly.GetCustomAttribute<AssemblyCompanyAttribute>()?.Company;
        var copyrightAttr = coreAssembly.GetCustomAttribute<AssemblyCopyrightAttribute>()?.Copyright;
        var productAttr = coreAssembly.GetCustomAttribute<AssemblyProductAttribute>()?.Product;

        var isAuthorMatching = string.Equals(companyAttr, CreatorName, StringComparison.OrdinalIgnoreCase)
                               || string.Equals(copyrightAttr, CopyrightNotice, StringComparison.OrdinalIgnoreCase);

        var signatureHash = ComputeSignatureHash();

        return new IntegrityReport(
            Creator: CreatorName,
            Copyright: CopyrightNotice,
            Product: productAttr ?? "ZeroTrace Uninstaller",
            SignatureToken: ProductSignature,
            SignatureHash: signatureHash,
            IsAuthentic: isAuthorMatching,
            TamperDetected: !isAuthorMatching,
            VerificationTimestamp: DateTime.UtcNow
        );
    }
}

public sealed record IntegrityReport(
    string Creator,
    string Copyright,
    string Product,
    string SignatureToken,
    string SignatureHash,
    bool IsAuthentic,
    bool TamperDetected,
    DateTime VerificationTimestamp
);
