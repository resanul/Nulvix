import { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { FaqEntry } from '../seo/routeContent.ts';

export interface FaqAccordionProps {
  faqs: readonly FaqEntry[];
  heading?: string;
  headingId?: string;
  defaultOpenFirst?: boolean;
}

export function FaqAccordion({
  faqs,
  heading = 'Frequently Asked Questions',
  headingId = 'faq-heading',
  defaultOpenFirst = true,
}: FaqAccordionProps) {
  const baseId = useId();
  const [openIndices, setOpenIndices] = useState<ReadonlySet<number>>(() =>
    defaultOpenFirst && faqs.length > 0 ? new Set([0]) : new Set(),
  );

  if (faqs.length === 0) {
    return null;
  }

  const toggleIndex = (index: number) => {
    setOpenIndices((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  };

  return (
    <section aria-labelledby={headingId} className="space-y-4">
      <div className="space-y-1">
        <h2 id={headingId} className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
          {heading}
        </h2>
        <p className="text-sm sm:text-base text-slate-300">
          Verified technical details for Nulvix v1.1.0 on Windows 10 &amp; 11 (x64).
        </p>
      </div>

      <div className="space-y-3">
        {faqs.map((faq, index) => {
          const isOpen = openIndices.has(index);
          const buttonId = `${baseId}-faq-btn-${index}`;
          const panelId = `${baseId}-faq-panel-${index}`;

          return (
            <div
              key={faq.question}
              className="rounded-xl border border-white/10 bg-[#111726] transition-colors hover:border-cyan-500/30"
            >
              <h3 className="m-0 text-base font-semibold">
                <button
                  type="button"
                  id={buttonId}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => toggleIndex(index)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-white cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  <span>{faq.question}</span>
                  <ChevronDown
                    aria-hidden="true"
                    className={`h-5 w-5 shrink-0 text-cyan-300 transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </h3>
              <div
                id={panelId}
                role="region"
                aria-labelledby={buttonId}
                hidden={!isOpen}
                className="border-t border-white/5 px-5 py-4 text-sm sm:text-base text-slate-300 leading-relaxed min-w-0"
              >
                <p style={{ overflowWrap: 'anywhere' }}>{faq.answer}</p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
