import { uuidv7 } from "uuidv7";
import { prisma } from "../utils/prisma.js";
import type { CreateLanguageInput, LanguageAdminRow, UpdateLanguageInput } from "../types/language.js";

const languageSelect = {
  id: true,
  code: true,
  name: true,
  nativeName: true,
  isActive: true,
  sortOrder: true,
} as const;

// The extended client (utils/prisma.ts) types `select` results as unknown
// under this TypeScript version, so results are typed explicitly here.
type Row = LanguageAdminRow;

export const findLanguages = async (includeInactive: boolean): Promise<Row[]> =>
  (await prisma.language.findMany({
    where: includeInactive ? {} : { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: languageSelect,
  })) as Row[];

export const findLanguageById = async (id: string): Promise<Row | null> =>
  (await prisma.language.findUnique({ where: { id }, select: languageSelect })) as Row | null;

export const findLanguageByCode = async (code: string): Promise<Row | null> =>
  (await prisma.language.findUnique({ where: { code }, select: languageSelect })) as Row | null;

export const findLanguagesByCodes = async (codes: string[]): Promise<Row[]> =>
  (await prisma.language.findMany({ where: { code: { in: codes } }, select: languageSelect })) as Row[];

export const createLanguage = async (data: CreateLanguageInput): Promise<Row> =>
  (await prisma.language.create({
    data: { id: uuidv7(), ...data, sortOrder: data.sortOrder ?? 0 },
    select: languageSelect,
  })) as Row;

export const updateLanguage = async (id: string, data: UpdateLanguageInput): Promise<Row> =>
  (await prisma.language.update({ where: { id }, data, select: languageSelect })) as Row;
