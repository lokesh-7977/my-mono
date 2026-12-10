/**
 * Onboarding documents: every rule in one place.
 *
 * The Upload Certificate step (steps/certificate-step.tsx, certificate-form.tsx) and its schema
 * (certificate.schema.ts) only read this file. To change what a vendor must
 * upload or what a field offers, edit the data below, then update the tree in
 * apps/docs/context/onboarding/document-rules.md.
 *
 * The data is shaped like an API response on purpose: if staff should manage
 * these options later, the backend can serve the same shape and this file
 * becomes the fallback.
 */
import type { VendorType } from "@/api/onboarding/onboarding.types";

// ---------------------------------------------------------------------------
// Shapes
// ---------------------------------------------------------------------------

/** "ALL", or the roles a rule applies to. */
export type RoleScope = "ALL" | readonly VendorType[];

export interface NameOption {
  value: string;
  label: string;
  /** Fixed issuer for this name: filled in and read-only when it is picked. Without it the vendor types the issuer. */
  authority?: string;
}

/** Suggested names for one document type, offered to some roles on extra documents (hybrid field). */
export interface NameSuggestions {
  roles: RoleScope;
  placeholder: string;
  /** Placeholder of the text box after "Other". */
  otherPlaceholder: string;
  options: readonly NameOption[];
}

export interface DocumentTypeRule {
  label: string;
  /** Whether the vendor can pick this type on an extra document ("Add Document"). */
  addable: boolean;
  /** Hybrid name field (list + "Other") for these roles; plain text for everyone else. */
  suggestions?: readonly NameSuggestions[];
  /** Placeholder of the plain text name field. */
  textPlaceholder?: string;
}

export interface RequiredDocumentRule {
  /** Card heading, so it stands apart from extra documents of the same type. */
  title: string;
  docType: DocumentTypeKey;
  roles: RoleScope;
  /** The name is a strict dropdown of these (no "Other"). A single option is filled in and locked. */
  names: { placeholder: string; options: readonly NameOption[] };
  /** The issuer always comes from the picked name: read-only, with this placeholder until one is picked. */
  issuerFromName?: { placeholder: string };
}

// ---------------------------------------------------------------------------
// Shared option lists
// ---------------------------------------------------------------------------

const IDENTITY_DOCUMENTS = [
  { value: "Aadhaar Card", label: "Aadhaar Card", authority: "Unique Identification Authority of India (UIDAI)" },
  { value: "PAN Card", label: "PAN Card", authority: "Income Tax Department" },
] as const satisfies readonly NameOption[];

const BMC = { value: "BMC", label: "BMC" } as const satisfies NameOption;
const AMC = { value: "AMC", label: "AMC" } as const satisfies NameOption;
const SEARCH_AND_RESCUE = { value: "Search and Rescue", label: "Search and Rescue" } as const satisfies NameOption;
const WILDERNESS_FIRST_AID = { value: "Wilderness First Aid", label: "Wilderness First Aid" } as const satisfies NameOption;

const TREK_LEADER = ["TREK_LEADER"] as const satisfies readonly VendorType[];
const MOUNTAINEER = ["MOUNTAINEER"] as const satisfies readonly VendorType[];

// ---------------------------------------------------------------------------
// Rules
// ---------------------------------------------------------------------------

export const DOCUMENT_TYPES = {
  // Only through its required block, never as an extra document.
  IDENTITY_PROOF: { label: "Identity Proof", addable: false },
  PROFESSIONAL_CERTIFICATION: {
    label: "Professional Certification",
    addable: true,
    textPlaceholder: "e.g. Basic Mountaineering Course",
    // Trek Leaders: AMC or "Other" (BMC is their required block). Mountaineers have both as required blocks, so they type.
    suggestions: [
      {
        roles: TREK_LEADER,
        placeholder: "Select certification",
        otherPlaceholder: "Type the certification name",
        options: [AMC],
      },
    ],
  },
  SAFETY_TRAINING: {
    label: "Safety & Training",
    addable: true,
    textPlaceholder: "e.g. Avalanche Safety Course",
    // Optional for Trek Leaders; Mountaineers have both as required blocks, so they type.
    suggestions: [
      {
        roles: TREK_LEADER,
        placeholder: "Select training",
        otherPlaceholder: "Type the training name",
        options: [SEARCH_AND_RESCUE, WILDERNESS_FIRST_AID],
      },
    ],
  },
  PROFESSIONAL_LICENSE: { label: "Professional License", addable: true, textPlaceholder: "e.g. Tour Operator License" },
  INSURANCE: { label: "Insurance", addable: true, textPlaceholder: "e.g. Group Accident Policy" },
  OTHER: { label: "Other", addable: true, textPlaceholder: "Name of the document" },
} as const satisfies Record<string, DocumentTypeRule>;

export type DocumentTypeKey = keyof typeof DOCUMENT_TYPES;

