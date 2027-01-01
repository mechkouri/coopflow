import { z } from "zod";
import { optionalText, requiredText } from "@/lib/validations/common";

export const permitSchema = z.object({ title: requiredText(120, 2), issuer: optionalText(120), reference: optionalText(80), expires_on: z.iso.date("date") });
