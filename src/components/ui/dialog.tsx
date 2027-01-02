"use client";
import { Dialog as Radix } from "radix-ui";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils/cn";

export function Dialog({ trigger, title, description, children, open, onOpenChange, side }: {
  trigger?: React.ReactNode; title: string; description?: string; children: React.ReactNode;
  open?: boolean; onOpenChange?: (open: boolean) => void; side?: "start";
}) {
  const t = useTranslations("common");
  return (
    <Radix.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <Radix.Trigger asChild>{trigger}</Radix.Trigger>}
      <Radix.Portal>
        <Radix.Overlay className="fixed inset-0 z-40 bg-ink/30" />
        <Radix.Content
          {...(description ? {} : { "aria-describedby": undefined })}
          className={cn(
            "fixed z-50 overflow-y-auto bg-surface shadow-pop",
            side === "start" ? "inset-y-0 start-0 w-72 max-w-[85vw] rounded-e-3xl p-4"
              : "start-4 end-4 top-[8vh] mx-auto max-h-[84vh] max-w-xl rounded-xl p-6 max-sm:inset-x-0 max-sm:bottom-0 max-sm:top-auto max-sm:max-h-[90svh] max-sm:rounded-b-none max-sm:rounded-t-3xl max-sm:p-5 max-sm:pb-[calc(1.25rem+env(safe-area-inset-bottom))]",
          )}>
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <Radix.Title className="font-display text-xl font-semibold">{title}</Radix.Title>
              {description && <Radix.Description className="mt-1 text-[13px] text-ink-soft">{description}</Radix.Description>}
            </div>
            <Radix.Close className="rounded-md p-1 text-ink-soft hover:bg-muted" aria-label={t("close")}><X className="size-4" /></Radix.Close>
          </div>
          {children}
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}
