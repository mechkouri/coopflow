import { z } from "zod";
import { decimal, optionalText, optionalUuid, requiredText, uuid } from "@/lib/validations/common";

export const movementSchema = z.object({
  product_id: uuid, location_id: uuid, type: z.enum(["entry", "issue", "adjustment", "transfer"]),
  to_location_id: optionalUuid, quantity: decimal(3, { signed: true }).refine((v) => Number(v) !== 0, "positive"), note: optionalText(1000),
})
  .refine((v) => v.type === "adjustment" || Number(v.quantity) > 0, { path: ["quantity"], message: "positive" })
  .refine((v) => v.type !== "adjustment" || v.note.length > 0, { path: ["note"], message: "required" })
  .refine((v) => v.type !== "transfer" || (v.to_location_id && v.to_location_id !== v.location_id), { path: ["to_location_id"], message: "required" });

export const locationSchema = z.object({ name: requiredText(80) });
