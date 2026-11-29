import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';
import { DIST_DIR, WEBSITE_VERCEL_JSON } from './config.mjs';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
};

const COMPRESSIBLE_EXTS = new Set(['.html', '.js', '.mjs', '.css', '.json', '.xml', '.txt', '.svg']);

export function vercelSourceToRegex(source) {
  // Convert Vercel path-to-regexp-like source (e.g. "/(.*)", "/assets/(.*)", "/:path*") into a RegExp.
  let pattern = source.trim();
  if (!pattern.startsWith('/')) {
    pattern = `/${pattern}`;
  }

  // Handle common Vercel patterns while escaping static segments safely
  const tokens = [];
  let i = 0;
  while (i < pattern.length) {
    if (pattern.startsWith('(.*)', i)) {
      tokens.push('(.*)');
      i += 4;
    } else if (pattern[i] === '(') {
      const closeIdx = pattern.indexOf(')', i);
      if (closeIdx !== -1) {
        tokens.push(pattern.slice(i, closeIdx + 1));
        i = closeIdx + 1;
      } else {
        tokens.push('\\(');
        i += 1;
      }
    } else if (pattern[i] === ':') {
      const match = pattern.slice(i).match(/^:([A-Za-z0-9_]+)(\*)?/);
      if (match) {
        tokens.push(match[2] ? '(.*)' : '([^/]+)');
        i += match[0].length;
      } else {
        tokens.push(':');
        i += 1;
      }
    } else {
      const ch = pattern[i];
      if ('^$.|+?{}[]\\'.includes(ch)) {
        tokens.push(`\\${ch}`);
      } else if (ch === '*') {
        tokens.push('.*');
      } else {
        tokens.push(ch);
      }
      i += 1;
    }
  }

  return new RegExp(`^${tokens.join('')}$`);
}

export function loadVercelConfig(vercelConfigPath = WEBSITE_VERCEL_JSON) {
  if (!vercelConfigPath || !fs.existsSync(vercelConfigPath)) {
    return { cleanUrls: true, trailingSlash: false, headers: [], rewrites: [] };
  }
  const raw = fs.readFileSync(vercelConfigPath, 'utf8');
  return JSON.parse(raw);
}

export function matchVercelHeaders(pathname, vercelConfig) {
  const result = {};
  const rules = Array.isArray(vercelConfig?.headers) ? vercelConfig.headers : [];
  for (const rule of rules) {
    if (!rule?.source || !Array.isArray(rule.headers)) continue;
    const regex = vercelSourceToRegex(rule.source);
    if (regex.test(pathname)) {
      for (const h of rule.headers) {
        if (h?.key) {
          result[h.key] = h.value ?? '';
        }
      }
    }
  }
  return result;
}

function resolveStaticFile(distDir, pathname) {
  const safeRoot = path.resolve(distDir);
  const rel = pathname.replace(/^\/+/, '');

  const tryFile = (candidate) => {
    const resolved = path.resolve(safeRoot, candidate);
    if (resolved !== safeRoot && !resolved.startsWith(`${safeRoot}${path.sep}`)) {
      return null;
    }
    if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
      return resolved;
    }
    return null;
  };

  if (pathname === '/') {
    return tryFile('index.html');
  }

  return (
    tryFile(rel) ||
    tryFile(`${rel}.html`) ||
    tryFile(path.join(rel, 'index.html'))
  );
}

function sendFileResponse(req, res, filePath, statusCode, headersObj) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const raw = fs.readFileSync(filePath);

  const outHeaders = {
    ...headersObj,
    'Content-Type': contentType,
  };

  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  let body = raw;
  if (COMPRESSIBLE_EXTS.has(ext) && raw.length > 256) {
    if (/\bbr\b/i.test(acceptEncoding)) {
      body = zlib.brotliCompressSync(raw);
      outHeaders['Content-Encoding'] = 'br';
      outHeaders['Vary'] = outHeaders['Vary'] ? `${outHeaders['Vary']}, Accept-Encoding` : 'Accept-Encoding';
    } else if (/\bgzip\b/i.test(acceptEncoding)) {
      body = zlib.gzipSync(raw);
      outHeaders['Content-Encoding'] = 'gzip';
      outHeaders['Vary'] = outHeaders['Vary'] ? `${outHeaders['Vary']}, Accept-Encoding` : 'Accept-Encoding';
    }
  }

  outHeaders['Content-Length'] = String(body.length);
  res.writeHead(statusCode, outHeaders);
  if (req.method === 'HEAD') {
    res.end();
  } else {
    res.end(body);
  }
}

export async function startDistServer({
  distDir = DIST_DIR,
  vercelConfigPath = WEBSITE_VERCEL_JSON,
  respectRewrites = true,
} = {}) {
  const vercelConfig = loadVercelConfig(vercelConfigPath);
  const cleanUrls = vercelConfig.cleanUrls !== false;
  const trailingSlash = vercelConfig.trailingSlash === true;

  const server = http.createServer((req, res) => {
    try {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
      let pathname;
      try {
        pathname = decodeURIComponent(reqUrl.pathname);
      } catch {
        res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Bad Request');
        return;
      }

      const query = reqUrl.search || '';
      const matchedHeaders = matchVercelHeaders(pathname, vercelConfig);

      // Enforce trailingSlash: false (308 redirect)
      if (!trailingSlash && pathname !== '/' && pathname.endsWith('/')) {
        const cleanPath = pathname.replace(/\/+$/, '') || '/';
        res.writeHead(308, { ...matchedHeaders, Location: `${cleanPath}${query}` });
        res.end();
        return;
      }

      // Enforce cleanUrls: true (308 redirect .html -> clean path)
      if (cleanUrls && pathname.endsWith('.html') && pathname !== '/404.html') {
        let target = pathname.slice(0, -5) || '/';
        if (target.endsWith('/index')) {
          target = target.slice(0, -6) || '/';
        }
        res.writeHead(308, { ...matchedHeaders, Location: `${target}${query}` });
        res.end();
        return;
      }

      const filePath = resolveStaticFile(distDir, pathname);
      if (filePath) {
        sendFileResponse(req, res, filePath, 200, matchedHeaders);
        return;
      }

      // Check Vercel rewrites if present (e.g., detects blanket SPA catch-all masking 404/subroutes)
      if (respectRewrites && Array.isArray(vercelConfig.rewrites)) {
        for (const rw of vercelConfig.rewrites) {
          if (!rw?.source || !rw?.destination) continue;
          const regex = vercelSourceToRegex(rw.source);
          if (regex.test(pathname)) {
            const destPath = rw.destination.startsWith('/') ? rw.destination : `/${rw.destination}`;
            const rwFile = resolveStaticFile(distDir, destPath);
            if (rwFile) {
              const rwHeaders = matchVercelHeaders(destPath, vercelConfig);
              sendFileResponse(req, res, rwFile, 200, { ...matchedHeaders, ...rwHeaders });
              return;
            }
          }
        }
      }

      // Serve 404.html with HTTP 404 status
      const notFoundPath = path.join(path.resolve(distDir), '404.html');
      if (fs.existsSync(notFoundPath) && fs.statSync(notFoundPath).isFile()) {
        sendFileResponse(req, res, notFoundPath, 404, matchedHeaders);
        return;
      }

      res.writeHead(404, { ...matchedHeaders, 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found');
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(`Internal Server Error: ${err?.message || String(err)}`);
    }
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });

  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  const url = `http://127.0.0.1:${port}`;

  return {
    url,
    port,
    server,
    close: () =>
      new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}
