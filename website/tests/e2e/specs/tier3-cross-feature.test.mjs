import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import {
  extractMetadata,
  extractVisibleText,
  findJsonLdByType,
  flattenJsonLdNodes,
  parseJsonLdBlocks,
  parseRobotsTxt,
  parseSitemapXml,
} from '../lib/assertions.mjs';
import { acquireTargetBaseUrl, launchLocalBrowser } from '../lib/browser.mjs';
import {
  CANONICAL_ROUTES,
  DIST_DIR,
  DOWNLOAD_URL,
  EXTRA_MEDIA_ASSETS,
  PRODUCT_TRUTH,
  SUB_ROUTES,
  WALKTHROUGH_SCREENSHOTS,
  resolveRouteHtmlPath,
  resolveSiteUrl,
} from '../lib/config.mjs';

function readRouteHtml(route) {
  const filePath = resolveRouteHtmlPath(route, DIST_DIR);
  assert.ok(filePath, `Missing pre-rendered HTML for route "${route}" in ${DIST_DIR}`);
  return fs.readFileSync(filePath, 'utf8');
}

describe('Tier 3 — Cross-Feature Pairwise Combinations (10 Tests)', () => {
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

  test('T3-01 (F1 x F6): Cold-load SSR HTML vs Client-side SPA navigation DOM, title, h1 & canonical parity', async () => {
    const coldMeta = {};
    for (const route of CANONICAL_ROUTES) {
      const m = extractMetadata(readRouteHtml(route));
      coldMeta[route] = {
        title: m.title,
        h1: m.h1s[0] || '',
        canonical: m.canonical[0] || '',
      };
    }

    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });

    try {
      await page.goto(`${session.baseUrl}/`, { waitUntil: 'networkidle' });
      for (const route of SUB_ROUTES) {
        const navLink = page.locator(`a[href="${route}"]`).first();
        await navLink.scrollIntoViewIfNeeded();
        await navLink.click();
        await page.waitForFunction(
          (expectedPath) => window.location.pathname === expectedPath,
          route,
          { timeout: 5000 }
        );

        const clientState = await page.evaluate(() => ({
          pathname: window.location.pathname,
          title: document.title.trim(),
          h1: document.querySelector('h1')?.innerText?.replace(/\s+/g, ' ').trim() || '',
          canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') || '',
        }));

        assert.equal(clientState.pathname, route);
        assert.equal(clientState.title, coldMeta[route].title, `Client title mismatch on ${route}`);
        assert.equal(clientState.h1, coldMeta[route].h1, `Client <h1> mismatch on ${route}`);
        assert.equal(clientState.canonical, coldMeta[route].canonical, `Client canonical mismatch on ${route}`);
      }
      assert.deepEqual(errors, [], `Client navigation console/page errors: ${errors.join('; ')}`);
    } finally {
      await page.close();
    }
  });

  test('T3-02 (F1 x F4): Navigation graph across site reaches 100% of sitemap.xml routes', async () => {
    const sitemapPath = path.join(DIST_DIR, 'sitemap.xml');
    assert.ok(fs.existsSync(sitemapPath), 'Expected dist/sitemap.xml');
    const sitemap = parseSitemapXml(fs.readFileSync(sitemapPath, 'utf8'));
    const sitemapPaths = new Set(sitemap.urls.map((u) => new URL(u.loc).pathname));

    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    try {
      await page.goto(`${session.baseUrl}/`, { waitUntil: 'networkidle' });
      const hrefs = await page.evaluate(() =>
        Array.from(document.querySelectorAll('header a[href^="/"], nav a[href^="/"], footer a[href^="/"], main a[href^="/"]')).map(
          (a) => new URL(a.getAttribute('href'), window.location.origin).pathname
        )
      );
      const reachable = new Set(['/', ...hrefs]);
      for (const routePath of sitemapPaths) {
        assert.ok(
          reachable.has(routePath),
          `Sitemap route "${routePath}" is orphaned (unreachable from / header/nav/main/footer links)`
        );
      }
    } finally {
      await page.close();
    }
  });

  test('T3-03 (F1 x F5): FAQPage & HowTo JSON-LD content matches visible DOM text (no cloaked schema)', async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const normalize = (s) => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();

    try {
      for (const route of CANONICAL_ROUTES) {
        await page.goto(`${session.baseUrl}${route}`, { waitUntil: 'networkidle' });
        const rawHtml = readRouteHtml(route);
        const blocks = parseJsonLdBlocks(rawHtml);

        // Expand any collapsed FAQ accordions before extracting visible text so answers are visible in DOM
        const collapsed = page.locator('main button[aria-expanded="false"]');
        const collapsedCount = await collapsed.count();
        for (let i = 0; i < collapsedCount; i += 1) {
          await collapsed.nth(0).click();
        }

        const domText = normalize(await page.locator('main').innerText());

        for (const faq of findJsonLdByType(blocks, 'FAQPage')) {
          for (const q of faq.mainEntity || []) {
            const qName = normalize(q.name);
            assert.ok(domText.includes(qName), `FAQPage question missing from visible DOM on ${route}: "${q.name}"`);
          }
        }

        for (const howTo of findJsonLdByType(blocks, 'HowTo')) {
          for (const step of howTo.step || []) {
            const stepName = normalize(step.name);
            assert.ok(domText.includes(stepName), `HowTo step missing from visible DOM on ${route}: "${step.name}"`);
          }
        }
      }
    } finally {
      await page.close();
    }
  });

  test('T3-04 (F2 x F5): Product facts parity between visible / DOM and SoftwareApplication JSON-LD', () => {
    const html = readRouteHtml('/');
    const visible = extractVisibleText(html);
    const meta = extractMetadata(html);
    const apps = findJsonLdByType(parseJsonLdBlocks(html), 'SoftwareApplication');
    assert.ok(apps.length >= 1, 'Expected SoftwareApplication JSON-LD on /');
    const app = apps[0];

    assert.ok(visible.includes(app.softwareVersion), `DOM missing softwareVersion "${app.softwareVersion}"`);
    assert.ok(
      meta.links.some((l) => l.href === app.downloadUrl),
      `DOM CTA missing JSON-LD downloadUrl "${app.downloadUrl}"`
    );
    assert.equal(String(app.offers?.price), '0');
    assert.match(visible, /\bfree\b/i);
    assert.match(visible, /\bMIT\b/);
    assert.match(visible, new RegExp(PRODUCT_TRUTH.author, 'i'));
    assert.equal(app.author?.name, PRODUCT_TRUTH.author);
  });

  test('T3-05 (F3 x F6): Walkthrough tab switching under Mobile (375x812) & Desktop (1440x900) + Font/CLS stability', async () => {
    for (const viewport of [
      { width: 375, height: 812 },
      { width: 1440, height: 900 },
    ]) {
      const page = await browser.newPage({ viewport });
      try {
        await page.goto(`${session.baseUrl}/`, { waitUntil: 'networkidle' });
        const loadedFonts = await page.evaluate(async () => {
          await document.fonts.ready;
          return Array.from(document.fonts).filter((f) => f.status === 'loaded').length;
        });
        assert.ok(loadedFonts >= 1, 'Expected self-hosted fonts loaded');

        const tabs = page.locator('[role="tablist"]').first().locator('[role="tab"]');
        for (let i = 0; i < WALKTHROUGH_SCREENSHOTS.length; i += 1) {
          await tabs.nth(i).click();
          await page.evaluate(() => {
            const img = document.querySelector('[role="tabpanel"] img');
            if (!img || img.complete) return true;
            return new Promise((res) => {
              img.onload = () => res(true);
              img.onerror = () => res(false);
            });
          });
          const state = await page.evaluate(() => {
            const img = document.querySelector('[role="tabpanel"] img');
            return {
              scrollWidth: document.documentElement.scrollWidth,
              innerWidth: window.innerWidth,
              widthAttr: img?.getAttribute('width'),
              heightAttr: img?.getAttribute('height'),
              renderedHeight: img?.getBoundingClientRect().height || 0,
              naturalWidth: img?.naturalWidth || 0,
            };
          });
          assert.ok(
            state.scrollWidth <= state.innerWidth,
            `Overflow on step ${i + 1} at ${viewport.width}x${viewport.height}`
          );
          assert.equal(state.widthAttr, '1280');
          assert.equal(state.heightAttr, '820');
          assert.ok(state.renderedHeight > 50, `Image height collapsed on step ${i + 1}`);
          assert.ok(state.naturalWidth > 0, `Broken image on step ${i + 1}`);
        }
      } finally {
        await page.close();
      }
    }
  });

  test('T3-06 (F4 x F5): SITE_URL origin parity across robots.txt, sitemap.xml, canonicals, OG/Twitter, and JSON-LD', () => {
    const siteUrl = resolveSiteUrl(DIST_DIR);
    const robots = parseRobotsTxt(fs.readFileSync(path.join(DIST_DIR, 'robots.txt'), 'utf8'));
    assert.ok(robots.sitemaps.some((s) => s.startsWith(siteUrl)));

    const sitemap = parseSitemapXml(fs.readFileSync(path.join(DIST_DIR, 'sitemap.xml'), 'utf8'));
    for (const u of sitemap.urls) {
      assert.ok(u.loc.startsWith(siteUrl));
    }

    for (const route of CANONICAL_ROUTES) {
      const html = readRouteHtml(route);
      const meta = extractMetadata(html);
      assert.ok(meta.canonical[0]?.startsWith(siteUrl));
      assert.ok(meta.og.url.startsWith(siteUrl));
      assert.ok(meta.og.image.startsWith(siteUrl));
      assert.ok(meta.twitter.image.startsWith(siteUrl));

      const nodes = flattenJsonLdNodes(parseJsonLdBlocks(html));
      for (const n of nodes) {
        if (typeof n.url === 'string' && !n.url.includes('github.com')) {
          assert.ok(n.url.startsWith(siteUrl), `JSON-LD url "${n.url}" origin mismatch with ${siteUrl}`);
        }
      }
    }
  });

  test('T3-07 (F1 x F7): Pre-rendered sub-pages served cleanly over HTTP with cleanUrls + security & cache headers', async () => {
    for (const route of CANONICAL_ROUTES) {
      const res = await fetch(`${session.baseUrl}${route}`);
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
      assert.match(res.headers.get('x-frame-options') || '', /^(DENY|SAMEORIGIN)$/i);
      const cc = res.headers.get('cache-control') || '';
      assert.equal(/immutable/i.test(cc), false, `HTML route ${route} must not have immutable Cache-Control`);

      const body = await res.text();
      const expectedTitle = extractMetadata(readRouteHtml(route)).title;
      assert.equal(extractMetadata(body).title, expectedTitle);
    }
  });

  test('T3-08 (F3 x F7): Walkthrough WebP/PNG images + logo-72 + og-cover return HTTP 200 with exact MIME & cache headers', async () => {
    const assets = [
      ...WALKTHROUGH_SCREENSHOTS.flatMap((stem) => [
        { path: `/images/${stem}.webp`, mime: 'image/webp' },
        { path: `/images/${stem}.png`, mime: 'image/png' },
      ]),
      ...EXTRA_MEDIA_ASSETS.map((name) => ({
        path: `/images/${name}`,
        mime: name.endsWith('.webp') ? 'image/webp' : 'image/png',
      })),
    ];

    for (const asset of assets) {
      const res = await fetch(`${session.baseUrl}${asset.path}`);
      assert.equal(res.status, 200, `Expected HTTP 200 for ${asset.path}`);
      assert.match(res.headers.get('content-type') || '', new RegExp(asset.mime, 'i'));
      assert.match(res.headers.get('cache-control') || '', /max-age=/i);
    }
  });

  test('T3-09 (F2 x F6): Primary download CTA is keyboard-focusable with accessible name across all 5 routes', async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    try {
      for (const route of CANONICAL_ROUTES) {
        await page.goto(`${session.baseUrl}${route}`, { waitUntil: 'networkidle' });
        const cta = page.locator(`a[href="${DOWNLOAD_URL}"]`).first();
        await cta.scrollIntoViewIfNeeded();
        await cta.focus();
        const focusInfo = await cta.evaluate((el) => {
          const st = getComputedStyle(el);
          return {
            isFocused: document.activeElement === el,
            tabIndex: el.tabIndex,
            text: (el.innerText || el.getAttribute('aria-label') || '').trim(),
            outlineStyle: st.outlineStyle,
            boxShadow: st.boxShadow,
          };
        });
        assert.equal(focusInfo.isFocused, true, `Primary CTA not keyboard-focusable on ${route}`);
        assert.ok(focusInfo.tabIndex >= 0, `CTA has negative tabindex on ${route}`);
        assert.ok(focusInfo.text.length > 0, `CTA lacks accessible name on ${route}`);
      }
    } finally {
      await page.close();
    }
  });

  test('T3-10 (F4 x F7): robots.txt & sitemap.xml HTTP serving compatibility with vercel.json headers', async () => {
    const robotsRes = await fetch(`${session.baseUrl}/robots.txt`);
    assert.equal(robotsRes.status, 200);
    assert.match(robotsRes.headers.get('content-type') || '', /text\/plain/i);
    assert.equal(/noindex/i.test(robotsRes.headers.get('x-robots-tag') || ''), false);
    const robotsText = await robotsRes.text();
    assert.match(robotsText, /Sitemap:\s*https:\/\//i);

    const sitemapRes = await fetch(`${session.baseUrl}/sitemap.xml`);
    assert.equal(sitemapRes.status, 200);
    assert.match(sitemapRes.headers.get('content-type') || '', /xml/i);
    assert.equal(/noindex/i.test(sitemapRes.headers.get('x-robots-tag') || ''), false);
    const sitemapText = await sitemapRes.text();
    const parsed = parseSitemapXml(sitemapText);
    assert.equal(parsed.urls.length >= 5, true);
  });
});
