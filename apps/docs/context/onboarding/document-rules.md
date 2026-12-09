# Onboarding documents: rules

**What this is:** every rule for the vendor onboarding **Upload Certificate** step (`apps/admin`): which documents each role must upload, and how each field behaves.

**Source of truth in code:** [`apps/admin/components/onboarding/certificate.config.ts`](../../../admin/components/onboarding/certificate.config.ts). Change a rule there, then update this tree.

**Why it matters for backend:** the config is shaped like an API response. If the client wants staff to manage these options, the backend can serve the same shape (see [Moving the rules to the API](#moving-the-rules-to-the-api)).

---

## Rule tree

```
Upload Certificate step
│
├── ALL ROLES
│   │
│   ├── [Required] Identity Proof ─────────────── can't be removed
│   │   ├── Document Type ...... Identity Proof (locked)
│   │   ├── Document Name ...... dropdown (strict)
│   │   │   ├── Aadhaar Card
│   │   │   └── PAN Card
│   │   └── Issuing Authority .. read-only, set by the name
│   │       ├── Aadhaar Card ──► Unique Identification Authority of India (UIDAI)
│   │       └── PAN Card ──────► Income Tax Department
│   │
│   └── [Optional] Additional Documents ───────── "Add Document", any number
│       ├── Document Type ...... dropdown, every type except Identity Proof
│       │   ├── Professional Certification
│       │   ├── Safety & Training
│       │   ├── Professional License
│       │   ├── Insurance
│       │   └── Other
│       ├── Document Name ...... text (unless a role rule below says otherwise)
│       └── Issuing Authority .. text
│
└── TREK LEADER, MOUNTAINEER
    │
    ├── [Required] Mountaineering Certification ─ can't be removed
    │   ├── Document Type ...... Professional Certification (locked)
    │   ├── Document Name ...... dropdown (strict)
    │   │   ├── BMC/AMC
    │   │   ├── IMF
    │   │   └── Mountaineering Institute
    │   └── Issuing Authority .. text, except:
    │       └── IMF ───────────► Indian Mountaineering Foundation (read-only)
    │
    ├── [Optional] Additional Document, type = Professional Certification
    │   ├── Document Name ...... hybrid (dropdown + "Other" → text)
    │   │   ├── BMC/AMC
    │   │   ├── IMF
    │   │   ├── Mountaineering Institute
    │   │   └── Other ─────────► vendor types the name
    │   └── Issuing Authority .. text, except:
    │       └── IMF ───────────► Indian Mountaineering Foundation (read-only)
    │
    └── [Optional] Additional Document, type = Safety & Training
        ├── Document Name ...... hybrid (dropdown + "Other" → text)
        │   ├── Wilderness First Aid
        │   └── Other ─────────► vendor types the name
        └── Issuing Authority .. text
```

Roles without a branch (Local Trail Guide, Experience Organiser, Activity Host) get only the **All roles** rules.

## Rules for every card

```
Every document card
├── Document Name ...... max 100 characters
├── Issuing Authority .. required, max 100 characters
├── Year of Issue ...... required, dropdown, current year back 50 years
├── Expiry Date ........ optional, date picker, no past dates, not before the year of issue
├── Upload Document .... required, one file: PDF, JPEG, PNG or WebP, max 10 MB (upload purpose CERTIFICATE)
└── Listed names ....... a name used on one card is hidden from the other cards' lists
```

## Field behaviours

| Behaviour | What the vendor sees | Used for |
|---|---|---|
| **Dropdown (strict)** | Fixed list; nothing else accepted | Required blocks |
| **Hybrid** | List plus "Other"; "Other" turns the field into a text box (a chevron goes back to the list) | Extra documents of a type that has suggestions for the role |
| **Text** | Free text | Everything else |
| **Issuer from name** | Issuing Authority is filled in and read-only | Names with a fixed issuer (Aadhaar, PAN, IMF) |

## How to add a rule

| Change | Edit in `certificate.config.ts` |
|---|---|
| New required document for some roles | Add an entry to `REQUIRED_DOCUMENTS` (`title`, `docType`, `roles`, `names`) |
| New option in a required dropdown | Add to its `names.options` (with `authority` if the issuer is fixed) |
| Suggestions for another document type or role | Add a `suggestions` entry on that type in `DOCUMENT_TYPES` |
| New document type | Add to `DOCUMENT_TYPES` (`addable: true` to offer it under "Add Document") |
| Limits (lengths, years, file purpose) | `DOCUMENT_SETTINGS` |

Then update the tree above.

## Moving the rules to the API

If staff should manage these options, a single public endpoint could return the same shape as the config, for example `GET /api/onboarding/document-rules`:

```jsonc
{
  "documentTypes": {
    "IDENTITY_PROOF": { "label": "Identity Proof", "addable": false },
    "PROFESSIONAL_CERTIFICATION": {
      "label": "Professional Certification",
      "addable": true,
      "textPlaceholder": "e.g. Basic Mountaineering Course",
      "suggestions": [
        {
          "roles": ["TREK_LEADER", "MOUNTAINEER"],
          "placeholder": "Select certification",
          "otherPlaceholder": "Type the certification name",
          "options": [
            { "value": "BMC/AMC", "label": "BMC/AMC" },
            { "value": "IMF", "label": "IMF", "authority": "Indian Mountaineering Foundation" },
            { "value": "Mountaineering Institute", "label": "Mountaineering Institute" }
          ]
        }
      ]
    },
    "SAFETY_TRAINING": {
      "label": "Safety & Training",
      "addable": true,
      "textPlaceholder": "e.g. Avalanche Safety Course",
      "suggestions": [
        {
          "roles": ["TREK_LEADER", "MOUNTAINEER"],
          "placeholder": "Select training",
          "otherPlaceholder": "Type the training name",
          "options": [{ "value": "Wilderness First Aid", "label": "Wilderness First Aid" }]
        }
      ]
    }
    // … PROFESSIONAL_LICENSE, INSURANCE, OTHER
  },
  "requiredDocuments": {
    "IDENTITY": {
      "title": "Identity Proof",
      "docType": "IDENTITY_PROOF",
      "roles": "ALL",
      "names": {
        "placeholder": "Select ID document",
        "options": [
          { "value": "Aadhaar Card", "label": "Aadhaar Card", "authority": "Unique Identification Authority of India (UIDAI)" },
          { "value": "PAN Card", "label": "PAN Card", "authority": "Income Tax Department" }
        ]
      },
      "issuerFromName": { "placeholder": "Set by the ID document" }
    },
    "MOUNTAINEERING": {
      "title": "Mountaineering Certification",
      "docType": "PROFESSIONAL_CERTIFICATION",
      "roles": ["TREK_LEADER", "MOUNTAINEER"],
      "names": { "placeholder": "Select certification", "options": [ /* BMC/AMC, IMF, Mountaineering Institute */ ] }
    }
  },
  "settings": { "hideUsedNames": true, "nameMaxLength": 100, "issuerMaxLength": 100, "issueYears": 50, "uploadPurpose": "CERTIFICATE" }
}
```

What the backend would also need:

- **Validate on save** against the same rules: required blocks present for the vendor's role, strict names only from their list, fixed issuers matching the name. The form checks this, but the API must not trust it.
- **Store the document type** on each certification (`UserCertification` has no type today).
- **Admin screens** to edit types, options, roles and issuers. Deactivate rather than delete, so saved documents keep a valid value.
- **Cache** the response; it changes rarely. The admin falls back to its built-in config if the request fails.

## Open questions

- Should "Other" also be offered on required blocks (for example a mountaineering course not in the list)? Today they are strict.
- Should a typed name that matches a listed one (for example typing "IMF" after "Other") count as a duplicate? Today only names picked from the list are hidden from other cards.
