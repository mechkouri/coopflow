import { z } from "zod";
import { currency, optionalCountry, optionalEmail, optionalText, optionalUrl, requiredText, email } from "@/lib/validations/common";
import { industries, timezones } from "@/lib/validations/options";
import { locales } from "@/lib/i18n/routing";
import { roles } from "@/lib/permissions";

export const createOrgSchema = z.object({
  name: requiredText(120, 2), industry: z.enum(industries), country: z.string().regex(/^[A-Z]{2}$/, "required"),
  city: optionalText(120), currency, locale: z.enum(locales), timezone: z.enum(timezones), description: optionalText(2000),
});
export const organizationSchema = createOrgSchema.extend({
  address: optionalText(300), date_format: z.enum(["short", "medium", "long"]),
  contact_email: optionalEmail, contact_phone: optionalText(60), website: optionalUrl, country: optionalCountry.pipe(z.string().min(2, "required")),
});
export const inviteSchema = z.object({ email, role: z.enum(roles) });
