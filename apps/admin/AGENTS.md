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

- **Two layouts, one top bar.** `app/(dashboard)/` pages get the sidebar and the full top bar from that group's layout. `app/(editor)/` holds long flows (create package, schedule editor, onboarding) with no sidebar; each flow renders `FocusTopbar` itself, because some of its screens take over the whole viewport. Both bars are built on `components/shared/app-topbar.tsx`, so the logo, bell, user block and the 68px height live in one place. Route groups don't change URLs.
- **Routes stay thin.** A `page.tsx` renders a feature component from `components/<feature>/` rather than holding the UI itself.
- **No `_components/` folders under `app/`.** Feature components go in `components/<feature>/`.
- **A page exports only what Next allows** (default component, `metadata`, `generateMetadata`, route config). Constants and types shared by a feature's components go in a colocated `.ts` file, for example `components/onboarding/onboarding-steps.ts` and `components/trek/trek-create/trek-create-steps.ts`.
- **File names are kebab-case** (`trek-basics-form.tsx`); exported components are PascalCase.
- **Check `components/shared/` first**, and extend a shared component instead of forking it.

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
