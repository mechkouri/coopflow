"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { CheckCircle2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/fields";
import { countryName } from "@/lib/formatters";
import { countries } from "@/lib/validations/options";
import { submitInquiry } from "./actions";
import { inquirySchema, type InquiryValues } from "./schemas";

type Product = { id: string; name: string; unit: string; moq: number };
const blank = { product_id: "", quantity: "" };

/** `picked` mirrors the basket: adding or removing there adds or removes a line here, keeping what was typed. */
export function InquiryForm({ slug, products, picked, onUnpick }: { slug: string; products: Product[]; picked: string[]; onUnpick: (id: string) => void }) {
  const t = useTranslations();
  const locale = useLocale();
  const [pending, start] = useTransition();
  const [failure, setFailure] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const line = (id: string) => ({ product_id: id, quantity: String(products.find((p) => p.id === id)?.moq ?? "") });
  const form = useForm<InquiryValues>({
    resolver: zodResolver(inquirySchema, undefined, { raw: true }),
    defaultValues: { company_name: "", contact_name: "", email: "", phone: "", country: "", message: "", website_url: "", items: picked.length ? picked.map(line) : [blank] },
  });
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "items" });
  const previous = useRef(picked);
  useEffect(() => {
    const added = picked.filter((id) => !previous.current.includes(id));
    const removed = previous.current.filter((id) => !picked.includes(id));
    previous.current = picked;
    if (!added.length && !removed.length) return;
    const items = form.getValues("items").filter((i) => !removed.includes(i.product_id));
    for (const id of added) {
      if (items.some((i) => i.product_id === id)) continue;
      const empty = items.findIndex((i) => !i.product_id && !i.quantity);
      const moq = products.find((p) => p.id === id)?.moq ?? "";
      if (empty >= 0) items[empty] = { product_id: id, quantity: String(moq) };
      else items.push({ product_id: id, quantity: String(moq) });
    }
    form.setValue("items", items.length ? items : [blank]); // unlike replace(), this does not move focus
  }, [picked, products, form]);
  const drop = (index: number) => {
    const id = form.getValues(`items.${index}.product_id`);
    const stillListed = form.getValues("items").some((item, i) => i !== index && item.product_id === id);
    remove(index);
    if (id && !stillListed) onUnpick(id);
  };
  const err = (message?: string) => (message ? t(`validation.${message}`) : undefined);
  const errors = form.formState.errors;
  const unit = (u: string) => (t.has(`units.${u}`) ? t(`units.${u}`) : u);

  if (sent) {
    return <div role="status" className="rounded-lg bg-primary-soft p-6"><CheckCircle2 className="mb-2 size-6 text-primary" /><p className="font-semibold">{t("catalog.sentTitle")}</p><p className="text-[13px]">{t("catalog.sentBody")}</p></div>;
  }

  const submit = form.handleSubmit((values) => start(async () => {
    setFailure(null);
    const result = await submitInquiry(slug, values);
    if (result.ok) setSent(true);
    else setFailure(result.error);
  }));
  const text = (name: "company_name" | "contact_name" | "email" | "phone", type = "text") => (
    <Field label={t(`catalog.${name}`)} htmlFor={name} error={err(errors[name]?.message)}><Input id={name} type={type} {...form.register(name)} /></Field>
  );

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {fields.map((row, i) => (
        <div key={row.id} className="grid items-start gap-3 sm:grid-cols-[2fr_1fr_auto]">
          <Field label={t("order.product")} htmlFor={`items.${i}.product_id`} error={err(errors.items?.[i]?.product_id?.message)}>
            <Select id={`items.${i}.product_id`} {...form.register(`items.${i}.product_id`, {
              onChange: (e) => {
                const product = products.find((p) => p.id === e.target.value);
                if (product) form.setValue(`items.${i}.quantity`, String(product.moq));
              },
            })}>
              <option value="">—</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({unit(p.unit)})</option>)}
            </Select>
          </Field>
          <Field label={t("order.quantity")} htmlFor={`items.${i}.quantity`} error={err(errors.items?.[i]?.quantity?.message)}>
            <Input id={`items.${i}.quantity`} inputMode="decimal" {...form.register(`items.${i}.quantity`)} />
          </Field>
          <Button variant="ghost" size="icon" className="mt-6" disabled={fields.length === 1} onClick={() => drop(i)} aria-label={t("order.removeItem")}><Trash2 className="size-4" /></Button>
        </div>
      ))}
      <Button variant="outline" size="sm" onClick={() => append({ product_id: "", quantity: "" })}><Plus className="size-4" />{t("order.addItem")}</Button>
      <div className="grid gap-4 sm:grid-cols-2">
        {text("company_name")}{text("contact_name")}{text("email", "email")}{text("phone", "tel")}
        <Field label={t("buyer.country")} htmlFor="country"><Select id="country" {...form.register("country")}><option value="">—</option>{countries.map((c) => <option key={c} value={c}>{countryName(c, locale)}</option>)}</Select></Field>
        <Field label={t("catalog.message")} htmlFor="message" className="sm:col-span-2" error={err(errors.message?.message)}><Textarea id="message" {...form.register("message")} /></Field>
      </div>
      <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" className="sr-only" {...form.register("website_url")} />
      <p className="text-xs text-ink-soft">{t("catalog.privacy")}</p>
      {failure && <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm">{t(`errors.${failure}`)}</p>}
      <Button type="submit" disabled={pending}>{pending ? t("common.saving") : t("catalog.send")}</Button>
    </form>
  );
}
