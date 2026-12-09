import { z } from "zod";
import type { CreateCertificationInput, VendorType } from "@/api/onboarding/onboarding.types";
import { DOCUMENT_SETTINGS, isDocumentType, isRequirement, nameFieldFor, requiredDocType, requirementsFor } from "./certificate.config";

/** Validation for the Upload Certificate step. The rules themselves live in certificate.config.ts. */
const documentSchema = z
  .object({
    /** Local row id (useFieldArray key), not sent. */
    id: z.string(),
    /** A REQUIRED_DOCUMENTS key for required blocks, "" for extra documents. */
    requirement: z.string(),
    /** A DOCUMENT_TYPES key, or "" until the vendor picks one. */
    docType: z.string().refine((value): boolean => isDocumentType(value), "Select the document type"),
    name: z.string().trim().min(1, "Enter the document name").max(DOCUMENT_SETTINGS.nameMaxLength, `Keep it under ${DOCUMENT_SETTINGS.nameMaxLength} characters`),
    issuingAuthority: z
      .string()
      .trim()
      .min(1, "Enter who issued it")
      .max(DOCUMENT_SETTINGS.issuerMaxLength, `Keep it under ${DOCUMENT_SETTINGS.issuerMaxLength} characters`),
    issueYear: z.string().min(1, "Select the year of issue"),
    /** "YYYY-MM-DD" from the date picker, or "" when it does not expire. */
    expiryDate: z.string(),
    /** Set once the upload is confirmed. */
    file: z.object({ url: z.string(), name: z.string(), size: z.number() }).nullable().refine((file): boolean => file !== null, "Upload the document"),
  })
  .refine((doc) => !doc.expiryDate || !doc.issueYear || Number(doc.expiryDate.slice(0, 4)) >= Number(doc.issueYear), {
    path: ["expiryDate"],
    message: "Expiry can't be before the year of issue",
  })
  // Required blocks accept only their listed names.
  .refine((doc) => !isRequirement(doc.requirement) || nameFieldFor(doc.requirement, doc.docType, undefined).options.some((option) => option.value === doc.name), {
    path: ["name"],
    message: "Select one of the listed documents",
  });

export const certificateSchema = z.object({
  /** Required blocks first (see withRequiredDocuments), then any extra documents. */
  documents: z.array(documentSchema).min(1, "Add your identity proof"),
});

export type CertificateValues = z.infer<typeof certificateSchema>;
export type DocumentValues = CertificateValues["documents"][number];

/** A blank extra document. */
export const newDocument = (): DocumentValues => ({
  id: crypto.randomUUID(),
  requirement: "",
  docType: "",
  name: "",
  issuingAuthority: "",
  issueYear: "",
  expiryDate: "",
  file: null,
});

/**
 * The documents to show for a role: its required blocks first (kept if already
 * filled in, added blank otherwise), then the extra documents. Required blocks
 * of another role are dropped, e.g. after the vendor changes role.
 */
export function withRequiredDocuments(values: CertificateValues, role: VendorType | undefined): CertificateValues {
  const required = requirementsFor(role).map(
    (requirement) => values.documents.find((doc) => doc.requirement === requirement) ?? { ...newDocument(), requirement, docType: requiredDocType(requirement) },
  );
  return { documents: [...required, ...values.documents.filter((doc) => !doc.requirement)] };
}

/**
 * One document → POST /onboarding/certifications body. Year of issue becomes
 * 1 January of that year (UTC). certificateNumber is left out until the client
 * decides on it (onboarding-profile-checklist.md §6).
 */
export function toCertificationInput(doc: DocumentValues): CreateCertificationInput {
  return {
    title: doc.name,
    issuingOrganization: doc.issuingAuthority,
    certificateUrl: doc.file?.url ?? "",
    issuedAt: new Date(Date.UTC(Number(doc.issueYear), 0, 1)).toISOString(),
    ...(doc.expiryDate ? { expiresAt: new Date(`${doc.expiryDate}T00:00:00.000Z`).toISOString() } : {}),
    documentType: doc.docType,
  };
}
