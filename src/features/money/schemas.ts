import { z } from "zod";
import { decimal, optionalText } from "@/lib/validations/common";

export const paymentMethods = ["cash", "transfer", "cheque", "other"] as const;
export const orderPaymentSchema = z.object({
  amount: decimal(2, { positive: true }), paid_on: z.iso.date("date"), method: z.enum(paymentMethods, "required"), note: optionalText(300),
});
