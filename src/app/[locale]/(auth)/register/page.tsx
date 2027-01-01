import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AuthForm } from "@/features/auth/forms";
import { Link } from "@/lib/i18n/routing";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("auth.register"))("title"), robots: { index: false } };
}

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const t = await getTranslations("auth");
  const { next, error } = await searchParams;
  const query = next ? `?next=${encodeURIComponent(next)}` : "";
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">{t("register.title")}</h1>
      <p className="mt-1 mb-6 text-ink-soft">{t("register.subtitle")}</p>
      {error && <p role="alert" className="mb-4 rounded-md bg-danger-soft px-3 py-2 text-sm">{t("linkInvalid")}</p>}
      <AuthForm mode="register" next={next} />
      <div className="mt-6 flex flex-wrap justify-between gap-2 text-[13px] text-primary">
        <Link href={`/login${query}`}>{t("haveAccount")}</Link>
      </div>
    </>
  );
}
