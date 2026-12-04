import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import {
  extractMetadata,
  extractVisibleText,
  findJsonLdByType,
  parseJsonLdBlocks,
  parseRobotsTxt,
  parseSitemapXml,
  resolveDistAssetFromUrlPath,
  walkFiles,
} from '../lib/assertions.mjs';
import {
  acquireTargetBaseUrl,
  launchLocalBrowser,
  runLighthouseAudit,
} from '../lib/browser.mjs';
import {
  CANONICAL_ROUTES,
  DIST_DIR,
  DOWNLOAD_URL,
  EXTRA_MEDIA_ASSETS,
  PRODUCT_TRUTH,
  REPO_URL,
  ROOT_VERCEL_JSON,
  SUB_ROUTES,
  WALKTHROUGH_SCREENSHOTS,
  WEBSITE_DIR,
  WEBSITE_VERCEL_JSON,
  resolveRouteHtmlPath,
  resolveSiteUrl,
} from '../lib/config.mjs';
import { loadVercelConfig, startDistServer } from '../lib/server.mjs';

function readRouteHtml(route) {
  const filePath = resolveRouteHtmlPath(route, DIST_DIR);
  assert.ok(filePath, `Missing pre-rendered HTML for route "${route}" in ${DIST_DIR}`);
  return fs.readFileSync(filePath, 'utf8');
}

