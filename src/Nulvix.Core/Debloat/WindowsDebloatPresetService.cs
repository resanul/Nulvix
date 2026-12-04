using Nulvix.Core.Models;

namespace Nulvix.Core.Debloat;

/// <summary>
/// Provides curated, conservative Windows 11 bloatware and OEM trialware presets.
/// Never targets critical OS infrastructure (Microsoft Store, Edge WebView2, Defender, Shell, or Settings).
/// </summary>
public sealed class WindowsDebloatPresetService
{
    private sealed record PresetRule(
        string Id,
        string DisplayName,
        string PackagePattern,
        DebloatCategory Category,
        string Description,
        string SafetyNote,
        Func<InstalledApp, bool> Matcher);

    private static readonly IReadOnlyList<PresetRule> Rules =
    [
        new(
            "clipchamp",
            "Microsoft Clipchamp",
            "Clipchamp.Clipchamp",
            DebloatCategory.SafeBloatware,
            "Bundled cloud video editor pre-installed on Windows 11.",
            "Safe to remove unless you edit videos in Clipchamp. Can be reinstalled anytime from Microsoft Store.",
            app => MatchesAny(app, "Clipchamp.Clipchamp", "Microsoft Clipchamp")),
        new(
            "solitaire",
            "Microsoft Solitaire Collection",
            "Microsoft.MicrosoftSolitaireCollection",
            DebloatCategory.SafeBloatware,
            "Ad-supported bundled card game suite.",
            "100% safe to remove; does not affect Xbox sign-in or gaming services.",
            app => MatchesAny(app, "MicrosoftSolitaireCollection", "Solitaire Collection")),
        new(
            "bing-news",
            "Microsoft News (Bing News)",
            "Microsoft.BingNews",
            DebloatCategory.SafeBloatware,
            "Background news feed and Windows Widget data fetcher.",
            "Safe to remove; eliminates background news polling.",
            app => MatchesAny(app, "Microsoft.BingNews", "Microsoft News")),
        new(
            "bing-weather",
            "MSN Weather (Bing Weather)",
            "Microsoft.BingWeather",
            DebloatCategory.SafeBloatware,
            "Bundled weather client and live tile background task.",
            "Safe to remove if you check weather in a browser instead.",
            app => MatchesAny(app, "Microsoft.BingWeather", "MSN Weather")),
        new(
            "teams-consumer",
            "Microsoft Teams (Personal Chat)",
            "MicrosoftTeams",
            DebloatCategory.SafeBloatware,
            "Pre-installed consumer Chat / Teams Store package on Windows 11 Home/Pro.",
            "Safe to remove if you do not use Personal Teams; does not remove classic Work/School desktop Teams unless matched separately.",
            app => app.Source == AppSource.AppxUwp && MatchesAny(app, "MicrosoftTeams", "MSTeams")),
        new(
            "cortana",
            "Cortana Legacy Assistant",
            "Microsoft.549981C3F5F10",
            DebloatCategory.SafeBloatware,
            "Deprecated Cortana Store application package.",
            "Safe to remove; Windows Search works independently without Cortana.",
            app => MatchesAny(app, "549981C3F5F10", "Cortana")),
        new(
            "tips",
            "Microsoft Tips (Get Started)",
            "Microsoft.Getstarted",
            DebloatCategory.SafeBloatware,
            "Built-in Windows 11 onboarding tips and feature promo notifications.",
            "Safe to remove; reduces promo toast notifications.",
            app => MatchesAny(app, "Microsoft.Getstarted", "Microsoft Tips", "Get Started")),
        new(
            "feedback-hub",
            "Feedback Hub",
            "Microsoft.WindowsFeedbackHub",
            DebloatCategory.OptionalMicrosoft,
            "Microsoft diagnostic feedback reporting tool.",
            "Safe to remove for privacy/minimal installs; skip if you participate in Windows Insider feedback.",
            app => MatchesAny(app, "WindowsFeedbackHub", "Feedback Hub")),
        new(
            "mixed-reality",
            "Mixed Reality Portal",
            "Microsoft.MixedReality.Portal",
            DebloatCategory.OptionalMicrosoft,
            "Legacy Windows Mixed Reality VR headset companion.",
            "Safe to remove unless you use a Windows Mixed Reality VR headset.",
            app => MatchesAny(app, "MixedReality.Portal", "Mixed Reality Portal")),
        new(
            "power-automate",
            "Power Automate Desktop (Inbox)",
            "Microsoft.PowerAutomateDesktop",
            DebloatCategory.OptionalMicrosoft,
            "Pre-bundled RPA desktop automation app in Windows 11.",
            "Safe to remove unless you actively run Power Automate desktop flows.",
            app => MatchesAny(app, "PowerAutomateDesktop", "Power Automate")),
        new(
            "dev-home",
            "Microsoft Dev Home (Preview)",
            "Microsoft.Windows.DevHome",
            DebloatCategory.OptionalMicrosoft,
            "Optional Windows developer dashboard and widget host.",
            "Safe to remove if unused; affects no local SDKs or terminals.",
            app => MatchesAny(app, "Windows.DevHome", "Dev Home")),
        new(
            "mcafee-oem",
            "McAfee LiveSafe / OEM Security Trial",
            "*McAfee*",
            DebloatCategory.OemTrialware,
            "Pre-installed OEM antivirus trialware with aggressive renewal popups.",
            "Recommended removal for clean systems using built-in Windows Security (Defender).",
            app => MatchesAny(app, "McAfee")),
        new(
            "linkedin-stub",
            "LinkedIn / TikTok / Instagram OEM Stubs",
            "*LinkedIn*|*TikTok*|*Instagram*",
            DebloatCategory.OemTrialware,
            "Sponsored Start Menu web wrapper stubs installed on fresh Windows images.",
            "100% safe to remove; clears Start Menu promo tiles cleanly.",
            app => app.Source == AppSource.AppxUwp && MatchesAny(app, "LinkedInforWindows", "ByteDance", "Facebook.Instagram")),
        new(
            "dropbox-oem",
            "Dropbox Promotion / OEM Sync Stub",
            "Dropbox*",
            DebloatCategory.OemTrialware,
            "Pre-bundled OEM Dropbox promotion client.",
            "Safe to remove if you do not use Dropbox desktop sync.",
            app => MatchesAny(app, "DropboxOEM", "Dropbox promotion"))
    ];

