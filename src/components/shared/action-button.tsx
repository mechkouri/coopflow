"use client";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useRouter } from "@/lib/i18n/routing";
import type { ActionResult } from "@/lib/utils/action";

/** Runs a server action, optionally after confirmation, and reports the outcome. */
export function ActionButton({ action, children, confirm, success, redirectTo, variant, size, className }: {
  action: () => Promise<ActionResult>; children: React.ReactNode; confirm?: { title: string; description?: string };
  success?: string; redirectTo?: string; variant?: "primary" | "outline" | "ghost" | "danger"; size?: "md" | "sm" | "icon"; className?: string;
}) {
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const t = useTranslations();

  const run = () => start(async () => {
    const result = await action();
    setOpen(false);
    if (!result.ok) return void toast.error(t(`errors.${result.error}`));
    toast.success(success ?? t("common.saved"));
    // ":id" in the target is replaced with the id the action returned.
    if (redirectTo) router.push(redirectTo.replace(":id", result.id ?? ""));
    else router.refresh();
  });

  const button = <Button variant={variant} size={size} className={className} disabled={pending} onClick={confirm ? undefined : run}>{children}</Button>;
  if (!confirm) return button;
  return (
    <Dialog open={open} onOpenChange={setOpen} trigger={button} title={confirm.title} description={confirm.description}>
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={() => setOpen(false)}>{t("common.cancel")}</Button>
        <Button variant={variant === "danger" ? "danger" : "primary"} disabled={pending} onClick={run}>{t("common.confirm")}</Button>
      </div>
    </Dialog>
  );
}
