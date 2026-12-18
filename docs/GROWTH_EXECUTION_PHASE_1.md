# Nulvix Organic Growth Execution — Phase 1

**Status:** Working plan  
**Branch:** `growth/phase-1-organic-launch`  
**Product:** Nulvix Uninstaller for Windows 10/11 x64  
**Primary channels:** nulvix.tech, Microsoft Store, GitHub  
**Budget:** Organic / no paid ads  
**Planning window:** First 30 days after approval and publication

## 1. Growth objective

Build qualified global awareness and convert it into safe downloads, active users, useful feedback, and credible reviews. Optimize for retained users and trust—not vanity traffic or incentivized engagement.

## 2. Positioning

**Primary message:**  
**Nulvix is a free, privacy-first Windows uninstaller that helps you remove unwanted apps and review leftover files before cleanup—with a Quarantine Vault for recovery.**

**Supporting proof points (verify against the shipping build before publishing):**
- Windows 10/11 x64 support.
- Microsoft Store distribution and direct installer / portable distribution.
- Win32 and Microsoft Store app management.
- Preview-first residual scan with Safe / Review / Protected classifications.
- Quarantine and rollback workflow.
- Browser extension management and installation monitoring.

**Trust language:** Freeware; no ads; no telemetry (only publish while technically accurate). Do not call Nulvix open-source: the repository identifies the product as proprietary freeware.

**Avoid:** “best”, “#1”, “100% risk-free”, “guaranteed”, or competitor superiority claims unless supported by reproducible, current evidence. Never imply Microsoft endorsement beyond Store distribution.

## 3. P0 — Fix before broad promotion

1. Remove the unsupported superlative “Rated the best windows uninstaller” from the homepage title/hero copy.
2. Remove repetitive keyword-stuffed hero sentences. Use natural copy written for people.
3. Standardize the product tour count. The homepage currently refers to both a 14-step tour and a 15-step walkthrough.
4. Audit every competitor comparison against the current versions and published feature tiers. Add “checked on” dates and link primary vendor sources; remove unverifiable claims.
5. Standardize all version references (current public release identified in repository/website: v1.3.5 at audit time). Update stale FAQ, screenshots, and comparison captions when needed.
6. Clarify platform status: Windows is currently downloadable; Linux and Android are roadmap/previews, not generally available downloads.
7. Check the homepage's direct-download and Microsoft Store buttons on desktop and mobile. Make the recommended Store path and direct download clearly distinguishable.
8. Confirm checksum values against the actual release assets before every release; do not copy old hashes forward.
9. Ensure privacy, security reporting, licensing, support/contact and changelog links are visible and current.
10. Verify analytics consent/privacy language before adding any new tracking. Prefer privacy-respecting aggregate measurement.

## 4. Channel execution

### Website — conversion and search
- Keep one clear H1 describing the product and platform.
- Use a concise hero: what it does, who it is for, why it is trustworthy, and two clear CTAs.
- Add a short “How safe cleanup works” section explaining preview, Protected items, quarantine and restore.
- Add an FAQ for compatibility, Store vs direct installer, portable mode, telemetry, uninstall safety, rollback, and update cadence.
- Add unique title/description and canonical URL to every guide/comparison page.
- Add contextual internal links between relevant guides, feature pages, download section and changelog.
- Add descriptive alt text to real screenshots.
- Connect Google Search Console and a privacy-conscious analytics solution; establish baseline before setting traffic targets.
- Track CTA clicks separately for Microsoft Store, setup installer, portable ZIP, and GitHub release page.

### Microsoft Store — listing conversion
- Review title, short description, long description, category, tags, supported OS and screenshots in Partner Center.
- Lead with user outcomes and safety; avoid keyword repetition.
- Use screenshots that show actual current UI, with short captions and consistent dimensions.
- Make the first screenshot communicate the core app list + uninstall workflow; follow with residual preview, Quarantine/Undo and browser extensions.
- Ask only genuine users for honest feedback; never buy, incentivize, or gate reviews.
- Review Store analytics weekly: impressions, page views, acquisition, installs, conversion, markets, ratings and crashes (where available).

### GitHub — trust and community
- Keep the repository description aligned with the actual license: proprietary freeware, not open-source.
- Keep README version, release links, supported OS, checksums and screenshots synchronized with the latest release.
- Add issue templates for bug reports and feature requests, with OS version, app version, reproducibility steps and logs guidance (no secrets or personal data).
- Add a Discussions welcome/FAQ area if enabled.
- Publish concise release notes: user impact, compatibility, security fixes, known issues and checksums.
- Respond respectfully to issues and close the loop with release references.

