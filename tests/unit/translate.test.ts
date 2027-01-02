import { describe, expect, it } from "vitest";
import { fromTranslations, localize, toTranslations } from "@/lib/utils/translate";

const base = { name: "Argan oil", short_description: "Cold pressed", description: null, translations: { fr: { name: "Huile d'argan" } } };

describe("product translations", () => {
  it("uses the reader's language and falls back field by field", () => {
    expect(localize(base, "fr")).toMatchObject({ name: "Huile d'argan", short_description: "Cold pressed" });
    expect(localize(base, "ar").name).toBe("Argan oil");
    expect(localize(base, "en").name).toBe("Argan oil");
  });
  it("stores only the texts that were filled in and reads them back", () => {
    const stored = toTranslations({ name_ar: "زيت أركان", name_fr: "", description_fr: "" });
    expect(stored).toEqual({ ar: { name: "زيت أركان" } });
    expect(fromTranslations(stored)).toMatchObject({ name_ar: "زيت أركان", name_fr: "", description_ar: "" });
  });
});
