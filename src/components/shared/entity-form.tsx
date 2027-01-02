"use client";
import { Fragment, useState, useTransition } from "react";
import { useForm, type FieldValues, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/fields";
import { useRouter } from "@/lib/i18n/routing";
import type { ActionResult } from "@/lib/utils/action";
import { cn } from "@/lib/utils/cn";

export type FieldSpec = {
  name: string; label: string; hint?: string; wide?: boolean; placeholder?: string; disabled?: boolean;
  type?: "text" | "email" | "password" | "tel" | "url" | "date" | "decimal" | "integer" | "textarea" | "select" | "checkbox";
  options?: { value: string; label: string }[];
  /** starts a new block of fields under this title */
  heading?: string; dir?: "ltr" | "rtl";
};

export function EntityForm({ schema, fields, defaults, action, submitLabel, redirectTo, success, resetOnSuccess, onDone, columns = 2 }: {
  schema: z.ZodType; fields: FieldSpec[]; defaults: FieldValues; action: (values: never) => Promise<ActionResult>;
  submitLabel?: string; redirectTo?: string | ((result: { id?: string }) => string); success?: string; resetOnSuccess?: boolean;
  onDone?: (result: { id?: string; data?: string }) => void; columns?: 1 | 2;
}) {
  const t = useTranslations();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  // Validation runs here for feedback and again inside the action, which receives the raw values.
  const form = useForm<FieldValues>({ resolver: zodResolver(schema as never, undefined, { raw: true }) as unknown as Resolver<FieldValues>, defaultValues: defaults });

  const submit = form.handleSubmit((values) => start(async () => {
    setFormError(null);
    const result = await action(values as never);
    if (!result.ok) {
      setFormError(result.error);
      Object.entries(result.fields ?? {}).forEach(([name, message]) => form.setError(name, { message }));
      return;
    }
    toast.success(success ?? t("common.saved"));
    if (resetOnSuccess) form.reset(defaults);
    onDone?.(result);
    if (redirectTo) router.push(typeof redirectTo === "string" ? redirectTo : redirectTo(result));
    else router.refresh();
  }));

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div className={cn("grid gap-4", columns === 2 && "sm:grid-cols-2")}>
        {fields.map((field) => {
          const error = form.formState.errors[field.name]?.message as string | undefined;
          const message = error ? t(`validation.${error}`) : undefined;
          const props = {
            id: field.name, disabled: field.disabled, placeholder: field.placeholder, "aria-invalid": Boolean(error),
            "aria-describedby": error ? `${field.name}-error` : undefined, ...form.register(field.name),
          };
          const span = (field.wide || field.type === "textarea") && columns === 2 ? "sm:col-span-2" : "";
          const control = field.type === "checkbox" ? (
            <label className={cn("flex items-start gap-3", span)}>
              <Checkbox className="mt-0.5" {...props} />
              <span><span className="block font-medium">{field.label}</span>{field.hint && <span className="text-xs text-ink-soft">{field.hint}</span>}</span>
            </label>
          ) : (
            <Field label={field.label} htmlFor={field.name} error={message} hint={field.hint} className={span}>
              {field.type === "textarea" ? <Textarea dir={field.dir} {...props} />
                : field.type === "select" ? (
                  <Select {...props}>{field.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select>
                ) : (
                  <Input {...props}
                    type={field.type === "decimal" || field.type === "integer" ? "text" : field.type ?? "text"}
                    inputMode={field.type === "decimal" ? "decimal" : field.type === "integer" ? "numeric" : undefined}
                    dir={field.dir ?? (["email", "url", "tel", "password", "decimal", "integer"].includes(field.type ?? "") ? "ltr" : undefined)}
                    className="rtl:text-right" />
                )}
            </Field>
          );
          return (
            <Fragment key={field.name}>
              {field.heading && <h2 className={cn("border-t border-line pt-4 text-base font-semibold", columns === 2 && "sm:col-span-2")}>{field.heading}</h2>}
              {control}
            </Fragment>
          );
        })}
      </div>
      {formError && <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-[#93000a]">{t(`errors.${formError}`)}</p>}
      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>{pending ? t("common.saving") : submitLabel ?? t("common.save")}</Button>
      </div>
    </form>
  );
}
