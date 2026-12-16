/**
 * Identity documents vendors upload for verification. They are private: never show them, not even
 * that one exists. Same names as IDENTITY_DOCUMENTS in
 * apps/admin/components/onboarding/certificate.config.ts.
 */
const IDENTITY_DOCUMENT = /\b(aadhaar|aadhar|pan card|passport|voter id|driving licen[cs]e)\b/i;

/**
 * Whether a document's title is a qualification trekkers may see. The API returns every approved
 * document and not its type, so this goes by name until it returns qualifications only
 * (apps/docs/checklists/onboarding/onboarding-profile-checklist.md §4).
 */
export const isQualification = (title: string) => !IDENTITY_DOCUMENT.test(title);
