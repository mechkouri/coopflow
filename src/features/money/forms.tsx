"use client";
import { useTranslations } from "next-intl";
import { EntityForm } from "@/components/shared/entity-form";
import { addOrderPayment } from "./actions";
import { orderPaymentSchema, paymentMethods } from "./schemas";

export function OrderPaymentForm({ orderId, today, balance }: { orderId: string; today: string; balance: string }) {
  const t = useTranslations("money");
  return <EntityForm key={balance} schema={orderPaymentSchema} action={addOrderPayment.bind(null, orderId)} submitLabel={t("record")}
    defaults={{ amount: balance, paid_on: today, method: "transfer", note: "" }} fields={[
      { name: "amount", label: t("amount"), type: "decimal" }, { name: "paid_on", label: t("date"), type: "date" },
      { name: "method", label: t("method"), type: "select", options: paymentMethods.map((m) => ({ value: m, label: t(`method_${m}`) })) },
      { name: "note", label: t("note") },
    ]} />;
}
