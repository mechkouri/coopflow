import { Inbox, type LucideIcon } from "lucide-react";
import { Link } from "@/lib/i18n/routing";
import { Card } from "@/components/ui/card";
import { buttonStyles } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";

export function EmptyState({ title, description, icon: Icon = Inbox, action }: { title: string; description?: string; icon?: LucideIcon; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <span className="mb-3 rounded-full bg-sage-soft p-3 text-primary"><Icon className="size-5" /></span>
      <p className="font-semibold">{title}</p>
      {description && <p className="mt-1 max-w-sm text-[13px] text-ink-soft">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function StatCard({ label, value, hint, icon: Icon, accent }: { label: string; value: React.ReactNode; hint?: React.ReactNode; icon?: LucideIcon; accent?: boolean }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-2 text-xs font-medium text-ink-soft">
        <span>{label}</span>
        {Icon && <Icon className={cn("size-4", accent ? "text-terracotta" : "text-primary")} />}
      </div>
      <div className={cn("tabular mt-3 text-2xl font-semibold", accent && "text-terracotta-ink")}>{value}</div>
      {hint && <div className="mt-1 truncate text-[13px] text-ink-soft">{hint}</div>}
    </Card>
  );
}

export function LinkButton({ href, variant, size, children }: { href: string; variant?: "primary" | "outline" | "ghost"; size?: "md" | "sm"; children: React.ReactNode }) {
  return <Link href={href} className={buttonStyles({ variant, size })}>{children}</Link>;
}

export function Progress({ value, tone }: { value: number; tone?: "accent" }) {
  const width = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div role="progressbar" aria-valuenow={width} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-line">
      <div className={cn("h-full rounded-full", tone === "accent" ? "bg-terracotta" : "bg-primary")} style={{ width: `${width}%` }} />
    </div>
  );
}

export function Details({ items }: { items: [string, React.ReactNode][] }) {
  return (
    <dl className="grid gap-4 sm:grid-cols-2">
      {items.map(([term, value]) => (
        <div key={term}>
          <dt className="text-xs font-medium text-ink-soft">{term}</dt>
          <dd className="mt-0.5 break-words whitespace-pre-line">{value === null || value === undefined || value === "" ? "—" : value}</dd>
        </div>
      ))}
    </dl>
  );
}
