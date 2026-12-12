/**
 * Original civic cityscape illustrations, drawn as inline SVG.
 * They use the palette tokens only, need no network request and add no layout shift.
 */

/** Daytime skyline for the welcome banner. */
export function SkylineBanner({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 640 360"
      role="img"
      aria-label="Illustration of a city with a civic building, trees and a street lamp"
      className={className}
    >
      <defs>
        <linearGradient id="sky-day" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#eaf1ff" />
          <stop offset="100%" stopColor="#f7faff" />
        </linearGradient>
        <linearGradient id="water-day" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#cfe0ff" />
          <stop offset="100%" stopColor="#eaf1ff" />
        </linearGradient>
      </defs>

      <rect width="640" height="360" rx="24" fill="url(#sky-day)" />

      {/* clouds */}
      <g fill="#ffffff" opacity="0.85">
        <ellipse cx="112" cy="64" rx="38" ry="15" />
        <ellipse cx="140" cy="56" rx="26" ry="14" />
        <ellipse cx="520" cy="48" rx="34" ry="13" />
        <ellipse cx="546" cy="42" rx="22" ry="11" />
      </g>

      {/* birds */}
      <g stroke="#6e93e8" strokeWidth="2.4" strokeLinecap="round" fill="none">
        <path d="M446 88c6-6 10-6 15 0" />
        <path d="M468 78c5-5 9-5 13 0" />
        <path d="M494 96c4-4 8-4 12 0" />
      </g>

      {/* hills */}
      <path d="M0 268c70-44 138-44 200-10 52-30 116-24 164 10 62-36 134-38 276 14v78H0z" fill="#dce8ff" />
      <path d="M0 292c92-30 158-22 224 6 78-28 140-22 210 6 48-20 118-18 206 10v46H0z" fill="#c3d7ff" />

      {/* back buildings */}
      <g fill="#c3d7ff">
        <rect x="48" y="196" width="58" height="104" rx="6" />
        <rect x="118" y="168" width="44" height="132" rx="6" />
        <rect x="462" y="188" width="52" height="112" rx="6" />
        <rect x="524" y="216" width="66" height="84" rx="6" />
      </g>
      <g fill="#ffffff" opacity="0.75">
        <rect x="58" y="208" width="10" height="10" rx="2" />
        <rect x="78" y="208" width="10" height="10" rx="2" />
        <rect x="58" y="228" width="10" height="10" rx="2" />
        <rect x="78" y="228" width="10" height="10" rx="2" />
        <rect x="128" y="182" width="10" height="12" rx="2" />
        <rect x="146" y="182" width="10" height="12" rx="2" />
        <rect x="128" y="204" width="10" height="12" rx="2" />
        <rect x="472" y="202" width="10" height="10" rx="2" />
        <rect x="492" y="202" width="10" height="10" rx="2" />
        <rect x="472" y="222" width="10" height="10" rx="2" />
        <rect x="538" y="230" width="12" height="10" rx="2" />
        <rect x="560" y="230" width="12" height="10" rx="2" />
      </g>

      {/* civic building with columns and dome */}
      <g>
        <rect x="212" y="232" width="216" height="70" rx="8" fill="#eaf1ff" />
        <rect x="212" y="292" width="216" height="12" rx="4" fill="#a3c0fb" />
        <rect x="228" y="246" width="184" height="46" rx="4" fill="#ffffff" />
        <g fill="#c3d7ff">
          <rect x="238" y="252" width="12" height="34" rx="3" />
          <rect x="262" y="252" width="12" height="34" rx="3" />
          <rect x="286" y="252" width="12" height="34" rx="3" />
          <rect x="342" y="252" width="12" height="34" rx="3" />
          <rect x="366" y="252" width="12" height="34" rx="3" />
          <rect x="390" y="252" width="12" height="34" rx="3" />
        </g>
        <rect x="310" y="248" width="30" height="40" rx="15" fill="#315fea" opacity="0.25" />
        <path d="M212 232h216l-18-16H230z" fill="#a3c0fb" />
        <rect x="252" y="196" width="136" height="22" rx="6" fill="#eaf1ff" />
        <path d="M252 196h136l-24-14H276z" fill="#c3d7ff" />
        <path d="M270 182c0-24 21-42 50-42s50 18 50 42z" fill="#9dbdff" />
        <rect x="316" y="126" width="8" height="18" rx="4" fill="#6e93e8" />
        <circle cx="320" cy="124" r="6" fill="#315fea" />
      </g>

      {/* street lamp */}
      <g>
        <rect x="150" y="232" width="5" height="76" rx="2.5" fill="#6e93e8" />
        <path d="M152 232c0-12 10-18 20-18" stroke="#6e93e8" strokeWidth="5" fill="none" strokeLinecap="round" />
        <circle cx="174" cy="212" r="6" fill="#f2aa45" />
      </g>

      {/* trees */}
      <g>
        <rect x="410" y="268" width="6" height="40" rx="3" fill="#6e93e8" opacity="0.7" />
        <circle cx="413" cy="254" r="22" fill="#a3c0fb" />
        <circle cx="396" cy="264" r="14" fill="#c3d7ff" />
        <rect x="576" y="262" width="6" height="46" rx="3" fill="#6e93e8" opacity="0.7" />
        <circle cx="579" cy="246" r="24" fill="#a3c0fb" />
        <circle cx="596" cy="258" r="14" fill="#c3d7ff" />
      </g>

      {/* street and water reflection */}
      <rect x="0" y="306" width="640" height="30" fill="url(#water-day)" />
      <g stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.6">
        <path d="M236 318h44" />
        <path d="M312 326h34" />
        <path d="M380 316h30" />
        <path d="M150 326h26" />
      </g>
    </svg>
  );
}

