export function NulvixLogo({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="nv-bg-grad" x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="100%" stopColor="#020617" />
        </linearGradient>

        <linearGradient id="nv-border-grad" x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#06b6d4" />
          <stop offset="50%" stopColor="#3b82f6" />
          <stop offset="100%" stopColor="#8b5cf6" />
        </linearGradient>

        <linearGradient id="nv-n-grad" x1="25" y1="20" x2="75" y2="80" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="40%" stopColor="#e0f2fe" />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>

        <filter id="nv-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>

      {/* Outer Squircle */}
      <rect
        x="6"
        y="6"
        width="88"
        height="88"
        rx="22"
        fill="url(#nv-bg-grad)"
        stroke="url(#nv-border-grad)"
        strokeWidth="3.5"
      />

      {/* Cyber Stylized N */}
      <path
        d="M26 74 V26 H38 L62 57 V26 H74 V74 H62 L38 43 V74 H26 Z"
        fill="url(#nv-n-grad)"
        filter="url(#nv-glow)"
      />

      {/* Clean Precision Spark / Dot */}
      <circle cx="78" cy="22" r="5" fill="#22d3ee" filter="url(#nv-glow)" />
      <circle cx="78" cy="22" r="2.5" fill="#ffffff" />
    </svg>
  );
}
