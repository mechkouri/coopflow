"use client";
import { useTranslations } from "next-intl";
import { EntityForm } from "@/components/shared/entity-form";
import { addDelivery, addMemberPayment, saveMember } from "./actions";
import { deliverySchema, memberPaymentSchema, memberSchema } from "./schemas";

export function MemberForm({ id, defaults }: { id?: string; defaults: Record<string, string> }) {
  const t = useTranslations("members");
  return <EntityForm schema={memberSchema} action={saveMember.bind(null, id ?? null)} defaults={defaults} redirectTo={(r) => `/members/${r.id}`} fields={[
    { name: "full_name", label: t("full_name") }, { name: "phone", label: t("phone"), type: "tel" }, { name: "village", label: t("village") },
    { name: "joined_on", label: t("joined_on"), type: "date" }, { name: "notes", label: t("notes"), type: "textarea" },
  ]} />;
}

export function DeliveryForm({ memberId, today, currency }: { memberId: string; today: string; currency: string }) {
  const t = useTranslations("members");
  return <EntityForm schema={deliverySchema} action={addDelivery.bind(null, memberId)} resetOnSuccess submitLabel={t("addDelivery")}
    defaults={{ entry_date: today, material: "", quantity: "", unit: "kg", unit_price: "", note: "" }} fields={[
      { name: "material", label: t("material"), placeholder: t("materialHint") }, { name: "entry_date", label: t("date"), type: "date" },
      { name: "quantity", label: t("quantity"), type: "decimal" }, { name: "unit", label: t("unit") },
      { name: "unit_price", label: t("unitPrice", { currency }), type: "decimal" }, { name: "note", label: t("note") },
    ]} />;
}

export function MemberPaymentForm({ memberId, today, currency }: { memberId: string; today: string; currency: string }) {
  const t = useTranslations("members");
  return <EntityForm schema={memberPaymentSchema} action={addMemberPayment.bind(null, memberId)} resetOnSuccess submitLabel={t("addPayment")}
    defaults={{ entry_date: today, amount: "", note: "" }} fields={[
      { name: "amount", label: t("amount", { currency }), type: "decimal" }, { name: "entry_date", label: t("date"), type: "date" },
      { name: "note", label: t("note"), wide: true },
    ]} />;
}
