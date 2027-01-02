// Product texts in French and Arabic. The product's own fields are the default and the fallback.
export const translationLocales = ["fr", "ar"] as const;
export const translatedFields = ["name", "short_description", "description"] as const;

type Locale = (typeof translationLocales)[number];
type Field = (typeof translatedFields)[number];
export type Translations = Partial<Record<Locale, Partial<Record<Field, string>>>>;
export type TranslationInput = `${Field}_${Locale}`;

const inputs = translationLocales.flatMap((locale) => translatedFields.map((field) => ({ locale, field, key: `${field}_${locale}` as TranslationInput })));

/** Form fields to the stored shape; empty texts are left out. */
export function toTranslations(values: Partial<Record<TranslationInput, string>>): Translations {
  const out: Translations = {};
  for (const { locale, field, key } of inputs) if (values[key]) (out[locale] ??= {})[field] = values[key];
  return out;
}

export function fromTranslations(stored: unknown): Record<TranslationInput, string> {
  const value = (stored ?? {}) as Translations;
  return Object.fromEntries(inputs.map(({ locale, field, key }) => [key, value[locale]?.[field] ?? ""])) as Record<TranslationInput, string>;
}

/** The product with its texts in the reader's language where the cooperative provided them. */
export function localize<T extends { name: string; short_description: string | null; description: string | null; translations?: Translations | null }>(product: T, locale: string): T {
  const own = product.translations?.[locale as Locale];
  if (!own) return product;
  return { ...product, name: own.name || product.name, short_description: own.short_description || product.short_description, description: own.description || product.description };
}
