import type { z } from "@hono/zod-openapi";
import type { CreateLanguageSchema, UpdateLanguageSchema } from "../validators/language.validator.js";

export type CreateLanguageInput = z.infer<typeof CreateLanguageSchema>;
export type UpdateLanguageInput = z.infer<typeof UpdateLanguageSchema>;

export type LanguageOption = {
  id: string;
  code: string;
  name: string;
  nativeName: string | null;
};

export type LanguageAdminRow = LanguageOption & { isActive: boolean; sortOrder: number };
