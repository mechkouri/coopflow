"use client";
import { TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/blocks";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations("errorPages");
  return <div className="mx-auto max-w-lg py-24"><EmptyState icon={TriangleAlert} title={t("errorTitle")} description={t("error")} action={<Button onClick={reset}>{t("retry")}</Button>} /></div>;
}
