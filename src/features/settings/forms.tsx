"use client";
import { useTranslations } from "next-intl";
import { EntityForm } from "@/components/shared/entity-form";
import { ActionButton } from "@/components/shared/action-button";
import { setPreference } from "@/features/notifications/actions";
import { saveAccount, saveCatalog } from "./actions";
import { accountSchema, catalogSchema } from "./schemas";

export function AccountForm({ defaults }: { defaults: { full_name: string; locale: string } }) {
  const t = useTranslations();
  return <EntityForm schema={accountSchema} action={saveAccount} defaults={defaults} fields={[
    { name: "full_name", label: t("auth.fullName") },
    { name: "locale", label: t("organization.locale"), type: "select", options: [{ value: "en", label: "English" }, { value: "fr", label: "Français" }, { value: "ar", label: "العربية" }] },
  ]} />;
}

export function CatalogForm({ defaults, disabled }: { defaults: Record<string, string | boolean>; disabled: boolean }) {
  const t = useTranslations("catalogSettings");
  const check = (name: string) => ({ name, label: t(name), hint: t(`${name}_hint`), type: "checkbox" as const, disabled, wide: true });
  return <EntityForm columns={1} schema={catalogSchema} action={saveCatalog} defaults={defaults} fields={[
    check("is_published"), { name: "headline", label: t("headline"), disabled }, { name: "intro", label: t("intro"), type: "textarea", disabled },
    check("show_prices"), check("show_contact"), check("inquiries_enabled"),
  ]} />;
}

export function PreferenceToggle({ type, enabled }: { type: string; enabled: boolean }) {
  const t = useTranslations("notifications");
  return (
    <ActionButton size="sm" variant={enabled ? "primary" : "outline"} action={setPreference.bind(null, type, !enabled)}>
      {enabled ? t("on") : t("off")}
    </ActionButton>
  );
}
