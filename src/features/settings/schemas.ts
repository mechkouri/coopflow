import { z } from "zod";
import { optionalText, requiredText } from "@/lib/validations/common";
import { locales } from "@/lib/i18n/routing";

export const accountSchema = z.object({ full_name: requiredText(120, 2), locale: z.enum(locales) });
export const catalogSchema = z.object({
  is_published: z.boolean(), headline: optionalText(160), intro: optionalText(1000), show_prices: z.boolean(), show_contact: z.boolean(), inquiries_enabled: z.boolean(),
});
