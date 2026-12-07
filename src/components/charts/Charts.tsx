"use client";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { money, moneyCompact } from "@/lib/format";
import { monthShort } from "@/lib/dates";

const axis = { stroke: "var(--color-faint)", fontSize: 12, tickLine: false, axisLine: false } as const;

function TooltipBox({ active, payload, label, labelFormatter }: {
  active?: boolean; payload?: { name?: string; value?: number; color?: string }[]; label?: string;
  labelFormatter?: (l: string) => string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-line bg-surface px-3 py-2 text-xs shadow-lift">
      {label !== undefined && <div className="mb-1 font-medium text-ink">{labelFormatter ? labelFormatter(String(label)) : label}</div>}
      {payload.map((p) => (
        <div key={p.name} className="flex items-center gap-2 text-ink-2">
          <span className="size-2 rounded-full" style={{ background: p.color }} />
          <span>{p.name}</span>
          <span className="ml-auto pl-3 font-medium tabular text-ink">{money(Number(p.value))}</span>
        </div>
      ))}
    </div>
  );
}

export function IncomeExpenseBars({ data, height = 260 }: { data: { key: string; ingresos: number; gastos: number }[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} barGap={4} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--color-grid)" />
        <XAxis dataKey="key" tickFormatter={monthShort} {...axis} />
        <YAxis tickFormatter={moneyCompact} width={56} {...axis} />
        <Tooltip cursor={{ fill: "var(--color-track)" }} content={<TooltipBox labelFormatter={monthShort} />} />
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
        <Bar dataKey="ingresos" name="Ingresos" fill="var(--color-positive)" radius={[6, 6, 0, 0]} maxBarSize={28} />
        <Bar dataKey="gastos" name="Gastos" fill="var(--color-ink)" radius={[6, 6, 0, 0]} maxBarSize={28} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function TrendArea({ data, dataKey, name, color = "var(--color-accent)", height = 220 }: {
  data: Record<string, number | string>[]; dataKey: string; name: string; color?: string; height?: number;
}) {
  const id = `g-${dataKey}`;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.18} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--color-grid)" />
        <XAxis dataKey="key" tickFormatter={monthShort} {...axis} />
        <YAxis tickFormatter={moneyCompact} width={56} {...axis} />
        <Tooltip content={<TooltipBox labelFormatter={monthShort} />} />
        <Area type="monotone" dataKey={dataKey} name={name} stroke={color} strokeWidth={2} fill={`url(#${id})`} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function CategoryDonut({ data, height = 220 }: { data: { label: string; total: number; color: string }[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Tooltip content={<TooltipBox />} />
        <Pie data={data} dataKey="total" nameKey="label" innerRadius="62%" outerRadius="92%" paddingAngle={2} stroke="none" isAnimationActive>
          {data.map((d) => <Cell key={d.label} fill={d.color} />)}
        </Pie>
      </PieChart>
    </ResponsiveContainer>
  );
}
