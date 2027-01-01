"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { MailCheck } from "lucide-react";
import { EntityForm, type FieldSpec } from "@/components/shared/entity-form";
import { useRouter } from "@/lib/i18n/routing";
import { requestPasswordReset, signIn, signUp, updatePassword } from "./actions";
import { forgotSchema, loginSchema, registerSchema, resetSchema } from "./schemas";

function Sent({ message }: { message: string }) {
  return <div role="status" className="rounded-lg bg-primary-soft p-4 text-primary-strong"><MailCheck className="mb-2 size-5" />{message}</div>;
}

export function AuthForm({ mode, next }: { mode: "login" | "register" | "forgot" | "reset"; next?: string }) {
  const t = useTranslations("auth");
  const router = useRouter();
  const [sent, setSent] = useState(false);
  const email: FieldSpec = { name: "email", label: t("email"), type: "email" };
  const password: FieldSpec = { name: "password", label: t("password"), type: "password" };
  const go = ({ data }: { data?: string }) => { if (data) { router.push(data); router.refresh(); } else setSent(true); };

  if (sent) return <Sent message={t(mode === "forgot" ? "resetSent" : "checkEmail")} />;
  const config = {
    login: { schema: loginSchema, fields: [email, password], action: signIn.bind(null, next ?? null), label: t("signIn"), done: go },
    register: { schema: registerSchema, fields: [{ name: "full_name", label: t("fullName") }, email, { ...password, hint: t("passwordHint") }], action: signUp.bind(null, next ?? null), label: t("createAccount"), done: go },
    forgot: { schema: forgotSchema, fields: [email], action: requestPasswordReset, label: t("sendReset"), done: () => setSent(true) },
    reset: { schema: resetSchema, fields: [{ ...password, label: t("newPassword"), hint: t("passwordHint") }, { name: "confirm", label: t("confirmPassword"), type: "password" as const }], action: updatePassword, label: t("updatePassword"), done: () => router.push("/dashboard") },
  }[mode];

  return (
    <EntityForm columns={1} schema={config.schema} fields={config.fields} action={config.action} submitLabel={config.label}
      defaults={Object.fromEntries(config.fields.map((f) => [f.name, ""]))} success={mode === "reset" ? t("passwordUpdated") : t("welcome")}
      onDone={config.done} />
  );
}
