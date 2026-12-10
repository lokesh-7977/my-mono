/**
 * Initial language options (onboarding/language-options-checklist.md §2).
 * Product can trim this list; after seeding, staff manage it through
 * /api/language. Codes are ISO 639-1 where one exists, else ISO 639-2/3.
 */
export const LANGUAGE_SEED: Array<{ code: string; name: string; nativeName?: string }> = [
  { code: "en", name: "English", nativeName: "English" },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी" },
  // Other scheduled Indian languages
  { code: "as", name: "Assamese", nativeName: "অসমীয়া" },
  { code: "bn", name: "Bengali", nativeName: "বাংলা" },
  { code: "brx", name: "Bodo" },
  { code: "doi", name: "Dogri" },
  { code: "gu", name: "Gujarati", nativeName: "ગુજરાતી" },
  { code: "kn", name: "Kannada", nativeName: "ಕನ್ನಡ" },
  { code: "ks", name: "Kashmiri" },
  { code: "kok", name: "Konkani" },
  { code: "mai", name: "Maithili" },
  { code: "ml", name: "Malayalam", nativeName: "മലയാളം" },
  { code: "mni", name: "Manipuri" },
  { code: "mr", name: "Marathi", nativeName: "मराठी" },
  { code: "ne", name: "Nepali", nativeName: "नेपाली" },
  { code: "or", name: "Odia", nativeName: "ଓଡ଼ିଆ" },
  { code: "pa", name: "Punjabi", nativeName: "ਪੰਜਾਬੀ" },
  { code: "sa", name: "Sanskrit", nativeName: "संस्कृतम्" },
  { code: "sat", name: "Santali" },
  { code: "sd", name: "Sindhi" },
  { code: "ta", name: "Tamil", nativeName: "தமிழ்" },
  { code: "te", name: "Telugu", nativeName: "తెలుగు" },
  { code: "ur", name: "Urdu", nativeName: "اردو" },
  // Common in Himalayan trekking
  { code: "gbm", name: "Garhwali" },
  { code: "kfy", name: "Kumaoni" },
  { code: "him", name: "Pahari" },
  { code: "lbj", name: "Ladakhi" },
  { code: "bo", name: "Tibetan", nativeName: "བོད་སྐད་" },
  // Frequent visitor languages
  { code: "fr", name: "French", nativeName: "Français" },
  { code: "de", name: "German", nativeName: "Deutsch" },
  { code: "es", name: "Spanish", nativeName: "Español" },
  { code: "he", name: "Hebrew", nativeName: "עברית" },
  { code: "ja", name: "Japanese", nativeName: "日本語" },
];
