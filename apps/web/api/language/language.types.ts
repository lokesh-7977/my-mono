/** A language from GET /api/language (the active ones staff maintain). Profiles store its code. */
export interface Language {
  id: string;
  code: string;
  name: string;
  nativeName: string | null;
}
