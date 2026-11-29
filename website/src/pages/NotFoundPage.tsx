import { PageShell } from './PageShell.tsx';

interface NotFoundPageProps {
  requestedPath: string;
}

export function NotFoundPage({ requestedPath }: NotFoundPageProps) {
  return (
    <PageShell
      currentPath="/404"
      heading="404 — Page Not Found"
      subtitle={`No ZeroTrace page exists at "${requestedPath}". Use the navigation links above or return to the homepage.`}
    >
      <section className="rounded-xl border border-white/10 bg-[#111726] p-5 text-slate-300">
        <a
          href="/"
          className="text-cyan-300 font-medium underline underline-offset-4 hover:text-cyan-200"
        >
          Return to ZeroTrace Home
        </a>
      </section>
    </PageShell>
  );
}
