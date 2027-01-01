import { optionalDate } from "@/lib/validations/common";
import { z } from "zod";
import { optionalText } from "@/lib/validations/common";

export const publicationSchema = z.object({
  is_enabled: z.boolean(), show_dates: z.boolean(), show_stages: z.boolean(), show_origin: z.boolean(), story: optionalText(3000),
});

export const bestBeforeSchema = z.object({ best_before: optionalDate });
