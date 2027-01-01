"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { EntityForm } from "@/components/shared/entity-form";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { recordMovement, saveLocation } from "./actions";
import { locationSchema, movementSchema } from "./schemas";

type Option = { value: string; label: string };

export function MovementDialog({ products, locations, label }: { products: Option[]; locations: Option[]; label: string }) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState("");
  const types = ["entry", "issue", "adjustment", ...(locations.length > 1 ? ["transfer"] : [])];
  return (
    <Dialog open={open} onOpenChange={(value) => { setOpen(value); if (value) setKey(crypto.randomUUID()); }} title={label} description={t("inventory.movementHelp")}
      trigger={<Button><Plus className="size-4" />{label}</Button>}>
      <EntityForm schema={movementSchema} action={recordMovement.bind(null, key)} onDone={() => setOpen(false)}
        defaults={{ product_id: "", location_id: locations[0]?.value ?? "", type: "entry", to_location_id: "", quantity: "", note: "" }}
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
