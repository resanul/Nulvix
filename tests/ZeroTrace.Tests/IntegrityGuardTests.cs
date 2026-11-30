using Xunit;
using ZeroTrace.Core.Security;

namespace ZeroTrace.Tests;

public class IntegrityGuardTests
{
    [Fact]
    public void IntegrityGuard_HasValidCreatorAndCopyright()
    {
        Assert.Equal("Mir Resanul Karim", IntegrityGuard.CreatorName);
        Assert.Contains("Mir Resanul Karim", IntegrityGuard.CopyrightNotice);
        Assert.False(string.IsNullOrWhiteSpace(IntegrityGuard.ProductSignature));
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
    public void VerifyIntegrity_ValidatesAuthenticity()
    {
        var report = IntegrityGuard.VerifyIntegrity();

        Assert.NotNull(report);
        Assert.Equal(IntegrityGuard.CreatorName, report.Creator);
        Assert.Equal(IntegrityGuard.ProductSignature, report.SignatureToken);
        Assert.True(report.IsAuthentic, "Assembly attributes must match Mir Resanul Karim.");
        Assert.False(report.TamperDetected, "No tampering should be detected on unmodified build.");
    }
}
