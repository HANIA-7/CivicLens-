/**
 * One inline illustration that is still used: the call-to-action megaphone.
 * The dashboard and sidebar city pictures are real images in public/.
 */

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
