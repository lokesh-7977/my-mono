<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## Rendering: SSR is not required here

Unlike `apps/web`, the admin panel is not public: it sits behind login, search engines never see it, and nobody shares its links. The SSR-first rule in `apps/web/AGENTS.md` exists for SEO and first-load performance, so it **does not apply to this app**.

- Mix Server and Client Components as is convenient. A page, a whole feature or a form can be `"use client"`.
- Fetching on the client (in an effect or a hook) is fine, including through a `<module>.services.ts` hook.
- Still prefer a Server Component when it is just as easy, for example a read-only list with no interaction.

This exception is for `apps/admin` only. Keep `apps/web` SSR-first.

## Structure (same conventions as `apps/web`)

```
app/                    routes only: page.tsx / layout.tsx, kept thin
components/
  shared/               reusable across features (form inputs, navbar, uploads)
  icons/                icon components
  <feature>/            one folder per feature, e.g. onboarding/, trek/trek-create/, trek/trek-edit/
hooks/                  reusable hooks (use-*.ts)
lib/                    framework-aware helpers and React context
api/                    networking, when added (see below)
```

- **Two layouts, one top bar.** `app/(dashboard)/` pages get the sidebar and the full top bar from that group's layout. `app/(editor)/` holds long vendor flows (create package, schedule editor) and `app/(onboarding)/` holds onboarding, both with no sidebar; each flow renders `FocusTopbar` itself, because some of its screens take over the whole viewport. Both bars are built on `components/shared/app-topbar.tsx`, so the logo, bell, user block and the 68px height live in one place. Each group layout also gates access by role (`requireVendor`, `requireOnboarding` in `lib/auth/server-session.ts`). Route groups don't change URLs.
- **Routes stay thin.** A `page.tsx` renders a feature component from `components/<feature>/` rather than holding the UI itself.
- **No `_components/` folders under `app/`.** Feature components go in `components/<feature>/`.
- **A page exports only what Next allows** (default component, `metadata`, `generateMetadata`, route config). Constants and types shared by a feature's components go in a colocated `.ts` file, for example `components/onboarding/onboarding-steps.ts` and `components/trek/trek-create/trek-create-steps.ts`.
- **File names are kebab-case** (`trek-basics-form.tsx`); exported components are PascalCase.
- **Check `components/shared/` first**, and extend a shared component instead of forking it.

## Forms: react-hook-form + zod

- One zod schema per form or wizard step, next to the feature: `components/<feature>/<step>.schema.ts`, exporting the schema, its type (`z.infer`) and default values. Messages are written for the user ("Enter a 10-digit Indian mobile number").
- One `useForm` per step with `zodResolver(schema)` and `mode: "onTouched"`. The step renders `<form id={formId} onSubmit={handleSubmit(onSubmit)} noValidate>`; buttons outside it (wizard footer, Next) submit it with `type="submit" form={formId}`. `onSubmit` receives valid values only.
- Connect shared inputs with `FormField` (`components/shared/form-field.tsx`): `<FormField control={control} name="firstName">{(field) => <FormInput label="First Name" {...field} />}</FormField>`. Shared inputs take `value`, `onChange` and `error` (a message string), so any of them works.
- Phone numbers: `PhoneInput` (`components/shared/phone-input.tsx`) emits E.164; validate with `isValidPhoneNumber` from `libphonenumber-js/min`.
- Form schemas describe what the user types. Do not import the API's zod schemas (`@hono/zod-openapi`); convert to the API payload when saving.
- File uploads: `useUpload(purpose)` (`api/upload/upload.services.ts`) validates the file against the purpose's rules, then runs presign → PUT to storage → confirm and returns `{ mediaId, url }`. The form stores the confirmed `url` (the API takes URLs until it accepts media ids; see `apps/docs/checklists/admin/admin-access-checklist.md` §8). For a profile photo use `AvatarUpload` (`components/shared/avatar-upload.tsx`).
- API calls that need login: get the token with `useAuth().getAccessToken()`, which renews it when it is about to expire.
- Onboarding documents (Upload Certificate step): every rule (required documents per role, name lists, fixed issuers) lives in `components/onboarding/certificate.config.ts`; the step and schema only read it. When you change a rule, update the tree in `apps/docs/context/onboarding/document-rules.md`.
- Trek access (Add new package, Select a Trek): which difficulties a vendor may offer is derived from the certificates their role requires; the rule lives in `components/trek/trek-create/trek-access.config.ts`. When you change it, update `apps/docs/context/package/trek-access-rules.md`.
- Departures (calendar, seats, cancelling): the product rules and their reasons are in `apps/docs/context/package/departure-scheduling.md`. Read it before changing `components/trek/trek-edit/`, and update it when a rule changes.
- Reference: the onboarding Identity step: `steps/identity-step.tsx` loads and saves (sends only what changed, then calls `onNext`), `identity-form.tsx` is the form, `identity.schema.ts` the schema. The wizard only moves between steps.

## API layer

When the admin starts calling the API, mirror `apps/web/api/` exactly:

```
api/
  service/              axios instance, apiRequest<T>() wrapper, ApiError, ApiEnvelope<T>
  <module>/
    <module>.endpoints.ts
    <module>.types.ts
    <module>.api.ts
    <module>.services.ts  only if a consumer needs a hook
```

No `fetch`/`axios` calls inline in components or pages. See `apps/web/AGENTS.md` for the full rationale.
