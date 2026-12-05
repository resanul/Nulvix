package com.nulvix.uninstaller.core.debloat

import com.nulvix.uninstaller.core.model.DebloatCandidate
import com.nulvix.uninstaller.core.model.DebloatSafetyTier
import com.nulvix.uninstaller.core.safety.AndroidSafetyGuard

object AndroidDebloatCatalog {
    val presets: List<DebloatCandidate> = listOf(
        DebloatCandidate(
            id = "meta-app-installer",
            displayName = "Meta / Facebook App Installer Stub",
            packageName = "com.facebook.system",
            oemScope = "Cross-OEM Preload",
            safetyTier = DebloatSafetyTier.Safe,
            description = "Background stub used to silent-update preloaded Facebook apps."
        ),
        DebloatCandidate(
            id = "meta-app-manager",
            displayName = "Meta App Manager",
            packageName = "com.facebook.appmanager",
            oemScope = "Cross-OEM Preload",
            safetyTier = DebloatSafetyTier.Safe,
            description = "Telemetry and stub updater component shipped by OEMs."
        ),
        DebloatCandidate(
            id = "samsung-bixby-agent",
            displayName = "Bixby Voice Wakeup",
            packageName = "com.samsung.android.bixby.agent",
            oemScope = "Samsung OneUI",
            safetyTier = DebloatSafetyTier.Safe,
            description = "Voice assistant agent; safe to remove if using Google Assistant or Gemini."
        ),
        DebloatCandidate(
            id = "samsung-global-goals",
            displayName = "Samsung Global Goals",
            packageName = "com.samsung.sree",
            oemScope = "Samsung OneUI",
            safetyTier = DebloatSafetyTier.Safe,
            description = "Promotional charity/lockscreen ad widget preloaded on Galaxy devices."
        ),
        DebloatCandidate(
            id = "xiaomi-msa",
            displayName = "MIUI System Ads (MSA)",
            packageName = "com.miui.msa.global",
            oemScope = "Xiaomi / HyperOS",
            safetyTier = DebloatSafetyTier.Safe,
            description = "System ad delivery service for Xiaomi Security and Cleaner screens."
        ),
        DebloatCandidate(
            id = "xiaomi-analytics",
            displayName = "MIUI Analytics Daemon",
            packageName = "com.miui.analytics",
            oemScope = "Xiaomi / HyperOS",
            safetyTier = DebloatSafetyTier.Safe,
            description = "Diagnostic & ad telemetry collector."
        ),
        DebloatCandidate(
            id = "oppo-heytap-market",
            displayName = "HeyTap App Picks / Market",
            packageName = "com.heytap.market",
            oemScope = "OPPO / OnePlus / Realme",
            safetyTier = DebloatSafetyTier.Review,
            description = "Secondary OEM store; review before removing if you rely on OEM theme updates."
        ),
        DebloatCandidate(
            id = "carrier-appcloud",
            displayName = "Carrier / OEM AppCloud Recommendations",
            packageName = "com.aura.oobe.samsung",
            oemScope = "Carrier Preload",
            safetyTier = DebloatSafetyTier.Safe,
            description = "Suggested app carousel triggered after setup and OS updates."
        ),
        DebloatCandidate(
            id = "protected-play-services",
            displayName = "Google Play Services",
            packageName = "com.google.android.gms",
            oemScope = "Android Core",
            safetyTier = DebloatSafetyTier.Protected,
            description = "Critical OS dependency — blocked by Nulvix safety guard to avoid app crashes."
        ),
        DebloatCandidate(
            id = "protected-webview",
            displayName = "Android System WebView",
            packageName = "com.google.android.webview",
            oemScope = "Android Core",
            safetyTier = DebloatSafetyTier.Protected,
            description = "Essential embedded browser engine — permanently locked against removal."
        ),
        DebloatCandidate(
            id = "protected-systemui",
            displayName = "Android System UI",
            packageName = "com.android.systemui",
            oemScope = "Android Core",
            safetyTier = DebloatSafetyTier.Protected,
            description = "Status bar, lock screen & navigation shell — permanently locked against removal."
        )
    )

    fun matchInstalled(installedPackageNames: Set<String>): List<DebloatCandidate> =
        presets.map { item ->
            item.copy(isInstalled = item.packageName in installedPackageNames)
        }

    fun buildUninstallCommand(packageName: String): String {
        val trimmed = packageName.trim()
        require(AndroidSafetyGuard.isValidAndroidPackageName(trimmed)) {
            "Invalid Android package identifier: '$packageName'"
        }
        require(!AndroidSafetyGuard.isCriticalSystemPackage(trimmed)) {
            "Blocked critical Android system package: '$trimmed'"
        }
        return "pm uninstall --user 0 $trimmed"
    }

    fun buildRestoreCommand(packageName: String): String {
        val trimmed = packageName.trim()
        require(AndroidSafetyGuard.isValidAndroidPackageName(trimmed)) {
            "Invalid Android package identifier: '$packageName'"
        }
        return "cmd package install-existing $trimmed"
    }
}
