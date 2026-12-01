import { PRODUCT_FACTS } from '../config/site.ts';
import type { ComparisonRow } from '../data/pages.ts';

export interface ComparisonTableProps {
  rows: readonly ComparisonRow[];
  heading?: string;
  headingId?: string;
  subtitle?: string;
  caption?: string;
  columns?: {
    zeroTrace?: string;
    iobit?: string;
    revo?: string;
    windowsDefault?: string;
  };
  showIobit?: boolean;
  showRevo?: boolean;
  showWindowsDefault?: boolean;
}

export function ComparisonTable({
  rows,
  heading = 'Head-to-Head Comparison: ZeroTrace vs Others',
  headingId = 'comparison-heading',
  subtitle = 'See how ZeroTrace compares to commercial uninstallers and default Windows Add/Remove Programs.',
  caption = 'Feature comparison between ZeroTrace v1.0.2, IObit Uninstaller, Revo Uninstaller, and Windows Settings',
  columns,
  showIobit = true,
  showRevo = true,
  showWindowsDefault = true,
}: ComparisonTableProps) {
  const colLabels = {
    zeroTrace: columns?.zeroTrace ?? `ZeroTrace v${PRODUCT_FACTS.version}`,
    iobit: columns?.iobit ?? 'IObit Uninstaller',
    revo: columns?.revo ?? 'Revo Uninstaller',
    windowsDefault: columns?.windowsDefault ?? 'Windows Default',
  };

  return (
    <section aria-labelledby={headingId} className="space-y-4">
      <div className="space-y-1">
        <h2 id={headingId} className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
          {heading}
        </h2>
        <p className="text-sm sm:text-base text-slate-300">{subtitle}</p>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-white/10 shadow-2xl bg-[#111726]">
        <table className="w-full text-left text-sm border-collapse">
          <caption className="sr-only">{caption}</caption>
          <thead className="bg-[#060910] text-xs uppercase font-mono tracking-wider border-b border-white/10">
            <tr>
              <th scope="col" className="py-4 px-5 text-slate-300 font-semibold">
                Feature
              </th>
              <th
                scope="col"
                className="py-4 px-5 text-cyan-300 font-bold bg-cyan-500/10 border-x border-cyan-500/20"
              >
                {colLabels.zeroTrace}
              </th>
              {showIobit ? (
                <th scope="col" className="py-4 px-5 text-slate-300 font-semibold">
                  {colLabels.iobit}
                </th>
              ) : null}
              {showRevo ? (
                <th scope="col" className="py-4 px-5 text-slate-300 font-semibold">
                  {colLabels.revo}
                </th>
              ) : null}
              {showWindowsDefault ? (
                <th scope="col" className="py-4 px-5 text-slate-300 font-semibold">
                  {colLabels.windowsDefault}
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {rows.map((row) => (
              <tr key={row.feature} className="hover:bg-[#172033]/60 transition-colors">
                <th scope="row" className="py-4 px-5 font-semibold text-slate-100">
                  {row.feature}
                </th>
                <td className="py-4 px-5 font-semibold text-emerald-300 bg-cyan-500/10 border-x border-cyan-500/20">
                  {row.zeroTrace}
                </td>
                {showIobit ? (
                  <td className="py-4 px-5 text-slate-300">{row.iobit}</td>
                ) : null}
                {showRevo ? (
                  <td className="py-4 px-5 text-slate-300">{row.revo}</td>
                ) : null}
                {showWindowsDefault ? (
                  <td className="py-4 px-5 text-slate-400">{row.windowsDefault}</td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
