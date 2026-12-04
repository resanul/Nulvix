import {
  getCanonicalUrl,
  type BreadcrumbItem,
  type RouteMeta,
} from '../config/routes.ts';
import { DOWNLOAD_URL, LINKEDIN_URL, PRODUCT_FACTS } from '../config/site.ts';
import {
  getRouteFaqs,
  getRouteHowTo,
  type FaqEntry,
  type HowToGuideEntry,
} from './routeContent.ts';

type ForbiddenRatingKey =
  | 'aggregateRating'
  | 'AggregateRating'
  | 'reviewRating'
  | 'ReviewRating';

export type NoAggregateRating<T> = T extends readonly (infer U)[]
  ? readonly NoAggregateRating<U>[]
  : T extends object
    ? {
        [K in keyof T]: K extends ForbiddenRatingKey ? never : NoAggregateRating<T[K]>;
      } & {
        aggregateRating?: never;
        AggregateRating?: never;
        reviewRating?: never;
        ReviewRating?: never;
      }
    : T;

export interface SoftwareApplicationSchema {
  '@context': 'https://schema.org';
  '@type': 'SoftwareApplication';
  name: string;
  alternateName: string;
  applicationCategory: 'UtilitiesApplication';
  applicationSubCategory: string;
  operatingSystem: string;
  softwareVersion: string;
  license: string;
  url: string;
  downloadUrl: string;
  screenshot: string;
  image: string;
  description: string;
  author: {
    '@type': 'Person';
    name: string;
    url: string;
    sameAs: readonly string[];
  };
  offers: {
    '@type': 'Offer';
    price: string;
    priceCurrency: string;
    availability: string;
  };
  featureList: readonly string[];
}

export interface FaqPageSchema {
  '@context': 'https://schema.org';
  '@type': 'FAQPage';
  url?: string;
  mainEntity: readonly {
    '@type': 'Question';
    name: string;
    acceptedAnswer: {
      '@type': 'Answer';
      text: string;
    };
  }[];
}

export interface HowToSchema {
  '@context': 'https://schema.org';
  '@type': 'HowTo';
  name: string;
  description: string;
  totalTime: string;
  image: string;
  tool: readonly { '@type': 'HowToTool'; name: string }[];
  supply: readonly { '@type': 'HowToSupply'; name: string }[];
  step: readonly {
    '@type': 'HowToStep';
    position: number;
    name: string;
    text: string;
    image?: string;
  }[];
}

export interface BreadcrumbListSchema {
  '@context': 'https://schema.org';
  '@type': 'BreadcrumbList';
  itemListElement: readonly {
    '@type': 'ListItem';
    position: number;
    name: string;
    item: string;
  }[];
}

export type JsonLdDocument =
  | NoAggregateRating<SoftwareApplicationSchema>
  | NoAggregateRating<FaqPageSchema>
  | NoAggregateRating<HowToSchema>
  | NoAggregateRating<BreadcrumbListSchema>;

const FORBIDDEN_PATTERN = /aggregaterating/i;

function scanForAggregateRating(value: unknown, path = '$'): void {
  if (value === null || value === undefined) return;
  if (typeof value === 'string') {
    if (value.trim().toLowerCase() === 'aggregaterating') {
      throw new Error(`Forbidden AggregateRating value detected at ${path}`);
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) =>
      scanForAggregateRating(item, `${path}[${index}]`),
    );
    return;
  }
  if (typeof value === 'object') {
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_PATTERN.test(key)) {
        throw new Error(
          `Forbidden AggregateRating property "${key}" detected at ${path}`,
        );
      }
      scanForAggregateRating(entry, `${path}.${key}`);
    }
  }
}

export function assertNoAggregateRating<T>(schema: T): T {
  scanForAggregateRating(schema);
  const json = JSON.stringify(schema);
  if (FORBIDDEN_PATTERN.test(json)) {
    throw new Error('Forbidden AggregateRating detected in serialized JSON-LD payload');
  }
  return schema;
}

export function serializeJsonLd(schema: JsonLdDocument): string {
  assertNoAggregateRating(schema);
  return JSON.stringify(schema).replace(/</g, '\\u003c');
}

