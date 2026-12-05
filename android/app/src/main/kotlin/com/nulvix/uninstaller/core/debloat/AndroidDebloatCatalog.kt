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
            id = "meta-services",
            displayName = "Meta Services",
            packageName = "com.facebook.services",
            oemScope = "Cross-OEM Preload",
            safetyTier = DebloatSafetyTier.Safe,
            description = "Background Meta push and companion service preloaded on retail devices."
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
            id = "samsung-game-launcher",
            displayName = "Samsung Gaming Hub / Game Launcher",
            packageName = "com.samsung.android.game.gamehome",
            oemScope = "Samsung OneUI",
            safetyTier = DebloatSafetyTier.Safe,
            description = "Preloaded game discovery hub with promotional recommendations."
        ),
        DebloatCandidate(
            id = "samsung-free-spage",
            displayName = "Samsung Free / O News Feed",
            packageName = "com.samsung.android.app.spage",
            oemScope = "Samsung OneUI",
            safetyTier = DebloatSafetyTier.Safe,
            description = "Left-swipe home feed and ad news aggregator on OneUI Launcher."
        ),
        DebloatCandidate(
            id = "samsung-ar-emoji",
            displayName = "Samsung AR Zone / Emoji",
            packageName = "com.samsung.android.aremoji",
            oemScope = "Samsung OneUI",
            safetyTier = DebloatSafetyTier.Review,
            description = "AR sticker pack; review if you use Galaxy Camera AR filters."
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
            id = "xiaomi-daemon",
            displayName = "MIUI Telemetry Daemon",
            packageName = "com.miui.daemon",
            oemScope = "Xiaomi / HyperOS",
            safetyTier = DebloatSafetyTier.Safe,
            description = "Background usage logging service shipped in MIUI and HyperOS."
        ),
        DebloatCandidate(
            id = "xiaomi-joyose",
            displayName = "Xiaomi Joyose Service",
            packageName = "com.xiaomi.joyose",
            oemScope = "Xiaomi / HyperOS",
            safetyTier = DebloatSafetyTier.Review,
            description = "Cloud configuration and game-turbo helper; review on gaming devices."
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
            id = "oppo-heytap-browser",
            displayName = "HeyTap Internet Browser",
            packageName = "com.heytap.browser",
            oemScope = "OPPO / OnePlus / Realme",
            safetyTier = DebloatSafetyTier.Safe,
            description = "Preloaded OEM browser with news cards; safe if Chrome or Firefox is installed."
        ),
        DebloatCandidate(
            id = "oplus-games",
            displayName = "ColorOS / OxygenOS Games Space",
            packageName = "com.oplus.games",
            oemScope = "OPPO / OnePlus / Realme",
            safetyTier = DebloatSafetyTier.Review,
            description = "Game overlay and recommendations hub; review if you use per-game profiles."
        ),
        DebloatCandidate(
            id = "motorola-notifications",
            displayName = "Moto Feedback & Promotional Tips",
            packageName = "com.motorola.ccc.notification",
            oemScope = "Motorola / Lenovo",
            safetyTier = DebloatSafetyTier.Safe,
            description = "OEM promotional notifications and device survey agent."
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
            id = "carrier-ironsource-oobe",
            displayName = "Carrier AppSelector OOBE",
            packageName = "com.ironsource.appcloud.oobe",
            oemScope = "Carrier Preload",
            safetyTier = DebloatSafetyTier.Safe,
            description = "Carrier app install prompt triggered on first boot or SIM swap."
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
            id = "protected-play-store",
            displayName = "Google Play Store",
            packageName = "com.android.vending",
            oemScope = "Android Core",
            safetyTier = DebloatSafetyTier.Protected,
            description = "Core app licensing and Play Integrity provider — permanently locked."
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

    fun distinctOemScopes(): List<String> =
        presets.map { it.oemScope }.distinct()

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

    fun buildBatchScript(packageNames: Collection<String>): String {
        val unique = packageNames.map { it.trim() }.filter { it.isNotEmpty() }.distinct()
        require(unique.isNotEmpty()) {
            "At least one Android package is required to generate a debloat script."
        }
        val lines = mutableListOf(
            "#!/system/bin/sh",
            "# Nulvix Mobile Rootless ADB Debloat Script",
            "# Run from host: adb shell < nulvix-debloat.sh",
            ""
        )
        for (pkg in unique) {
            val uninstall = buildUninstallCommand(pkg)
            val restore = buildRestoreCommand(pkg)
            lines += uninstall
            lines += "# Restore: $restore"
        }
        lines += ""
        return lines.joinToString("\n")
    }
}
