import { z } from "zod";

// Messages are translation keys under "validation".
export const requiredText = (max: number, min = 1) => z.string().trim().min(min, "required").max(max, "tooLong");
export const optionalText = (max: number) => z.string().trim().max(max, "tooLong");
export const decimal = (decimals: number, { positive = false, signed = false } = {}) =>
  z.string().trim()
    .transform((v) => v.replace(",", "."))
    .refine((v) => new RegExp(`^${signed ? "-?" : ""}\\d{1,11}(\\.\\d{1,${decimals}})?$`).test(v), "number")
    .refine((v) => !positive || Number(v) > 0, "positive");
export const optionalEmail = z.union([z.literal(""), z.email("email").max(200, "tooLong")]);
export const email = z.string().trim().toLowerCase().pipe(z.email("email").max(200, "tooLong"));
export const optionalUrl = z.union([z.literal(""), z.url({ protocol: /^https?$/, error: "url" }).max(200, "tooLong")]);
export const optionalDate = z.union([z.literal(""), z.iso.date("date")]);
export const optionalCountry = z.union([z.literal(""), z.string().regex(/^[A-Z]{2}$/, "required")]);
export const uuid = z.uuid("required");
export const optionalUuid = z.union([z.literal(""), z.uuid("required")]);
export const currency = z.enum(["MAD", "EUR", "USD", "GBP", "AED"], "required");
export const password = z.string().min(10, "password").max(72, "tooLong");
export const nullify = <T extends Record<string, unknown>>(values: T) =>
  Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v === "" ? null : v])) as { [K in keyof T]: T[K] | null };
