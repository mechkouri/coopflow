"use client";
import { useTranslations } from "next-intl";
import { EntityForm } from "@/components/shared/entity-form";
import { savePublication } from "./actions";
import { publicationSchema } from "./schemas";

export function PublicationForm({ batchId, defaults }: { batchId: string; defaults: Record<string, string | boolean> }) {
  const t = useTranslations("traceability");
  const check = (name: string) => ({ name, label: t(name), type: "checkbox" as const });
  return <EntityForm columns={1} schema={publicationSchema} action={savePublication.bind(null, batchId)} defaults={defaults}
    fields={[{ ...check("is_enabled"), hint: t("enabledHint") }, check("show_dates"), check("show_stages"), check("show_origin"), { name: "story", label: t("story"), type: "textarea" }]} />;
}
