"use client";
import { useTranslations } from "next-intl";
import { EntityForm } from "@/components/shared/entity-form";
import { saveCosts } from "./actions";
import { costFields, costSchema } from "./schemas";

export function CostForm({ productId, defaults, currency }: { productId: string; defaults: Record<string, string>; currency: string }) {
  const t = useTranslations("cost");
  return <EntityForm schema={costSchema} action={saveCosts.bind(null, productId)} defaults={defaults}
    fields={costFields.map((name) => ({ name, label: t(name, { currency }), type: "decimal" as const }))} />;
}
