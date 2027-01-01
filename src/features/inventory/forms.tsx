"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { EntityForm } from "@/components/shared/entity-form";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { usePathname, useRouter } from "@/lib/i18n/routing";
import { recordMovement, saveLocation } from "./actions";
import { locationSchema, movementSchema } from "./schemas";

type Option = { value: string; label: string };

/** `product` preselects a product and opens the dialog, for the quick action on a stock row. */
export function MovementDialog({ products, locations, label, product = "" }: { products: Option[]; locations: Option[]; label: string; product?: string }) {
  const t = useTranslations();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(Boolean(product));
  const [key, setKey] = useState(() => (product ? crypto.randomUUID() : ""));
  const types = ["entry", "issue", "adjustment", ...(locations.length > 1 ? ["transfer"] : [])];
  return (
    <Dialog open={open} onOpenChange={(value) => { setOpen(value); if (value) setKey(crypto.randomUUID()); else if (product) router.replace(pathname); }} title={label} description={t("inventory.movementHelp")}
      trigger={<Button><Plus className="size-4" />{label}</Button>}>
      <EntityForm schema={movementSchema} action={recordMovement.bind(null, key)} onDone={() => { setOpen(false); if (product) router.replace(pathname); }}
        defaults={{ product_id: product, location_id: locations[0]?.value ?? "", type: "entry", to_location_id: "", quantity: "", note: "" }}
        fields={[
          { name: "product_id", label: t("order.product"), type: "select", options: [{ value: "", label: "—" }, ...products], wide: true },
          { name: "type", label: t("inventory.type"), type: "select", options: types.map((v) => ({ value: v, label: t(`movementType.${v}`) })) },
          { name: "quantity", label: t("order.quantity"), type: "decimal", hint: t("inventory.quantityHint") },
          { name: "location_id", label: t("inventory.location"), type: "select", options: locations },
          ...(locations.length > 1 ? [{ name: "to_location_id", label: t("inventory.toLocation"), type: "select" as const, options: [{ value: "", label: "—" }, ...locations] }] : []),
          { name: "note", label: t("inventory.note"), type: "textarea" },
        ]} />
    </Dialog>
  );
}

export function LocationForm({ id, name = "" }: { id?: string; name?: string }) {
  const t = useTranslations("inventory");
  return <EntityForm columns={1} schema={locationSchema} action={saveLocation.bind(null, id ?? null)} defaults={{ name }} resetOnSuccess={!id}
    submitLabel={id ? undefined : t("addLocation")} fields={[{ name: "name", label: t("locationName") }]} />;
}
