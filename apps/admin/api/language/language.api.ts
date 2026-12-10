import { apiRequest } from "../service/api-handler";
import { languageEndpoints } from "./language.endpoints";
import type { Language } from "./language.types";

/** Active languages, ordered by staff (sortOrder, then name). Public; not paginated. */
export async function getLanguages(): Promise<Language[]> {
  return apiRequest<Language[]>({ url: languageEndpoints.list.endpoint });
}
