import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/shared/logo";
import { Card, CardBody } from "@/components/ui/card";
import { LinkButton } from "@/components/shared/blocks";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { getMemberships, requireOrg, requireUser } from "@/lib/auth/context";
import { InviteForm, OnboardingForm } from "@/features/organizations/forms";
import { ProductForm } from "@/features/products/forms";
import { emptyProduct } from "@/features/products/schemas";

export const metadata: Metadata = { robots: { index: false } };

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ step?: string }> }) {
  await requireUser();
  const t = await getTranslations("onboarding");
  const { step } = await searchParams;
  const hasOrg = (await getMemberships()).length > 0;
  const context = hasOrg && (step === "team" || step === "products") ? await requireOrg() : null;

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <div className="mb-8 flex items-center justify-between"><Logo /><LanguageSwitcher /></div>
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <p className="mt-1 mb-6 text-ink-soft">{t("subtitle")}</p>
      <Card><CardBody>
        {!context ? <OnboardingForm /> : step === "team" ? (
          <div className="space-y-5">
            <h2 className="text-lg font-semibold">{t("team")}</h2>
            <InviteForm canInviteOwner={context.role === "owner"} />
            <div className="flex justify-end"><LinkButton href="/onboarding?step=products" variant="outline">{t("next")}</LinkButton></div>
          </div>
        ) : (
          <div className="space-y-5">
            <h2 className="text-lg font-semibold">{t("products")}</h2>
            <ProductForm defaults={emptyProduct(context.org.currency)} categories={[]} redirectTo="/onboarding?step=products" />
            <div className="flex justify-end"><LinkButton href="/dashboard?welcome=1">{t("finish")}</LinkButton></div>
          </div>
        )}
      </CardBody></Card>
    </div>
  );
}
