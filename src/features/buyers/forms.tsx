"use client";
import { useLocale, useTranslations } from "next-intl";
import { EntityForm, type FieldSpec } from "@/components/shared/entity-form";
import { countryName } from "@/lib/formatters";
import { buyerTypes, countries } from "@/lib/validations/options";
import { addNote, saveBuyer } from "./actions";
import { buyerSchema, noteSchema } from "./schemas";

export function BuyerForm({ id, defaults }: { id?: string; defaults: Record<string, string> }) {
  const t = useTranslations("buyer");
  const type = useTranslations("buyerTypes");
  const locale = useLocale();
  const field = (name: string, extra: Partial<FieldSpec> = {}): FieldSpec => ({ name, label: t(name), ...extra });
  const codes = [...new Set([...countries, ...(defaults.country ? [defaults.country] : [])])];
  return (
    <EntityForm schema={buyerSchema} action={saveBuyer.bind(null, id ?? null)} defaults={defaults} redirectTo={(r) => `/buyers/${r.id}`} fields={[
      field("company_name"), field("contact_name"), field("email", { type: "email" }), field("phone", { type: "tel" }),
      field("buyer_type", { type: "select", options: buyerTypes.map((v) => ({ value: v, label: type(v) })) }), field("category"), field("payment_terms_days", { type: "integer" }),
      field("country", { type: "select", options: [{ value: "", label: "—" }, ...codes.map((c) => ({ value: c, label: countryName(c, locale) }))] }), field("city"),
      field("address", { wide: true }), field("website", { type: "url", placeholder: "https://" }), field("tags", { hint: t("tagsHint") }),
      field("notes", { type: "textarea" }),
    ]} />
  );
}

export function NoteForm({ buyerId }: { buyerId: string }) {
  const t = useTranslations("buyer");
  return <EntityForm columns={1} schema={noteSchema} action={addNote.bind(null, buyerId)} defaults={{ body: "" }} resetOnSuccess submitLabel={t("addNote")}
    fields={[{ name: "body", label: t("note"), type: "textarea" }]} />;
}
