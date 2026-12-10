import { z } from "zod";
import type { Certification, CreateCertificationInput, VendorType } from "@/api/onboarding/onboarding.types";
import { DOCUMENT_SETTINGS, fixedName, isDocumentType, isRequirement, nameFieldFor, requiredDocType, requirementsFor } from "./certificate.config";
import type { CertificationChanges } from "@/api/onboarding/onboarding.services";
import { sameJson } from "@/lib/same-json";

/** Validation for the Upload Certificate step. The rules themselves live in certificate.config.ts. */
const documentSchema = z
  .object({
    /** Local row id (useFieldArray key), not sent. */
    id: z.string(),
    /** The saved document's id, or "" for a document not saved yet. */
    serverId: z.string(),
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
  serverId: "",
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
    (requirement) => values.documents.find((doc) => doc.requirement === requirement) ?? { ...newDocument(), requirement, docType: requiredDocType(requirement), name: fixedName(requirement) },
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

/** "…/01a2-….pdf" → "01a2-….pdf": a readable name for a saved file (the API keeps only its URL). */
const fileNameFromUrl = (url: string) => decodeURIComponent(url.split("/").pop() ?? "") || "Document";

/** A saved document → a card (an extra one; withSavedRequirements assigns required blocks). */
function documentFromSaved(saved: Certification): DocumentValues {
  return {
    id: saved.id,
    serverId: saved.id,
    requirement: "",
    docType: saved.documentType ?? "OTHER",
    name: saved.title,
    issuingAuthority: saved.issuingOrganization,
    issueYear: saved.issuedAt ? String(new Date(saved.issuedAt).getUTCFullYear()) : "",
    expiryDate: saved.expiresAt ? saved.expiresAt.slice(0, 10) : "",
    // Size isn't stored; 0 means unknown (the uploader hides it).
    file: { url: saved.certificateUrl, name: fileNameFromUrl(saved.certificateUrl), size: 0 },
  };
}

/**
 * Saved documents → the step's cards for a role. Each required block takes the
 * first saved document of its type with one of its listed names; the rest are
 * extra documents. Missing required blocks are added blank.
 */
export function certificatesFromSaved(saved: Certification[], role: VendorType | undefined): CertificateValues {
  const documents = saved.map(documentFromSaved);
  for (const requirement of requirementsFor(role)) {
    const names = nameFieldFor(requirement, requiredDocType(requirement), role).options;
    const match = documents.find((doc) => !doc.requirement && doc.docType === requiredDocType(requirement) && names.some((option) => option.value === doc.name));
    if (match) match.requirement = requirement;
  }
  return withRequiredDocuments({ documents }, role);
}

/** What a saved document would send, to tell whether its card changed. */
export const savedCertificationInput = (saved: Certification) => toCertificationInput(documentFromSaved(saved));

/**
 * Compare the cards with the saved documents: new cards are created, changed
 * ones updated (by id), and saved documents with no card removed. A new card
 * that matches an unclaimed saved document (left by a save that failed halfway)
 * is treated as that document, so it isn't posted twice.
 */
export function diffCertifications(saved: Certification[], values: CertificateValues): CertificationChanges {
  const claimed = new Set(values.documents.map((doc) => doc.serverId).filter(Boolean));
  const changes: CertificationChanges = { create: [], update: [], remove: [] };
  for (const doc of values.documents) {
    const input = toCertificationInput(doc);
    const label = doc.name || "document";
    if (doc.serverId) {
      const original = saved.find((item) => item.id === doc.serverId);
      if (!original || !sameJson(savedCertificationInput(original), input)) changes.update.push({ label, id: doc.serverId, input });
      continue;
    }
    const twin = saved.find((item) => !claimed.has(item.id) && sameJson(savedCertificationInput(item), input));
    if (twin) claimed.add(twin.id);
    else changes.create.push({ label, input });
  }
  for (const item of saved) {
    if (!claimed.has(item.id)) changes.remove.push({ label: item.title, id: item.id });
  }
  return changes;
}

export const hasChanges = (changes: CertificationChanges) => changes.create.length + changes.update.length + changes.remove.length > 0;
