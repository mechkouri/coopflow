import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardBody } from "@/components/ui/card";
import { requireOrg } from "@/lib/auth/context";
import { uuid } from "@/lib/validations/common";
import { BuyerForm } from "@/features/buyers/forms";
import { emptyBuyer } from "@/features/buyers/schemas";

export default async function EditBuyerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, org, can } = await requireOrg();
  if (!can("buyers.write") || !uuid.safeParse(id).success) notFound();
  const t = await getTranslations("buyer");
  const { data: b } = await supabase.from("buyers").select("*").eq("id", id).eq("organization_id", org.id).maybeSingle();
  if (!b) notFound();
  const defaults = Object.fromEntries(Object.keys(emptyBuyer).map((k) => [k, k === "tags" ? b.tags.join(", ") : String(b[k as keyof typeof b] ?? "")]));
  return (
    <>
      <PageHeader title={t("edit")} breadcrumbs={[{ label: t("title"), href: "/buyers" }, { label: b.company_name, href: `/buyers/${b.id}` }, { label: t("edit") }]} />
      <Card><CardBody><BuyerForm id={b.id} defaults={defaults} /></CardBody></Card>
    </>
  );
}
