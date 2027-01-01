import { z } from "zod";
import { currency, decimal, optionalDate, optionalText, optionalUuid, uuid } from "@/lib/validations/common";

export const orderSchema = z.object({
  buyer_id: uuid, order_date: z.iso.date("date"), expected_delivery: optionalDate, currency,
  discount_amount: decimal(2), tax_label: optionalText(40), tax_rate: decimal(2).refine((v) => Number(v) <= 100, "number"), shipping_amount: decimal(2),
  delivery_terms: optionalText(120), delivery_address: optionalText(500), internal_notes: optionalText(4000), customer_notes: optionalText(4000),
  assigned_to: optionalUuid, status: z.enum(["draft", "requested"]),
  items: z.array(z.object({ product_id: uuid, quantity: decimal(3, { positive: true }), unit_price: decimal(2) })).min(1, "required").max(200, "tooLong"),
});
export type OrderValues = z.input<typeof orderSchema>;
