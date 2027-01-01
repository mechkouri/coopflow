import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";
import fr from "@/messages/fr.json";
import { roles } from "@/lib/permissions";
import { batchStatuses, buyerTypes, industries, notificationTypes, orderStatuses, productStatuses, units } from "@/lib/validations/options";

const flatten = (node: object, prefix = ""): [string, string][] =>
  Object.entries(node).flatMap(([k, v]) => (typeof v === "string" ? [[prefix + k, v] as [string, string]] : flatten(v as object, `${prefix}${k}.`)));
const english = new Map(flatten(en));
const hasNode = (key: string) => english.has(key) || [...english.keys()].some((k) => k.startsWith(`${key}.`));
const sources = (readdirSync("src", { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f)).map((f) => ({ file: f, code: readFileSync(path.join("src", f), "utf8") }));

describe("translations", () => {
  it.each([["fr", fr], ["ar", ar]])("%s has exactly the English keys", (_, messages) => {
    expect(flatten(messages).map(([k]) => k).sort()).toEqual([...english.keys()].sort());
  });

  it.each([["fr", fr], ["ar", ar]])("%s keeps every placeholder", (_, messages) => {
    const names = (text: string) => [...new Set([...text.matchAll(/\{(\w+)[,}]/g)].map((m) => m[1]))].sort();
    for (const [key, value] of flatten(messages)) {
      // Plural branches contain literal text in braces, so compare only simple messages.
      if (!value.includes("plural")) expect(names(value), key).toEqual(names(english.get(key)!));
    }
  });

  it("covers every literal key used in the source", () => {
    const missing: string[] = [];
    for (const { file, code } of sources) {
      const namespaces = [...code.matchAll(/(?:useTranslations|getTranslations)\(\s*(?:"([\w.]+)")?\s*\)/g)].map((m) => (m[1] ? `${m[1]}.` : ""));
      if (!namespaces.length) continue;
      for (const [, key] of code.matchAll(/(?<![\w.])t\(\s*"([\w.]+)"/g))
        if (!namespaces.some((ns) => english.has(ns + key))) missing.push(`${file}: ${key}`);
      for (const [, prefix] of code.matchAll(/(?<![\w.])t\(\s*`([\w.]+)\.\$\{/g))
        if (!namespaces.some((ns) => hasNode(ns + prefix))) missing.push(`${file}: ${prefix}.*`);
    }
    expect(missing).toEqual([]);
  });

  it("covers every option value shown to users", () => {
    const groups: [string, readonly string[]][] = [
      ["roles", roles], ["orderStatus", orderStatuses], ["batchStatus", batchStatuses], ["productStatus", productStatuses],
      ["units", units], ["industries", industries], ["buyerTypes", buyerTypes], ["notificationType", notificationTypes], ["notificationMessage", notificationTypes],
    ];
    expect(groups.flatMap(([ns, values]) => values.map((v) => `${ns}.${v}`)).filter((k) => !english.has(k))).toEqual([]);
  });

  it("covers every error code returned by actions or raised by the database", () => {
    const codes = new Set<string>();
    for (const { code } of sources) for (const [, c] of code.matchAll(/\bfail\("(\w+)"/g)) codes.add(c);
    for (const file of readdirSync("supabase/migrations")) {
      const sql = readFileSync(path.join("supabase/migrations", file), "utf8");
      for (const [, c] of sql.matchAll(/raise exception '(\w+)'/g)) codes.add(c);
    }
    expect([...codes].filter((c) => !english.has(`errors.${c}`))).toEqual([]);
  });
});
