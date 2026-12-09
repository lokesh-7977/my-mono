# Language options — backend checklist

**Status:** Open.

**Audience:** Backend team.

**Scope:** an admin-controlled list of languages for the "Languages spoken" field in vendor onboarding (`apps/admin`, Identity step), and validating what the profile stores against it.

**Related:** the tag module (`apps/api/src/routes/tag.route.ts`) is the pattern to follow: a public list of active items, admin create and update, `isActive` and `sortOrder`.

---

## 1. Current situation

- `PATCH /api/onboarding/profile` accepts `languages: string[]` (min 1, optional), stored as `User.languages String[]` (`apps/api/src/validators/onboarding.validator.ts`). Any strings are accepted; the example is `["Hindi", "English"]`.
- There is no endpoint listing languages. The admin form uses a hard-coded list of 10 (`components/onboarding/identity-step.tsx`), mostly foreign languages, and sends ISO codes (`"en"`, `"hi"`), while the API example uses names. Stored values will drift ("Hindi", "hindi", "hi").
- Product wants the options controlled by staff, not by a code change.

## 2. Data

- [ ] Add a `Language` model:

```prisma
model Language {
  id         String  @id @map("_id")
  code       String  @unique // ISO 639-1 where one exists ("hi", "en"); ISO 639-3 otherwise ("bho")
  name       String          // English name shown in the picker ("Hindi")
  nativeName String?         // optional ("हिन्दी")
  isActive   Boolean @default(true)
  sortOrder  Int     @default(0)

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}
```

- [ ] Seed: English, Hindi and the other scheduled Indian languages (Assamese, Bengali, Gujarati, Kannada, Kashmiri, Konkani, Malayalam, Manipuri, Marathi, Nepali, Odia, Punjabi, Sanskrit, Sindhi, Tamil, Telugu, Urdu, Bodo, Dogri, Maithili, Santali), plus languages common in Himalayan trekking (Garhwali, Kumaoni, Pahari, Ladakhi, Tibetan) and frequent visitor languages (French, German, Spanish, Hebrew, Japanese). Product can trim the seed.

## 3. Endpoints

- [ ] `GET /api/language` (public): active languages, sorted by `sortOrder` then `name`, shape `{ id, code, name, nativeName }`. Not paginated (the list stays under ~100). Cacheable.
- [ ] `POST /api/language` (ADMIN): create.
- [ ] `PATCH /api/language/{id}` (ADMIN): rename, reorder, activate or deactivate.
- [ ] No hard delete: deactivate instead, so profiles that already list a language keep a valid value.
- [ ] Optional `GET /api/language?includeInactive=true` for the staff screen.

## 4. Validate the profile against the list

- [ ] `PATCH /api/onboarding/profile`: `languages` holds language **codes**; reject (400) any code that is not an active language.
- [ ] Return languages on the profile with names (`[{ code, name }]`), so screens don't need a second lookup.
- [ ] Migrate existing `User.languages` values (free text such as "Hindi") to codes; report values that do not match any language.

## 5. Frontend plan

- The admin Identity step will load options from `GET /api/language` (TanStack Query, cached for the session) and send codes. Until the endpoint ships it keeps the hard-coded list and sends codes.
- A staff screen to manage the list can come later in the admin portal (ADMIN role).

**Done when** staff can add "Garhwali" through the API, it appears in the onboarding picker without a deploy, and a profile saved with an unknown code is rejected.
