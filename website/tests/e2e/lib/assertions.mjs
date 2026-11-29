import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'node-html-parser';

export function parseHtml(htmlString) {
  return parse(htmlString, { comment: false });
}

export function extractMetadata(htmlString) {
  const root = parseHtml(htmlString);
  const htmlEl = root.querySelector('html');
  const titleEl = root.querySelector('title');

  const getMeta = (attrName, attrValue) => {
    const el = root.querySelector(`meta[${attrName}="${attrValue}"]`);
    return el ? el.getAttribute('content') ?? '' : null;
  };

  const canonicals = root
    .querySelectorAll('link[rel="canonical"]')
    .map((el) => el.getAttribute('href') ?? '');

  const headings = root.querySelectorAll('h1, h2, h3, h4, h5, h6').map((el) => ({
    level: Number(el.tagName.slice(1)),
    text: el.text.replace(/\s+/g, ' ').trim(),
  }));

  const h1s = headings.filter((h) => h.level === 1).map((h) => h.text);

  const jsonLdScripts = root
    .querySelectorAll('script[type="application/ld+json"]')
    .map((el) => el.text);

  const links = root.querySelectorAll('a').map((el) => ({
    href: el.getAttribute('href') ?? '',
    text: el.text.replace(/\s+/g, ' ').trim(),
    ariaLabel: el.getAttribute('aria-label') ?? '',
    rel: el.getAttribute('rel') ?? '',
    target: el.getAttribute('target') ?? '',
  }));

  const images = root.querySelectorAll('img').map((el) => ({
    src: el.getAttribute('src') ?? '',
    width: el.getAttribute('width') ?? '',
    height: el.getAttribute('height') ?? '',
    alt: el.getAttribute('alt') ?? '',
    loading: el.getAttribute('loading') ?? '',
  }));

  const pictures = root.querySelectorAll('picture').map((pic) => {
    const sources = pic.querySelectorAll('source').map((s) => ({
      type: s.getAttribute('type') ?? '',
      srcset: s.getAttribute('srcset') ?? '',
    }));
    const imgEl = pic.querySelector('img');
    return {
      sources,
      img: imgEl
        ? {
            src: imgEl.getAttribute('src') ?? '',
            width: imgEl.getAttribute('width') ?? '',
            height: imgEl.getAttribute('height') ?? '',
            alt: imgEl.getAttribute('alt') ?? '',
          }
        : null,
    };
  });

  const scripts = root.querySelectorAll('script').map((s) => ({
    src: s.getAttribute('src') ?? '',
    type: s.getAttribute('type') ?? '',
    defer: s.hasAttribute('defer'),
    async: s.hasAttribute('async'),
    inlineLength: s.text.trim().length,
  }));

  const stylesheets = root
    .querySelectorAll('link[rel="stylesheet"]')
    .map((l) => l.getAttribute('href') ?? '');

  const ids = new Set(
    root
      .querySelectorAll('[id]')
      .map((el) => el.getAttribute('id'))
      .filter(Boolean)
  );

  return {
    root,
    lang: htmlEl?.getAttribute('lang') ?? '',
    title: titleEl ? titleEl.text.replace(/\s+/g, ' ').trim() : '',
    description: getMeta('name', 'description') ?? '',
    robots: getMeta('name', 'robots') ?? '',
    canonical: canonicals,
    og: {
      type: getMeta('property', 'og:type') ?? '',
      title: getMeta('property', 'og:title') ?? '',
      description: getMeta('property', 'og:description') ?? '',
      url: getMeta('property', 'og:url') ?? '',
      image: getMeta('property', 'og:image') ?? '',
    },
    twitter: {
      card: getMeta('name', 'twitter:card') ?? '',
      title: getMeta('name', 'twitter:title') ?? '',
      description: getMeta('name', 'twitter:description') ?? '',
      image: getMeta('name', 'twitter:image') ?? '',
    },
    headings,
    h1s,
    jsonLdScripts,
    links,
    images,
    pictures,
    scripts,
    stylesheets,
    ids,
  };
}

export function extractVisibleText(htmlString, selector = null) {
  const root = parseHtml(htmlString);
  const target = selector ? root.querySelector(selector) : root.querySelector('body') || root;
  if (!target) return '';

  for (const tag of target.querySelectorAll('script, style, noscript, template')) {
    tag.remove();
  }
  return target.text.replace(/\s+/g, ' ').trim();
}

