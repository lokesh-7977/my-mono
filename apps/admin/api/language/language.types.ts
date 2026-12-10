/** One row of GET /api/language: active languages managed by staff, in display order. */
export interface Language {
  id: string;
  /** ISO 639 code, e.g. "hi"; what profiles store. */
  code: string;
  name: string;
  nativeName: string | null;
}
