import { money } from "@/lib/format";

export function CategoryList({ data }: { data: { label: string; total: number; color: string }[] }) {
  const max = Math.max(1, ...data.map((d) => d.total));
  const total = data.reduce((a, d) => a + d.total, 0);
  return (
    <ul className="space-y-3">
      {data.map((d) => (
        <li key={d.label}>
          <div className="mb-1.5 flex items-center justify-between text-sm">
            <span className="flex items-center gap-2 text-ink-2"><span className="size-2 rounded-full" style={{ background: d.color }} />{d.label}</span>
            <span className="tabular text-ink"><span className="mr-2 text-xs text-muted">{Math.round((d.total / Math.max(1, total)) * 100)}%</span>{money(d.total)}</span>
          </div>
          <div className="h-1.5 rounded-full bg-black/[0.05]">
            <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${(d.total / max) * 100}%`, background: d.color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