describe('Tier 1 — Feature Coverage (42 Tests across F1–F7)', () => {
  describe('F1: Pre-rendered SEO Routes & Semantic HTML', () => {
    test('T1-F1-01: Pre-rendered HTML files exist for all 5 canonical routes + 404.html, and dist-ssr is removed', () => {
      for (const route of CANONICAL_ROUTES) {
        const htmlPath = resolveRouteHtmlPath(route, DIST_DIR);
        assert.ok(htmlPath, `Expected pre-rendered HTML file for route ${route} in ${DIST_DIR}`);
        const size = fs.statSync(htmlPath).size;
        assert.ok(size > 2048, `Expected ${htmlPath} to exceed 2048 bytes, got ${size}`);
      }

      const notFoundPath = path.join(DIST_DIR, '404.html');
      assert.ok(fs.existsSync(notFoundPath), `Expected ${notFoundPath} to exist`);
      assert.ok(fs.statSync(notFoundPath).size > 1024, 'Expected dist/404.html to be non-empty (> 1 KB)');

      const distSsrPath = path.join(WEBSITE_DIR, 'dist-ssr');
      assert.equal(fs.existsSync(distSsrPath), false, `Temporary SSR build folder ${distSsrPath} must not remain`);
    });

    test('T1-F1-02: Raw pre-rendered HTML on / contains complete semantic body without JS execution', () => {
      const html = readRouteHtml('/');
      const meta = extractMetadata(html);
      const rootEl = meta.root.querySelector('#root');
      assert.ok(rootEl, 'Expected #root element in dist/index.html');
      assert.ok(rootEl.innerHTML.trim().length > 500, 'Expected #root to contain pre-rendered HTML, not empty SPA shell');

      assert.ok(meta.root.querySelector('header'), 'Expected <header> in raw HTML');
      assert.ok(meta.root.querySelector('nav'), 'Expected <nav> in raw HTML');
      assert.ok(meta.root.querySelector('main'), 'Expected <main> in raw HTML');
      assert.ok(meta.root.querySelector('footer'), 'Expected <footer> in raw HTML');
      assert.ok(meta.h1s.length >= 1 && meta.h1s[0].length > 5, 'Expected non-empty <h1> in raw HTML');

      const visibleText = extractVisibleText(html);
      assert.ok(visibleText.length >= 1500, `Expected >= 1500 visible text chars on /, got ${visibleText.length}`);
      assert.match(visibleText, /Nulvix/i);
      assert.match(visibleText, /FAQ|Frequently Asked/i);
    });

    test('T1-F1-03: /revo-uninstaller-alternative pre-rendered route contains targeted comparison & metadata', () => {
      const html = readRouteHtml('/revo-uninstaller-alternative');
      const meta = extractMetadata(html);
      const visible = extractVisibleText(html);

      assert.match(meta.title, /revo/i, 'Title should target Revo Uninstaller alternative');
      assert.ok(meta.description.length > 40, 'Expected non-empty meta description');
      assert.ok(meta.h1s.some((h) => /revo/i.test(h)), 'Expected <h1> targeting Revo Uninstaller alternative');
      assert.match(visible, /Revo/i);
      assert.match(visible, /ETW|Install Monitor/i);
      assert.match(visible, /extension/i);
      assert.match(visible, /rollback|quarantine/i);
      assert.match(visible, /unlocker|restart manager/i);
      assert.ok(meta.links.some((l) => l.href === DOWNLOAD_URL), 'Expected primary download CTA on Revo alternative page');
    });

    test('T1-F1-04: /iobit-uninstaller-alternative pre-rendered route highlights bloat-free & driverless comparison', () => {
      const html = readRouteHtml('/iobit-uninstaller-alternative');
      const meta = extractMetadata(html);
      const visible = extractVisibleText(html);

      assert.match(meta.title, /iobit/i, 'Title should target IObit Uninstaller alternative');
      assert.ok(meta.description.length > 40, 'Expected non-empty meta description');
      assert.ok(meta.h1s.some((h) => /iobit/i.test(h)), 'Expected <h1> targeting IObit Uninstaller alternative');
      assert.match(visible, /IObit/i);
      assert.match(visible, /bloat|upsell|adware|promo/i);
      assert.match(visible, /background service|always-on/i);
      assert.match(visible, /driver|\.sys/i);
      assert.match(visible, /MIT/i);
      assert.ok(meta.links.some((l) => l.href === DOWNLOAD_URL), 'Expected primary download CTA on IObit alternative page');
    });

    test('T1-F1-05: /how-to-completely-uninstall-programs-windows pre-rendered guide covers core workflow', () => {
      const html = readRouteHtml('/how-to-completely-uninstall-programs-windows');
      const meta = extractMetadata(html);
      const visible = extractVisibleText(html);

      assert.match(meta.title, /uninstall/i);
      assert.ok(meta.description.length > 40);
      assert.ok(meta.h1s.length >= 1 && /uninstall/i.test(meta.h1s[0]));
      assert.match(visible, /Win32/i);
      assert.match(visible, /UWP|Store/i);
      assert.match(visible, /Safe/i);
      assert.match(visible, /Review/i);
      assert.match(visible, /Protected/i);
      assert.match(visible, /ETW|Install Monitor/i);
      assert.match(visible, /Unlocker|Force/i);
      assert.match(visible, /Quarantine|Rollback/i);
    });

    test('T1-F1-06: /how-to-remove-browser-extensions-windows guide covers Chrome, Edge, Brave, Firefox + quarantine', () => {
      const html = readRouteHtml('/how-to-remove-browser-extensions-windows');
      const meta = extractMetadata(html);
      const visible = extractVisibleText(html);

      assert.match(meta.title, /extension/i);
      assert.ok(meta.description.length > 40);
      assert.ok(meta.h1s.length >= 1 && /extension/i.test(meta.h1s[0]));
      for (const browserName of PRODUCT_TRUTH.supportedBrowsers) {
        assert.match(visible, new RegExp(browserName, 'i'), `Expected guide to mention ${browserName}`);
      }
      assert.match(visible, /profile/i);
      assert.match(visible, /quarantine|backup|rollback/i);
    });
  });

  describe('F2: Download CTAs & Verified v1.1.0 Claims', () => {
    test('T1-F2-01: Primary download CTA URL resolves to releases/latest across all 5 routes', () => {
      for (const route of CANONICAL_ROUTES) {
        const html = readRouteHtml(route);
        const meta = extractMetadata(html);
        const ctaLinks = meta.links.filter((l) => l.href === DOWNLOAD_URL);
        assert.ok(ctaLinks.length >= 1, `Expected at least one CTA linking to ${DOWNLOAD_URL} on ${route}`);
        for (const link of ctaLinks) {
          const accessibleText = link.text || link.ariaLabel;
          assert.ok(accessibleText.length > 0, `CTA link on ${route} must have accessible text`);
          if (link.target === '_blank') {
            assert.match(link.rel, /\bnoopener\b/i, `External CTA with target=_blank on ${route} must include rel=noopener`);
          }
        }
      }
    });

    test('T1-F2-02: GitHub repository, version 1.3.1, MIT license, and author attribution accuracy', () => {
      const combinedText = CANONICAL_ROUTES.map((r) => extractVisibleText(readRouteHtml(r))).join('\n');
      const combinedLinks = CANONICAL_ROUTES.flatMap((r) => extractMetadata(readRouteHtml(r)).links.map((l) => l.href));

      assert.ok(
        combinedLinks.some((href) => href === REPO_URL || href.startsWith(`${REPO_URL}/`)),
        `Expected link to repository ${REPO_URL}`
      );
      assert.match(combinedText, /(?:v|\b)1\.3\.1\b/, 'Expected version 1.3.1');
      assert.match(combinedText, /\bMIT\b/, 'Expected MIT license');
      assert.match(combinedText, /Mir Resanul Karim/i, 'Expected author Mir Resanul Karim');
    });

    test('T1-F2-03: Verified portable ZIP, Nulvix.exe, Windows 10/11 x64, and zero runtime setup claims', () => {
      const homeText = extractVisibleText(readRouteHtml('/'));
      const guideText = extractVisibleText(readRouteHtml('/how-to-completely-uninstall-programs-windows'));
      const combined = `${homeText}\n${guideText}`;

      assert.match(combined, /Windows\s*10/i);
      assert.match(combined, /Windows\s*11/i);
      assert.match(combined, /x64/i);
      assert.match(combined, /portable|ZIP/i);
      assert.match(combined, /Nulvix\.exe/i);
      assert.match(combined, /no\s+.*(setup|install|node|npm|\.net)|zero\s+.*(setup|node|\.net)|without\s+.*(\.net|node|npm)/i);
    });

    test('T1-F2-04: Verified 6 core capabilities represented accurately on /', () => {
      const homeText = extractVisibleText(readRouteHtml('/'));
      assert.match(homeText, /Win32/i);
      assert.match(homeText, /Store|UWP/i);
      assert.match(homeText, /Chrome/i);
      assert.match(homeText, /Edge/i);
      assert.match(homeText, /Brave/i);
      assert.match(homeText, /Firefox/i);
      assert.match(homeText, /Safe/i);
      assert.match(homeText, /Review/i);
      assert.match(homeText, /Protected/i);
      assert.match(homeText, /ETW/i);
      assert.match(homeText, /Quarantine|Rollback/i);
      assert.match(homeText, /Unlocker|Restart Manager/i);
    });

    test('T1-F2-05: Primary SEO target keywords appear across site metadata and semantic content', () => {
      const corpus = CANONICAL_ROUTES.map((route) => {
        const html = readRouteHtml(route);
        const meta = extractMetadata(html);
        const visible = extractVisibleText(html);
        return [meta.title, meta.description, ...meta.h1s, visible].join(' ');
      })
        .join(' ')
        .toLowerCase();

      for (const keyword of PRODUCT_TRUTH.targetKeywords) {
        assert.ok(
          corpus.includes(keyword.toLowerCase()),
          `Expected target keyword "${keyword}" across pre-rendered site routes`
        );
      }
    });

    test('T1-F2-06: All internal navigation links and #anchor targets resolve cleanly across all 5 routes', () => {
      const routeSet = new Set(CANONICAL_ROUTES);
      for (const route of CANONICAL_ROUTES) {
        const html = readRouteHtml(route);
        const meta = extractMetadata(html);
        for (const link of meta.links) {
          const href = link.href.trim();
          if (!href) continue;
          if (href.startsWith('#')) {
            const targetId = href.slice(1);
            if (targetId) {
              assert.ok(meta.ids.has(targetId), `Broken #anchor "${href}" on ${route}`);
            }
          } else if (href.startsWith('/') && !href.startsWith('//')) {
            const [rawPath, hash] = href.split('#');
            const cleanPath = rawPath.split('?')[0].replace(/\/+$/, '') || '/';
            if (routeSet.has(cleanPath)) {
              const targetHtml = readRouteHtml(cleanPath);
              if (hash) {
                const targetMeta = extractMetadata(targetHtml);
                assert.ok(targetMeta.ids.has(hash), `Broken internal anchor "${href}" linked from ${route}`);
              }
            } else {
              const assetPath = resolveDistAssetFromUrlPath(cleanPath, DIST_DIR);
              assert.ok(
                assetPath && fs.existsSync(assetPath),
                `Broken internal link "${href}" on ${route}`
              );
            }
          }
        }
      }
    });
  });

  describe('F3: Interactive 7-Step Walkthrough (01–07)', () => {
    let session = null;
    let browser = null;

    before(async () => {
      session = await acquireTargetBaseUrl();
      browser = await launchLocalBrowser();
    });

    after(async () => {
      await browser?.close();
      await session?.close();
    });

    test('T1-F3-01: All 7 walkthrough assets exist as PNG and WebP in dist/images/, plus logo-72 and og-cover', () => {
      const imagesDir = path.join(DIST_DIR, 'images');
      assert.ok(fs.existsSync(imagesDir), `Expected ${imagesDir} to exist`);
      for (const stem of WALKTHROUGH_SCREENSHOTS) {
        for (const ext of ['png', 'webp']) {
          const p = path.join(imagesDir, `${stem}.${ext}`);
          assert.ok(fs.existsSync(p), `Missing walkthrough asset ${p}`);
          assert.ok(fs.statSync(p).size > 1000, `Expected ${p} to be non-empty`);
        }
      }
      for (const extra of EXTRA_MEDIA_ASSETS) {
        const p = path.join(imagesDir, extra);
        assert.ok(fs.existsSync(p), `Missing required media asset ${p}`);
        assert.ok(fs.statSync(p).size > 500, `Expected ${p} to be non-empty`);
      }
    });

    test('T1-F3-02: Walkthrough renders ARIA tablist with 12 tabs (01..12) and Step 1 active by default', async () => {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      try {
        await page.goto(`${session.baseUrl}/`, { waitUntil: 'networkidle' });
        const tablist = page.locator('[role="tablist"]').first();
        await tablist.waitFor({ state: 'visible', timeout: 5000 });
        const tabs = tablist.locator('[role="tab"]');
        const count = await tabs.count();
        assert.equal(count, WALKTHROUGH_SCREENSHOTS.length, `Expected ${WALKTHROUGH_SCREENSHOTS.length} walkthrough tabs, found ${count}`);

        const firstSelected = await tabs.nth(0).getAttribute('aria-selected');
        assert.equal(firstSelected, 'true', 'Expected Step 1 tab to have aria-selected="true" by default');

        const lastText = await tabs.nth(WALKTHROUGH_SCREENSHOTS.length - 1).innerText();
        assert.match(lastText, /linux|hygiene|debloat|settings|hash/i, `Expected last tab to represent Linux Edition, System Hygiene, or Settings, got "${lastText}"`);
      } finally {
        await page.close();
      }
    });

    test('T1-F3-03: Clicking each of the 12 tabs switches screenshot (01..12) and loads valid image', async () => {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      try {
        await page.goto(`${session.baseUrl}/`, { waitUntil: 'networkidle' });
        const tabs = page.locator('[role="tablist"]').first().locator('[role="tab"]');
        const total = WALKTHROUGH_SCREENSHOTS.length;
        assert.equal(await tabs.count(), total);

        for (let i = 0; i < total; i += 1) {
          await tabs.nth(i).click();
          const selected = await tabs.nth(i).getAttribute('aria-selected');
          assert.equal(selected, 'true', `Tab ${i + 1} should become aria-selected="true"`);

          const stem = WALKTHROUGH_SCREENSHOTS[i];
          const img = page.locator(`[role="tabpanel"] img[src*="${stem}"], [role="tabpanel"] picture img`).first();
          await img.waitFor({ state: 'visible', timeout: 5000 });
          const info = await img.evaluate((el) => ({
            src: el.currentSrc || el.getAttribute('src') || '',
            complete: el.complete,
            naturalWidth: el.naturalWidth,
            naturalHeight: el.naturalHeight,
          }));
          assert.ok(info.src.includes(stem), `Step ${i + 1} image src "${info.src}" should reference "${stem}"`);
          assert.equal(info.complete, true, `Step ${i + 1} image should be complete`);
          assert.ok(info.naturalWidth > 0, `Step ${i + 1} naturalWidth should be > 0`);
        }
      } finally {
        await page.close();
      }
    });

    test('T1-F3-04: Previous and Next step buttons traverse all steps sequentially', async () => {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      try {
        await page.goto(`${session.baseUrl}/`, { waitUntil: 'networkidle' });
        const nextBtn = page.getByRole('button', { name: /next/i }).first();
        const prevBtn = page.getByRole('button', { name: /prev/i }).first();
        const tabs = page.locator('[role="tablist"]').first().locator('[role="tab"]');
        const lastIdx = WALKTHROUGH_SCREENSHOTS.length - 1;

        for (let step = 0; step < lastIdx; step += 1) {
          await nextBtn.click();
          assert.equal(await tabs.nth(step + 1).getAttribute('aria-selected'), 'true');
        }

        for (let step = lastIdx; step > 0; step -= 1) {
          await prevBtn.click();
          assert.equal(await tabs.nth(step - 1).getAttribute('aria-selected'), 'true');
        }
      } finally {
        await page.close();
      }
    });

    test('T1-F3-05: Interactive hotspot / UI workflow cues are interactive without runtime errors', async () => {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      const errors = [];
      page.on('pageerror', (err) => errors.push(err.message));
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(msg.text());
      });

      try {
        await page.goto(`${session.baseUrl}/`, { waitUntil: 'networkidle' });
        const panel = page.locator('[role="tabpanel"]').first();
        await panel.waitFor({ state: 'visible', timeout: 5000 });
        const hotspotButtons = panel.locator('button:not([aria-label*="Prev" i]):not([aria-label*="Next" i])');
        const count = await hotspotButtons.count();
        assert.ok(count >= 1, 'Expected at least 1 interactive hotspot/cue button inside walkthrough tabpanel');

        const firstBtn = hotspotButtons.first();
        const beforeText = await panel.innerText();
        await firstBtn.click();
        const afterExpanded = await firstBtn.getAttribute('aria-expanded');
        const afterPressed = await firstBtn.getAttribute('aria-pressed');
        const afterText = await panel.innerText();
        assert.ok(
          afterExpanded !== null || afterPressed !== null || afterText !== beforeText,
          'Clicking hotspot button should update ARIA state or visible explanation'
        );
        assert.deepEqual(errors, [], `Expected zero console/page errors during hotspot interaction: ${errors.join('; ')}`);
      } finally {
        await page.close();
      }
    });

    test('T1-F3-06: Walkthrough <picture> uses WebP <source> and explicit 1280x820 dimensions in HTML', () => {
      const html = readRouteHtml('/');
      const meta = extractMetadata(html);
      const walkthroughPics = meta.pictures.filter((p) =>
        p.img && WALKTHROUGH_SCREENSHOTS.some((stem) => p.img.src.includes(stem))
      );
      assert.ok(walkthroughPics.length >= 1, 'Expected at least one pre-rendered walkthrough <picture> on /');
      for (const pic of walkthroughPics) {
        assert.ok(
          pic.sources.some((s) => s.type === 'image/webp' && s.srcset.includes('.webp')),
          `Expected <source type="image/webp"> for ${pic.img.src}`
        );
        assert.equal(pic.img.width, '1280', `Expected width="1280" on ${pic.img.src}`);
        assert.equal(pic.img.height, '820', `Expected height="820" on ${pic.img.src}`);
        assert.ok(pic.img.alt.trim().length > 5, `Expected descriptive alt text on ${pic.img.src}`);
      }
    });
  });

  describe('F4: robots.txt, sitemap.xml & Configurable SITE_URL', () => {
    test('T1-F4-01: dist/robots.txt exists, allows crawling, and declares absolute Sitemap URL', () => {
      const robotsPath = path.join(DIST_DIR, 'robots.txt');
      assert.ok(fs.existsSync(robotsPath), `Expected ${robotsPath} to exist`);
      const content = fs.readFileSync(robotsPath, 'utf8');
      const parsed = parseRobotsTxt(content);
      const siteUrl = resolveSiteUrl(DIST_DIR);

      assert.ok(parsed.userAgents.includes('*'), 'Expected User-agent: *');
      assert.ok(parsed.allow.includes('/'), 'Expected Allow: /');
      assert.equal(parsed.disallow.includes('/'), false, 'robots.txt must not Disallow: /');
      assert.ok(
        parsed.sitemaps.some((s) => s === `${siteUrl}/sitemap.xml` && s.startsWith('https://')),
        `Expected Sitemap: ${siteUrl}/sitemap.xml, found ${JSON.stringify(parsed.sitemaps)}`
      );
    });

    test('T1-F4-02: dist/sitemap.xml is valid XML listing all 5 canonical routes', () => {
      const sitemapPath = path.join(DIST_DIR, 'sitemap.xml');
      assert.ok(fs.existsSync(sitemapPath), `Expected ${sitemapPath} to exist`);
      const xml = fs.readFileSync(sitemapPath, 'utf8');
      const parsed = parseSitemapXml(xml);
      const siteUrl = resolveSiteUrl(DIST_DIR);

      assert.equal(parsed.hasXmlDecl, true, 'Expected <?xml ...?> declaration');
      assert.equal(parsed.hasUrlset, true, 'Expected standard sitemaps.org/schemas/sitemap/0.9 urlset');

      const locs = new Set(parsed.urls.map((u) => u.loc));
      for (const route of CANONICAL_ROUTES) {
        const expected = route === '/' ? `${siteUrl}/` : `${siteUrl}${route}`;
        assert.ok(locs.has(expected), `Expected sitemap.xml to contain <loc>${expected}</loc>`);
      }
    });

    test('T1-F4-03: Every page has a single <link rel="canonical"> matching sitemap.xml', () => {
      const sitemapPath = path.join(DIST_DIR, 'sitemap.xml');
      assert.ok(fs.existsSync(sitemapPath), 'Expected dist/sitemap.xml to exist');
      const locs = new Set(parseSitemapXml(fs.readFileSync(sitemapPath, 'utf8')).urls.map((u) => u.loc));
      const siteUrl = resolveSiteUrl(DIST_DIR);

      for (const route of CANONICAL_ROUTES) {
        const meta = extractMetadata(readRouteHtml(route));
        assert.equal(meta.canonical.length, 1, `Expected exactly 1 canonical link on ${route}`);
        const expected = route === '/' ? `${siteUrl}/` : `${siteUrl}${route}`;
        assert.equal(meta.canonical[0], expected);
        assert.ok(locs.has(meta.canonical[0]), `Canonical ${meta.canonical[0]} missing from sitemap.xml`);
      }
    });

    test('T1-F4-04: Open Graph & Twitter Card tags are complete with absolute SITE_URL URLs', () => {
      const siteUrl = resolveSiteUrl(DIST_DIR);
      for (const route of CANONICAL_ROUTES) {
        const meta = extractMetadata(readRouteHtml(route));
        const expectedUrl = route === '/' ? `${siteUrl}/` : `${siteUrl}${route}`;

        assert.ok(meta.og.type.length > 0, `Missing og:type on ${route}`);
        assert.ok(meta.og.title.length > 0, `Missing og:title on ${route}`);
        assert.ok(meta.og.description.length > 0, `Missing og:description on ${route}`);
        assert.equal(meta.og.url, expectedUrl, `og:url mismatch on ${route}`);
        assert.ok(meta.og.image.startsWith(`${siteUrl}/`), `og:image must be absolute using ${siteUrl} on ${route}`);

        assert.equal(meta.twitter.card, 'summary_large_image', `Expected summary_large_image on ${route}`);
        assert.ok(meta.twitter.title.length > 0, `Missing twitter:title on ${route}`);
        assert.ok(meta.twitter.description.length > 0, `Missing twitter:description on ${route}`);
        assert.ok(meta.twitter.image.startsWith(`${siteUrl}/`), `twitter:image must be absolute using ${siteUrl} on ${route}`);
      }
    });

    test('T1-F4-05: og:image and twitter:image resolve to actual non-empty files in dist/', () => {
      for (const route of CANONICAL_ROUTES) {
        const meta = extractMetadata(readRouteHtml(route));
        for (const imgUrl of [meta.og.image, meta.twitter.image]) {
          assert.ok(imgUrl.startsWith('https://'), `Expected absolute https:// URL, got ${imgUrl}`);
          const parsedUrl = new URL(imgUrl);
          const distAsset = resolveDistAssetFromUrlPath(parsedUrl.pathname, DIST_DIR);
          assert.ok(distAsset && fs.existsSync(distAsset), `Social image ${parsedUrl.pathname} missing in dist/`);
          assert.ok(fs.statSync(distAsset).size > 1000, `Social image ${distAsset} is unexpectedly small`);
        }
      }
    });

    test('T1-F4-06: Sub-page canonicals and sitemap <loc> entries use clean URLs (no .html, no trailing slash)', () => {
      const sitemapPath = path.join(DIST_DIR, 'sitemap.xml');
      assert.ok(fs.existsSync(sitemapPath), 'Expected dist/sitemap.xml to exist');
      const sitemap = parseSitemapXml(fs.readFileSync(sitemapPath, 'utf8'));

      for (const entry of sitemap.urls) {
        const u = new URL(entry.loc);
        assert.equal(u.pathname.endsWith('.html'), false, `Sitemap loc should not end with .html: ${entry.loc}`);
        if (u.pathname !== '/') {
          assert.equal(u.pathname.endsWith('/'), false, `Sub-route loc should not have trailing slash: ${entry.loc}`);
        }
      }

      for (const route of SUB_ROUTES) {
        const meta = extractMetadata(readRouteHtml(route));
        const can = new URL(meta.canonical[0]);
        assert.equal(can.pathname.endsWith('.html'), false);
        assert.equal(can.pathname.endsWith('/'), false);
      }
    });
  });

  describe('F5: JSON-LD Structured Data (Zero AggregateRating)', () => {
    test('T1-F5-01: All JSON-LD script blocks across all 5 routes parse as valid JSON with @context and @type', () => {
      for (const route of CANONICAL_ROUTES) {
        const blocks = parseJsonLdBlocks(readRouteHtml(route));
        assert.ok(blocks.length >= 1, `Expected >= 1 JSON-LD block on ${route}`);
        for (const block of blocks) {
          assert.match(String(block.parsed['@context'] || ''), /schema\.org/i, `Missing schema.org @context on ${route}`);
          assert.ok(
            Boolean(block.parsed['@type'] || block.parsed['@graph']),
            `Expected @type or @graph in JSON-LD block on ${route}`
          );
        }
      }
    });

    test('T1-F5-02: SoftwareApplication schema on / matches verified v1.1.1 metadata', () => {
      const blocks = parseJsonLdBlocks(readRouteHtml('/'));
      const apps = findJsonLdByType(blocks, 'SoftwareApplication');
      assert.ok(apps.length >= 1, 'Expected SoftwareApplication JSON-LD on /');
      const app = apps[0];

      assert.match(String(app.name || ''), /Nulvix/i);
      assert.equal(app.applicationCategory, 'UtilitiesApplication');
      assert.match(String(app.operatingSystem || ''), /Windows\s*10/i);
      assert.match(String(app.operatingSystem || ''), /Windows\s*11/i);
      assert.equal(app.softwareVersion, '1.3.1');
      assert.equal(app.downloadUrl, DOWNLOAD_URL);
      assert.match(String(app.license || ''), /MIT|opensource\.org\/licenses\/MIT/i);
      assert.equal(String(app.offers?.price), '0');
      assert.equal(app.offers?.priceCurrency, 'USD');
      assert.equal(app.author?.name, PRODUCT_TRUTH.author);
    });

    test('T1-F5-03: FAQPage schema completeness on /', () => {
      const blocks = parseJsonLdBlocks(readRouteHtml('/'));
      const faqs = findJsonLdByType(blocks, 'FAQPage');
      assert.ok(faqs.length >= 1, 'Expected FAQPage JSON-LD on /');
      const mainEntity = faqs[0].mainEntity;
      assert.ok(Array.isArray(mainEntity) && mainEntity.length >= 3, 'Expected >= 3 Question items in FAQPage');
      for (const q of mainEntity) {
        assert.equal(q['@type'], 'Question');
        assert.ok(String(q.name || '').trim().length > 5);
        assert.equal(q.acceptedAnswer?.['@type'], 'Answer');
        assert.ok(String(q.acceptedAnswer?.text || '').trim().length > 10);
      }
    });

    test('T1-F5-04: HowTo schema completeness on both How-To guide routes', () => {
      for (const route of [
        '/how-to-completely-uninstall-programs-windows',
        '/how-to-remove-browser-extensions-windows',
      ]) {
        const blocks = parseJsonLdBlocks(readRouteHtml(route));
        const howTos = findJsonLdByType(blocks, 'HowTo');
        assert.ok(howTos.length >= 1, `Expected HowTo JSON-LD on ${route}`);
        const howTo = howTos[0];
        assert.ok(String(howTo.name || '').trim().length > 5);
        assert.ok(Array.isArray(howTo.step) && howTo.step.length >= 3, `Expected >= 3 HowToSteps on ${route}`);
        howTo.step.forEach((step, idx) => {
          assert.equal(step['@type'], 'HowToStep');
          assert.equal(Number(step.position), idx + 1, `Expected sequential position ${idx + 1} on ${route}`);
          assert.ok(String(step.name || '').trim().length > 2);
          assert.ok(String(step.text || '').trim().length > 10);
        });
      }
    });

    test('T1-F5-05: BreadcrumbList schema completeness across all 4 sub-pages', () => {
      const siteUrl = resolveSiteUrl(DIST_DIR);
      for (const route of SUB_ROUTES) {
        const blocks = parseJsonLdBlocks(readRouteHtml(route));
        const crumbs = findJsonLdByType(blocks, 'BreadcrumbList');
        assert.ok(crumbs.length >= 1, `Expected BreadcrumbList JSON-LD on ${route}`);
        const items = crumbs[0].itemListElement;
        assert.ok(Array.isArray(items) && items.length >= 2, `Expected >= 2 breadcrumb items on ${route}`);
        assert.equal(Number(items[0].position), 1);
        assert.equal(items[0].item, `${siteUrl}/`);
        const last = items[items.length - 1];
        assert.equal(Number(last.position), items.length);
        assert.equal(last.item, `${siteUrl}${route}`);
      }
    });

    test('T1-F5-06: Collective coverage of SoftwareApplication, FAQPage, HowTo, and BreadcrumbList across routes', () => {
      const seenTypes = new Set();
      for (const route of CANONICAL_ROUTES) {
        const blocks = parseJsonLdBlocks(readRouteHtml(route));
        for (const t of ['SoftwareApplication', 'FAQPage', 'HowTo', 'BreadcrumbList']) {
          if (findJsonLdByType(blocks, t).length > 0) seenTypes.add(t);
        }
      }
      for (const reqType of ['SoftwareApplication', 'FAQPage', 'HowTo', 'BreadcrumbList']) {
        assert.ok(seenTypes.has(reqType), `Missing required schema type "${reqType}" across site routes`);
      }
    });
  });

  describe('F6: Dark Cyber OLED Accessibility & Self-Hosted CWV', () => {
    let session = null;
    let browser = null;

    before(async () => {
      session = await acquireTargetBaseUrl();
      browser = await launchLocalBrowser();
    });

    after(async () => {
      await browser?.close();
      await session?.close();
    });

    test('T1-F6-01: Self-hosted WOFF2 fonts bundled in dist/assets and zero Google Fonts in HTML', () => {
      const assetsDir = path.join(DIST_DIR, 'assets');
      const assetFiles = walkFiles(assetsDir);
      const woff2Files = assetFiles.filter((f) => f.endsWith('.woff2')).map((f) => path.basename(f).toLowerCase());
      assert.ok(woff2Files.some((f) => f.includes('inter')), `Expected self-hosted Inter .woff2 in ${assetsDir}`);
      assert.ok(
        woff2Files.some((f) => f.includes('jetbrains')),
        `Expected self-hosted JetBrains Mono .woff2 in ${assetsDir}`
      );

      for (const route of CANONICAL_ROUTES) {
        const html = readRouteHtml(route);
        for (const host of PRODUCT_TRUTH.externalFontHosts) {
          assert.equal(
            html.toLowerCase().includes(host),
            false,
            `External font host "${host}" must not appear in ${route}`
          );
        }
      }
    });

    test('T1-F6-02: Browser loads self-hosted fonts with zero external Google Fonts network requests', async () => {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      const externalFontReqs = [];
      page.on('request', (req) => {
        const url = req.url().toLowerCase();
        if (PRODUCT_TRUTH.externalFontHosts.some((h) => url.includes(h))) {
          externalFontReqs.push(url);
        }
      });

      try {
        await page.goto(`${session.baseUrl}/`, { waitUntil: 'networkidle' });
        const loadedFamilies = await page.evaluate(async () => {
          await document.fonts.ready;
          return Array.from(document.fonts)
            .filter((f) => f.status === 'loaded')
            .map((f) => f.family);
        });
        assert.deepEqual(externalFontReqs, [], `Unexpected external font requests: ${externalFontReqs.join(', ')}`);
        assert.ok(loadedFamilies.length >= 1, 'Expected at least one loaded self-hosted font face');
      } finally {
        await page.close();
      }
    });

    test('T1-F6-03: Dark Cyber OLED palette, semantic landmarks, and WCAG AA contrast on /', async () => {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      try {
        await page.goto(`${session.baseUrl}/`, { waitUntil: 'networkidle' });
        const a11yReport = await page.evaluate(() => {
          function parseRgba(str) {
            if (!str) return null;
            const m = String(str).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([0-9.]+))?\)/i);
            if (m) return { r: +m[1], g: +m[2], b: +m[3], a: m[4] !== undefined ? +m[4] : 1 };
            const oklch = String(str).match(/oklch\(\s*([0-9.]+)\s+([0-9.]+)\s+([0-9.]+)(?:\s*\/\s*([0-9.]+))?\s*\)/i);
            if (oklch) {
              const l = parseFloat(oklch[1]);
              const c = parseFloat(oklch[2]);
              const h = parseFloat(oklch[3]);
              const a = oklch[4] !== undefined ? parseFloat(oklch[4]) : 1;
              const hr = (h * Math.PI) / 180;
              const a_ = c * Math.cos(hr);
              const b_ = c * Math.sin(hr);
              const l_ = l + 0.3963377774 * a_ + 0.2158037573 * b_;
              const m_ = l - 0.1055613458 * a_ - 0.0638541728 * b_;
              const s_ = l - 0.0894841775 * a_ - 1.2914855480 * b_;
              const l3 = l_ * l_ * l_;
              const m3 = m_ * m_ * m_;
              const s3 = s_ * s_ * s_;
              const rLin = +4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3;
              const gLin = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3;
              const bLin = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.7076147010 * s3;
              const toGamma = (x) => {
                const clamped = Math.max(0, Math.min(1, x));
                return clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
              };
              return {
                r: Math.round(toGamma(rLin) * 255),
                g: Math.round(toGamma(gLin) * 255),
                b: Math.round(toGamma(bLin) * 255),
                a,
              };
            }
            try {
              const canvas = document.createElement('canvas');
              const ctx = canvas.getContext('2d');
              ctx.fillStyle = str;
              const normalized = ctx.fillStyle;
              const hexMatch = String(normalized).match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
              if (hexMatch) {
                return { r: parseInt(hexMatch[1], 16), g: parseInt(hexMatch[2], 16), b: parseInt(hexMatch[3], 16), a: 1 };
              }
              const rm = String(normalized).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([0-9.]+))?\)/i);
              if (rm) return { r: +rm[1], g: +rm[2], b: +rm[3], a: rm[4] !== undefined ? +rm[4] : 1 };
            } catch {}
            return null;
          }
          function lum({ r, g, b }) {
            const c = [r, g, b].map((v) => {
              const s = v / 255;
              return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
            });
            return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
          }
          function ratio(c1, c2) {
            const l1 = lum(c1);
            const l2 = lum(c2);
            return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
          }
          function effectiveBg(el) {
            let cur = el;
            while (cur) {
              const bg = parseRgba(getComputedStyle(cur).backgroundColor);
              if (bg && bg.a > 0.1) return bg;
              cur = cur.parentElement;
            }
            return { r: 6, g: 9, b: 16, a: 1 };
          }

          const bodyBg = parseRgba(getComputedStyle(document.body).backgroundColor);
          const samples = Array.from(document.querySelectorAll('main h1, main p, main a')).slice(0, 12);
          const contrastChecks = samples.map((el) => {
            const st = getComputedStyle(el);
            const fg = parseRgba(st.color);
            const bg = effectiveBg(el);
            const fontSize = parseFloat(st.fontSize);
            const isLarge = fontSize >= 24 || (fontSize >= 18.66 && Number(st.fontWeight) >= 700);
            const minRatio = isLarge ? 3.0 : 4.5;
            const r = fg && bg ? ratio(fg, bg) : 0;
            return { tag: el.tagName, text: el.textContent.trim().slice(0, 40), ratio: r, minRatio };
          });

          return {
            lang: document.documentElement.lang,
            mainCount: document.querySelectorAll('main').length,
            headerCount: document.querySelectorAll('header').length,
            navCount: document.querySelectorAll('nav').length,
            footerCount: document.querySelectorAll('footer').length,
            bodyBg,
            contrastChecks,
          };
        });

        assert.equal(a11yReport.lang, 'en');
        assert.equal(a11yReport.mainCount, 1);
        assert.ok(a11yReport.headerCount >= 1);
        assert.ok(a11yReport.navCount >= 1);
        assert.ok(a11yReport.footerCount >= 1);
        assert.ok(a11yReport.bodyBg, 'Expected computed body backgroundColor');
        assert.ok(
          a11yReport.bodyBg.r < 30 && a11yReport.bodyBg.g < 30 && a11yReport.bodyBg.b < 35,
          `Expected dark OLED body background, got rgb(${a11yReport.bodyBg.r},${a11yReport.bodyBg.g},${a11yReport.bodyBg.b})`
        );
        for (const chk of a11yReport.contrastChecks) {
          assert.ok(
            chk.ratio >= chk.minRatio,
            `Contrast ratio ${chk.ratio.toFixed(2)} < ${chk.minRatio} on <${chk.tag}> "${chk.text}"`
          );
        }
      } finally {
        await page.close();
      }
    });

    test('T1-F6-04: Accessible FAQ Accordion toggles aria-expanded and controlled panel visibility', async () => {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      try {
        await page.goto(`${session.baseUrl}/`, { waitUntil: 'networkidle' });
        const faqButtons = page.locator('main button[aria-expanded][aria-controls]');
        const count = await faqButtons.count();
        assert.ok(count >= 3, `Expected >= 3 accessible FAQ toggle buttons with aria-expanded & aria-controls, got ${count}`);

        // Pick a button that starts collapsed (or toggle the second one if first is open by default)
        let targetBtn = faqButtons.first();
        for (let i = 0; i < count; i += 1) {
          if ((await faqButtons.nth(i).getAttribute('aria-expanded')) === 'false') {
            targetBtn = faqButtons.nth(i);
            break;
          }
        }

        const initial = await targetBtn.getAttribute('aria-expanded');
        const controlsId = await targetBtn.getAttribute('aria-controls');
        assert.ok(controlsId, 'Expected non-empty aria-controls');
        const panel = page.locator(`#${controlsId}`);

        await targetBtn.click();
        const toggled = await targetBtn.getAttribute('aria-expanded');
        assert.notEqual(toggled, initial, 'Clicking FAQ trigger must toggle aria-expanded');
        if (toggled === 'true') {
          await panel.waitFor({ state: 'visible', timeout: 3000 });
        }

        await targetBtn.click();
        assert.equal(await targetBtn.getAttribute('aria-expanded'), initial, 'Second click must restore aria-expanded');
      } finally {
        await page.close();
      }
    });

    test('T1-F6-05: Mobile responsive layout & hamburger menu work at 375x812 without overflow', async () => {
      const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
      try {
        await page.goto(`${session.baseUrl}/`, { waitUntil: 'networkidle' });
        const overflow = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));
        assert.ok(
          overflow.scrollWidth <= overflow.innerWidth,
          `Horizontal overflow on 375x812: scrollWidth=${overflow.scrollWidth} > innerWidth=${overflow.innerWidth}`
        );

        const menuToggle = page.locator('header button[aria-expanded]').first();
        await menuToggle.waitFor({ state: 'visible', timeout: 5000 });
        assert.equal(await menuToggle.getAttribute('aria-expanded'), 'false');

        await menuToggle.click();
        assert.equal(await menuToggle.getAttribute('aria-expanded'), 'true');
        const subLinksVisible = await page.locator('#mobile-nav-drawer a[href="/revo-uninstaller-alternative"]').isVisible();
        assert.equal(subLinksVisible, true, 'Mobile menu should reveal sub-page navigation links');
      } finally {
        await page.close();
      }
    });

    test('T1-F6-06: Asset bundling & critical rendering path hygiene (module scripts, local CSS, eager hero/logo)', () => {
      const cssFiles = walkFiles(path.join(DIST_DIR, 'assets')).filter((f) => f.endsWith('.css'));
      assert.ok(cssFiles.length >= 1, 'Expected at least 1 bundled CSS file in dist/assets');
      assert.ok(fs.statSync(cssFiles[0]).size > 500, 'Expected non-empty CSS bundle');

      for (const route of CANONICAL_ROUTES) {
        const meta = extractMetadata(readRouteHtml(route));
        for (const s of meta.scripts) {
          if (s.src) {
            assert.ok(
              s.type === 'module' || s.defer || s.async,
              `Blocking script "${s.src}" on ${route} must be module/defer/async`
            );
          }
        }
        assert.ok(
          meta.stylesheets.some((href) => href.startsWith('/assets/') && href.endsWith('.css')),
          `Expected local /assets/*.css stylesheet link on ${route}`
        );
        const firstImages = meta.images.slice(0, 2);
        for (const img of firstImages) {
          assert.notEqual(img.loading, 'lazy', `Above-the-fold image ${img.src} on ${route} must not use loading="lazy"`);
        }
      }
    });
  });

  describe('F7: Vercel Optimization & Live Verification', () => {
    test('T1-F7-01: website/vercel.json sets cleanUrls: true, trailingSlash: false, and removes blanket SPA rewrite', () => {
      const cfg = loadVercelConfig(WEBSITE_VERCEL_JSON);
      assert.equal(cfg.cleanUrls, true, 'Expected cleanUrls: true in website/vercel.json');
      assert.equal(cfg.trailingSlash, false, 'Expected trailingSlash: false in website/vercel.json');

      const rewrites = Array.isArray(cfg.rewrites) ? cfg.rewrites : [];
      const hasBlanketSpaRewrite = rewrites.some(
        (rw) => rw?.source === '/(.*)' && (rw?.destination === '/index.html' || rw?.destination === '/')
      );
      assert.equal(hasBlanketSpaRewrite, false, 'Blanket /(.*) -> /index.html rewrite must be removed');
    });

    test('T1-F7-02: website/vercel.json configures required security headers', () => {
      const cfg = loadVercelConfig(WEBSITE_VERCEL_JSON);
      const rules = Array.isArray(cfg.headers) ? cfg.headers : [];
      const globalRule = rules.find((r) => r.source === '/(.*)');
      assert.ok(globalRule, 'Expected global /(.*) header rule in website/vercel.json');

      const map = Object.fromEntries(globalRule.headers.map((h) => [h.key.toLowerCase(), h.value]));
      assert.equal(map['x-content-type-options'], 'nosniff');
      assert.match(String(map['x-frame-options'] || ''), /^(DENY|SAMEORIGIN)$/i);
      assert.equal(map['referrer-policy'], 'strict-origin-when-cross-origin');
      assert.ok(Boolean(map['permissions-policy']), 'Expected Permissions-Policy header');
    });

    test('T1-F7-03: website/vercel.json configures CDN Cache-Control headers for /assets, /images, and HTML', () => {
      const cfg = loadVercelConfig(WEBSITE_VERCEL_JSON);
      const rules = Array.isArray(cfg.headers) ? cfg.headers : [];
      const findCacheHeader = (sourceFragment) => {
        const rule = rules.find((r) => String(r.source || '').includes(sourceFragment));
        if (!rule) return null;
        return rule.headers.find((h) => h.key.toLowerCase() === 'cache-control')?.value ?? null;
      };

      const assetsCache = findCacheHeader('/assets/');
      assert.ok(assetsCache, 'Expected Cache-Control rule for /assets/(.*)');
      assert.match(assetsCache, /max-age=31536000/);
      assert.match(assetsCache, /immutable/);

      const imagesCache = findCacheHeader('/images/');
      assert.ok(imagesCache, 'Expected Cache-Control rule for /images/(.*)');
      assert.match(imagesCache, /max-age=/);

      const globalCache = findCacheHeader('/(.*)');
      assert.ok(globalCache, 'Expected default Cache-Control rule for HTML/routes');
      assert.equal(/immutable/i.test(globalCache), false, 'HTML default Cache-Control must not be immutable');
    });

    test('T1-F7-04: Root I:\\AI\\Uninstaller\\vercel.json aligns buildCommand, outputDirectory, and cleanUrls/headers', () => {
      const rootCfg = loadVercelConfig(ROOT_VERCEL_JSON);
      assert.match(String(rootCfg.buildCommand || ''), /website/);
      assert.equal(rootCfg.outputDirectory, 'website/dist');
      assert.equal(rootCfg.cleanUrls, true, 'Expected cleanUrls: true in root vercel.json');
      assert.equal(rootCfg.trailingSlash, false, 'Expected trailingSlash: false in root vercel.json');
      const rewrites = Array.isArray(rootCfg.rewrites) ? rootCfg.rewrites : [];
      assert.equal(
        rewrites.some((rw) => rw?.source === '/(.*)' && rw?.destination === '/index.html'),
        false,
        'Root vercel.json must not define blanket SPA rewrite'
      );
    });

    test('T1-F7-05: Local cleanUrls HTTP server serves all 5 routes, sitemap.xml, robots.txt, and images with HTTP 200', async () => {
      const srv = await startDistServer();
      try {
        for (const route of CANONICAL_ROUTES) {
          const res = await fetch(`${srv.url}${route}`);
          assert.equal(res.status, 200, `Expected HTTP 200 for ${route}`);
          assert.match(res.headers.get('content-type') || '', /text\/html/i);
        }

        const sitemapRes = await fetch(`${srv.url}/sitemap.xml`);
        assert.equal(sitemapRes.status, 200);
        assert.match(sitemapRes.headers.get('content-type') || '', /xml/i);

        const robotsRes = await fetch(`${srv.url}/robots.txt`);
        assert.equal(robotsRes.status, 200);
        assert.match(robotsRes.headers.get('content-type') || '', /text\/plain/i);

        const webpRes = await fetch(`${srv.url}/images/01-programs.webp`);
        assert.equal(webpRes.status, 200);
        assert.match(webpRes.headers.get('content-type') || '', /image\/webp/i);

        const pngRes = await fetch(`${srv.url}/images/01-programs.png`);
        assert.equal(pngRes.status, 200);
        assert.match(pngRes.headers.get('content-type') || '', /image\/png/i);
      } finally {
        await srv.close();
      }
    });

    test('T1-F7-06: Automated Lighthouse executes cleanly against TARGET_URL or local dist server', async () => {
      const session = await acquireTargetBaseUrl();
      try {
        const result = await runLighthouseAudit(`${session.baseUrl}/`, { preset: 'mobile' });
        for (const cat of ['performance', 'accessibility', 'best-practices', 'seo']) {
          const val = result.scores[cat];
          assert.equal(typeof val, 'number', `Expected numeric Lighthouse score for ${cat}`);
          assert.ok(val >= 0 && val <= 100, `Lighthouse score out of range for ${cat}: ${val}`);
        }
      } finally {
        await session.close();
      }
    });
  });
});
