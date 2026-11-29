import { getRouteFaqs, getRouteHowTo } from '../seo/routeContent.ts';
import { PageShell } from './PageShell.tsx';

export function UninstallGuidePage() {
  const faqs = getRouteFaqs('uninstall-guide');
  const howTo = getRouteHowTo('uninstall-guide');

  return (
    <PageShell
      currentPath="/how-to-completely-uninstall-programs-windows"
      heading="How to Completely Uninstall Programs on Windows 10 & 11"
      subtitle="Follow this step-by-step workflow to remove Win32 and UWP software cleanly, preview AppData, ProgramData, and Registry leftovers safely, and keep 1-click Quarantine rollback."
      howTo={howTo}
      faqs={faqs}
    />
  );
}
