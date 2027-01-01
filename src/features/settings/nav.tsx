"use client";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/lib/i18n/routing";
import { cn } from "@/lib/utils/cn";

const tabs = [["/settings", "organization"], ["/settings/team", "team"], ["/settings/catalog", "catalog"], ["/settings/account", "account"], ["/settings/notifications", "notifications"]] as const;

export function SettingsNav() {
  const t = useTranslations("settings");
  const pathname = usePathname();
  return (
    <nav aria-label={t("title")} className="mb-6 flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map(([href, key]) => (
        <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}
          className={cn("border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap", pathname === href ? "border-primary text-ink" : "border-transparent text-ink-soft hover:text-ink")}>
          {t(key)}
        </Link>
      ))}
    </nav>
  );
}
