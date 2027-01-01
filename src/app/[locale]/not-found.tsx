import { SearchX } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { EmptyState, LinkButton } from "@/components/shared/blocks";

export default async function NotFound() {
  const t = await getTranslations("errorPages");
  return <main className="mx-auto max-w-lg py-24"><EmptyState icon={SearchX} title={t("notFoundTitle")} description={t("notFound")} action={<LinkButton href="/">{t("home")}</LinkButton>} /></main>;
}
