import { getRouteFaqs, getRouteHowTo } from '../seo/routeContent.ts';
import { PageShell } from './PageShell.tsx';

export function ExtensionsGuidePage() {
  const faqs = getRouteFaqs('extensions-guide');
  const howTo = getRouteHowTo('extensions-guide');

  return (
    <PageShell
      currentPath="/how-to-remove-browser-extensions-windows"
      heading="How to Remove Browser Extensions on Windows (Chrome, Edge, Brave & Firefox)"
      subtitle="Inspect on-disk footprints across multiple browser profiles and batch-remove unwanted extensions safely with automatic Quarantine backup."
      howTo={howTo}
      faqs={faqs}
    />
  );
}
