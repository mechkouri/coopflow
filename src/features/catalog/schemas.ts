import { z } from "zod";
import { decimal, email, optionalCountry, optionalText, requiredText, uuid } from "@/lib/validations/common";

export const inquirySchema = z.object({
  company_name: requiredText(160, 2), contact_name: requiredText(120, 2), email, phone: optionalText(60), country: optionalCountry, message: optionalText(2000),
  items: z.array(z.object({ product_id: uuid, quantity: decimal(3, { positive: true }) })).min(1, "selectProduct").max(30, "tooLong"),
  website_url: z.string().max(0, "required"), // honeypot: people never see or fill this
});
export type InquiryValues = z.input<typeof inquirySchema>;