/** Required blocks, shown in this order before extra documents. They can't be removed and their type is locked. */
export const REQUIRED_DOCUMENTS = {
  IDENTITY: {
    title: "Identity Proof",
    docType: "IDENTITY_PROOF",
    roles: "ALL",
    names: { placeholder: "Select ID document", options: IDENTITY_DOCUMENTS },
    issuerFromName: { placeholder: "Set by the ID document" },
  },
  BMC: {
    title: "Basic Mountaineering Course (BMC)",
    docType: "PROFESSIONAL_CERTIFICATION",
    roles: [...TREK_LEADER, ...MOUNTAINEER],
    names: { placeholder: "BMC", options: [BMC] },
  },
  AMC: {
    title: "Advanced Mountaineering Course (AMC)",
    docType: "PROFESSIONAL_CERTIFICATION",
    roles: MOUNTAINEER,
    names: { placeholder: "AMC", options: [AMC] },
  },
  SEARCH_AND_RESCUE: {
    title: "Search and Rescue",
    docType: "SAFETY_TRAINING",
    roles: MOUNTAINEER,
    names: { placeholder: "Search and Rescue", options: [SEARCH_AND_RESCUE] },
  },
  WILDERNESS_FIRST_AID: {
    title: "Wilderness First Aid",
    docType: "SAFETY_TRAINING",
    roles: MOUNTAINEER,
    names: { placeholder: "Wilderness First Aid", options: [WILDERNESS_FIRST_AID] },
  },
} as const satisfies Record<string, RequiredDocumentRule>;

export type Requirement = keyof typeof REQUIRED_DOCUMENTS;

/** Behaviour shared by every card. */
export const DOCUMENT_SETTINGS = {
  /** A listed name used on one card is hidden from the other cards' lists. */
  hideUsedNames: true,
  nameMaxLength: 100,
  issuerMaxLength: 100,
  issuerPlaceholder: "e.g. Nehru Institute of Mountaineering",
  /** Year of Issue offers this many years back from the current one. */
  issueYears: 50,
  /** Upload purpose (allowed file types and size, storage folder). */
  uploadPurpose: "CERTIFICATE",
} as const;

// ---------------------------------------------------------------------------
// Readers (the step and schema use these, never the data directly)
// ---------------------------------------------------------------------------

const appliesTo = (scope: RoleScope, role: VendorType | undefined) => scope === "ALL" || (role !== undefined && scope.includes(role));
const typeRule = (docType: string): DocumentTypeRule | undefined => (docType in DOCUMENT_TYPES ? DOCUMENT_TYPES[docType as DocumentTypeKey] : undefined);
const requiredRule = (requirement: Requirement): RequiredDocumentRule => REQUIRED_DOCUMENTS[requirement];

export const isDocumentType = (value: string): value is DocumentTypeKey => value in DOCUMENT_TYPES;
export const isRequirement = (value: string): value is Requirement => value in REQUIRED_DOCUMENTS;

const toOption = ([value, rule]: [string, DocumentTypeRule]) => ({ value, label: rule.label });
/** Every type (for the locked select on required blocks). */
export const allTypeOptions = () => Object.entries(DOCUMENT_TYPES).map(toOption);
/** Types a vendor can add as extra documents. */
export const addableTypeOptions = () => Object.entries(DOCUMENT_TYPES).filter(([, rule]) => rule.addable).map(toOption);

/** The required blocks for a role, in display order. */
export const requirementsFor = (role: VendorType | undefined): Requirement[] =>
  (Object.keys(REQUIRED_DOCUMENTS) as Requirement[]).filter((key) => appliesTo(requiredRule(key).roles, role));

export const requiredTitle = (requirement: Requirement) => requiredRule(requirement).title;
export const requiredDocType = (requirement: Requirement) => requiredRule(requirement).docType;
/** The name a required block is fixed to, when its list has a single option ("" otherwise). */
export const fixedName = (requirement: Requirement) => {
  const { options } = requiredRule(requirement).names;
  return options.length === 1 ? options[0]!.value : "";
};

/** How a card's Document Name field behaves. */
export type NameField =
  | { kind: "select"; placeholder: string; options: readonly NameOption[] }
  | { kind: "hybrid"; placeholder: string; otherPlaceholder: string; options: readonly NameOption[] }
  | { kind: "text"; placeholder: string; options: readonly NameOption[] };

/**
 * Required block → strict dropdown. Extra document whose type has suggestions
 * for this role → hybrid (list + "Other"). Anything else → plain text.
 */
export function nameFieldFor(requirement: Requirement | null, docType: string, role: VendorType | undefined): NameField {
  if (requirement) return { kind: "select", ...requiredRule(requirement).names };
  const suggestion = typeRule(docType)?.suggestions?.find((entry) => appliesTo(entry.roles, role));
  if (suggestion) return { kind: "hybrid", placeholder: suggestion.placeholder, otherPlaceholder: suggestion.otherPlaceholder, options: suggestion.options };
  return { kind: "text", placeholder: typeRule(docType)?.textPlaceholder ?? "Name of the document", options: [] };
}

/** The fixed issuer for a name in a list of options, if it has one. */
export const authorityIn = (options: readonly NameOption[], name: string) => options.find((option) => option.value === name)?.authority;

/** How a card's Issuing Authority field behaves for the current name. */
export function issuerFieldFor(requirement: Requirement | null, options: readonly NameOption[], name: string) {
  const fromName = requirement ? requiredRule(requirement).issuerFromName : undefined;
  return {
    readOnly: fromName !== undefined || authorityIn(options, name) !== undefined,
    placeholder: fromName?.placeholder ?? DOCUMENT_SETTINGS.issuerPlaceholder,
  };
}

/** Year of Issue options, newest first. */
export const issueYearOptions = (now = new Date()) =>
  Array.from({ length: DOCUMENT_SETTINGS.issueYears }, (_, i) => {
    const year = String(now.getFullYear() - i);
    return { value: year, label: year };
  });
