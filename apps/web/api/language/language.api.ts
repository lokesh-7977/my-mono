import { apiRequest } from "../service/api-handler";
import { languageEndpoints } from "./language.endpoints";
import type { Language } from "./language.types";

export async function getLanguages(): Promise<Language[]> {
  return apiRequest<Language[]>({ url: languageEndpoints.list.endpoint });
}
