/** Original decorative illustration: a continuous care path, not a patient photograph. */
export function CareIllustration() {
  return (
    <svg viewBox="0 0 520 430" className="w-full" aria-hidden="true">
      <rect x="20" y="20" width="480" height="390" rx="150" fill="var(--secondary)" />
      <circle cx="410" cy="85" r="55" fill="var(--accent)" />
      <path
        d="M96 318C68 211 172 180 209 229S275 349 347 288s50-133 94-144"
        fill="none"
        stroke="var(--primary)"
        strokeWidth="3"
        strokeDasharray="5 9"
      />
      <g transform="translate(85 75) rotate(-8 115 120)">
        <rect width="220" height="268" rx="20" fill="var(--card)" stroke="var(--border)" />
        <rect x="65" y="-9" width="90" height="25" rx="9" fill="var(--primary)" />
        <path
          d="M32 57h116M32 78h79"
          stroke="var(--border)"
          strokeWidth="9"
          strokeLinecap="round"
        />
        {[112, 160, 208].map((y) => (
          <g key={y}>
            <circle cx="43" cy={y} r="14" fill="var(--secondary)" />
            <path
              d={`M36 ${y}l5 5 9-10`}
              fill="none"
              stroke="var(--primary)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path d={`M76 ${y}h100`} stroke="var(--border)" strokeWidth="7" strokeLinecap="round" />
          </g>
        ))}
      </g>
      <g transform="translate(300 212)">
        <rect width="164" height="108" rx="24" fill="var(--primary)" />
        <path d="M57 82l-3 29 32-29" fill="var(--primary)" />
        <path
          d="M82 68S46 47 54 32c8-14 25-7 28 2 3-9 20-16 28-2 8 15-28 36-28 36"
          fill="var(--accent)"
        />
      </g>
      <circle cx="382" cy="115" r="23" fill="var(--card)" />
      <path
        d="M382 104v22m-11-11h22"
        stroke="var(--primary)"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}
