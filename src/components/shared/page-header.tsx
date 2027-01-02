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
          <h1 className="font-display text-[26px] font-semibold leading-8 tracking-tight md:text-[32px] md:leading-10">{title}</h1>
          {description && <p className="mt-1 text-ink-soft">{description}</p>}
        </div>
        {actions && <div className="no-print flex flex-wrap gap-2 max-sm:w-full max-sm:*:grow">{actions}</div>}
      </div>
    </header>
  );
}
