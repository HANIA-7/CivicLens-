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
import { CATEGORY_COLOR, CATEGORY_LABELS, STATUS_COLOR, STATUS_LABELS } from "@/lib/constants";
import type { Category, Status } from "@/types";

export function CategoryChart({ data }: { data: Array<{ category: Category; count: number }> }) {
  if (data.length === 0) return <NoData />;
  return (
    <ResponsiveContainer width="100%" height={250}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 8, left: -18 }}>
        <CartesianGrid stroke="#DFE6EE" strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey="category"
          tickFormatter={(value: Category) => CATEGORY_LABELS[value]}
          tick={{ fontSize: 11, fill: "#55657B" }}
          interval={0}
          angle={-18}
          textAnchor="end"
          height={58}
        />
        <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#55657B" }} />
        <Tooltip
          formatter={(value) => [`${value ?? 0} reports`, "Count"]}
          labelFormatter={(value) => CATEGORY_LABELS[value as Category] ?? String(value)}
          contentStyle={{ borderRadius: 12, borderColor: "#CBD6E2", fontSize: 14 }}
        />
        <Bar dataKey="count" radius={[8, 8, 0, 0]}>
          {data.map((row) => (
            <Cell key={row.category} fill={CATEGORY_COLOR[row.category]} />
          ))}
        </Bar>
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
    <div className="flex flex-col gap-2">
      <ResponsiveContainer width="100%" height={210}>
        <PieChart>
          <Pie
            data={rows}
            dataKey="count"
            nameKey="label"
            innerRadius={48}
            outerRadius={88}
            paddingAngle={2}
          >
            {rows.map((row) => (
              <Cell key={row.status} fill={STATUS_COLOR[row.status]} />
            ))}
          </Pie>
          <Tooltip
            formatter={(value) => [`${value ?? 0} reports`, "Count"]}
            contentStyle={{ borderRadius: 12, borderColor: "#CBD6E2", fontSize: 14 }}
          />
        </PieChart>
      </ResponsiveContainer>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {rows.map((row) => (
          <li key={row.status} className="flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ background: STATUS_COLOR[row.status] }}
              aria-hidden
            />
            <span className="text-[var(--muted-text)]">
              {row.label} <strong className="text-[var(--navy)]">{row.count}</strong>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function TrendChart({ data }: { data: Array<{ date: string; count: number }> }) {
  if (data.every((point) => point.count === 0)) return <NoData />;
  return (
    <ResponsiveContainer width="100%" height={250}>
      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 8, left: -20 }}>
        <CartesianGrid stroke="#DFE6EE" strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey="date"
          tick={{ fontSize: 11, fill: "#55657B" }}
          tickFormatter={(value: string) => value.slice(5)}
          interval={4}
        />
        <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#55657B" }} />
        <Tooltip
          formatter={(value) => [`${value ?? 0} reports`, "Count"]}
          contentStyle={{ borderRadius: 12, borderColor: "#CBD6E2", fontSize: 14 }}
        />
        <Line
          type="monotone"
          dataKey="count"
          stroke="#1F3450"
          strokeWidth={2.5}
          dot={false}
          activeDot={{ r: 4 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

function NoData() {
  return (
    <div className="grid h-[240px] place-items-center rounded-2xl border-2 border-dashed border-[var(--border-strong)] text-base text-[var(--muted-text)]">
      No data yet
    </div>
  );
}
