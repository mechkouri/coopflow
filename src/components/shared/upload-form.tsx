"use client";
import { useRef, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/fields";
import { useRouter } from "@/lib/i18n/routing";
import type { ActionResult } from "@/lib/utils/action";

export function UploadForm({ action, label, accept = "image/jpeg,image/png,image/webp", maxMb = 5, title }: {
  action: (form: FormData) => Promise<ActionResult>; label: string; accept?: string; maxMb?: number; title?: boolean;
}) {
  const t = useTranslations();
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);
  const [pending, start] = useTransition();
  return (
    <form ref={ref} className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const file = data.get("file") as File;
        if (!file?.size) return void toast.error(t("errors.file_required"));
        if (file.size > maxMb * 1024 * 1024) return void toast.error(t("errors.file_too_large"));
        start(async () => {
          const result = await action(data);
          if (!result.ok) return void toast.error(t(`errors.${result.error}`));
          toast.success(t("common.saved"));
          ref.current?.reset();
          router.refresh();
        });
      }}>
      {title && <Input name="title" required maxLength={160} placeholder={t("traceability.documentTitle")} aria-label={t("traceability.documentTitle")} className="h-9 w-56" />}
      <Input name="file" type="file" accept={accept} aria-label={label} className="h-9 max-w-64 py-1.5 text-xs" />
      <Button type="submit" variant="outline" size="sm" disabled={pending}><Upload className="size-4" />{pending ? t("common.saving") : label}</Button>
    </form>
  );
}
