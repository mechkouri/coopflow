import { getLocale, getTranslations } from "next-intl/server";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { requireOrg } from "@/lib/auth/context";
import { formatMoney } from "@/lib/formatters";
import { margin } from "@/lib/utils/sum";
import { CostForm } from "./form";
import { costFields } from "./schemas";

/** What one unit costs to make, and what the wholesale price leaves. Helps refuse offers below cost. */
export async function CostCard({ productId, price, currency }: { productId: string; price: number; currency: string }) {
  const { supabase, org, can } = await requireOrg();
  const t = await getTranslations("cost");
  const locale = await getLocale();
  const { data, error } = await supabase.from("product_costs").select("material, packaging, labour, other").eq("organization_id", org.id).eq("product_id", productId).maybeSingle();
  if (error) throw error;
  const result = data ? margin(price, costFields.map((f) => data[f])) : null;
  return (
    <Card className="mt-6">
      <CardHeader title={t("title")} description={t("subtitle")} />
      <CardBody className="space-y-5">
        {result && result.cost > 0 && (
          <div role="status" className={`rounded-lg p-4 ${result.left <= 0 ? "bg-danger-soft" : "bg-sage-soft"}`}>
            <p className="font-semibold">{t(result.left <= 0 ? "loss" : "profit", { amount: formatMoney(Math.abs(result.left), currency, locale), percent: result.percent })}</p>
            <p className="text-[13px] text-ink-soft">{t("minimum", { amount: formatMoney(result.cost, currency, locale) })}</p>
          </div>
        )}
        {can("costs.write") && <CostForm productId={productId} currency={currency} defaults={Object.fromEntries(costFields.map((f) => [f, String(data?.[f] ?? 0)]))} />}
      </CardBody>
    </Card>
  );
}
