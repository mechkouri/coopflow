"use client";
import { useState, useTransition } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/fields";
import { useRouter } from "@/lib/i18n/routing";
import { formatMoney } from "@/lib/formatters";
import { orderTotals } from "@/lib/utils/money";
import { currencies } from "@/lib/validations/options";
import { saveOrder } from "./actions";
import { orderSchema, type OrderValues } from "./schemas";

export type ProductOption = { id: string; name: string; sku: string; unit: string; wholesale_price: number; currency: string; moq: number };

export function OrderForm({ id, defaults, buyers, products, members }: {
  id?: string; defaults: OrderValues; buyers: { id: string; company_name: string }[]; products: ProductOption[]; members: { id: string; name: string }[];
}) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [failure, setFailure] = useState<string | null>(null);
  const form = useForm<OrderValues>({ resolver: zodResolver(orderSchema, undefined, { raw: true }), defaultValues: defaults });
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "items" });
  const values = useWatch({ control: form.control }) as OrderValues;
  const totals = orderTotals({ items: values.items ?? [], discount: values.discount_amount, taxRate: values.tax_rate, shipping: values.shipping_amount });
  const money = (v: number) => formatMoney(v, values.currency, locale);
  const err = (message?: string) => (message ? t(`validation.${message}`) : undefined);
  const errors = form.formState.errors;

  const submit = form.handleSubmit((data) => start(async () => {
    setFailure(null);
    const result = await saveOrder(id ?? null, data);
    if (!result.ok) return setFailure(result.error);
    toast.success(t("common.saved"));
    router.push(`/orders/${result.id}`);
  }));

  const input = (name: Exclude<keyof OrderValues, "items">, type: "text" | "date" | "decimal" = "text") => (
    <Field label={t(`order.${name}`)} htmlFor={name} error={err(errors[name]?.message)}>
      <Input id={name} type={type === "decimal" ? "text" : type} inputMode={type === "decimal" ? "decimal" : undefined} {...form.register(name)} />
    </Field>
  );

  // Prices are copied only when the product is priced in the order's currency; nothing is converted.
  const pick = (index: number, productId: string) => {
    const product = products.find((p) => p.id === productId);
    if (!product) return;
    form.setValue(`items.${index}.unit_price`, product.currency === form.getValues("currency") ? String(product.wholesale_price) : "");
    if (!form.getValues(`items.${index}.quantity`)) form.setValue(`items.${index}.quantity`, String(product.moq));
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <Card><CardBody className="grid gap-4 sm:grid-cols-2">
        <Field label={t("order.buyer_id")} htmlFor="buyer_id" error={err(errors.buyer_id?.message)}>
          <Select id="buyer_id" {...form.register("buyer_id")}>
            <option value="">—</option>
            {buyers.map((b) => <option key={b.id} value={b.id}>{b.company_name}</option>)}
          </Select>
        </Field>
        <Field label={t("order.currency")} htmlFor="currency" hint={t("order.currencyHint")}>
          <Select id="currency" {...form.register("currency")}>{currencies.map((c) => <option key={c} value={c}>{c}</option>)}</Select>
        </Field>
        {input("order_date", "date")}
        {input("expected_delivery", "date")}
        <Field label={t("order.assigned_to")} htmlFor="assigned_to">
          <Select id="assigned_to" {...form.register("assigned_to")}><option value="">{t("order.unassigned")}</option>{members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select>
        </Field>
        {!id && (
          <Field label={t("common.status")} htmlFor="status">
            <Select id="status" {...form.register("status")}><option value="draft">{t("orderStatus.draft")}</option><option value="requested">{t("orderStatus.requested")}</option></Select>
          </Field>
        )}
      </CardBody></Card>

      <Card>
        <CardHeader title={t("order.items")} />
        <CardBody className="space-y-3">
          {fields.map((row, index) => {
            const rowErrors = errors.items?.[index];
            const product = products.find((p) => p.id === values.items?.[index]?.product_id);
            return (
              <div key={row.id} className="grid items-start gap-3 rounded-lg border border-line p-3 md:grid-cols-[2fr_1fr_1fr_1fr_auto]">
                <Field label={t("order.product")} htmlFor={`items.${index}.product_id`} error={err(rowErrors?.product_id?.message)}>
                  <Select id={`items.${index}.product_id`} {...form.register(`items.${index}.product_id`, { onChange: (e) => pick(index, e.target.value) })}>
                    <option value="">—</option>
                    {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}
                  </Select>
                </Field>
                <Field label={`${t("order.quantity")}${product ? ` (${t.has(`units.${product.unit}`) ? t(`units.${product.unit}`) : product.unit})` : ""}`} htmlFor={`items.${index}.quantity`} error={err(rowErrors?.quantity?.message)}
                  hint={product && Number(values.items[index].quantity) < product.moq ? t("order.belowMoq", { moq: product.moq }) : undefined}>
                  <Input id={`items.${index}.quantity`} inputMode="decimal" {...form.register(`items.${index}.quantity`)} />
                </Field>
                <Field label={t("order.unit_price")} htmlFor={`items.${index}.unit_price`} error={err(rowErrors?.unit_price?.message)}>
                  <Input id={`items.${index}.unit_price`} inputMode="decimal" {...form.register(`items.${index}.unit_price`)} />
                </Field>
                <div className="space-y-1.5"><span className="block text-[13px] font-medium">{t("order.lineTotal")}</span><span className="tabular flex h-10 items-center font-semibold">{money(totals.lines[index] ?? 0)}</span></div>
                <Button variant="ghost" size="icon" className="mt-6" disabled={fields.length === 1} onClick={() => remove(index)} aria-label={t("order.removeItem")}><Trash2 className="size-4" /></Button>
              </div>
            );
          })}
          <Button variant="outline" size="sm" onClick={() => append({ product_id: "", quantity: "", unit_price: "" })}><Plus className="size-4" />{t("order.addItem")}</Button>
        </CardBody>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Card><CardBody className="grid gap-4 sm:grid-cols-2">
          {input("delivery_terms")}
          <Field label={t("order.delivery_address")} htmlFor="delivery_address"><Input id="delivery_address" {...form.register("delivery_address")} /></Field>
          <Field label={t("order.customer_notes")} htmlFor="customer_notes" className="sm:col-span-2"><Textarea id="customer_notes" {...form.register("customer_notes")} /></Field>
          <Field label={t("order.internal_notes")} htmlFor="internal_notes" className="sm:col-span-2"><Textarea id="internal_notes" {...form.register("internal_notes")} /></Field>
        </CardBody></Card>
        <Card><CardBody className="space-y-3">
          {input("discount_amount", "decimal")}
          <div className="grid grid-cols-2 gap-3">{input("tax_label")}{input("tax_rate", "decimal")}</div>
          {input("shipping_amount", "decimal")}
          <dl className="tabular space-y-1 border-t border-line pt-3">
            {([["subtotal", totals.subtotal], ["discount", -totals.discount], ["tax", totals.tax], ["shipping", Number(values.shipping_amount) || 0]] as const).map(([k, v]) => (
              <div key={k} className="flex justify-between text-ink-soft"><dt>{t(`order.${k}`)}</dt><dd>{money(v)}</dd></div>
            ))}
            <div className="flex justify-between text-base font-semibold"><dt>{t("order.total")}</dt><dd>{money(totals.total)}</dd></div>
          </dl>
        </CardBody></Card>
      </div>
      {failure && <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm">{t(`errors.${failure}`)}</p>}
      <div className="flex justify-end"><Button type="submit" disabled={pending}>{pending ? t("common.saving") : t("order.save")}</Button></div>
    </form>
  );
}
