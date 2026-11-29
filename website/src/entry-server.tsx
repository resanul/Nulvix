import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import App from './App.tsx';
import {
  getCanonicalUrl,
  getRouteByPath,
  NOT_FOUND_META,
  normalizePath,
  ROUTES,
} from './config/routes.ts';
import { getSiteUrl, PRODUCT_FACTS } from './config/site.ts';
import { getSchemasForRoute, serializeJsonLd } from './seo/schema.ts';

export { ROUTES, getSiteUrl };

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface RenderResult {
  appHtml: string;
  headTags: string;
  statusCode: number;
}

export function render(url: string, siteUrl: string): RenderResult {
  const resolvedSiteUrl = getSiteUrl(siteUrl);
  const normalizedPath = normalizePath(url);
  const matchedRoute = getRouteByPath(normalizedPath);
  const statusCode = matchedRoute ? 200 : 404;
  const meta = matchedRoute ?? NOT_FOUND_META;

  const appHtml = renderToString(
    <StrictMode>
      <App initialPath={normalizedPath} />
    </StrictMode>,
  );

  const ogImageUrl = `${resolvedSiteUrl}${meta.ogImage}`;
  const canonicalUrl = matchedRoute
    ? getCanonicalUrl(matchedRoute.path, resolvedSiteUrl)
    : null;

  const headLines: string[] = [
    `<title>${escapeHtml(meta.title)}</title>`,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`,
    `<meta name="keywords" content="${escapeHtml(meta.keywords.join(', '))}" />`,
    `<meta name="robots" content="${matchedRoute ? 'index, follow' : 'noindex, nofollow'}" />`,
  ];

  if (canonicalUrl) {
    headLines.push(`<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`);
  }

  headLines.push(
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${escapeHtml(PRODUCT_FACTS.name)}" />`,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`,
  );

  if (canonicalUrl) {
    headLines.push(
      `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    );
  }

  headLines.push(
    `<meta property="og:image" content="${escapeHtml(ogImageUrl)}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(ogImageUrl)}" />`,
  );

  if (matchedRoute) {
    const schemas = getSchemasForRoute(matchedRoute, resolvedSiteUrl);
    for (const schema of schemas) {
      headLines.push(
        `<script type="application/ld+json">${serializeJsonLd(schema)}</script>`,
      );
    }
  }

  return {
    appHtml,
    headTags: headLines.join('\n    '),
    statusCode,
  };
}
