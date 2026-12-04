import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import {
  extractMetadata,
  extractVisibleText,
  findJsonLdByType,
  flattenJsonLdNodes,
  hasAggregateRatingInObject,
  parseJsonLdBlocks,
  parseRobotsTxt,
  parseSitemapXml,
  resolveDistAssetFromUrlPath,
  walkFiles,
} from '../lib/assertions.mjs';
import { acquireTargetBaseUrl, launchLocalBrowser } from '../lib/browser.mjs';
import {
  CANONICAL_ROUTES,
  DIST_DIR,
  DOWNLOAD_URL,
  PRODUCT_TRUTH,
  ROOT_VERCEL_JSON,
  SUB_ROUTES,
  WALKTHROUGH_SCREENSHOTS,
  WEBSITE_DIR,
  WEBSITE_VERCEL_JSON,
  resolveLiveUrl,
  resolveRouteHtmlPath,
  resolveSiteUrl,
} from '../lib/config.mjs';
import { loadVercelConfig, startDistServer, vercelSourceToRegex } from '../lib/server.mjs';

function readRouteHtml(route) {
  const filePath = resolveRouteHtmlPath(route, DIST_DIR);
  assert.ok(filePath, `Missing pre-rendered HTML for route "${route}" in ${DIST_DIR}`);
  return fs.readFileSync(filePath, 'utf8');
}

