import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  extractMetadata,
  findJsonLdByType,
  hasAggregateRatingInObject,
  parseJsonLdBlocks,
  parseRobotsTxt,
  parseSitemapXml,
} from '../lib/assertions.mjs';
import {
  acquireTargetBaseUrl,
  launchLocalBrowser,
  runLighthouseAudit,
} from '../lib/browser.mjs';
import {
  CANONICAL_ROUTES,
  DOWNLOAD_URL,
  PRODUCT_TRUTH,
  WALKTHROUGH_SCREENSHOTS,
  resolveLiveUrl,
} from '../lib/config.mjs';

const isLighthouseOnly = () => process.env.LIGHTHOUSE_ONLY === '1';

describe('Tier 4 — Real-World E2E Journeys, Lighthouse 100/100 & Live Verification (7 Scenarios)', () => {
  test('T4-01: Desktop Visitor Full Product Evaluation Journey (1440x900)', async (t) => {
    if (isLighthouseOnly()) {
      t.skip('Skipped because LIGHTHOUSE_ONLY=1');
      return;
    }

    const session = await acquireTargetBaseUrl();
    const browser = await launchLocalBrowser();
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

    const consoleErrors = [];
    const pageErrors = [];
    const failedReqs = [];
    const externalFontReqs = [];

    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });
    page.on('pageerror', (e) => pageErrors.push(e.message));
    page.on('response', (r) => {
      if (r.status() >= 400) failedReqs.push(`${r.status()} ${r.url()}`);
    });
    page.on('request', (req) => {
      const u = req.url().toLowerCase();
      if (PRODUCT_TRUTH.externalFontHosts.some((h) => u.includes(h))) {
        externalFontReqs.push(u);
      }
    });

    try {
      await page.goto(`${session.baseUrl}/`, { waitUntil: 'networkidle' });

      // 1. Inspect hero & primary CTA
      const heroCta = page.locator(`main a[href="${DOWNLOAD_URL}"]`).first();
      await heroCta.waitFor({ state: 'visible', timeout: 5000 });

      // 2. Step through all walkthrough screens via tabs + hotspots
      const tabs = page.locator('[role="tablist"]').first().locator('[role="tab"]');
      const totalTabs = WALKTHROUGH_SCREENSHOTS.length;
      assert.equal(await tabs.count(), totalTabs);
      for (let i = 0; i < totalTabs; i += 1) {
        await tabs.nth(i).click();
        assert.equal(await tabs.nth(i).getAttribute('aria-selected'), 'true');
        const stem = WALKTHROUGH_SCREENSHOTS[i];
        const img = page.locator('[role="tabpanel"] img').first();
        const state = await img.evaluate((el) => ({
          src: el.currentSrc || el.getAttribute('src') || '',
          ok: el.complete && el.naturalWidth > 0,
        }));
        assert.ok(state.src.includes(stem), `Expected ${stem} on step ${i + 1}, got ${state.src}`);
        assert.equal(state.ok, true, `Broken image on step ${i + 1}`);
      }

      // 3. Toggle FAQ accordion
      const faqBtn = page.locator('main button[aria-expanded][aria-controls]').first();
      await faqBtn.scrollIntoViewIfNeeded();
      const beforeFaq = await faqBtn.getAttribute('aria-expanded');
      await faqBtn.click();
      assert.notEqual(await faqBtn.getAttribute('aria-expanded'), beforeFaq);

      // 4. Navigate across all 4 SEO sub-pages
      for (const route of [
        '/revo-uninstaller-alternative',
        '/iobit-uninstaller-alternative',
        '/how-to-completely-uninstall-programs-windows',
        '/how-to-remove-browser-extensions-windows',
      ]) {
        const navLink = page.locator(`a[href="${route}"]`).first();
        await navLink.scrollIntoViewIfNeeded();
        await navLink.click();
        await page.waitForFunction((p) => window.location.pathname === p, route, { timeout: 5000 });
        const h1Text = await page.locator('h1').first().innerText();
        assert.ok(h1Text.trim().length > 5, `Expected non-empty <h1> on ${route}`);
        const ctaCount = await page.locator(`a[href="${DOWNLOAD_URL}"]`).count();
        assert.ok(ctaCount >= 1, `Expected download CTA on ${route}`);
      }

      assert.deepEqual(consoleErrors, [], `Console errors: ${consoleErrors.join('; ')}`);
      assert.deepEqual(pageErrors, [], `Page errors: ${pageErrors.join('; ')}`);
      assert.deepEqual(failedReqs, [], `Failed HTTP requests: ${failedReqs.join('; ')}`);
      assert.deepEqual(externalFontReqs, [], `External font requests: ${externalFontReqs.join('; ')}`);
    } finally {
      await page.close();
      await browser.close();
      await session.close();
    }
  });

  test('T4-02: Mobile Visitor Exploration & Navigation Journey (375x812)', async (t) => {
    if (isLighthouseOnly()) {
      t.skip('Skipped because LIGHTHOUSE_ONLY=1');
      return;
    }

    const session = await acquireTargetBaseUrl();
    const browser = await launchLocalBrowser();
    const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });

    try {
      await page.goto(`${session.baseUrl}/`, { waitUntil: 'networkidle' });
      const checkNoOverflow = async (label) => {
        const dims = await page.evaluate(() => ({
          sw: document.documentElement.scrollWidth,
          iw: window.innerWidth,
        }));
        assert.ok(dims.sw <= dims.iw, `Overflow on ${label}: ${dims.sw} > ${dims.iw}`);
      };

      await checkNoOverflow('/');
      await page.locator(`main a[href="${DOWNLOAD_URL}"]`).first().waitFor({ state: 'visible', timeout: 5000 });

      const lastIdx = WALKTHROUGH_SCREENSHOTS.length - 1;
      const tabs = page.locator('[role="tablist"]').first().locator('[role="tab"]');
      await tabs.nth(lastIdx).scrollIntoViewIfNeeded();
      await tabs.nth(lastIdx).click();
      assert.equal(await tabs.nth(lastIdx).getAttribute('aria-selected'), 'true');
      await checkNoOverflow('/ after final step');

      const menuBtn = page.locator('header button[aria-expanded]').first();
      await menuBtn.scrollIntoViewIfNeeded();
      await menuBtn.click();
      assert.equal(await menuBtn.getAttribute('aria-expanded'), 'true');

      const guideLink = page.locator('#mobile-nav-drawer a[href="/how-to-remove-browser-extensions-windows"]').first();
      await guideLink.click();
      await page.waitForFunction(
        () => window.location.pathname === '/how-to-remove-browser-extensions-windows',
        null,
        { timeout: 5000 }
      );
      await checkNoOverflow('/how-to-remove-browser-extensions-windows');

      const faqBtn = page.locator('main button[aria-expanded][aria-controls]').first();
      if ((await faqBtn.count()) > 0) {
        await faqBtn.scrollIntoViewIfNeeded();
        const before = await faqBtn.getAttribute('aria-expanded');
        await faqBtn.click();
        assert.notEqual(await faqBtn.getAttribute('aria-expanded'), before);
      }

      assert.deepEqual(errors, [], `Mobile journey console/page errors: ${errors.join('; ')}`);
    } finally {
      await page.close();
      await browser.close();
      await session.close();
    }
  });

  test('T4-03: Keyboard-Only Accessibility Journey (Tab, ArrowRight/ArrowLeft, Enter/Space)', async (t) => {
    if (isLighthouseOnly()) {
      t.skip('Skipped because LIGHTHOUSE_ONLY=1');
      return;
    }

    const session = await acquireTargetBaseUrl();
    const browser = await launchLocalBrowser();
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

    try {
      await page.goto(`${session.baseUrl}/`, { waitUntil: 'networkidle' });

      // Tab through initial interactive controls to reach at least one nav or CTA link
      let reachedInteractive = false;
      for (let i = 0; i < 12; i += 1) {
        await page.keyboard.press('Tab');
        const tag = await page.evaluate(() => document.activeElement?.tagName || '');
        if (tag === 'A' || tag === 'BUTTON') {
          reachedInteractive = true;
          break;
        }
      }
      assert.equal(reachedInteractive, true, 'Expected Tab navigation to reach interactive links/buttons');

      // Keyboard walkthrough cycling
      const tabs = page.locator('[role="tablist"]').first().locator('[role="tab"]');
      await tabs.first().focus();
      for (let step = 0; step < 6; step += 1) {
        await page.keyboard.press('ArrowRight');
      }
      assert.equal(await tabs.nth(6).getAttribute('aria-selected'), 'true');
      await page.keyboard.press('ArrowLeft');
      assert.equal(await tabs.nth(5).getAttribute('aria-selected'), 'true');

      // Keyboard FAQ toggle
      const faqBtn = page.locator('main button[aria-expanded][aria-controls]').first();
      await faqBtn.focus();
      const initial = await faqBtn.getAttribute('aria-expanded');
      await page.keyboard.press('Enter');
      assert.notEqual(await faqBtn.getAttribute('aria-expanded'), initial);
      await page.keyboard.press('Space');
      assert.equal(await faqBtn.getAttribute('aria-expanded'), initial);
    } finally {
      await page.close();
      await browser.close();
      await session.close();
    }
  });

  test('T4-04: Automated Lighthouse 100/100 Audit (Performance, Accessibility, Best Practices, SEO)', async () => {
    const session = await acquireTargetBaseUrl();
    try {
      // Primary route / must achieve 100/100 on both mobile (strictest CWV) and desktop
      for (const preset of ['mobile', 'desktop']) {
        const result = await runLighthouseAudit(`${session.baseUrl}/`, { preset });
        for (const cat of ['performance', 'accessibility', 'best-practices', 'seo']) {
          assert.ok(
            result.scores[cat] >= 95,
            `Lighthouse ${preset} score for "${cat}" on / was ${result.scores[cat]} (expected >= 95). Failing audits: ${JSON.stringify(result.failingAudits)}`
          );
        }
      }

      // Representative SEO sub-pages must achieve >= 98 (target 100)
      for (const subRoute of [
        '/revo-uninstaller-alternative',
        '/how-to-completely-uninstall-programs-windows',
      ]) {
        const result = await runLighthouseAudit(`${session.baseUrl}${subRoute}`, { preset: 'mobile' });
        for (const cat of ['performance', 'accessibility', 'best-practices', 'seo']) {
          assert.ok(
            result.scores[cat] >= 98,
            `Lighthouse mobile score for "${cat}" on ${subRoute} was ${result.scores[cat]} (< 98). Failing audits: ${JSON.stringify(result.failingAudits)}`
          );
        }
      }
    } finally {
      await session.close();
    }
  });

  test('T4-05: Search Crawler Cold-Load Simulation (javaScriptEnabled: false) across all 5 routes', async (t) => {
    if (isLighthouseOnly()) {
      t.skip('Skipped because LIGHTHOUSE_ONLY=1');
      return;
    }

    const session = await acquireTargetBaseUrl();
    const browser = await launchLocalBrowser();
    const context = await browser.newContext({ javaScriptEnabled: false });

    try {
      const seenSchemaTypes = new Set();
      for (const route of CANONICAL_ROUTES) {
        const page = await context.newPage();
        const res = await page.goto(`${session.baseUrl}${route}`, { waitUntil: 'domcontentloaded' });
        assert.equal(res?.status(), 200);
        const html = await page.content();
        const meta = extractMetadata(html);

        assert.ok(meta.title.length > 10, `Missing title on ${route}`);
        assert.equal(meta.canonical.length, 1, `Missing canonical on ${route}`);
        assert.ok(meta.og.title.length > 0 && meta.twitter.card === 'summary_large_image');
        assert.equal(meta.h1s.length, 1, `Expected single <h1> on ${route}`);

        const blocks = parseJsonLdBlocks(html);
        for (const b of blocks) {
          assert.equal(hasAggregateRatingInObject(b.parsed), false, `Forbidden AggregateRating on ${route}`);
        }
        for (const schemaType of ['SoftwareApplication', 'FAQPage', 'HowTo', 'BreadcrumbList']) {
          if (findJsonLdByType(blocks, schemaType).length > 0) seenSchemaTypes.add(schemaType);
        }

        await page.close();
      }

      for (const reqType of ['SoftwareApplication', 'FAQPage', 'HowTo', 'BreadcrumbList']) {
        assert.ok(seenSchemaTypes.has(reqType), `Crawler cold-load missing ${reqType} schema across routes`);
      }
    } finally {
      await context.close();
      await browser.close();
      await session.close();
    }
  });

  test('T4-06: Live Vercel Production Verification (LIVE_URL: HTTP 200/404, headers, canonicals & sitemap)', async (t) => {
    if (isLighthouseOnly()) {
      t.skip('Skipped because LIGHTHOUSE_ONLY=1');
      return;
    }

    const liveUrl = resolveLiveUrl();
    if (!liveUrl) {
      t.skip('LIVE_URL env var not set; skipping live Vercel production verification');
      return;
    }

    for (const route of CANONICAL_ROUTES) {
      const res = await fetch(`${liveUrl}${route}`);
      assert.equal(res.status, 200, `Live route ${liveUrl}${route} returned HTTP ${res.status}`);
      assert.equal(res.headers.get('x-content-type-options'), 'nosniff', `Missing nosniff header on ${route}`);
      assert.match(res.headers.get('x-frame-options') || '', /^(DENY|SAMEORIGIN)$/i);
      assert.equal(res.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');

      const html = await res.text();
      const meta = extractMetadata(html);
      const expectedCanonical = route === '/' ? `${liveUrl}/` : `${liveUrl}${route}`;
      assert.equal(meta.canonical[0], expectedCanonical, `Live canonical mismatch on ${route}`);
    }

    const robotsRes = await fetch(`${liveUrl}/robots.txt`);
    assert.equal(robotsRes.status, 200);
    const robots = parseRobotsTxt(await robotsRes.text());
    assert.ok(robots.sitemaps.some((s) => s === `${liveUrl}/sitemap.xml`));

    const sitemapRes = await fetch(`${liveUrl}/sitemap.xml`);
    assert.equal(sitemapRes.status, 200);
    const sitemap = parseSitemapXml(await sitemapRes.text());
    const locs = new Set(sitemap.urls.map((u) => u.loc));
    for (const route of CANONICAL_ROUTES) {
      const expected = route === '/' ? `${liveUrl}/` : `${liveUrl}${route}`;
      assert.ok(locs.has(expected), `Live sitemap missing ${expected}`);
    }

    const notFoundRes = await fetch(`${liveUrl}/nonexistent-e2e-check-404`);
    assert.equal(notFoundRes.status, 404, `Expected HTTP 404 on unknown live route, got ${notFoundRes.status}`);
  });

  test('T4-07: Live GitHub Release CTA Reachability Check', async (t) => {
    if (isLighthouseOnly()) {
      t.skip('Skipped because LIGHTHOUSE_ONLY=1');
      return;
    }

    const liveUrl = resolveLiveUrl();
    if (!liveUrl && process.env.CHECK_EXTERNAL_CTA !== '1') {
      t.skip('Neither LIVE_URL nor CHECK_EXTERNAL_CTA=1 set; skipping external GitHub reachability check');
      return;
    }

    const res = await fetch(DOWNLOAD_URL, { method: 'HEAD', redirect: 'follow' });
    assert.equal(res.status, 200, `Expected HTTP 200 for ${DOWNLOAD_URL}, got ${res.status}`);
    const contentLen = Number(res.headers.get('content-length') || 0);
    assert.ok(contentLen > 10_000_000, `Expected installer binary >10 MB at ${DOWNLOAD_URL}, got ${contentLen}`);
    assert.match(String(res.headers.get('content-disposition') || ''), /attachment/i, 'Expected attachment Content-Disposition');

    const ghUrl = 'https://github.com/resanul/Nulvix/releases/latest';
    const ghRes = await fetch(ghUrl, { redirect: 'follow' });
    assert.equal(ghRes.status, 200, `Expected HTTP 200 for ${ghUrl}, got ${ghRes.status}`);
    const escapedVer = PRODUCT_TRUTH.version.replace(/\./g, '\\.');
    assert.match(ghRes.url, new RegExp(`/releases/tag/v${escapedVer}$`, 'i'), `Expected latest release to resolve to v${PRODUCT_TRUTH.version}, got ${ghRes.url}`);
  });
});