export function parseJsonLdBlocks(htmlString) {
  const root = parseHtml(htmlString);
  const blocks = root.querySelectorAll('script[type="application/ld+json"]');
  return blocks.map((el, index) => {
    const raw = el.text;
    const parsed = JSON.parse(raw);
    return { index, raw, parsed };
  });
}

export function flattenJsonLdNodes(parsedBlocks) {
  const nodes = [];
  for (const block of parsedBlocks) {
    const obj = block.parsed ?? block;
    if (Array.isArray(obj)) {
      for (const item of obj) {
        if (item && typeof item === 'object') nodes.push(item);
      }
    } else if (obj && typeof obj === 'object') {
      if (Array.isArray(obj['@graph'])) {
        for (const item of obj['@graph']) {
          if (item && typeof item === 'object') {
            nodes.push({ '@context': obj['@context'], ...item });
          }
        }
      } else {
        nodes.push(obj);
      }
    }
  }
  return nodes;
}

export function findJsonLdByType(parsedBlocks, typeName) {
  const nodes = flattenJsonLdNodes(parsedBlocks);
  return nodes.filter((n) => {
    const t = n['@type'];
    if (Array.isArray(t)) return t.includes(typeName);
    return t === typeName;
  });
}

export function hasAggregateRatingInObject(val) {
  if (val === null || val === undefined) return false;
  if (Array.isArray(val)) {
    return val.some((item) => hasAggregateRatingInObject(item));
  }
  if (typeof val === 'object') {
    for (const [k, v] of Object.entries(val)) {
      const lower = k.toLowerCase();
      if (lower === 'aggregaterating' || lower === 'ratingvalue' || lower === 'reviewcount') {
        return true;
      }
      if (lower === '@type' && String(v).toLowerCase() === 'aggregaterating') {
        return true;
      }
      if (hasAggregateRatingInObject(v)) return true;
    }
  }
  return false;
}

export function parseSitemapXml(xmlString) {
  const hasXmlDecl = /^\s*<\?xml\b[^>]*\?>/i.test(xmlString);
  const hasUrlset = /<urlset\b[^>]*xmlns=["']http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9["']/i.test(xmlString);
  const urls = [];
  const urlBlockRegex = /<url\b[^>]*>([\s\S]*?)<\/url>/gi;
  let match;
  while ((match = urlBlockRegex.exec(xmlString)) !== null) {
    const block = match[1];
    const extractTag = (tag) => {
      const m = block.match(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
      return m ? m[1].trim() : '';
    };
    urls.push({
      loc: extractTag('loc'),
      changefreq: extractTag('changefreq'),
      priority: extractTag('priority'),
    });
  }
  return { hasXmlDecl, hasUrlset, urls };
}

export function parseRobotsTxt(txtString) {
  const lines = txtString.split(/\r?\n/).map((l) => l.replace(/#.*$/, '').trim()).filter(Boolean);
  const directives = { userAgents: [], allow: [], disallow: [], sitemaps: [] };
  for (const line of lines) {
    const colon = line.indexOf(':');
    if (colon === -1) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    const val = line.slice(colon + 1).trim();
    if (key === 'user-agent') directives.userAgents.push(val);
    else if (key === 'allow') directives.allow.push(val);
    else if (key === 'disallow') directives.disallow.push(val);
    else if (key === 'sitemap') directives.sitemaps.push(val);
  }
  return directives;
}

export function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(fullPath));
    } else if (entry.isFile()) {
      results.push(fullPath);
    }
  }
  return results;
}

export function parseCssColor(colorStr) {
  const match = String(colorStr || '').match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([0-9.]+))?\s*\)/i);
  if (!match) return null;
  return {
    r: Number(match[1]),
    g: Number(match[2]),
    b: Number(match[3]),
    a: match[4] !== undefined ? Number(match[4]) : 1,
  };
}

export function relativeLuminance({ r, g, b }) {
  const [rs, gs, bs] = [r, g, b].map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

export function contrastRatio(fg, bg) {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

export function resolveDistAssetFromUrlPath(urlPath, distDir) {
  const cleanPath = String(urlPath || '').split(/[?#]/)[0];
  if (!cleanPath.startsWith('/')) return null;
  const candidate = path.resolve(distDir, cleanPath.replace(/^\/+/, ''));
  const safeRoot = path.resolve(distDir);
  if (candidate !== safeRoot && !candidate.startsWith(`${safeRoot}${path.sep}`)) return null;
  return candidate;
}
