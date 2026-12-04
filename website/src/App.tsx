import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type MouseEvent,
} from 'react';
import { Analytics } from '@vercel/analytics/react';
import {
  getCanonicalUrl,
  getRouteByPath,
  NOT_FOUND_META,
  normalizePath,
} from './config/routes.ts';
import { getSiteUrl } from './config/site.ts';
import { SEO_PAGE_SPECS } from './data/seoPages.ts';
import { ExtensionsGuidePage } from './pages/ExtensionsGuidePage.tsx';
import { GuideDetailPage } from './pages/GuideDetailPage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { IobitAlternativePage } from './pages/IobitAlternativePage.tsx';
import { NotFoundPage } from './pages/NotFoundPage.tsx';
import { RevoAlternativePage } from './pages/RevoAlternativePage.tsx';
import { UninstallGuidePage } from './pages/UninstallGuidePage.tsx';

export interface RouterContextValue {
  currentPath: string;
  navigate: (to: string) => void;
}

const RouterContext = createContext<RouterContextValue>({
  currentPath: '/',
  navigate: () => {},
});

export function useRouter(): RouterContextValue {
  return useContext(RouterContext);
}

export interface AppProps {
  initialPath?: string;
}

function resolveInitialPath(initialPath?: string): string {
  if (typeof initialPath === 'string') {
    return normalizePath(initialPath);
  }
  if (typeof window !== 'undefined') {
    return normalizePath(window.location.pathname);
  }
  return '/';
}

function syncDocumentHead(path: string): void {
  if (typeof document === 'undefined') return;

  const matchedRoute = getRouteByPath(path);
  const meta = matchedRoute ?? NOT_FOUND_META;
  document.title = meta.title;

  let descMeta = document.querySelector<HTMLMetaElement>(
    'meta[name="description"]',
  );
  if (!descMeta) {
    descMeta = document.createElement('meta');
    descMeta.name = 'description';
    document.head.appendChild(descMeta);
  }
  descMeta.content = meta.description;

  const existingCanonical = document.querySelector<HTMLLinkElement>(
    'link[rel="canonical"]',
  );
  if (matchedRoute) {
    const canonicalHref = getCanonicalUrl(matchedRoute.path, getSiteUrl());
    if (existingCanonical) {
      existingCanonical.href = canonicalHref;
    } else {
      const link = document.createElement('link');
      link.rel = 'canonical';
      link.href = canonicalHref;
      document.head.appendChild(link);
    }
  } else if (existingCanonical) {
    existingCanonical.remove();
  }
}

export default function App({ initialPath }: AppProps) {
  const [currentPath, setCurrentPath] = useState<string>(() =>
    resolveInitialPath(initialPath),
  );

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(normalizePath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  useEffect(() => {
    syncDocumentHead(currentPath);
  }, [currentPath]);

  const navigate = useCallback((to: string) => {
    if (typeof window === 'undefined') return;

    const targetUrl = new URL(to, window.location.origin);
    const nextPath = normalizePath(targetUrl.pathname);
    const nextFullUrl = `${nextPath}${targetUrl.search}${targetUrl.hash}`;

    if (
      nextPath !== currentPath ||
      targetUrl.search !== window.location.search ||
      targetUrl.hash !== window.location.hash
    ) {
      window.history.pushState({}, '', nextFullUrl);
      setCurrentPath(nextPath);
    }

    if (targetUrl.hash) {
      const id = targetUrl.hash.slice(1);
      const targetEl = id ? document.getElementById(id) : null;
      if (targetEl) {
        targetEl.scrollIntoView();
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [currentPath]);

  const handleLinkClick = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target as HTMLElement | null;
      const anchor = target?.closest('a');
      if (!anchor) return;

      const rawHref = anchor.getAttribute('href');
      if (!rawHref) return;
      if (
        rawHref.startsWith('#') ||
        rawHref.startsWith('mailto:') ||
        rawHref.startsWith('tel:') ||
        rawHref.startsWith('javascript:')
      ) {
        return;
      }
      if (anchor.target && anchor.target !== '_self') return;
      if (anchor.hasAttribute('download')) return;

      let parsed: URL;
      try {
        parsed = new URL(rawHref, window.location.origin);
      } catch {
        return;
      }

      if (parsed.origin !== window.location.origin) {
        return;
      }

      event.preventDefault();
      navigate(`${parsed.pathname}${parsed.search}${parsed.hash}`);
    },
    [navigate],
  );

  const routerValue = useMemo<RouterContextValue>(
    () => ({ currentPath, navigate }),
    [currentPath, navigate],
  );

  const matchedRoute = getRouteByPath(currentPath);

  let pageElement;
  switch (matchedRoute?.id) {
    case 'home':
      pageElement = <HomePage />;
      break;
    case 'revo-alternative':
      pageElement = <RevoAlternativePage />;
      break;
    case 'iobit-alternative':
      pageElement = <IobitAlternativePage />;
      break;
    case 'uninstall-guide':
      pageElement = <UninstallGuidePage />;
      break;
    case 'extensions-guide':
      pageElement = <ExtensionsGuidePage />;
      break;
    default:
      if (matchedRoute && matchedRoute.id in SEO_PAGE_SPECS) {
        pageElement = (
          <GuideDetailPage
            routeId={matchedRoute.id as keyof typeof SEO_PAGE_SPECS}
          />
        );
      } else {
        pageElement = <NotFoundPage requestedPath={currentPath} />;
      }
      break;
  }

  const [analyticsActive, setAnalyticsActive] = useState(false);

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.location.hostname !== 'localhost' &&
      window.location.hostname !== '127.0.0.1' &&
      window.location.hostname !== '[::1]'
    ) {
      setAnalyticsActive(true);
    }
  }, []);

  return (
    <RouterContext.Provider value={routerValue}>
      <div onClick={handleLinkClick}>{pageElement}</div>
      {analyticsActive && <Analytics mode="production" />}
    </RouterContext.Provider>
  );
}
