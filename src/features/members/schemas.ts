import { z } from "zod";
import { decimal, optionalDate, optionalText, requiredText } from "@/lib/validations/common";

export const memberSchema = z.object({
  full_name: requiredText(120, 2), phone: optionalText(60), village: optionalText(120), joined_on: optionalDate, notes: optionalText(2000),
});
export const emptyMember = { full_name: "", phone: "", village: "", joined_on: "", notes: "" };

const day = z.iso.date("date");
export const deliverySchema = z.object({
  entry_date: day, material: requiredText(80), quantity: decimal(3, { positive: true }), unit: requiredText(20), unit_price: decimal(2), note: optionalText(300),
});
export const memberPaymentSchema = z.object({ entry_date: day, amount: decimal(2, { positive: true }), note: optionalText(300) });
