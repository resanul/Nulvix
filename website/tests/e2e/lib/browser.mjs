import * as chromeLauncher from 'chrome-launcher';
import lighthouse from 'lighthouse';
import desktopConfig from 'lighthouse/core/config/desktop-config.js';
import { chromium } from 'playwright-core';
import { resolveChromePath, resolveTargetUrl } from './config.mjs';
import { startDistServer } from './server.mjs';

export async function acquireTargetBaseUrl({ respectRewrites = true } = {}) {
  const targetUrl = resolveTargetUrl();
  if (targetUrl) {
    return { baseUrl: targetUrl, close: async () => {} };
  }
  const server = await startDistServer({ respectRewrites });
  return {
    baseUrl: server.url,
    close: () => server.close(),
  };
}

export async function launchLocalBrowser() {
  const executablePath = resolveChromePath();
  return chromium.launch({
    executablePath,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  });
}

export async function runLighthouseAudit(url, { preset = 'mobile' } = {}) {
  const chromePath = resolveChromePath();
  const chrome = await chromeLauncher.launch({
    chromePath,
    chromeFlags: ['--headless=new', '--no-sandbox', '--disable-gpu'],
  });

  try {
    const flags = {
      port: chrome.port,
      output: 'json',
      logLevel: 'error',
      onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
    };
    const config = preset === 'desktop' ? desktopConfig : undefined;
    const runnerResult = await lighthouse(url, flags, config);
    const lhr = runnerResult?.lhr;
    if (!lhr) {
      throw new Error(`Lighthouse returned empty LHR for ${url} (${preset})`);
    }

    const scores = {
      performance: Math.round((lhr.categories.performance?.score ?? 0) * 100),
      accessibility: Math.round((lhr.categories.accessibility?.score ?? 0) * 100),
      'best-practices': Math.round((lhr.categories['best-practices']?.score ?? 0) * 100),
      seo: Math.round((lhr.categories.seo?.score ?? 0) * 100),
    };

    const failingAudits = Object.values(lhr.audits || {})
      .filter((a) => a.score !== null && a.score < 1)
      .map((a) => ({
        id: a.id,
        title: a.title,
        score: a.score,
        displayValue: a.displayValue || '',
        itemsCount: Array.isArray(a.details?.items) ? a.details.items.length : 0,
      }));

    return { scores, failingAudits, lhr };
  } finally {
    try {
      await chrome.kill();
    } catch {
      // Ignore Windows EPERM/EBUSY temp profile cleanup issues after Chrome exit
    }
  }
}
