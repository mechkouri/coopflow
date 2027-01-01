"use client";
import { Check, ChevronRight, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/shared/blocks";
import { Link, useRouter } from "@/lib/i18n/routing";
import { cn } from "@/lib/utils/cn";

export type Step = { key: "product" | "buyer" | "order" | "publish" | "team"; href: string; done: boolean };

export function GettingStarted({ organizationId, steps }: { organizationId: string; steps: Step[] }) {
  const t = useTranslations("start");
  const router = useRouter();
  const done = steps.filter((s) => s.done).length;
  const hide = () => {
    document.cookie = `cf_start_${organizationId}=hidden;path=/;max-age=31536000;samesite=lax`;
    router.refresh();
  };
  return (
    <Card className="mb-6 p-5">
      <div className="flex items-start justify-between gap-4">
        <div><h2 className="font-semibold">{t("title")}</h2><p className="text-[13px] text-ink-soft">{t("progress", { done, total: steps.length })}</p></div>
        <button type="button" onClick={hide} aria-label={t("hide")} className="rounded-md p-1.5 text-ink-soft hover:bg-muted"><X className="size-4" /></button>
      </div>
      <div className="my-3"><Progress value={(done / steps.length) * 100} /></div>
      <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
        {steps.map((step) => (
          <li key={step.key}>
            <Link href={step.href} className={cn("lift flex h-full items-center gap-2 rounded-lg border border-line p-3 text-[13px] font-medium", step.done ? "bg-sage-soft text-ink-soft" : "bg-surface")}>
              <span className={cn("flex size-5 shrink-0 items-center justify-center rounded-full border", step.done ? "border-primary bg-primary text-white" : "border-line")}>{step.done && <Check className="size-3" />}</span>
              <span className="flex-1">{t(step.key)}</span>
              {!step.done && <ChevronRight className="size-3 shrink-0 text-ink-soft rtl:rotate-180" />}
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
