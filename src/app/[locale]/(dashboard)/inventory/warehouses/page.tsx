import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Pill } from "@/components/ui/status";
import { requireOrg } from "@/lib/auth/context";
import { LocationForm } from "@/features/inventory/forms";
import { getLocations } from "@/features/inventory/queries";

export default async function WarehousesPage() {
  const { can } = await requireOrg();
  const t = await getTranslations("inventory");
  const locations = await getLocations();
  const write = can("inventory.write");
  return (
    <>
      <PageHeader title={t("locations")} breadcrumbs={[{ label: t("title"), href: "/inventory" }, { label: t("locations") }]} />
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card><ul className="divide-y divide-line">
          {locations.map((l) => (
            <li key={l.id} className="space-y-2 p-4">
              <div className="flex items-center gap-2 font-semibold">{l.name}{l.is_default && <Pill tone="success">{t("default")}</Pill>}</div>
              {write && <details><summary className="cursor-pointer text-[13px] text-primary">{t("rename")}</summary><div className="mt-2"><LocationForm id={l.id} name={l.name} /></div></details>}
            </li>
          ))}
        </ul></Card>
        {write && <Card><CardHeader title={t("addLocation")} /><CardBody><LocationForm /></CardBody></Card>}
      </div>
    </>
  );
}
