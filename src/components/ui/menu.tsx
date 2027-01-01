"use client";
import { DropdownMenu as Radix } from "radix-ui";
import { useLocale } from "next-intl";
import { cn } from "@/lib/utils/cn";

export function Menu({ trigger, children }: { trigger: React.ReactNode; children: React.ReactNode }) {
  const dir = useLocale() === "ar" ? "rtl" : "ltr";
  return (
    <Radix.Root dir={dir}>
      <Radix.Trigger asChild>{trigger}</Radix.Trigger>
      <Radix.Portal>
        <Radix.Content align="end" sideOffset={6} className="z-50 min-w-48 rounded-lg border border-line bg-surface p-1 shadow-pop">{children}</Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}
export function MenuItem({ className, ...props }: React.ComponentProps<typeof Radix.Item>) {
  return <Radix.Item className={cn("flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-sm outline-none data-[highlighted]:bg-muted", className)} {...props} />;
}
export const MenuSeparator = () => <Radix.Separator className="my-1 h-px bg-line" />;
