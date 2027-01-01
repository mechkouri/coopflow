"use client";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/fields";
import { EntityForm, type FieldSpec } from "@/components/shared/entity-form";
import { useRouter } from "@/lib/i18n/routing";
import { countryName } from "@/lib/formatters";
import { countries, currencies, industries, timezones } from "@/lib/validations/options";
import { roles, type Role } from "@/lib/permissions";
import { changeRole, createOrganization, inviteMember, updateOrganization } from "./actions";
import { createOrgSchema, inviteSchema, organizationSchema } from "./schemas";

function useOrgOptions() {
  const t = useTranslations();
  const locale = useLocale();
  return {
    industry: industries.map((v) => ({ value: v, label: t(`industries.${v}`) })),
    country: countries.map((v) => ({ value: v, label: countryName(v, locale) })),
    currency: currencies.map((v) => ({ value: v, label: v })),
    locale: [{ value: "en", label: "English" }, { value: "fr", label: "Français" }, { value: "ar", label: "العربية" }],
    timezone: timezones.map((v) => ({ value: v, label: v })),
  };
}

export function OnboardingForm() {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const options = useOrgOptions();
  const [step, setStep] = useState(0);
  const [logo, setLogo] = useState<File | null>(null);
  const [pending, start] = useTransition();
  const form = useForm({
    resolver: zodResolver(createOrgSchema),
    defaultValues: { name: "", industry: "agriculture" as const, country: "MA", city: "", currency: "MAD" as const, locale: locale as "en", timezone: "Africa/Casablanca" as const, description: "" },
  });
  const steps = [["name", "city", "description"], ["industry"], ["country", "currency", "locale", "timezone"]] as const;
  const err = (name: keyof typeof form.formState.errors) => {
    const key = form.formState.errors[name]?.message;
    return key ? t(`validation.${key}`) : undefined;
  };
  const select = (name: "industry" | "country" | "currency" | "locale" | "timezone") => (
    <Field label={t(`organization.${name}`)} htmlFor={name} error={err(name)}>
      <Select id={name} {...form.register(name)}>{options[name].map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select>
    </Field>
  );

  const next = async () => {
    if (!(await form.trigger([...steps[step]]))) return;
    if (step < steps.length - 1) return setStep(step + 1);
    start(async () => {
      const data = new FormData();
      Object.entries(form.getValues()).forEach(([k, v]) => data.set(k, String(v)));
      if (logo) data.set("logo", logo);
      const result = await createOrganization(data);
      if (!result.ok) return void toast.error(t(`errors.${result.error}`));
      router.push("/onboarding?step=team");
    });
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); void next(); }} noValidate className="space-y-4">
      <ol className="flex gap-2" aria-label={t("onboarding.progress", { step: step + 2, total: 6 })}>
        {steps.map((_, i) => <li key={i} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-primary" : "bg-line"}`} />)}
      </ol>
      <h2 className="text-lg font-semibold">{t(`onboarding.step${step + 1}`)}</h2>
      {step === 0 && (
        <>
          <Field label={t("organization.name")} htmlFor="name" error={err("name")}><Input id="name" {...form.register("name")} /></Field>
          <Field label={t("organization.city")} htmlFor="city" error={err("city")}><Input id="city" {...form.register("city")} /></Field>
          <Field label={t("organization.description")} htmlFor="description" error={err("description")}><Textarea id="description" {...form.register("description")} /></Field>
          <Field label={t("organization.logo")} htmlFor="logo" hint={t("common.imageHint")}>
            <Input id="logo" type="file" accept="image/jpeg,image/png,image/webp" className="py-1.5" onChange={(e) => setLogo(e.target.files?.[0] ?? null)} />
          </Field>
        </>
      )}
      {step === 1 && select("industry")}
      {step === 2 && <div className="grid gap-4 sm:grid-cols-2">{select("country")}{select("currency")}{select("locale")}{select("timezone")}</div>}
      <div className="flex justify-between pt-2">
        <Button variant="ghost" disabled={step === 0 || pending} onClick={() => setStep(step - 1)}>{t("common.back")}</Button>
        <Button type="submit" disabled={pending}>{pending ? t("common.saving") : step === steps.length - 1 ? t("onboarding.create") : t("common.continue")}</Button>
      </div>
    </form>
  );
}

export function OrganizationForm({ defaults, disabled }: { defaults: Record<string, string>; disabled: boolean }) {
  const t = useTranslations("organization");
  const options = useOrgOptions();
  const text = (name: string, extra: Partial<FieldSpec> = {}): FieldSpec => ({ name, label: t(name), disabled, ...extra });
  const select = (name: keyof typeof options) => text(name, { type: "select", options: options[name] });
  return (
    <EntityForm schema={organizationSchema} action={updateOrganization} defaults={defaults} fields={[
      text("name"), select("industry"), text("city"), select("country"), text("address", { wide: true }),
      select("currency"), select("locale"), select("timezone"),
      text("date_format", { type: "select", options: ["short", "medium", "long"].map((v) => ({ value: v, label: t(`dateFormats.${v}`) })) }),
      text("contact_email", { type: "email" }), text("contact_phone", { type: "tel" }), text("website", { type: "url", placeholder: "https://" }),
      text("description", { type: "textarea" }),
    ]} />
  );
}

export function InviteForm({ canInviteOwner }: { canInviteOwner: boolean }) {
  const t = useTranslations();
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-3">
      <EntityForm schema={inviteSchema} action={inviteMember} defaults={{ email: "", role: "viewer" }} resetOnSuccess
        submitLabel={t("team.invite")} success={t("team.invited")} onDone={(r) => { setLink(r.data ?? null); setCopied(false); }}
        fields={[
          { name: "email", label: t("auth.email"), type: "email" },
          { name: "role", label: t("team.role"), type: "select", options: roles.filter((r) => canInviteOwner || r !== "owner").map((r) => ({ value: r, label: t(`roles.${r}`) })) },
        ]} />
      {link && (
        <div role="status" className="rounded-lg bg-primary-soft p-3">
          <p className="mb-2 text-[13px]">{t("team.shareLink")}</p>
          <div className="flex gap-2">
            <Input readOnly value={link} dir="ltr" aria-label={t("team.inviteLink")} />
            <Button variant="outline" onClick={async () => { await navigator.clipboard.writeText(link); setCopied(true); }}>
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}{t("common.copy")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export function RoleSelect({ userId, role, canSetOwner, disabled }: { userId: string; role: Role; canSetOwner: boolean; disabled: boolean }) {
  const t = useTranslations();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Select aria-label={t("team.role")} value={role} disabled={disabled || pending} className="h-8 w-40 text-[13px]"
      onChange={(e) => {
        const next = e.target.value as Role;
        start(async () => {
          const result = await changeRole(userId, next);
          if (result.ok) toast.success(t("common.saved"));
          else toast.error(t(`errors.${result.error}`));
          router.refresh();
        });
      }}>
      {roles.filter((r) => canSetOwner || r !== "owner" || role === "owner").map((r) => <option key={r} value={r}>{t(`roles.${r}`)}</option>)}
    </Select>
  );
}
