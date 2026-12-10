/**
 * Staff-managed language options (onboarding/language-options-checklist.md).
 * Profiles store language codes; only active codes may be newly saved.
 */
import type { UserRole } from "@mono/database";
import * as Repo from "../repositories/language.repository.js";
import type { CreateLanguageInput, LanguageAdminRow, LanguageOption, UpdateLanguageInput } from "../types/language.js";
import { CustomError } from "../utils/custom-error.js";

const toOption = ({ id, code, name, nativeName }: LanguageAdminRow): LanguageOption =>
  ({ id, code, name, nativeName });

export const listLanguagesService = async (
  includeInactive: boolean,
  role?: UserRole,
): Promise<LanguageOption[] | LanguageAdminRow[]> => {
  if (includeInactive && role !== "ADMIN") {
    throw new CustomError("Only admins can list inactive languages", 403);
  }

  const rows = await Repo.findLanguages(includeInactive);
  return includeInactive ? rows : rows.map(toOption);
};

export const createLanguageService = async (input: CreateLanguageInput) => {
  if (await Repo.findLanguageByCode(input.code)) {
    throw new CustomError("A language with this code already exists", 409);
  }

  return Repo.createLanguage(input);
};

export const updateLanguageService = async (id: string, input: UpdateLanguageInput) => {
  if (!(await Repo.findLanguageById(id))) {
    throw new CustomError("Language not found", 404);
  }

  return Repo.updateLanguage(id, input);
};

/**
 * Resolves codes to `{ code, name }` in the given order. With `requireActive`
 * (used when saving), any unknown or inactive code is a 400 listing them.
 * Without it (used when reading), unknown codes, such as free text saved
 * before codes were enforced, are returned with the code as the name.
 */
export const resolveLanguageCodes = async (
  codes: string[],
  requireActive: boolean,
): Promise<Array<{ code: string; name: string }>> => {
  const unique = [...new Set(codes)];

  if (unique.length === 0) {
    return [];
  }

  const byCode = new Map((await Repo.findLanguagesByCodes(unique)).map((row) => [row.code, row]));

  if (requireActive) {
    const invalid = unique.filter((code) => !byCode.get(code)?.isActive);

    if (invalid.length > 0) {
      throw new CustomError(`Unknown or inactive language codes: ${invalid.join(", ")}`, 400);
    }
  }

  return unique.map((code) => ({ code, name: byCode.get(code)?.name ?? code }));
};
