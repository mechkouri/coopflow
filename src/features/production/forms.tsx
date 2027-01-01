"use client";
import { useTranslations } from "next-intl";
import { EntityForm, type FieldSpec } from "@/components/shared/entity-form";
import { saveBatch, updateProgress } from "./actions";
import { batchSchema, progressSchema } from "./schemas";

type Option = { value: string; label: string };

export function BatchForm({ id, defaults, products, members, orders }: { id?: string; defaults: Record<string, string>; products: Option[]; members: Option[]; orders: Option[] }) {
  const t = useTranslations("batch");
  const field = (name: string, extra: Partial<FieldSpec> = {}): FieldSpec => ({ name, label: t(name), ...extra });
  const select = (name: string, options: Option[], empty: string) => field(name, { type: "select", options: [{ value: "", label: empty }, ...options] });
  return (
    <EntityForm schema={batchSchema} action={saveBatch.bind(null, id ?? null)} defaults={defaults} redirectTo={(r) => `/production/${r.id}`} fields={[
      select("product_id", products, "—"), select("order_id", orders, t("noOrder")),
      field("planned_quantity", { type: "decimal" }), field("target_quantity", { type: "decimal" }),
      field("start_date", { type: "date" }), field("expected_date", { type: "date" }),
      select("assigned_to", members, t("unassigned")), field("internal_notes", { type: "textarea" }),
    ]} />
  );
}

export function ProgressForm({ id, completed, rejected }: { id: string; completed: string; rejected: string }) {
  const t = useTranslations("batch");
  return <EntityForm schema={progressSchema} action={updateProgress.bind(null, id)} defaults={{ completed, rejected, note: "" }} submitLabel={t("saveProgress")}
    fields={[{ name: "completed", label: t("completed_quantity"), type: "decimal" }, { name: "rejected", label: t("rejected_quantity"), type: "decimal" }, { name: "note", label: t("note"), wide: true }]} />;
}