### Organic distribution
- YouTube: short product walkthroughs and focused tutorials; show real UI and safe workflows.
- Reddit: participate in relevant Windows/help communities only where self-promotion is allowed; disclose maker affiliation and answer the question first.
- LinkedIn/X: publish build notes, security/trust explanations, feature demos and user-requested improvements.
- Product Hunt: prepare a coordinated relaunch only after verifying current listing status and eligibility. Do not ask for vote manipulation or mass upvoting.
- Reviewers/bloggers: offer a genuine product walkthrough and accurate fact sheet; no payment or review conditions under this organic plan.

## 5. 30-day publishing calendar

| Week | Content | Channel | CTA |
|---|---|---|---|
| 1 | “How to uninstall Windows apps and review leftovers safely” | Website guide | Store / download |
| 1 | 60–90 sec Nulvix overview using current UI | YouTube | Website |
| 1 | Product introduction with transparent maker disclosure | LinkedIn | Website |
| 2 | Residual scan: Safe vs Review vs Protected explained | YouTube + website | Download |
| 2 | Quarantine Vault and rollback demonstration | YouTube + GitHub | Download |
| 2 | Helpful answers to relevant Windows uninstall questions | Reddit | Only when relevant |
| 3 | Browser extension cleanup across supported browsers | Website + short video | Download |
| 3 | Release engineering, checksums and trust model | GitHub + LinkedIn | Security page |
| 4 | Installation monitor / ETW explained in plain language | Website + YouTube | Download |
| 4 | “What Nulvix does not do” privacy and safety post | LinkedIn + website | Store |
| 4 | Monthly changelog and community feedback summary | GitHub | Issues / Discussions |

Do not publish a feature demonstration until it has been verified in the current public build.

## 6. Measurement framework

Establish a baseline first. Do not claim growth until source analytics confirm it.

| KPI | Definition | Review |
|---|---|---|
| Qualified website sessions | Sessions reaching product/download content | Weekly |
| Store conversion | Store acquisitions divided by Store page views, per Partner Center definition | Weekly |
| Download intent | CTA clicks by channel and asset | Weekly |
| Install / active usage | Only if measured accurately and disclosed appropriately | Monthly |
| GitHub health | Stars, forks, issues, discussions, release downloads | Weekly |
| User sentiment | Genuine reviews, issue themes, support feedback | Weekly |
| Retention | Returning users, only if privacy-compliant measurement exists | Monthly |

Use UTM parameters for campaign links, for example:
- `utm_source=youtube&utm_medium=organic_video&utm_campaign=phase1`
- `utm_source=reddit&utm_medium=community&utm_campaign=phase1`
- `utm_source=linkedin&utm_medium=organic_social&utm_campaign=phase1`

Never fabricate install counts, testimonials, reviews, rankings, benchmark results or user quotes.

## 7. Initial copy pack

### Short description
Free Windows 10 and 11 uninstaller with leftover scanning, preview-first cleanup and rollback—without ads or telemetry.

### Social bio
Nulvix is a privacy-first Windows uninstaller. Remove unwanted apps, review leftover files before cleanup, and restore quarantined items when needed. Freeware for Windows 10/11.

### Launch post
Meet Nulvix Uninstaller: a free Windows utility for removing unwanted desktop and Store apps, reviewing leftover files, and managing cleanup through a Quarantine Vault. It is built around a simple principle: show users what will be removed before they confirm. Nulvix is available through the Microsoft Store and the official website. I built it, so I welcome honest feedback, bug reports and feature requests.

## 8. Execution gates and ownership

- **Maker approval required:** live website copy changes, Store listing changes, release asset changes, public social posts, outreach and Product Hunt launch.
- **Technical verification required:** all feature, compatibility, privacy, security and competitor claims.
- **Access needed for measurement:** Google Search Console, website analytics, and Microsoft Partner Center reporting.
- **This document is a working execution plan, not evidence that external website or Store changes have already been made.**

## 9. Next actions

1. Approve the P0 website copy corrections and publish them through the website deployment workflow.
2. Review Store listing assets and copy in Partner Center.
3. Enable baseline Search Console and conversion measurement.
4. Publish the first tutorial and maker-disclosed introduction.
5. Review results after seven days and prioritize based on actual acquisition and feedback data.