    public IReadOnlyList<DebloatPresetItem> EvaluatePresets(IReadOnlyList<InstalledApp> installedApps)
    {
        var evaluated = new List<DebloatPresetItem>(Rules.Count);

        foreach (var rule in Rules)
        {
            var matched = installedApps.FirstOrDefault(app => !IsCoreOsProtected(app) && rule.Matcher(app));
            evaluated.Add(new DebloatPresetItem(
                Id: rule.Id,
                DisplayName: rule.DisplayName,
                PackagePattern: rule.PackagePattern,
                Category: rule.Category,
                Description: rule.Description,
                SafetyNote: rule.SafetyNote,
                IsInstalled: matched is not null,
                MatchedApp: matched));
        }

        return evaluated
            .OrderByDescending(p => p.IsInstalled)
            .ThenBy(p => p.Category)
            .ThenBy(p => p.DisplayName, StringComparer.OrdinalIgnoreCase)
            .ToList();
    }

    private static bool IsCoreOsProtected(InstalledApp app)
    {
        var text = $"{app.DisplayName} {app.PackageFullName} {app.PackageFamilyName}";
        return text.Contains("WindowsStore", StringComparison.OrdinalIgnoreCase)
            || text.Contains("WebView2", StringComparison.OrdinalIgnoreCase)
            || text.Contains("SecHealthUI", StringComparison.OrdinalIgnoreCase)
            || text.Contains("DesktopAppInstaller", StringComparison.OrdinalIgnoreCase);
    }

    private static bool MatchesAny(InstalledApp app, params string[] tokens)
    {
        var haystack = $"{app.DisplayName}|{app.PackageFamilyName}|{app.PackageFullName}|{app.Id}";
        foreach (var token in tokens)
        {
            if (haystack.Contains(token, StringComparison.OrdinalIgnoreCase))
                return true;
        }
        return false;
    }
}
