"use client";
import { useTranslations } from "next-intl";
import { EntityForm } from "@/components/shared/entity-form";
import { addPermit } from "./actions";
import { permitSchema } from "./schemas";

export function PermitForm() {
  const t = useTranslations("permits");
  return <EntityForm schema={permitSchema} action={addPermit} resetOnSuccess submitLabel={t("add")} defaults={{ title: "", issuer: "", reference: "", expires_on: "" }} fields={[
    { name: "title", label: t("name"), placeholder: t("nameHint") }, { name: "expires_on", label: t("expires"), type: "date" },
    { name: "issuer", label: t("issuer") }, { name: "reference", label: t("reference") },
  ]} />;
}
