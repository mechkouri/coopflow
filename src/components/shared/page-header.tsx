import { ChevronRight } from "lucide-react";
import { Link } from "@/lib/i18n/routing";

export function PageHeader({ title, description, actions, breadcrumbs }: {
  title: string; description?: string; actions?: React.ReactNode; breadcrumbs?: { label: string; href?: string }[];
}) {
  return (
    <header className="mb-6">
      {breadcrumbs && (
        <nav aria-label="breadcrumb" className="no-print mb-2 flex flex-wrap items-center gap-1 text-xs text-ink-soft">
          {breadcrumbs.map((crumb, i) => (
            <span key={`${crumb.label}-${i}`} className="flex items-center gap-1">
              {i > 0 && <ChevronRight className="size-3 rtl:rotate-180" />}
              {crumb.href ? <Link href={crumb.href} className="hover:text-primary">{crumb.label}</Link> : <span aria-current="page">{crumb.label}</span>}
            </span>
          ))}
        </nav>
      )}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight md:text-[28px] md:leading-9">{title}</h1>
          {description && <p className="mt-1 text-ink-soft">{description}</p>}
        </div>
        {actions && <div className="no-print flex flex-wrap gap-2">{actions}</div>}
      </div>
    </header>
  );
}
