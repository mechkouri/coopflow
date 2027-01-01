import { z } from "zod";
import { email, password, requiredText } from "@/lib/validations/common";

export const loginSchema = z.object({ email, password: z.string().min(1, "required").max(72, "tooLong") });
export const registerSchema = z.object({ full_name: requiredText(120, 2), email, password });
export const forgotSchema = z.object({ email });
export const resetSchema = z.object({ password, confirm: z.string() }).refine((v) => v.password === v.confirm, { path: ["confirm"], message: "match" });

/** Only same-site paths are accepted as post-login destinations. */
export const safeNext = (value: string | null | undefined, fallback = "/dashboard") =>
  value && /^\/(?![/\\])[\w\-./?=&%]*$/.test(value) ? value : fallback;
