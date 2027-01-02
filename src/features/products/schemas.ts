import { z } from "zod";
import { currency, decimal, optionalText, optionalUuid, requiredText } from "@/lib/validations/common";
import { productStatuses } from "@/lib/validations/options";
import { fromTranslations } from "@/lib/utils/translate";

export const productSchema = z.object({
  name: requiredText(160, 2), sku: requiredText(60), category_id: optionalUuid, unit: requiredText(24),
  short_description: optionalText(300), description: optionalText(5000), wholesale_price: decimal(2), currency,
  moq: decimal(3, { positive: true }), lead_time_days: z.string().regex(/^\d{1,3}$/, "integer").refine((v) => Number(v) <= 730, "tooLong"),
  low_stock_threshold: decimal(3), status: z.enum(productStatuses), is_public: z.boolean(), origin: optionalText(200),
  // one "Label: value" pair per line
  specifications: optionalText(4000),
  name_fr: optionalText(160), short_description_fr: optionalText(300), description_fr: optionalText(5000),
  name_ar: optionalText(160), short_description_ar: optionalText(300), description_ar: optionalText(5000),
});

export const categorySchema = z.object({ name: requiredText(80), description: optionalText(500) });

export const emptyProduct = (orgCurrency: string) => ({
  name: "", sku: "", category_id: "", unit: "pieces", short_description: "", description: "", wholesale_price: "", currency: orgCurrency,
  moq: "1", lead_time_days: "7", low_stock_threshold: "0", status: "active", is_public: false, origin: "", specifications: "", ...fromTranslations({}),
});

export type Spec = { label: string; value: string };
export const parseSpecs = (text: string): Spec[] =>
  text.split("\n").map((line) => {
    const at = line.indexOf(":");
    return at < 1 ? null : { label: line.slice(0, at).trim(), value: line.slice(at + 1).trim() };
  }).filter((s): s is Spec => Boolean(s?.label && s.value)).slice(0, 30);
export const formatSpecs = (specs: unknown) => (Array.isArray(specs) ? (specs as Spec[]).map((s) => `${s.label}: ${s.value}`).join("\n") : "");
