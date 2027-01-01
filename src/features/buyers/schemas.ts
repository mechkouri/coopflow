import { z } from "zod";
import { optionalCountry, optionalEmail, optionalText, optionalUrl, requiredText } from "@/lib/validations/common";
import { buyerTypes } from "@/lib/validations/options";

export const buyerSchema = z.object({
  company_name: requiredText(160, 2), contact_name: optionalText(120), email: optionalEmail, phone: optionalText(60),
  country: optionalCountry, city: optionalText(120), address: optionalText(300), website: optionalUrl,
  buyer_type: z.enum(buyerTypes), category: optionalText(80), tags: optionalText(500), notes: optionalText(4000),
});
export const noteSchema = z.object({ body: requiredText(4000) });
export const emptyBuyer = { company_name: "", contact_name: "", email: "", phone: "", country: "", city: "", address: "", website: "", buyer_type: "wholesaler", category: "", tags: "", notes: "" };
export const parseTags = (text: string) => [...new Set(text.split(",").map((s) => s.trim()).filter(Boolean))].slice(0, 20);
