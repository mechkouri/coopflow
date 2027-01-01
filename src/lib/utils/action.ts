import type { z } from "zod";
import { errorKey } from "./errors";

export type ActionResult = { ok: true; id?: string; data?: string } | { ok: false; error: string; fields?: Record<string, string> };

export const fail = (error: string): ActionResult => ({ ok: false, error });
export const failFrom = (error: { message?: string; code?: string }): ActionResult => ({ ok: false, error: errorKey(error) });
export const done = (extra: { id?: string; data?: string } = {}): ActionResult => ({ ok: true, ...extra });

export function parse<S extends z.ZodType>(schema: S, input: unknown):
  { data: z.output<S>; error?: never } | { data?: never; error: ActionResult } {
  const result = schema.safeParse(input);
  if (result.success) return { data: result.data };
  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) fields[issue.path.join(".")] ??= issue.message;
  return { error: { ok: false, error: "invalid_input", fields } };
}
