using System.Security;
using Xunit;
using Nulvix.Core.Security;

namespace Nulvix.Tests;

public class IntegrityGuardTests
{
    [Fact]
    public void IntegrityGuard_HasValidCreatorAndCopyright()
    {
        Assert.Equal("Mir Resanul Karim", IntegrityGuard.CreatorName);
        Assert.Contains("Mir Resanul Karim", IntegrityGuard.CopyrightNotice);
        Assert.False(string.IsNullOrWhiteSpace(IntegrityGuard.ProductSignature));
        Assert.Equal("e8f92328119eb4c6", IntegrityGuard.ExpectedPublicKeyToken);
    }

    [Fact]
    public void ComputeSignatureHash_ReturnsDeterministicSha256Hex()
    {
        var hash1 = IntegrityGuard.ComputeSignatureHash();
        var hash2 = IntegrityGuard.ComputeSignatureHash();

        Assert.NotNull(hash1);
        Assert.Equal(64, hash1.Length);
        Assert.Equal(hash1, hash2);
    }

    [Fact]
    public void VerifyIntegrity_ValidatesAuthenticityAndStrongNameKey()
    {
        var report = IntegrityGuard.VerifyIntegrity();

        Assert.NotNull(report);
        Assert.Equal(IntegrityGuard.CreatorName, report.Creator);
        Assert.Equal(IntegrityGuard.ProductSignature, report.SignatureToken);
        Assert.Equal(IntegrityGuard.ExpectedPublicKeyToken, report.PublicKeyToken);
        Assert.True(report.IsAuthentic, "Assembly attributes and strong-name key must match Mir Resanul Karim.");
        Assert.False(report.TamperDetected, "No tampering should be detected on unmodified build.");
        Assert.Null(report.FailureReason);
    }

    [Fact]
    public void VerifyIntegrity_ComputesCurrentExecutableSha256()
    {
        var report = IntegrityGuard.VerifyIntegrity();

        Assert.False(string.IsNullOrWhiteSpace(report.ExecutableFileName));
        Assert.Equal(64, report.ExecutableSha256.Length);
        Assert.Matches("^[a-f0-9]{64}$", report.ExecutableSha256);
    }

    [Fact]
    public void EnforceApplicationIntegrity_BlocksForeignOrTamperedAssembly()
    {
        var ex = Assert.Throws<SecurityException>(() =>
            IntegrityGuard.EnforceApplicationIntegrity(typeof(string).Assembly));

        Assert.Contains("Integrity verification failed", ex.Message);
    }
}
