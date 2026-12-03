import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const websiteRoot = path.resolve(__dirname, '..');
const distDir = path.join(websiteRoot, 'dist');
const distSsrDir = path.join(websiteRoot, 'dist-ssr');
const ssrEntryPath = path.join(distSsrDir, 'entry-server.js');
const templatePath = path.join(distDir, 'index.html');

const HEAD_BLOCK_REGEX = /<!--ssr-head-start-->[\s\S]*?<!--ssr-head-end-->/;
const PRELOAD_MARKER = '<!--app-preload-->';
const ROOT_PLACEHOLDER = '<div id="root"></div>';

function assert(condition, message) {
  if (!condition) {
    throw new Error(`[prerender] ${message}`);
  }
}

function escapeXml(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildFontPreloads(assetsDir) {
  if (!fs.existsSync(assetsDir)) {
    return '';
  }
  const files = fs.readdirSync(assetsDir).sort();
  const preloadFonts = files.filter((file) =>
    /^(?:inter|jetbrains-mono)-latin-wght-normal-.*\.woff2$/i.test(file),
  );
  assert(
    preloadFonts.length > 0,
    'Expected at least one inter/jetbrains-mono latin woff2 asset in dist/assets/',
  );
  return preloadFonts
    .map(
      (file) =>
        `<link rel="preload" href="/assets/${file}" as="font" type="font/woff2" crossorigin="anonymous" />`,
    )
    .join('\n    ');
}

function validateAndInject({ templateHtml, preloadTags, headTags, appHtml, routePath, expectCanonical }) {
  assert(appHtml && appHtml.trim().length > 0, `Empty appHtml for ${routePath}`);
  assert(
    !/aggregaterating/i.test(headTags),
    `Forbidden AggregateRating detected in headTags for ${routePath}`,
  );

  const jsonLdMatches = [
    ...headTags.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi),
  ];
  for (const match of jsonLdMatches) {
    JSON.parse(match[1]);
  }

  let html = templateHtml.replace(PRELOAD_MARKER, preloadTags);
  html = html.replace(HEAD_BLOCK_REGEX, headTags);
  html = html.replace(ROOT_PLACEHOLDER, `<div id="root">${appHtml}</div>`);

  const titleCount = (html.match(/<title>/gi) ?? []).length;
  const descCount = (html.match(/<meta\s+name="description"/gi) ?? []).length;
  const canonicalCount = (html.match(/<link\s+rel="canonical"/gi) ?? []).length;

  assert(titleCount === 1, `Expected 1 <title> for ${routePath}, got ${titleCount}`);
  assert(descCount === 1, `Expected 1 meta description for ${routePath}, got ${descCount}`);
  if (expectCanonical) {
    assert(
      canonicalCount === 1,
      `Expected 1 canonical link for ${routePath}, got ${canonicalCount}`,
    );
  }
  assert(
    !/fonts\.googleapis\.com|fonts\.gstatic\.com/i.test(html),
    `Unexpected external Google Fonts reference in ${routePath}`,
  );
  assert(
    !/aggregaterating/i.test(html),
    `Forbidden AggregateRating detected in HTML output for ${routePath}`,
  );

  return html;
}

async function run() {
  try {
    assert(fs.existsSync(templatePath), `Missing built template: ${templatePath}`);
    assert(fs.existsSync(ssrEntryPath), `Missing SSR bundle: ${ssrEntryPath}`);

    const templateHtml = fs.readFileSync(templatePath, 'utf8');
    assert(
      templateHtml.includes(PRELOAD_MARKER),
      `Missing ${PRELOAD_MARKER} marker in dist/index.html`,
    );
    assert(
      HEAD_BLOCK_REGEX.test(templateHtml),
      'Missing <!--ssr-head-start-->...<!--ssr-head-end--> markers in dist/index.html',
    );
    assert(
      templateHtml.includes(ROOT_PLACEHOLDER),
      `Missing ${ROOT_PLACEHOLDER} in dist/index.html`,
    );

    const preloadTags = buildFontPreloads(path.join(distDir, 'assets'));

    const ssrModule = await import(pathToFileURL(ssrEntryPath).href);
    const { render, ROUTES, getSiteUrl } = ssrModule;
    assert(typeof render === 'function', 'SSR entry must export render()');
    assert(Array.isArray(ROUTES) && ROUTES.length > 0, 'SSR entry must export ROUTES');
    assert(typeof getSiteUrl === 'function', 'SSR entry must export getSiteUrl()');

    const siteUrl = getSiteUrl();

    for (const route of ROUTES) {
      const { appHtml, headTags, statusCode } = render(route.path, siteUrl);
      assert(statusCode === 200, `Expected statusCode 200 for ${route.path}, got ${statusCode}`);

      const finalHtml = validateAndInject({
        templateHtml,
        preloadTags,
        headTags,
        appHtml,
        routePath: route.path,
        expectCanonical: true,
      });

      const outFile =
        route.path === '/'
          ? path.join(distDir, 'index.html')
          : path.join(distDir, route.path.replace(/^\/+/, ''), 'index.html');

      fs.mkdirSync(path.dirname(outFile), { recursive: true });
      fs.writeFileSync(outFile, finalHtml, 'utf8');
    }

    // Pre-render 404.html
    const notFoundResult = render('/404', siteUrl);
    assert(
      notFoundResult.statusCode === 404,
      `Expected statusCode 404 for /404, got ${notFoundResult.statusCode}`,
    );
    const notFoundHtml = validateAndInject({
      templateHtml,
      preloadTags,
      headTags: notFoundResult.headTags,
      appHtml: notFoundResult.appHtml,
      routePath: '/404',
      expectCanonical: false,
    });
    fs.writeFileSync(path.join(distDir, '404.html'), notFoundHtml, 'utf8');

    // Generate sitemap.xml
    const lastmod = new Date().toISOString().split('T')[0];
    const urlEntries = ROUTES.map((route) => {
      const loc = route.path === '/' ? `${siteUrl}/` : `${siteUrl}${route.path}`;
      return [
        '  <url>',
        `    <loc>${escapeXml(loc)}</loc>`,
        `    <lastmod>${lastmod}</lastmod>`,
        `    <changefreq>${route.changefreq}</changefreq>`,
        `    <priority>${route.priority}</priority>`,
        '  </url>',
      ].join('\n');
    }).join('\n');

    const sitemapXml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      urlEntries,
      '</urlset>',
      '',
    ].join('\n');
    fs.writeFileSync(path.join(distDir, 'sitemap.xml'), sitemapXml, 'utf8');

    // Generate robots.txt
    const robotsTxt = [
      'User-agent: *',
      'Allow: /',
      '',
      `Sitemap: ${siteUrl}/sitemap.xml`,
      '',
    ].join('\n');
    fs.writeFileSync(path.join(distDir, 'robots.txt'), robotsTxt, 'utf8');

    console.log(
      `[prerender] Rendered ${ROUTES.length} routes + 404.html + sitemap.xml + robots.txt for ${siteUrl}`,
    );
  } finally {
    fs.rmSync(distSsrDir, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
