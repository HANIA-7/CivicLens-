import { sparklinePoints } from "@/lib/dashboard";

/** A tiny, dependency-free trend line. Decorative only. */
export function Sparkline({
  values,
  colour = "#315fea",
  width = 96,
  height = 30,
}: {
  values: number[];
  colour?: string;
  width?: number;
  height?: number;
}) {
  if (values.length === 0) return null;
  const points = sparklinePoints(values, width, height);

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="shrink-0">
      <polyline points={points} fill="none" stroke={colour} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {values.length > 0 ? (
        <circle
          cx={width}
          cy={Number(points.split(" ").at(-1)?.split(",")[1] ?? 0)}
          r="2.5"
          fill={colour}
        />
      ) : null}
    </svg>
  );
}
