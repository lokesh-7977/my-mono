import type { TrekDifficulty } from "@/api/trek/trek.types";

/** Display label for a trek difficulty. */
export const DIFFICULTY_LABEL: Record<TrekDifficulty, string> = {
  EASY: "Easy",
  MODERATE: "Moderate",
  DIFFICULT: "Difficult",
  PRO: "Pro",
};
