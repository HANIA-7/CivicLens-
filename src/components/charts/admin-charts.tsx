"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CATEGORY_LABELS, STATUS_LABELS } from "@/lib/constants";
import type { Category, Status } from "@/types";

const PIE_COLORS = ["#1F3450", "#3F5169", "#607794", "#9DB0C5", "#CBD6E2", "#8A6420", "#A64B3C"];

export function CategoryChart({ data }: { data: Array<{ category: Category; count: number }> }) {
  if (data.length === 0) return <NoData />;
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 8, left: -18 }}>
        <CartesianGrid stroke="#CBD6E2" strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="category" tickFormatter={(value: Category) => CATEGORY_LABELS[value]} tick={{ fontSize: 10 }} interval={0} angle={-18} textAnchor="end" height={54} />
        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
        <Tooltip />
        <Bar dataKey="count" fill="#607794" radius={[8, 8, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function StatusChart({ data }: { data: Record<Status, number> }) {
  const rows = (Object.keys(data) as Status[]).map((status) => ({
    status,
    label: STATUS_LABELS[status],
    count: data[status],
  }));
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  if (total === 0) return <NoData />;

  return (
    <ResponsiveContainer width="100%" height={240}>
      <PieChart>
        <Pie data={rows} dataKey="count" nameKey="label" innerRadius={50} outerRadius={90} paddingAngle={2}>
          {rows.map((row, index) => (
            <Cell key={row.status} fill={PIE_COLORS[index % PIE_COLORS.length]} />
          ))}
        </Pie>
        <Tooltip />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function TrendChart({ data }: { data: Array<{ date: string; count: number }> }) {
  if (data.every((point) => point.count === 0)) return <NoData />;
  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 8, left: -20 }}>
        <CartesianGrid stroke="#CBD6E2" strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey="date"
          tick={{ fontSize: 10 }}
          tickFormatter={(value: string) => value.slice(5)}
          interval={4}
        />
        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
        <Tooltip />
        <Line type="monotone" dataKey="count" stroke="#3F5169" strokeWidth={2} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

function NoData() {
  return (
    <div className="grid h-[240px] place-items-center rounded-xl border border-dashed border-[var(--pale-mist)] text-sm text-[var(--muted-text)]">
      No data yet
    </div>
  );
}
