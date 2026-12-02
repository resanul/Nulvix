import { useEffect, useState } from 'react';
import { Eye } from 'lucide-react';

const SESSION_KEY = 'zt_visitor_counted_v1';

interface VisitorApiResponse {
  count?: number | null;
}

let sharedFetchPromise: Promise<number | null> | null = null;

function isLocalHostname(hostname: string): boolean {
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '[::1]'
  );
}

function fetchVisitorCountOnce(): Promise<number | null> {
  if (sharedFetchPromise) return sharedFetchPromise;

  sharedFetchPromise = (async () => {
    if (typeof window === 'undefined' || isLocalHostname(window.location.hostname)) {
      return null;
    }

    let mode: 'hit' | 'get' = 'hit';
    try {
      if (window.sessionStorage.getItem(SESSION_KEY) === '1') {
        mode = 'get';
      }
    } catch {
      // Ignore restricted sessionStorage contexts
    }

    try {
      const response = await fetch(`/api/visitors?mode=${mode}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) return null;

      const data = (await response.json()) as VisitorApiResponse;
      if (typeof data.count === 'number' && Number.isFinite(data.count)) {
        if (mode === 'hit') {
          try {
            window.sessionStorage.setItem(SESSION_KEY, '1');
          } catch {
            // Ignore restricted sessionStorage contexts
          }
        }
        return data.count;
      }
      return null;
    } catch {
      return null;
    }
  })();

  return sharedFetchPromise;
}

export interface VisitorCounterProps {
  variant?: 'hero' | 'footer';
}

export function VisitorCounter({ variant = 'footer' }: VisitorCounterProps) {
  const [count, setCount] = useState<number | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    void fetchVisitorCountOnce().then((value) => {
      if (!active) return;
      setCount(value);
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const formatted =
    count !== null ? new Intl.NumberFormat('en-US').format(count) : null;

  if (variant === 'hero') {
    return (
      <span
        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800/80 border border-white/15 text-slate-200 font-mono text-xs"
        aria-label={
          formatted ? `Total website visitors: ${formatted}` : 'Live website visitors'
        }
      >
        <span
          className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse"
          aria-hidden="true"
        />
        <Eye className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
        <span className="tabular-nums">
          {formatted ? `${formatted} Visitors` : loaded ? 'Live Visitors' : 'Visitors: ...'}
        </span>
      </span>
    );
  }

  return (
    <div
      className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#111726] px-3 py-1.5 text-xs font-mono text-slate-300"
      aria-label={
        formatted ? `Total website visitors: ${formatted}` : 'Live visitor counter'
      }
    >
      <span
        className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse"
        aria-hidden="true"
      />
      <Eye className="h-3.5 w-3.5 text-cyan-300 shrink-0" aria-hidden="true" />
      <span>Total Visitors:</span>
      <span className="font-bold text-white tabular-nums min-w-[2ch] text-right">
        {formatted ?? (loaded ? 'Live' : '...')}
      </span>
    </div>
  );
}
