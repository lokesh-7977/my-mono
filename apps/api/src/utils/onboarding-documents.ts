import type { DocumentType, VendorType } from "@mono/database";

/**
 * Required onboarding documents per role. Mirrors REQUIRED_DOCUMENTS in
 * apps/admin/components/onboarding/certificate.config.ts and
 * apps/docs/context/onboarding/document-rules.md: change all three together.
 */
export const REQUIRED_DOCUMENTS: Array<{
  label: string;
  documentType: DocumentType;
  /** undefined = every role. */
  roles?: VendorType[];
  /** Accepted document names; undefined = any name. */
  names?: string[];
}> = [
  {
    label: "Identity Proof",
    documentType: "IDENTITY_PROOF",
    names: ["Aadhaar Card", "PAN Card"],
  },
  {
    label: "Basic Mountaineering Course (BMC)",
    documentType: "PROFESSIONAL_CERTIFICATION",
    roles: ["TREK_LEADER", "MOUNTAINEER"],
    names: ["BMC"],
  },
  {
    label: "Advanced Mountaineering Course (AMC)",
    documentType: "PROFESSIONAL_CERTIFICATION",
    roles: ["MOUNTAINEER"],
    names: ["AMC"],
  },
  {
    label: "Search and Rescue",
    documentType: "SAFETY_TRAINING",
    roles: ["MOUNTAINEER"],
    names: ["Search and Rescue"],
  },
  {
    label: "Wilderness First Aid",
    documentType: "SAFETY_TRAINING",
    roles: ["MOUNTAINEER"],
    names: ["Wilderness First Aid"],
  },
];

/** Labels of required documents the vendor has not uploaded. */
export const missingRequiredDocuments = (
  vendorType: VendorType | null,
  documents: Array<{ documentType: DocumentType | null; title: string }>,
): string[] =>
  REQUIRED_DOCUMENTS
    .filter((rule) => !rule.roles || (vendorType !== null && rule.roles.includes(vendorType)))
    .filter((rule) => !documents.some((doc) =>
      doc.documentType === rule.documentType && (!rule.names || rule.names.includes(doc.title.trim()))))
    .map((rule) => rule.label);
