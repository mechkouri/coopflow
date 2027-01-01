import { z } from "zod";
import { decimal, optionalDate, optionalText, optionalUuid, uuid } from "@/lib/validations/common";

export const batchSchema = z.object({
  product_id: uuid, planned_quantity: decimal(3, { positive: true }), target_quantity: decimal(3, { positive: true }),
  start_date: optionalDate, expected_date: optionalDate, assigned_to: optionalUuid, order_id: optionalUuid, internal_notes: optionalText(4000),
}).refine((v) => !v.start_date || !v.expected_date || v.expected_date >= v.start_date, { path: ["expected_date"], message: "dateOrder" });

export const progressSchema = z.object({ completed: decimal(3), rejected: decimal(3), note: optionalText(1000) });
export const emptyBatch = { product_id: "", planned_quantity: "", target_quantity: "", start_date: "", expected_date: "", assigned_to: "", order_id: "", internal_notes: "" };
