"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export function DashboardTrendChart({ data }: { data: Array<{ date: string; count: number }> }) {
  if (data.length === 0) {
    return <p className="py-10 text-center text-sm text-[var(--muted-on-white)]">No data yet.</p>;
  }

  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -22 }}>
        <defs>
          <linearGradient id="trend-indigo" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7789f5" />
            <stop offset="100%" stopColor="#315fea" />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="#e3ebfb" strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey="date"
          tickFormatter={(value: string) => value.slice(5)}
          tick={{ fontSize: 11, fill: "#667494" }}
          interval="preserveStartEnd"
          minTickGap={18}
        />
        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#667494" }} />
        <Tooltip
          formatter={(value) => [`${value ?? 0} reports`, "Reports"]}
          contentStyle={{ borderRadius: 12, borderColor: "#dfe7f8", fontSize: 14 }}
        />
        <Bar dataKey="count" fill="url(#trend-indigo)" radius={[6, 6, 0, 0]} maxBarSize={26} />
      </BarChart>
    </ResponsiveContainer>
  );
}
