"use client";
import { useTranslations } from "next-intl";
import { EntityForm, type FieldSpec } from "@/components/shared/entity-form";
import { currencies, productStatuses, units } from "@/lib/validations/options";
import { translatedFields, translationLocales } from "@/lib/utils/translate";
import { saveCategory, saveProduct } from "./actions";
import { categorySchema, productSchema } from "./schemas";

export function ProductForm({ id, defaults, categories, redirectTo }: {
  id?: string; defaults: Record<string, string | boolean>; categories: { id: string; name: string }[]; redirectTo?: string;
}) {
  const t = useTranslations("product");
  const unit = useTranslations("units");
  const status = useTranslations("productStatus");
  const known = units as readonly string[];
  const current = String(defaults.unit);
  const field = (name: string, extra: Partial<FieldSpec> = {}): FieldSpec => ({ name, label: t(name), ...extra });
  return (
    <EntityForm schema={productSchema} action={saveProduct.bind(null, id ?? null)} defaults={defaults} resetOnSuccess={!id && Boolean(redirectTo?.startsWith("/onboarding"))}
      redirectTo={redirectTo ?? ((r) => `/products/${r.id}`)}
      fields={[
        field("name"), field("sku"),
        field("category_id", { type: "select", options: [{ value: "", label: t("noCategory") }, ...categories.map((c) => ({ value: c.id, label: c.name }))] }),
        field("unit", { type: "select", options: [...units, ...(known.includes(current) ? [] : [current])].map((u) => ({ value: u, label: (known.includes(u) ? unit(u) : u) })) }),
        field("wholesale_price", { type: "decimal" }), field("currency", { type: "select", options: currencies.map((c) => ({ value: c, label: c })) }),
        field("moq", { type: "decimal" }), field("lead_time_days", { type: "integer" }),
        field("low_stock_threshold", { type: "decimal", hint: t("thresholdHint") }),
        field("status", { type: "select", options: productStatuses.map((s) => ({ value: s, label: status(s) })) }),
        field("origin", { wide: true }), field("short_description", { wide: true }), field("description", { type: "textarea" }),
        field("specifications", { type: "textarea", hint: t("specificationsHint") }),
        field("is_public", { type: "checkbox", hint: t("publicHint"), wide: true }),
        ...translationLocales.flatMap((locale) => translatedFields.map((name, i): FieldSpec => ({
          name: `${name}_${locale}`, label: t(name), dir: locale === "ar" ? "rtl" : "ltr", wide: true,
          type: name === "description" ? "textarea" : "text",
          heading: i === 0 ? t(`translation_${locale}`) : undefined,
        }))),
      ]} />
  );
}

export function CategoryForm({ id, defaults }: { id?: string; defaults?: { name: string; description: string } }) {
  const t = useTranslations("category");
  return (
    <EntityForm schema={categorySchema} action={saveCategory.bind(null, id ?? null)} defaults={defaults ?? { name: "", description: "" }} resetOnSuccess={!id}
      submitLabel={id ? undefined : t("add")} fields={[{ name: "name", label: t("name") }, { name: "description", label: t("description") }]} />
  );
}