export function buildSoftwareApplicationSchema(
  siteUrl: string,
): NoAggregateRating<SoftwareApplicationSchema> {
  const base = siteUrl.replace(/\/+$/, '');
  const schema: NoAggregateRating<SoftwareApplicationSchema> = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: PRODUCT_FACTS.name,
    alternateName: PRODUCT_FACTS.fullName,
    applicationCategory: 'UtilitiesApplication',
    applicationSubCategory: 'Uninstaller & System Cleaner',
    operatingSystem: PRODUCT_FACTS.operatingSystemSchema,
    softwareVersion: PRODUCT_FACTS.version,
    license: 'https://opensource.org/licenses/MIT',
    url: getCanonicalUrl('/', base),
    downloadUrl: DOWNLOAD_URL,
    screenshot: `${base}/images/01-programs.png`,
    image: `${base}${PRODUCT_FACTS.defaultOgImage}`,
    description:
      'Free, open-source, portable Windows 10 & 11 x64 uninstaller with Win32 & UWP separation, 3-tier SafetyGuard residual cleanup, multi-browser extension removal, live ETW kernel install monitor, Force Unlocker, and 1-click Quarantine rollback.',
    author: {
      '@type': 'Person',
      name: PRODUCT_FACTS.author,
      url: LINKEDIN_URL,
      sameAs: [LINKEDIN_URL, 'https://github.com/resanul'],
    },
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
      availability: 'https://schema.org/InStock',
    },
    featureList: [
      'Win32 & Windows Store (UWP/MSIX) App Separation',
      'Deep Residual Scanner with 3-tier SafetyGuard (Safe, Review, Protected)',
      'Multi-Browser Extension Manager (Chrome, Edge, Brave, Firefox)',
      'Startup Apps, Scheduled Tasks & Explorer Context Menu Manager',
      'Orphaned Leftovers & Ghost App Scanner with Quarantine Undo',
      'Win32 Hunter Mode Drag-to-Inspect with SHA-256 & VirusTotal Lookup',
      'Driverless Live ETW Kernel Install Monitor',
      'Quarantine Vault & 1-Click Rollback + Optional System Restore Point',
      'Restart Manager Process Unlocker & Boot-Time MoveFileExW Cleanup',
      'In-App Auto-Updater with Live Download Progress Bar & Release Notes',
    ],
  };
  return assertNoAggregateRating(schema);
}

export function buildFaqPageSchema(
  items: readonly FaqEntry[],
  pageUrl?: string,
): NoAggregateRating<FaqPageSchema> {
  const schema: NoAggregateRating<FaqPageSchema> = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    ...(pageUrl ? { url: pageUrl } : {}),
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };
  return assertNoAggregateRating(schema);
}

export function buildHowToSchema(
  guide: HowToGuideEntry,
  siteUrl: string,
): NoAggregateRating<HowToSchema> {
  const base = siteUrl.replace(/\/+$/, '');
  const toAbsImage = (imgPath: string): string =>
    imgPath.startsWith('http') ? imgPath : `${base}${imgPath}`;

  const schema: NoAggregateRating<HowToSchema> = {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: guide.name,
    description: guide.description,
    totalTime: guide.totalTime,
    image: toAbsImage(guide.image),
    tool: guide.tools.map((name) => ({ '@type': 'HowToTool', name })),
    supply: guide.supplies.map((name) => ({ '@type': 'HowToSupply', name })),
    step: guide.steps.map((step, index) => ({
      '@type': 'HowToStep',
      position: index + 1,
      name: step.name,
      text: step.text,
      ...(step.image ? { image: toAbsImage(step.image) } : {}),
    })),
  };
  return assertNoAggregateRating(schema);
}

export function buildBreadcrumbListSchema(
  breadcrumbs: readonly BreadcrumbItem[],
  siteUrl: string,
): NoAggregateRating<BreadcrumbListSchema> {
  const schema: NoAggregateRating<BreadcrumbListSchema> = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: breadcrumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: getCanonicalUrl(crumb.path, siteUrl),
    })),
  };
  return assertNoAggregateRating(schema);
}

export function getSchemasForRoute(
  route: RouteMeta,
  siteUrl: string,
): JsonLdDocument[] {
  const canonical = getCanonicalUrl(route.path, siteUrl);
  const faqs = getRouteFaqs(route.id);
  const breadcrumbSchema = buildBreadcrumbListSchema(route.breadcrumbs, siteUrl);
  const faqSchema = buildFaqPageSchema(faqs, canonical);

  switch (route.id) {
    case 'home':
    case 'revo-alternative':
    case 'iobit-alternative':
    case 'geek-alternative':
    case 'bcuninstaller-alternative':
    case 'hibit-alternative':
    case 'security':
    case 'changelog':
      return [buildSoftwareApplicationSchema(siteUrl), faqSchema, breadcrumbSchema];
    case 'uninstall-guide':
    case 'extensions-guide':
    case 'adobe-cc-guide':
    case 'onedrive-guide':
    case 'riot-vanguard-guide':
    case 'antivirus-guide':
    case 'file-in-use-guide':
      return [
        buildHowToSchema(getRouteHowTo(route.id), siteUrl),
        faqSchema,
        breadcrumbSchema,
      ];
  }
}