describe('Tier 2 — Boundary & Corner Cases (37 Tests across F1–F7)', () => {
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

  describe('F1 Boundaries: Routing & Semantic HTML', () => {
    test('T2-F1-01: Unknown / nonexistent routes return HTTP 404 with 404.html content (not home SPA mask)', async () => {
      const homeHtml = fs.existsSync(path.join(DIST_DIR, 'index.html'))
        ? fs.readFileSync(path.join(DIST_DIR, 'index.html'), 'utf8')
        : '';

      for (const badPath of ['/nonexistent-page-123', '/guides/invalid']) {
        const res = await fetch(`${session.baseUrl}${badPath}`);
        assert.equal(res.status, 404, `Expected HTTP 404 for ${badPath}, got ${res.status}`);
        const body = await res.text();
        assert.notEqual(body, homeHtml, `${badPath} must not return home index.html`);
        const meta = extractMetadata(body);
        assert.match(meta.robots, /noindex/i, '404 response should declare noindex');
        assert.ok(meta.links.some((l) => l.href === '/'), '404 page should link back to /');
      }
    });

    test('T2-F1-02: Uniqueness of <title>, <meta name="description">, and <link rel="canonical"> across all routes', () => {
      const titles = new Set();
      const descriptions = new Set();
      const canonicals = new Set();

      for (const route of CANONICAL_ROUTES) {
        const meta = extractMetadata(readRouteHtml(route));
        titles.add(meta.title);
        descriptions.add(meta.description);
        if (meta.canonical[0]) canonicals.add(meta.canonical[0]);
      }

      assert.equal(
        titles.size,
        CANONICAL_ROUTES.length,
        `Expected ${CANONICAL_ROUTES.length} unique <title> values, got ${titles.size}`
      );
      assert.equal(
        descriptions.size,
        CANONICAL_ROUTES.length,
        `Expected ${CANONICAL_ROUTES.length} unique meta descriptions, got ${descriptions.size}`
      );
      assert.equal(
        canonicals.size,
        CANONICAL_ROUTES.length,
        `Expected ${CANONICAL_ROUTES.length} unique canonical URLs, got ${canonicals.size}`
      );
    });

    test('T2-F1-03: Single <h1> invariant & no skipped heading levels across all 5 routes + 404.html', () => {
      const allHtmlFiles = [
        ...CANONICAL_ROUTES.map((r) => ({ name: r, html: readRouteHtml(r) })),
        {
          name: '/404',
          html: (() => {
            const p = path.join(DIST_DIR, '404.html');
            assert.ok(fs.existsSync(p), 'Expected dist/404.html to exist');
            return fs.readFileSync(p, 'utf8');
          })(),
        },
      ];

      for (const { name, html } of allHtmlFiles) {
        const meta = extractMetadata(html);
        assert.equal(meta.h1s.length, 1, `Expected exactly 1 <h1> on ${name}, got ${meta.h1s.length}`);
        assert.ok(meta.h1s[0].length > 3, `Expected non-empty <h1> on ${name}`);

        let prevLevel = 0;
        for (const h of meta.headings) {
          if (prevLevel > 0 && h.level > prevLevel + 1) {
            assert.fail(`Skipped heading level on ${name}: h${prevLevel} -> h${h.level} ("${h.text}")`);
          }
          prevLevel = h.level;
        }
      }
    });

    test('T2-F1-04: Trailing-slash URL redirects (308) and all asset paths use root-absolute URLs', async () => {
      const res = await fetch(`${session.baseUrl}/revo-uninstaller-alternative/`, { redirect: 'manual' });
      assert.ok([301, 308].includes(res.status), `Expected 301/308 redirect for trailing slash, got ${res.status}`);
      const location = res.headers.get('location') || '';
      assert.ok(
        location === '/revo-uninstaller-alternative' || location.endsWith('/revo-uninstaller-alternative'),
        `Unexpected redirect Location "${location}"`
      );

      for (const route of SUB_ROUTES) {
        const meta = extractMetadata(readRouteHtml(route));
        for (const img of meta.images) {
          assert.ok(
            img.src.startsWith('/') || img.src.startsWith('https://') || img.src.startsWith('data:'),
            `Relative img src "${img.src}" on ${route} would break under trailing slash`
          );
        }
        for (const s of meta.scripts) {
          if (s.src) {
            assert.ok(
              s.src.startsWith('/') || s.src.startsWith('https://'),
              `Relative script src "${s.src}" on ${route} would break under trailing slash`
            );
          }
        }
      }
    });

    test('T2-F1-05: Search crawler simulation with javaScriptEnabled: false renders full content on all 5 routes', async () => {
      const context = await browser.newContext({ javaScriptEnabled: false });
      try {
        for (const route of CANONICAL_ROUTES) {
          const page = await context.newPage();
          const res = await page.goto(`${session.baseUrl}${route}`, { waitUntil: 'domcontentloaded' });
          assert.equal(res?.status(), 200, `Expected HTTP 200 for ${route} with JS disabled`);

          const info = await page.evaluate((ctaHref) => ({
            h1: document.querySelector('h1')?.innerText?.trim() || '',
            mainTextLen: (document.querySelector('main')?.innerText || '').trim().length,
            hasCta: Boolean(document.querySelector(`a[href="${ctaHref}"]`)),
          }), DOWNLOAD_URL);
          assert.ok(info.h1.length > 3, `Expected visible <h1> with JS disabled on ${route}`);
          assert.ok(info.mainTextLen > 500, `Expected > 500 chars in <main> with JS disabled on ${route}, got ${info.mainTextLen}`);
          assert.equal(info.hasCta, true, `Expected download CTA with JS disabled on ${route}`);
          await page.close();
        }
      } finally {
        await context.close();
      }
    });

    test('T2-F1-06: Title (25..75 chars) and meta description (70..170 chars) SEO length boundaries', () => {
      for (const route of CANONICAL_ROUTES) {
        const meta = extractMetadata(readRouteHtml(route));
        assert.ok(
          meta.title.length >= 25 && meta.title.length <= 75,
          `Title length ${meta.title.length} out of [25..75] bounds on ${route}: "${meta.title}"`
        );
        assert.ok(
          meta.description.length >= 70 && meta.description.length <= 170,
          `Description length ${meta.description.length} out of [70..170] bounds on ${route}: "${meta.description}"`
        );
      }
    });
  });

  describe('F2 Boundaries: Download CTAs & Verified Claims', () => {
    test('T2-F2-01: Negative guard — zero false --dry-run CLI claims anywhere in dist/', () => {
      const files = walkFiles(DIST_DIR).filter((f) => f.endsWith('.html') || f.endsWith('.js'));
      assert.ok(files.length >= 1, 'Expected built HTML/JS files in dist/');
      for (const file of files) {
        const content = fs.readFileSync(file, 'utf8');
        assert.equal(
          /--dry-run/i.test(content),
          false,
          `Forbidden false claim "--dry-run" found in ${path.relative(DIST_DIR, file)}`
        );
      }
    });

    test('T2-F2-02: Negative guard — no http://, localhost, 127.0.0.1, or empty href="" links', () => {
      for (const route of CANONICAL_ROUTES) {
        const meta = extractMetadata(readRouteHtml(route));
        for (const link of meta.links) {
          assert.notEqual(link.href.trim(), '', `Empty href="" found on ${route}`);
          assert.equal(link.href.startsWith('http://'), false, `Insecure http:// link "${link.href}" on ${route}`);
          assert.equal(
            /localhost|127\.0\.0\.1/i.test(link.href),
            false,
            `Localhost URL "${link.href}" leaked into ${route}`
          );
          assert.equal(
            /releases\/download\/v0\./i.test(link.href),
            false,
            `Outdated v0.x release link "${link.href}" on ${route}`
          );
        }
      }
    });

    test('T2-F2-03: Negative guard — no contradictory single-EXE no-extract or user Node/.NET install claims', () => {
      for (const route of CANONICAL_ROUTES) {
        const text = extractVisibleText(readRouteHtml(route));
        assert.equal(/no extraction needed/i.test(text), false, `Misleading "no extraction needed" on ${route}`);
        assert.equal(/requires\s+\.net\s+8\s+installed/i.test(text), false, `False .NET install claim on ${route}`);
        assert.equal(/run\s+npm\s+install/i.test(text), false, `False npm install claim for end users on ${route}`);
      }
    });

    test('T2-F2-04: Hero primary CTA is visible and clickable above the fold on Desktop (1440x900) and Mobile (375x812)', async () => {
      for (const viewport of [
        { width: 1440, height: 900 },
        { width: 375, height: 812 },
      ]) {
        const page = await browser.newPage({ viewport });
        try {
          await page.goto(`${session.baseUrl}/`, { waitUntil: 'networkidle' });
          const heroCta = page.locator(`main a[href="${DOWNLOAD_URL}"]`).first();
          await heroCta.waitFor({ state: 'visible', timeout: 5000 });
          const box = await heroCta.boundingBox();
          assert.ok(box, `Hero CTA boundingBox missing at ${viewport.width}x${viewport.height}`);
          assert.ok(box.width > 44 && box.height >= 40, `CTA too small: ${box.width}x${box.height}`);
          assert.ok(
            box.y + box.height <= viewport.height,
            `Hero CTA below the fold at ${viewport.width}x${viewport.height}: bottom=${box.y + box.height}`
          );
        } finally {
          await page.close();
        }
      }
    });

    test('T2-F2-05: Primary download CTA is present on EVERY sub-page (not just /)', () => {
      for (const route of SUB_ROUTES) {
        const meta = extractMetadata(readRouteHtml(route));
        assert.ok(
          meta.links.some((l) => l.href === DOWNLOAD_URL),
          `Expected primary download CTA (${DOWNLOAD_URL}) on sub-page ${route}`
        );
      }
    });
  });

  describe('F3 Boundaries: Interactive Walkthrough (01–07)', () => {
    test('T2-F3-01: Keyboard ArrowRight / ArrowLeft / Home / End navigate across walkthrough tabs', async () => {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      try {
        await page.goto(`${session.baseUrl}/`, { waitUntil: 'networkidle' });
        const tabs = page.locator('[role="tablist"]').first().locator('[role="tab"]');
        const lastIdx = WALKTHROUGH_SCREENSHOTS.length - 1;
        await tabs.first().focus();
        await page.keyboard.press('ArrowRight');
        assert.equal(await tabs.nth(1).getAttribute('aria-selected'), 'true');
        await page.keyboard.press('ArrowRight');
        assert.equal(await tabs.nth(2).getAttribute('aria-selected'), 'true');
        await page.keyboard.press('ArrowLeft');
        assert.equal(await tabs.nth(1).getAttribute('aria-selected'), 'true');
        await page.keyboard.press('End');
        assert.equal(await tabs.nth(lastIdx).getAttribute('aria-selected'), 'true');
        await page.keyboard.press('Home');
        assert.equal(await tabs.nth(0).getAttribute('aria-selected'), 'true');
      } finally {
        await page.close();
      }
    });

    test('T2-F3-02: Boundary clamp/wrap at Step 1 (ArrowLeft/Prev) and Step 7 (ArrowRight/Next) produces valid state', async () => {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });

      try {
        await page.goto(`${session.baseUrl}/`, { waitUntil: 'networkidle' });
        const tabs = page.locator('[role="tablist"]').first().locator('[role="tab"]');
        const lastIdx = WALKTHROUGH_SCREENSHOTS.length - 1;
        await tabs.nth(0).focus();
        await page.keyboard.press('ArrowLeft');
        const selectedAfterLeft = await tabs.evaluateAll((els) =>
          els.findIndex((el) => el.getAttribute('aria-selected') === 'true')
        );
        assert.ok(selectedAfterLeft === 0 || selectedAfterLeft === lastIdx, `Invalid index after ArrowLeft on Step 1: ${selectedAfterLeft}`);

        await tabs.nth(lastIdx).click();
        await tabs.nth(lastIdx).focus();
        await page.keyboard.press('ArrowRight');
        const selectedAfterRight = await tabs.evaluateAll((els) =>
          els.findIndex((el) => el.getAttribute('aria-selected') === 'true')
        );
        assert.ok(selectedAfterRight === lastIdx || selectedAfterRight === 0, `Invalid index after ArrowRight on last step: ${selectedAfterRight}`);

        const imgOk = await page.locator('[role="tabpanel"] img').first().evaluate((img) => img.complete && img.naturalWidth > 0);
        assert.equal(imgOk, true, 'Walkthrough image broke at boundary');
        assert.deepEqual(errors, [], `Console/page errors on walkthrough boundary: ${errors.join('; ')}`);
      } finally {
        await page.close();
      }
    });

    test('T2-F3-03: Explicit integer width and height attributes on EVERY <img> across all 5 routes', () => {
      for (const route of CANONICAL_ROUTES) {
        const meta = extractMetadata(readRouteHtml(route));
        assert.ok(meta.images.length >= 1, `Expected at least 1 <img> on ${route}`);
        for (const img of meta.images) {
          const w = Number(img.width);
          const h = Number(img.height);
          assert.ok(Number.isInteger(w) && w > 0, `Missing/invalid width="${img.width}" on ${img.src} (${route})`);
          assert.ok(Number.isInteger(h) && h > 0, `Missing/invalid height="${img.height}" on ${img.src} (${route})`);
          if (WALKTHROUGH_SCREENSHOTS.some((stem) => img.src.includes(stem))) {
            assert.equal(w, 1280, `Walkthrough image ${img.src} width must be 1280`);
            assert.equal(h, 820, `Walkthrough image ${img.src} height must be 820`);
          }
        }
      }
    });

    test('T2-F3-04: Rapid consecutive non-adjacent tab clicking (1 -> 7 -> 3 -> 5 -> 7) stays consistent', async () => {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));

      try {
        await page.goto(`${session.baseUrl}/`, { waitUntil: 'networkidle' });
        const tabs = page.locator('[role="tablist"]').first().locator('[role="tab"]');
        const lastIdx = WALKTHROUGH_SCREENSHOTS.length - 1;
        for (const idx of [0, lastIdx, 2, 4, lastIdx]) {
          await tabs.nth(idx).click();
        }
        assert.equal(await tabs.nth(lastIdx).getAttribute('aria-selected'), 'true');
        const img = page.locator('[role="tabpanel"] img').first();
        const state = await img.evaluate((el) => ({
          src: el.currentSrc || el.getAttribute('src') || '',
          ok: el.complete && el.naturalWidth > 0,
        }));
        assert.ok(state.src.includes(WALKTHROUGH_SCREENSHOTS[lastIdx]), `Expected ${WALKTHROUGH_SCREENSHOTS[lastIdx]} after rapid clicks, got "${state.src}"`);
        assert.equal(state.ok, true);
        assert.deepEqual(errors, []);
      } finally {
        await page.close();
      }
    });

    test('T2-F3-05: Walkthrough mobile usability at 375x812 without horizontal page overflow', async () => {
      const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
      try {
        await page.goto(`${session.baseUrl}/`, { waitUntil: 'networkidle' });
        const tabs = page.locator('[role="tablist"]').first().locator('[role="tab"]');
        const lastIdx = WALKTHROUGH_SCREENSHOTS.length - 1;
        assert.equal(await tabs.count(), WALKTHROUGH_SCREENSHOTS.length);
        await tabs.nth(lastIdx).scrollIntoViewIfNeeded();
        await tabs.nth(lastIdx).click();

        const metrics = await page.evaluate(() => {
          const img = document.querySelector('[role="tabpanel"] img');
          return {
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
            imgClientWidth: img ? img.clientWidth : 0,
          };
        });
        assert.ok(metrics.scrollWidth <= metrics.innerWidth, `Mobile overflow on walkthrough: ${metrics.scrollWidth} > ${metrics.innerWidth}`);
        assert.ok(metrics.imgClientWidth > 0 && metrics.imgClientWidth <= 375);
      } finally {
        await page.close();
      }
    });

    test('T2-F3-06: All <img> src and <source> srcset files referenced across all 5 HTML pages exist in dist/', () => {
      for (const route of CANONICAL_ROUTES) {
        const meta = extractMetadata(readRouteHtml(route));
        const urls = new Set();
        for (const img of meta.images) {
          if (img.src) urls.add(img.src);
        }
        for (const pic of meta.pictures) {
          for (const s of pic.sources) {
            if (s.srcset) {
              for (const part of s.srcset.split(',')) {
                const candidate = part.trim().split(/\s+/)[0];
                if (candidate) urls.add(candidate);
              }
            }
          }
        }
        for (const assetUrl of urls) {
          if (assetUrl.startsWith('/')) {
            const diskPath = resolveDistAssetFromUrlPath(assetUrl, DIST_DIR);
            assert.ok(diskPath && fs.existsSync(diskPath), `Referenced asset "${assetUrl}" on ${route} missing in dist/`);
            assert.ok(fs.statSync(diskPath).size > 0, `Referenced asset "${assetUrl}" is 0 bytes`);
          }
        }
      }
    });
  });

  describe('F4 Boundaries: robots.txt, sitemap.xml & SITE_URL Normalization', () => {
    test('T2-F4-01: SITE_URL trailing-slash normalization & origin consistency (optional rebuild when RUN_BUILD_MUTATION_TESTS=1)', () => {
      const checkDistOrigin = (expectedOrigin) => {
        assert.equal(expectedOrigin.endsWith('/'), false, 'Normalized origin must not end with /');
        const robots = fs.readFileSync(path.join(DIST_DIR, 'robots.txt'), 'utf8');
        assert.ok(robots.includes(`Sitemap: ${expectedOrigin}/sitemap.xml`), 'robots.txt Sitemap URL mismatch');
        assert.equal(robots.includes(`${expectedOrigin}//`), false, 'Double slash detected in robots.txt');

        const sitemap = fs.readFileSync(path.join(DIST_DIR, 'sitemap.xml'), 'utf8');
        const parsed = parseSitemapXml(sitemap);
        for (const u of parsed.urls) {
          assert.ok(u.loc.startsWith(expectedOrigin), `Sitemap loc "${u.loc}" mismatch with ${expectedOrigin}`);
          assert.equal(u.loc.replace('https://', '').includes('//'), false, `Double slash in sitemap loc: ${u.loc}`);
        }

        for (const route of CANONICAL_ROUTES) {
          const meta = extractMetadata(readRouteHtml(route));
          assert.ok(meta.canonical[0]?.startsWith(expectedOrigin), `Canonical origin mismatch on ${route}`);
          assert.equal(meta.canonical[0].replace('https://', '').includes('//'), false, `Double slash in canonical on ${route}`);
          assert.ok(meta.og.url.startsWith(expectedOrigin));
          assert.ok(meta.og.image.startsWith(expectedOrigin));
        }
      };

      if (process.env.RUN_BUILD_MUTATION_TESTS === '1') {
        const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
        const backupRoot = path.join(localAppData, 'Temp', `zt-e2e-dist-bak-${process.pid}`);
        fs.cpSync(DIST_DIR, backupRoot, { recursive: true });
        try {
          execSync('npm run build', {
            cwd: WEBSITE_DIR,
            env: { ...process.env, SITE_URL: 'https://custom.nulvix.dev/' },
            stdio: 'pipe',
          });
          checkDistOrigin('https://custom.nulvix.dev');
          const indexHtml = fs.readFileSync(path.join(DIST_DIR, 'index.html'), 'utf8');
          assert.equal(
            indexHtml.includes('nulvix.vercel.app'),
            false,
            'Hardcoded nulvix.vercel.app leaked when SITE_URL overridden'
          );
        } finally {
          fs.rmSync(DIST_DIR, { recursive: true, force: true });
          fs.cpSync(backupRoot, DIST_DIR, { recursive: true });
          fs.rmSync(backupRoot, { recursive: true, force: true });
        }
      } else {
        const activeOrigin = resolveSiteUrl(DIST_DIR);
        checkDistOrigin(activeOrigin);
      }
    });

    test('T2-F4-02: sitemap.xml excludes /404, fragments, query strings, and duplicate <loc> entries', () => {
      const sitemapPath = path.join(DIST_DIR, 'sitemap.xml');
      assert.ok(fs.existsSync(sitemapPath), 'Expected dist/sitemap.xml');
      const parsed = parseSitemapXml(fs.readFileSync(sitemapPath, 'utf8'));
      const seen = new Set();

      for (const u of parsed.urls) {
        assert.equal(u.loc.includes('/404'), false, `sitemap.xml must not include /404: ${u.loc}`);
        assert.equal(u.loc.includes('#'), false, `sitemap.xml must not include fragment: ${u.loc}`);
        assert.equal(u.loc.includes('?'), false, `sitemap.xml must not include query string: ${u.loc}`);
        assert.equal(seen.has(u.loc), false, `Duplicate <loc> in sitemap.xml: ${u.loc}`);
        seen.add(u.loc);
      }
    });

    test('T2-F4-03: sitemap.xml <priority> and <changefreq> values are valid', () => {
      const sitemapPath = path.join(DIST_DIR, 'sitemap.xml');
      assert.ok(fs.existsSync(sitemapPath), 'Expected dist/sitemap.xml');
      const parsed = parseSitemapXml(fs.readFileSync(sitemapPath, 'utf8'));
      const validFreq = new Set(['always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'never']);

      let homePriority = 0;
      for (const u of parsed.urls) {
        assert.ok(u.loc.startsWith('https://'), `Invalid sitemap loc "${u.loc}"`);
        const p = Number(u.priority);
        assert.ok(!Number.isNaN(p) && p >= 0 && p <= 1.0, `Invalid priority "${u.priority}" on ${u.loc}`);
        assert.ok(validFreq.has(u.changefreq), `Invalid changefreq "${u.changefreq}" on ${u.loc}`);
        if (new URL(u.loc).pathname === '/') homePriority = p;
      }
      assert.ok(homePriority >= 0.9, `Expected home priority >= 0.9, got ${homePriority}`);
    });

    test('T2-F4-04: robots.txt blocks zero CSS, JS, or image rendering assets', () => {
      const robotsPath = path.join(DIST_DIR, 'robots.txt');
      assert.ok(fs.existsSync(robotsPath), 'Expected dist/robots.txt');
      const parsed = parseRobotsTxt(fs.readFileSync(robotsPath, 'utf8'));
      for (const dis of parsed.disallow) {
        assert.equal(/^\/(assets|images|\*\.js|\*\.css)/i.test(dis), false, `robots.txt must not block ${dis}`);
      }
    });

    test('T2-F4-05: dist/404.html declares noindex and does not emit an indexable /404 canonical', () => {
      const p = path.join(DIST_DIR, '404.html');
      assert.ok(fs.existsSync(p), 'Expected dist/404.html');
      const meta = extractMetadata(fs.readFileSync(p, 'utf8'));
      assert.match(meta.robots, /noindex/i);
      assert.equal(meta.canonical.some((c) => c.endsWith('/404')), false, '404.html must not emit canonical .../404');
    });
  });

  describe('F5 Boundaries: JSON-LD Structured Data', () => {
    test('T2-F5-01: Negative guard — ZERO AggregateRating, ratingValue, or reviewCount in HTML or JSON-LD', () => {
      const files = [
        ...CANONICAL_ROUTES.map((r) => ({ route: r, html: readRouteHtml(r) })),
        {
          route: '/404',
          html: fs.existsSync(path.join(DIST_DIR, '404.html'))
            ? fs.readFileSync(path.join(DIST_DIR, '404.html'), 'utf8')
            : '',
        },
      ];

      for (const { route, html } of files) {
        assert.equal(/aggregaterating/i.test(html), false, `Forbidden AggregateRating text found on ${route}`);
        const blocks = parseJsonLdBlocks(html);
        for (const b of blocks) {
          assert.equal(
            hasAggregateRatingInObject(b.parsed),
            false,
            `Forbidden AggregateRating/ratingValue/reviewCount found in JSON-LD on ${route}`
          );
        }
      }
    });

    test('T2-F5-02: JSON-LD XSS & script-injection boundary safety', () => {
      for (const route of CANONICAL_ROUTES) {
        const blocks = parseJsonLdBlocks(readRouteHtml(route));
        for (const b of blocks) {
          assert.equal(/<\/script/i.test(b.raw), false, `Unescaped </script> in JSON-LD on ${route}`);
          assert.equal(b.raw.includes('<!--'), false, `Unescaped HTML comment in JSON-LD on ${route}`);
        }
      }
    });

    test('T2-F5-03: JSON-LD URLs use active SITE_URL origin (not relative paths or stale domain)', () => {
      const siteUrl = resolveSiteUrl(DIST_DIR);
      const allowedExternalHosts = ['github.com', 'opensource.org', 'schema.org'];

      const checkUrlVal = (val, route, key) => {
        if (typeof val !== 'string') return;
        assert.equal(val.startsWith('/'), false, `Relative URL "${val}" in JSON-LD ${key} on ${route}`);
        if (val.startsWith('http://') || val.startsWith('https://')) {
          const host = new URL(val).hostname;
          if (!allowedExternalHosts.some((h) => host === h || host.endsWith(`.${h}`))) {
            assert.ok(val.startsWith(siteUrl), `JSON-LD ${key} "${val}" on ${route} does not match ${siteUrl}`);
          }
        }
      };

      for (const route of CANONICAL_ROUTES) {
        const nodes = flattenJsonLdNodes(parseJsonLdBlocks(readRouteHtml(route)));
        for (const node of nodes) {
          for (const key of ['url', 'item', 'image', 'mainEntityOfPage']) {
            if (typeof node[key] === 'string') {
              checkUrlVal(node[key], route, key);
            } else if (node[key] && typeof node[key] === 'object' && typeof node[key]['@id'] === 'string') {
              checkUrlVal(node[key]['@id'], route, `${key}.@id`);
            }
          }
          if (Array.isArray(node.itemListElement)) {
            for (const el of node.itemListElement) {
              checkUrlVal(el.item, route, 'itemListElement.item');
            }
          }
        }
      }
    });

    test('T2-F5-04: SoftwareApplication pricing (0 USD) and OS accuracy (Windows 10/11 only)', () => {
      const apps = findJsonLdByType(parseJsonLdBlocks(readRouteHtml('/')), 'SoftwareApplication');
      assert.ok(apps.length >= 1, 'Expected SoftwareApplication JSON-LD on /');
      const app = apps[0];
      assert.equal(String(app.offers?.price), '0');
      assert.match(String(app.operatingSystem || ''), /Windows/i);
      assert.equal(/macOS|Linux/i.test(String(app.operatingSystem || '')), false, 'Nulvix is Windows-only');
    });

    test('T2-F5-05: BreadcrumbList valid on all 4 sub-pages and not broken on /', () => {
      const siteUrl = resolveSiteUrl(DIST_DIR);
      const homeCrumbs = findJsonLdByType(parseJsonLdBlocks(readRouteHtml('/')), 'BreadcrumbList');
      for (const c of homeCrumbs) {
        assert.ok(Array.isArray(c.itemListElement) && c.itemListElement.length >= 1);
      }

      for (const route of SUB_ROUTES) {
        const crumbs = findJsonLdByType(parseJsonLdBlocks(readRouteHtml(route)), 'BreadcrumbList');
        assert.ok(crumbs.length >= 1, `Expected BreadcrumbList on ${route}`);
        const items = crumbs[0].itemListElement;
        assert.ok(items.length >= 2);
        const positions = new Set();
        items.forEach((item, idx) => {
          assert.equal(Number(item.position), idx + 1);
          assert.equal(positions.has(item.position), false);
          positions.add(item.position);
          assert.ok(String(item.item || '').startsWith(siteUrl));
        });
      }
    });
  });

  describe('F6 Boundaries: Mobile Overflow, Keyboard A11y & OLED Contrast', () => {
    test('T2-F6-01: Zero horizontal overflow at 320x568 and 375x812 across ALL 5 routes', async () => {
      for (const viewport of [
        { width: 320, height: 568 },
        { width: 375, height: 812 },
      ]) {
        const page = await browser.newPage({ viewport });
        try {
          for (const route of CANONICAL_ROUTES) {
            await page.goto(`${session.baseUrl}${route}`, { waitUntil: 'networkidle' });
            const dims = await page.evaluate(() => ({
              scrollWidth: document.documentElement.scrollWidth,
              innerWidth: window.innerWidth,
            }));
            assert.ok(
              dims.scrollWidth <= dims.innerWidth,
              `Horizontal overflow on ${route} at ${viewport.width}x${viewport.height}: ${dims.scrollWidth} > ${dims.innerWidth}`
            );
          }
        } finally {
          await page.close();
        }
      }
    });

    test('T2-F6-02: Keyboard-only operation of FAQ Accordion via Enter and Space', async () => {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      try {
        await page.goto(`${session.baseUrl}/`, { waitUntil: 'networkidle' });
        const btn = page.locator('main button[aria-expanded][aria-controls]').first();
        await btn.scrollIntoViewIfNeeded();
        await btn.focus();

        const initial = await btn.getAttribute('aria-expanded');
        await page.keyboard.press('Enter');
        const afterEnter = await btn.getAttribute('aria-expanded');
        assert.notEqual(afterEnter, initial, 'Enter key must toggle FAQ accordion');

        await page.keyboard.press('Space');
        const afterSpace = await btn.getAttribute('aria-expanded');
        assert.equal(afterSpace, initial, 'Space key must toggle FAQ accordion back');
      } finally {
        await page.close();
      }
    });

    test('T2-F6-03: Mobile navigation drawer opens and closes via Escape or toggle at 375x812', async () => {
      const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
      try {
        await page.goto(`${session.baseUrl}/`, { waitUntil: 'networkidle' });
        const toggle = page.locator('header button[aria-expanded]').first();
        await toggle.click();
        assert.equal(await toggle.getAttribute('aria-expanded'), 'true');

        await page.keyboard.press('Escape');
        if ((await toggle.getAttribute('aria-expanded')) === 'true') {
          await toggle.click();
        }
        assert.equal(await toggle.getAttribute('aria-expanded'), 'false', 'Mobile drawer must close cleanly');
      } finally {
        await page.close();
      }
    });

    test('T2-F6-04: Computed color contrast on OLED dark surfaces meets WCAG AA across text and footer links', async () => {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      try {
        await page.goto(`${session.baseUrl}/`, { waitUntil: 'networkidle' });
        const failures = await page.evaluate(() => {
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
              if (bg && bg.a > 0.2) return bg;
              cur = cur.parentElement;
            }
            return { r: 6, g: 9, b: 16, a: 1 };
          }

          const nodes = Array.from(document.querySelectorAll('main p, main li, footer a, footer p'))
            .filter((el) => {
              const r = el.getBoundingClientRect();
              return r.width > 0 && r.height > 0 && el.innerText.trim().length > 0;
            })
            .slice(0, 25);

          const bad = [];
          for (const el of nodes) {
            const st = getComputedStyle(el);
            const fg = parseRgba(st.color);
            const bg = effectiveBg(el);
            const fs = parseFloat(st.fontSize);
            const min = fs >= 24 || (fs >= 18.66 && Number(st.fontWeight) >= 700) ? 3.0 : 4.5;
            const r = fg && bg ? ratio(fg, bg) : 0;
            if (r < min) {
              bad.push({ tag: el.tagName, text: el.innerText.trim().slice(0, 35), ratio: Number(r.toFixed(2)), min });
            }
          }
          return bad;
        });

        assert.deepEqual(failures, [], `WCAG AA contrast failures detected: ${JSON.stringify(failures)}`);
      } finally {
        await page.close();
      }
    });

    test('T2-F6-05: Zero console.error, pageerror, and HTTP >= 400 subresource responses on all 5 routes', async () => {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      try {
        for (const route of CANONICAL_ROUTES) {
          const consoleErrors = [];
          const pageErrors = [];
          const failedReqs = [];

          const onConsole = (msg) => {
            if (msg.type() === 'error') consoleErrors.push(msg.text());
          };
          const onPageError = (err) => pageErrors.push(err.message);
          const onResponse = (res) => {
            if (res.status() >= 400) failedReqs.push(`${res.status()} ${res.url()}`);
          };
          const onFailed = (req) => failedReqs.push(`FAILED ${req.url()}`);

          page.on('console', onConsole);
          page.on('pageerror', onPageError);
          page.on('response', onResponse);
          page.on('requestfailed', onFailed);

          await page.goto(`${session.baseUrl}${route}`, { waitUntil: 'networkidle' });

          page.off('console', onConsole);
          page.off('pageerror', onPageError);
          page.off('response', onResponse);
          page.off('requestfailed', onFailed);

          assert.deepEqual(consoleErrors, [], `Console errors on ${route}: ${consoleErrors.join('; ')}`);
          assert.deepEqual(pageErrors, [], `Page errors on ${route}: ${pageErrors.join('; ')}`);
          assert.deepEqual(failedReqs, [], `Failed network requests on ${route}: ${failedReqs.join('; ')}`);
        }
      } finally {
        await page.close();
      }
    });
  });

  describe('F7 Boundaries: Vercel Config & HTTP Headers', () => {
    test('T2-F7-01: JSON syntax and regex header source validity in both vercel.json files', () => {
      for (const file of [WEBSITE_VERCEL_JSON, ROOT_VERCEL_JSON]) {
        assert.ok(fs.existsSync(file), `Missing ${file}`);
        const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
        assert.ok(Array.isArray(parsed.headers) && parsed.headers.length >= 1, `Expected headers array in ${file}`);
        for (const rule of parsed.headers) {
          assert.ok(typeof rule.source === 'string' && rule.source.startsWith('/'));
          const rx = vercelSourceToRegex(rule.source);
          assert.ok(rx instanceof RegExp);
        }
      }
    });

    test('T2-F7-02: Negative guard — website/vercel.json rules do NOT mask sub-pages, sitemap.xml, or 404', async () => {
      const srv = await startDistServer({ respectRewrites: true });
      try {
        const homeBody = await (await fetch(`${srv.url}/`)).text();
        const revoRes = await fetch(`${srv.url}/revo-uninstaller-alternative`);
        assert.equal(revoRes.status, 200);
        const revoBody = await revoRes.text();
        assert.notEqual(revoBody, homeBody, 'Sub-page /revo-uninstaller-alternative must not serve / index.html');

        const sitemapRes = await fetch(`${srv.url}/sitemap.xml`);
        assert.equal(sitemapRes.status, 200);
        assert.match(sitemapRes.headers.get('content-type') || '', /xml/i);

        const unknownRes = await fetch(`${srv.url}/unknown-xyz-404-check`);
        assert.equal(unknownRes.status, 404, 'Unknown path must return HTTP 404 (not masked by SPA rewrite)');
      } finally {
        await srv.close();
      }
    });

    test('T2-F7-03: Security headers are served on HTML routes and static assets over HTTP', async () => {
      for (const p of ['/', '/revo-uninstaller-alternative', '/images/01-programs.png']) {
        const res = await fetch(`${session.baseUrl}${p}`);
        assert.equal(res.status, 200);
        assert.equal(res.headers.get('x-content-type-options'), 'nosniff', `Missing nosniff on ${p}`);
        assert.match(res.headers.get('x-frame-options') || '', /^(DENY|SAMEORIGIN)$/i, `Missing X-Frame-Options on ${p}`);
        assert.equal(res.headers.get('referrer-policy'), 'strict-origin-when-cross-origin', `Missing Referrer-Policy on ${p}`);
        assert.ok(Boolean(res.headers.get('permissions-policy')), `Missing Permissions-Policy on ${p}`);
      }
    });

    test('T2-F7-04: Cache-Control boundary between immutable hashed /assets/* and HTML/sitemap', async () => {
      const assetsDir = path.join(DIST_DIR, 'assets');
      const jsFile = walkFiles(assetsDir).find((f) => f.endsWith('.js'));
      assert.ok(jsFile, 'Expected bundled JS file in dist/assets');
      const assetRel = `/assets/${path.basename(jsFile)}`;

      const assetRes = await fetch(`${session.baseUrl}${assetRel}`);
      assert.equal(assetRes.status, 200);
      const assetCache = assetRes.headers.get('cache-control') || '';
      assert.match(assetCache, /immutable/i, `Expected immutable Cache-Control on ${assetRel}`);
      assert.match(assetCache, /max-age=31536000/i);

      for (const route of ['/', '/revo-uninstaller-alternative', '/sitemap.xml']) {
        const res = await fetch(`${session.baseUrl}${route}`);
        assert.equal(res.status, 200);
        const cc = res.headers.get('cache-control') || '';
        assert.equal(/immutable/i.test(cc), false, `${route} must not serve immutable Cache-Control: ${cc}`);
      }
    });

    test('T2-F7-05: Parameterized LIVE_URL skip vs strict HTTP verification boundary', async (t) => {
      const liveUrl = resolveLiveUrl();
      if (!liveUrl) {
        t.skip('LIVE_URL env var not set; skipping strict live HTTP check cleanly');
        return;
      }
      const res = await fetch(`${liveUrl}/`);
      assert.equal(res.status, 200, `Expected HTTP 200 from LIVE_URL ${liveUrl}/`);
    });
  });
});
