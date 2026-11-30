# ZeroTrace — Persistent Project State & Checkpoint Ledger

> **Purpose**: This file acts as the persistent single-source-of-truth (SSOT) memory ledger for ZeroTrace. Whenever any AI agent, subagent, or session is restarted, interrupted, or hits a model error/token limit, **execution must immediately resume from the exact checkpoint recorded below** without repeating completed work.

---

## 📌 Executive Summary & Architecture Status

- **Project Name:** ZeroTrace Uninstaller & Residual Cleaner
- **Repository:** `https://github.com/resanul/ZeroTrace.git`
- **Current Target Branch:** `main`
- **Active Release Version:** `v1.0.2` (Tagged on GitHub, One-Click Windows Setup Installer `.exe` with `shellexec` launch + Portable ZIP)
- **Local Directory:** `I:\AI\Uninstaller`
- **Author:** Mir Resanul Karim
- **Vercel Production Domain:** `https://zerotrace.vercel.app`

---

## 🚦 Phase-by-Phase Progress & Checkpoint Status

| Phase | Description | Status | Verification / Artifact |
|---|---|---|---|
| **Phase 1: Core Engine** | ARP Registry, MSI, UWP, Winget, ETW Monitor, Restart Manager Unlocker, Quarantine Rollback | ✅ **COMPLETED** | 36/36 Unit Tests Passing (`tests/ZeroTrace.Tests`) |
| **Phase 2: Desktop Shell** | .NET 8 WinForms Host + WebView2 + React 19 UI with resizable columns & dark theme | ✅ **COMPLETED** | Verified via live WebView2 integration (`ZeroTrace.exe`) |
| **Phase 3: Browser Extensions** | Multi-browser extension manager (Chrome, Edge, Brave, Firefox) with profile scanning & batch removal | ✅ **COMPLETED** | Tested across all 4 browser families |
| **Phase 4: Standalone Exe & Setup** | Self-contained Windows Setup Installer (`ZeroTrace-Setup-v1.0.0.exe`, 55 MB) + portable ZIP without Node/npm/.NET dependencies | ✅ **COMPLETED** | `publish/ZeroTrace-Setup-v1.0.0.exe` (55.2 MB) & `publish/ZeroTrace-v1.0.0-win-x64.zip` (82.8 MB) |
| **Phase 5: SEO Website** | Static Pre-Rendering (SSG), 5 SEO routes, JSON-LD schemas (`SoftwareApplication`, `FAQPage`, `HowTo`), `sitemap.xml`, `robots.txt` | ✅ **COMPLETED** | Built via `npm run build` in `website/` (3.0s) |
| **Phase 6: Vercel Deploy & Audit** | `vercel.json` security headers, immutable caching, cleanUrls, and GitHub sync for automatic Vercel build | ✅ **COMPLETED** | Synced to `main` branch |
| **Phase 7: E2E Verification** | Automated 4-tier Puppeteer/Chrome headless test suite running 96 tests (Tier 1-4) + Lighthouse 100/100 | ✅ **COMPLETED** | 93 passed, 0 failed, 3 skips (`website/tests/e2e`) |

---

## 🔁 Auto-Resume & Failover Protocol (Crash/Limit Protection)

If any agent, subagent, or process encounters an error (such as token timeout, model unavailable, or crash):

1. **Step 1 - Read Checkpoint**: Inspect `.zerotrace_checkpoint.json` and this `PROJECT_STATE.md` to see the current active milestone.
2. **Step 2 - Verify Working Tree**: Run `git status` and check if build artifacts are intact.
3. **Step 3 - Resume Without Asking**: If an active milestone was interrupted, do NOT restart from scratch. Pick up directly at the interrupted milestone and execute the next command immediately.
4. **Step 4 - Run Recovery Script**: Execute `powershell scripts/resume_checkpoint.ps1` to test the environment and confirm readiness.
5. **Step 5 - Update Ledger**: Once any future milestone completes, immediately update this ledger and `.zerotrace_checkpoint.json`.