/** Night-time skyline for the bottom of the sidebar. */
export function SkylineNight({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 264 120"
      aria-hidden
      className={className}
      preserveAspectRatio="xMidYMax meet"
    >
      <g fill="#223d7a">
        <rect x="4" y="54" width="34" height="66" rx="4" />
        <rect x="42" y="38" width="26" height="82" rx="4" />
        <rect x="196" y="48" width="30" height="72" rx="4" />
        <rect x="230" y="64" width="30" height="56" rx="4" />
      </g>
      <g fill="#315fea" opacity="0.55">
        <rect x="72" y="66" width="120" height="54" rx="6" />
        <rect x="88" y="48" width="88" height="22" rx="4" />
        <path d="M88 48h88l-16-12H104z" />
        <path d="M104 36c0-16 14-26 28-26s28 10 28 26z" fill="#556fbf" />
      </g>
      <g fill="#ffc247" opacity="0.85">
        <rect x="12" y="64" width="6" height="7" rx="1" />
        <rect x="24" y="64" width="6" height="7" rx="1" />
        <rect x="12" y="80" width="6" height="7" rx="1" />
        <rect x="24" y="80" width="6" height="7" rx="1" />
        <rect x="50" y="50" width="6" height="7" rx="1" />
        <rect x="50" y="66" width="6" height="7" rx="1" />
        <rect x="204" y="60" width="6" height="7" rx="1" />
        <rect x="216" y="60" width="6" height="7" rx="1" />
        <rect x="238" y="76" width="6" height="7" rx="1" />
      </g>
      <g stroke="#7789f5" strokeWidth="2.4" strokeLinecap="round" fill="none">
        <path d="M158 24c4-4 7-4 11 0" />
        <path d="M176 16c3-3 6-3 9 0" />
      </g>
      <rect x="0" y="112" width="264" height="8" fill="#12203f" />
    </svg>
  );
}

/** Megaphone for the call-to-action card. */
export function MegaphoneIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 140" aria-hidden className={className}>
      <circle cx="86" cy="66" r="54" fill="#eaf1ff" />
      <g transform="rotate(-18 80 70)">
        <path d="M46 58h20l34-22v56L66 70H46z" fill="#315fea" />
        <rect x="46" y="58" width="10" height="12" rx="4" fill="#223d7a" />
        <path d="M66 82l8 22 12-4-6-20z" fill="#6e93e8" />
      </g>
      <g stroke="#7789f5" strokeWidth="4" strokeLinecap="round" fill="none">
        <path d="M116 44c8 4 12 10 12 18" />
        <path d="M126 32c12 7 18 17 18 30" />
      </g>
      <circle cx="50" cy="36" r="4" fill="#f2aa45" />
      <circle cx="128" cy="102" r="5" fill="#c3d7ff" />
    </svg>
  );
}
