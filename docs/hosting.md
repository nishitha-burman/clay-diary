# Host your own Clay Diary pilot

The public [Tour](https://clay-diary.vercel.app/tour) and [Explore](https://clay-diary.vercel.app/explore) work without a sign-in. To run the diary on one computer without cloud storage, use the [local setup guide](local-setup.md). The steps below are for a separate deployment with private, synced diaries.

## 1. Set up Supabase

Create a **new** Supabase project. Review the [Clay Diary migration](../supabase/migrations/20261230092955_private_clay_diary.sql) and run it once in the SQL editor.

Enable the Data API for `public` and keep `clay_private` outside the exposed schemas. The migration uses row-level security for entries and photos. Its three public functions run with the signed-in user’s permissions and check the owner’s ID.

## 2. Deploy on Vercel

[Import your Git repository](https://vercel.com/new) as **Other**. For a personal pilot, use Hobby and check the plan limits. Use the repository root, Node.js 22 or 24, `npm run build` and the `dist` output directory. Keep [vercel.json](../vercel.json) for clean URLs and security headers.

Set both variables for **Production** before deploying.

| Variable | Value |
| --- | --- |
| `SUPABASE_URL` | Project URL without a trailing slash |
| `SUPABASE_PUBLISHABLE_KEY` | A [publishable key](https://supabase.com/docs/guides/getting-started/api-keys) beginning with `sb_publishable_` |

**Both values are visible in the browser.** Never put a secret key, service credential, database password or personal information in the client configuration. Deploy and note your stable HTTPS domain.

## 3. Configure email sign-in

In Supabase, open **Authentication → URL Configuration**. Set **Site URL** to the production origin. Add the exact root URL with its trailing slash to the [redirect allowlist](https://supabase.com/docs/guides/auth/redirect-urls). Avoid wildcard preview redirects.

Enable email sign-in and allow new users for the first sign-up. Leave anonymous sign-in off. The [built-in mail service](https://supabase.com/docs/guides/auth/auth-smtp) limits delivery to project team addresses and has a low hourly limit.

The default [passwordless email](https://supabase.com/docs/guides/auth/auth-email-passwordless) contains a link. To include a code too, add `{{ .Token }}` to both the **Magic Link** and **Confirm signup** email templates. Keep the `{{ .ConfirmationURL }}` link. If [template editing is restricted on your Free project](https://supabase.com/changelog/46599-changes-to-email-template-customisation-on-free-tier), keep the default link.

## 4. Check the deployment

1. In a signed-out browser, visit `/`, `/tour` and `/explore`. Both demos should open without an account.
2. Request an email at your own permitted address. Open the latest link in the browser and device where you requested it, or enter the code if provided.
3. Save a practice piece with a photo. Sign in on a second device and confirm that **Refresh** shows the piece. Check [backup and restore](studio-guide.md#backups-and-offline-use) before moving real entries.
4. For a single-owner pilot, you can close new sign-ups after creating your account.

## Storage and sync limits

The migration allows up to 500 pieces, 1 MiB of JSON metadata and 24 MiB of photos including previews per diary. Each resized JPEG can occupy up to 3 MiB and each preview up to 350 KiB. Keep separate backups and monitor overall project usage against your plan.

Each save checks the current diary revision and updates the entries and photos in one transaction. A stale save fails in full so it cannot silently replace newer work. The hosted build omits the local service worker and loads private photos on demand.

[Testing and performance](testing.md) · [Back to Clay Diary](../README.md)
