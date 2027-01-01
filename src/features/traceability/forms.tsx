"use client";
import { useTranslations } from "next-intl";
import { EntityForm } from "@/components/shared/entity-form";
import { saveBestBefore, savePublication } from "./actions";
import { bestBeforeSchema, publicationSchema } from "./schemas";

export function PublicationForm({ batchId, defaults }: { batchId: string; defaults: Record<string, string | boolean> }) {
  const t = useTranslations("traceability");
  const check = (name: string) => ({ name, label: t(name), type: "checkbox" as const });
  return <EntityForm columns={1} schema={publicationSchema} action={savePublication.bind(null, batchId)} defaults={defaults}
    fields={[{ ...check("is_enabled"), hint: t("enabledHint") }, check("show_dates"), check("show_stages"), check("show_origin"), { name: "story", label: t("story"), type: "textarea" }]} />;
}

export function BestBeforeForm({ batchId, value }: { batchId: string; value: string }) {
  const t = useTranslations("traceability");
  return <EntityForm columns={1} schema={bestBeforeSchema} action={saveBestBefore.bind(null, batchId)} defaults={{ best_before: value }}
    fields={[{ name: "best_before", label: t("bestBefore"), type: "date", hint: t("bestBeforeHint") }]} />;
}
