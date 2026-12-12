"use client";

import { useState } from "react";
import { MoveHorizontal } from "lucide-react";

/**
 * Compare the original photo with the after photo.
 * Drag, tap or use the arrow keys. Images load lazily.
 */
export function BeforeAfterSlider({
  beforeUrl,
  afterUrl,
  beforeLabel = "Before",
  afterLabel = "After",
  caption,
}: {
  beforeUrl: string;
  afterUrl: string;
  beforeLabel?: string;
  afterLabel?: string;
  caption?: string;
}) {
  const [position, setPosition] = useState(50);

  return (
    <figure className="flex flex-col gap-2">
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[20px] border border-[var(--border-strong)] bg-[var(--soft-fill)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={afterUrl}
          alt={`${afterLabel} photo`}
          className="absolute inset-0 h-full w-full object-cover"
          loading="lazy"
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={beforeUrl}
          alt={`${beforeLabel} photo`}
          className="absolute inset-0 h-full w-full object-cover"
          style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
          loading="lazy"
        />

        <span className="pointer-events-none absolute left-2 top-2 rounded-full bg-[var(--navy)] px-2.5 py-1 text-xs font-semibold text-white">
          {beforeLabel}
        </span>
        <span className="pointer-events-none absolute right-2 top-2 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-[var(--navy)]">
          {afterLabel}
        </span>

        <div
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_0_1px_rgba(31,52,80,0.35)]"
          style={{ left: `${position}%` }}
          aria-hidden
        >
          <span className="absolute top-1/2 left-1/2 grid h-10 w-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-[var(--navy)] shadow">
            <MoveHorizontal className="h-5 w-5" aria-hidden />
          </span>
        </div>

        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={position}
          onChange={(event) => setPosition(Number(event.target.value))}
          className="compare-range"
          aria-label={`Compare ${beforeLabel} and ${afterLabel} photos. Use the arrow keys to move.`}
          aria-valuetext={`${position}% before photo visible`}
        />
      </div>
      {caption ? <figcaption className="text-sm text-[var(--muted-text)]">{caption}</figcaption> : null}
    </figure>
  );
}
