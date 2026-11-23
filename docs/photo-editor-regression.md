# Photo editor regression — 2026-11-23

## Confirmed cause and save path

Local Chromium submitted an existing Draft normal photo with City and null Trip/Location. Before the fix, the editor showed Draft after success, while a direct authenticated SQL-backed read showed Published and the edited caption; a full browser reload showed Published. Thus the reproduced regression was a stale uncontrolled select caused by React's post-Action form reset, rather than a rejected City-only publication or stale server-side database query.

The trace inspected PhotoForm/local state → useActionState → independently guarded savePhoto Server Action → photoEditSchema and database-derived City/Hotel validation → authenticated UPDATE/SELECT under RLS → path revalidation → uncached editor read. No obsolete Trip/Location requirement exists in this save path. Legacy assignments and their public withdrawal rules remain intentionally preserved when geography/context are unchanged.

## Fix

- Controlled editor fields retain submitted values after validation/database failures.
- The save routine returns only the actual editable fields selected from the successful database UPDATE, plus a unique UI revision. No source/hash/GPS/private metadata is serialized in that snapshot.
- Successful revisions remount the fields from canonical database values. Error responses retain the previous revision, so they cannot reset pending City/metadata edits or show false success.
- Missing returned rows, rejected writes and uncertain/lost responses display errors. An uncertain response tells the administrator to reload before retrying; a lost response does not prove the write failed.
- Successful Server Actions revalidate the exact `/admin/photos/[id]` page and `/admin/photos` list. Public reads/images already use current anonymous RLS and no-store.

No schema, migration, environment, storage, derivative, importer, duplicate or RLS changes.

## Verification

Six new automated tests exercise actual supabase-js requests and migrated PostgreSQL as the administrator or unrelated user: City-only publish/withdraw, missing-City error/Draft save, City/Nice/Record/metadata edits with canonical reload equality, visible SQL/invalid/uncertain-result errors, Hotel parent validation and legacy parent/private-data safety. Public City gallery/UUID/media reads observe publication changes immediately; source delivery stays blocked.

The full suite has 110 tests. The optional local browser smoke reproduces the original UI failure and verifies the fixed controls before and after reload, including recovery after errors. It uses a disposable SQL/Auth HTTP fixture, a synthetic SQL rejection and no R2 writes. It is not a hosted Auth or production bucket test.

To repeat the browser regression, run in separate terminals:

```bash
LOCAL_FIXTURE_ADMIN_TOKEN=fixture-edit-token LOCAL_FIXTURE_PHOTO_EDIT=1 node --import tsx scripts/preview-fixture.ts
```

```bash
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54329 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_fixture_only R2_ACCOUNT_ID='' R2_BUCKET_NAME='' R2_ACCESS_KEY_ID='' R2_SECRET_ACCESS_KEY='' pnpm dev --webpack --hostname 127.0.0.1 --port 3031
```

```bash
PLAYWRIGHT_MODULE_PATH=/absolute/path/to/installed/playwright node scripts/smoke-photo-editor.mjs
```

The smoke uses local ports 3031/54329 only and a synthetic fixture cookie. Do not configure these fixture values in Vercel. Stop both local servers afterward. Native previews are not expected to render because R2 is deliberately disabled.

## Rollout

1. No new SQL is required. This fix assumes the existing City workflow migrations are already applied to the correct Supabase project.
2. Review/commit the listed code and tests, push to the normal production branch and wait for the matching Vercel deployment. No environment or Cloudflare changes.
3. Reload an existing City-assigned Draft photo. Set Published, change caption, and Save. Confirm success and Published immediately; reload to verify both persisted.
4. Set Draft and Save; verify the public City gallery/detail and a fresh derivative request no longer expose it.
5. Change City and Nice/Record, save and reload. Try publishing without City: clear error, no success. Restore a valid City and save again.
6. Verify a Hotel photo still edits with Hotel only. Exact GPS/private sources remain private. A Featured photo must still be Published Nice; clear Featured before demotion to Draft/Record.

No remote migration, deployment or content mutation was performed during this fix.

## Files

- `src/components/admin/photo-form.tsx`: controlled edit fields and successful-save revision.
- `src/app/admin/(protected)/photos/actions.ts`: authenticated save delegation and exact-page revalidation.
- `src/lib/photos/edit.ts`: validated, RLS-protected write and safe persisted confirmation.
- `tests/photo-editing.test.ts`, `tests/photo-editor-client.ts`: six SQL-backed save regressions.
- `scripts/preview-fixture.ts`, `scripts/smoke-photo-editor.mjs`: optional isolated browser regression.
- `docs/decisions.md`, `docs/implementation-status.md`, this report.

Verification: 110/110 tests, lint, typecheck, database type-drift and production build pass. Browser regression passes; missing-config production smoke passes. Existing untracked output/tmp directories were left alone.
