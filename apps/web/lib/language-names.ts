import type { Language } from "@/api/language/language.types";

/**
 * Profile languages as people read them: "hi" → "Hindi". Older profiles may hold names already,
 * which stay as they are. A code we have no name for is left out: "kfy" means nothing to a trekker.
 */
export function languageNames(languages: string[], known: Language[]): string[] {
  const nameOf = new Map(known.map(({ code, name }) => [code, name]));
  const names = languages.map((language) => nameOf.get(language) ?? (/^[a-z]{2,3}$/.test(language) ? null : language));
  return [...new Set(names.filter((name) => name !== null))];
}
