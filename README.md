# Clay Diary

A photo journal for potters. Track each piece from the wheel to the final firing, plan your next studio visit and remember which glaze layers made a favorite mug.

**[Open Clay Diary](https://clay-diary.vercel.app/)** · **[Watch the 36-second tour](https://clay-diary.vercel.app/tour)** · **[Explore the sample diary](https://clay-diary.vercel.app/explore)**

Tour and Explore are public. Try editing the six sample pieces, then use **Reset** in Explore to start over. Your practice edits stay in that browser. Private sync is a personal pilot with limited email access.

<p align="center">
  <a href="https://clay-diary.vercel.app/"><img src="docs/welcome.png" width="780" alt="Open Clay Diary, with email sign-in, Watch tour and Explore"></a>
</p>

## Run locally

Use Node.js 20 or newer with npm. No package installation or account is needed.

```sh
git clone https://github.com/nishitha-burman/clay-diary.git
cd clay-diary
npm run demo
```

Start the matching command before opening a **localhost** link. These servers listen only on this computer.

| Open on this computer | Start command | What happens |
| --- | --- | --- |
| [Guided tour](http://localhost:4322/tour) | `npm run demo` | Watch for 36 seconds. Tap, scroll or type to stop. Replay starts fresh. |
| [Explore](http://localhost:4322/explore) | `npm run demo` | Try the controls at your own pace. Reset restores the sample pieces and photos. |
| [Personal diary](http://localhost:4321/) | `npm start` | Keep your own shelf in this browser, with offline access after the first load. |
| [Web preview](http://localhost:4323/) | `npm run build` then `npm run preview` | Preview the hosted interface on a separate port. With no configuration, only [Tour](http://localhost:4323/tour) and [Explore](http://localhost:4323/explore) are active. |

The demo also accepts the original [tour](http://localhost:4322/?tour) and [Explore](http://localhost:4322/?explore) bookmarks. Start the personal diary in another terminal to run both at once. Stop a server with Ctrl+C. A phone cannot reach your computer’s localhost address.

Each sample has its own IndexedDB database. Practice edits in Explore stay in that browser. Replaying the tour leaves Explore alone. The six fictional pieces use AI-generated pottery photos. Sample modes have no backup import, browser alerts or account sync. Use practice photos only.

<p align="center">
  <img src="docs/sample-diary.jpg" width="560" alt="Sample diary showing a trim check for a peach bud vase and photo cards for three pieces at different stages">
</p>

## Use a private shelf on two devices

1. On the hosted home page, request a sign-in email. The same form creates a new account or signs you in. Enter the latest code if included, or open the link in the **same browser and device** that requested it. Use a trusted browser and sign out on shared devices.
2. Sign in with the same address on the other device. The web app reads the shelf when you return or tap **Refresh**. A panel being edited delays refresh until you close it. Photos load on demand.
3. Wait for **Saved** before switching devices. A stale edit is rejected as a whole. Copy unsaved notes, close the panel, refresh and reapply the change. If you lose connectivity, keep the page open. Reconnect and check the shelf before repeating a save. Offline edits are never queued.

The browser stores a sign-in session for return visits. Private entries and photos stay in page memory during use. The hosted app ships without a service worker. **Sign out** clears that browser’s session across tabs and requests revocation of the current session when online. Other devices remain signed in.

### Move an existing local diary

The local app never uploads anything. Download a backup on [the original browser and port](http://localhost:4321/) via **Settings → Download backup**. On the hosted site, check the email in Settings and back up any existing cloud diary. Choose **Restore from file**, select the private `.clay` file, review the counts and confirm **Replace and restore**. This replaces the entire signed-in diary across devices. Your localhost copy stays independent.

## In the studio

- **Add a piece** with a photo, or choose multiple photos to start one piece per image. Give each a title. Batch settings apply once. A photo can also be added later.
- **Needs Attention** starts at 6 pm local time the evening before a Trim & Carve check. The 1, 2 and 4 day suggestions are rough guides. Use the clock to reschedule if the clay is soft. Check the box after trimming to record today and start drying for bisque.
- **Tap a card** to advance it, use the arrow for catch-up or edit a history entry with the pencil. Dates follow the order of stages. Log bisque and final returns when the piece comes back. Skipped entries can be filled later.
- **Glaze book** collects recipes from your pieces. List layers in application order. Copying creates independent layers. Heart a finished glaze result to find it under Favorites.
- **Move to Broken Beauties** at any stage. Undo immediately or restore from the archive later. Open the archived piece to add a lesson, photo or corrected date.

## Protect your diary

Use **Settings → Download backup** regularly and before moving browsers or devices. Keep the private `.clay` file somewhere safe and outside Git. **Restore from file** checks the index and decodes the photos before asking to replace the entire current diary. Make a separate backup before replacing it. The file contains unencrypted notes and resized photos. Keep original photos separately.

**Local app only.** Data lives in IndexedDB for the exact browser, profile and origin, including the port. Clearing site data, private browsing or storage eviction can erase it. You can request persistent storage in Settings. After a successful first load, a service worker caches the app for offline use where supported. For code updates bump the cache version in `public/sw.js` and reload after the new worker installs.

Browser alerts are opt-in in the local app. They require the page to be open and awake during the reminder evening. For a closed app use **Reschedule → Download calendar alert**, import the file and allow calendar notifications. Calendar apps control alert delivery. Remove old imported events manually if a check moves or is canceled. To avoid duplicate alerts choose one notification method.

## Host your own personal pilot

1. On a **new** Supabase project, review and run [the migration](supabase/migrations/20261230092955_private_clay_diary.sql) once in the SQL editor. Keep `clay_private` outside the exposed schemas. Enable the Data API for `public`. The three invoker functions use the signed-in owner’s ID under row-level security. The browser uses only [publishable credentials](https://supabase.com/docs/guides/api/api-keys).
2. [Import your repository in Vercel](https://vercel.com/new) as **Other** on Hobby. Use the repository root, Node.js 22 or 24, build command `npm run build` and output directory `dist`. Keep [vercel.json](vercel.json) for clean URLs and security headers. Set **Production** variables `SUPABASE_URL` (project URL, no trailing slash) and `SUPABASE_PUBLISHABLE_KEY` (publishable key). Both become public. Never supply secret keys, service credentials, database passwords or personal data. Deploy and use the stable HTTPS domain.
3. In Supabase **Authentication → URL Configuration**, set **Site URL** to the production origin and allow its exact root URL with trailing slash for [redirects](https://supabase.com/docs/guides/auth/redirect-urls). Avoid wildcard preview redirects. Enable email sign-in and allow new users for first sign-up. Leave anonymous sign-in off.
4. The default [passwordless email](https://supabase.com/docs/guides/auth/auth-email-passwordless) uses a link. To offer a code as well, add `{{ .Token }}` to the **Magic Link** and **Confirm signup** templates while retaining the `{{ .ConfirmationURL }}` link. [New Free projects can restrict template edits](https://supabase.com/changelog/46599-changes-to-email-template-customisation-on-free-tier). Keep the default link if editing is unavailable. The [built-in mail service](https://supabase.com/docs/guides/auth/auth-smtp) is for project team addresses and has a low hourly limit. The public samples work regardless of mail setup.
5. Check `/`, `/tour` and `/explore` in a signed-out browser. For a private check, use your own permitted address and a disposable piece before moving real data. After account creation you can close new sign-ups for a single-owner pilot.

The migration limits each diary to 500 pieces, 1 MiB of JSON metadata and 24 MiB of photos including previews. Each resized JPEG can use up to 3 MiB and its preview up to 350 KiB. Saves atomically check a shelf revision and change the photos. Keep separate backups and monitor usage against free plan limits.

## Tests and mobile budget

`npm test` runs model, backup validation, build, authentication and sync tests with local fixtures. It sends no email and needs no live database. `npm run budget` checks the local shell against 128 KiB total and 24 KiB JavaScript. The web welcome page has a separate 110 KiB total and 6 KiB JavaScript budget. Both use the local server’s gzip policy, counting each asset once, excluding headers, retries and diary photos. Fonts are self-hosted with their OFL licenses.

Following the [Performance Inequality Gap](https://completefrontend.com/web-performance/performance-inequality-gap) and [CSE 134B’s mobile JavaScript guidance](https://cse134.site/interaction/javascript/modest/), the diary uses native modules, sequential photo resizing and lazy thumbnails. JPEGs have a maximum long edge of 1,600 px with 500 px previews. Input formats depend on browser decoding support.

In a local performance check, a 24-piece sample in IndexedDB loaded 6 thumbnails initially. Medians across three cold Chrome 159 runs were 536 ms to first contentful paint, 719 ms to grid insertion, 745 ms to the second thumbnail load and 776 ms to largest contentful paint. The test used 390 × 844 CSS pixels, 2× pixel density, 4× CPU slowdown, 150 ms latency and 1.6 Mbps down, with HTTP cache and service workers disabled. These measurements are simulated. Real phone hardware, camera capture and OS alert delivery still need device testing.
