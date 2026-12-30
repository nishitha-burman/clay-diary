# Clay Diary

A photo journal for potters. Track each piece from the wheel to the final firing, plan your next studio visit and remember which glaze layers made a favorite mug.

## Run locally

Use Node.js 20 or newer with npm. Clone the project and start the sample diary.

```sh
git clone https://github.com/nishitha-burman/clay-diary.git
cd clay-diary
npm run demo
```

**These links work only on localhost.** Start the matching command in the project folder before opening a link. There’s no hosted app, dependency installation or build step.

| Open on this computer | Start command | What happens |
| --- | --- | --- |
| [Guided walkthrough](http://localhost:4322/?tour) | `npm run demo` | Watch a 36-second tour. Tap, scroll or type to stop. Replay starts fresh. |
| [Explore the sample diary](http://localhost:4322/?explore) | `npm run demo` | Try the controls yourself, with no autoplay. Practice edits stay in Explore. |
| [Personal diary](http://localhost:4321/) | `npm start` | Start with an empty shelf. Your pieces stay in this browser. |

The two sample links share one server. To run your personal diary alongside it, open another terminal in the project folder and run `npm start`. Stop a server with Ctrl+C and restart it with the same command.

The sample uses six fictional pieces and AI-generated pottery images. Its server uses a separate port, with separate databases for the tour and Explore. Browser notifications are disabled in both sample modes.

<p align="center">
  <img src="docs/sample-diary.jpg" width="560" alt="Sample diary showing a trim check for a peach bud vase and photo cards for three pieces at different stages">
</p>

Both servers listen only on this computer. A phone cannot reach a computer’s localhost address. There is no sign-in, cloud storage or cross-device sync.

## In the studio

- **Add a piece** with a photo, or choose multiple photos to start one piece per image. Give each a title. Batch settings apply once. A photo can also be added later.
- **Needs Attention** starts at 6 pm local time the evening before a Trim & Carve check. The 1, 2 and 4 day suggestions are rough guides. Use the clock to reschedule if the clay is soft. Check the box after trimming to record today and start drying for bisque.
- **Tap a card** to advance it, use the arrow for catch-up or edit a history entry with the pencil. Dates follow the order of stages. Log bisque and final returns when the piece comes back. Skipped entries can be filled later.
- **Glaze book** collects recipes from your pieces. List layers in application order. Copying creates independent layers. Heart a finished glaze result to find it under Favorites.
- **Move to Broken Beauties** at any stage. Undo immediately or restore from the archive later. Open the archived piece to add a lesson, photo or corrected date.

## Protect your diary

Use **Settings → Download backup** regularly and before moving browsers or devices. Keep the private `.clay` file somewhere safe and outside Git. **Restore from file** checks the index and decodes the photos before asking to replace the entire current diary. Make a separate backup before replacing it. The file contains unencrypted notes and resized photos. Keep original photos separately.

Data lives in IndexedDB for the exact browser, profile and origin, including the port. Clearing site data, private browsing or storage eviction can erase it. You can request persistent storage in Settings. After a successful first load, a service worker caches the app for offline use where supported. For code updates bump the cache version in `public/sw.js` and reload after the new worker installs.

Browser alerts are opt-in. They require the page to be open and awake during the reminder evening. For a closed app use **Reschedule → Download calendar alert**, import the file and allow calendar notifications. Calendar apps control alert delivery. Remove old imported events manually if a check moves or is canceled. To avoid duplicate alerts choose one notification method.

## Tests and mobile budget

Run `npm test` for date, stage, archive, calendar and validation tests. Run `npm run budget` to check all 12 app assets against 128 KiB total and 24 KiB JavaScript, using the server’s gzip policy. Current totals are 107,487 bytes including 19,399 bytes of JavaScript. This counts each asset once and excludes HTTP headers, diary photos and retries. Local DynaPuff and Nunito font files include their OFL licenses.

Following the [Performance Inequality Gap](https://completefrontend.com/web-performance/performance-inequality-gap) and [CSE 134B’s mobile JavaScript guidance](https://cse134.site/interaction/javascript/modest/), the diary uses one origin, native modules, sequential photo resizing and lazy thumbnails. JPEGs have a maximum long edge of 1,600 px with 500 px previews. Input formats depend on browser decoding support.

In a local performance check, a 24-piece sample in IndexedDB loaded 6 thumbnails initially. Medians across three cold Chrome 159 runs were 536 ms to first contentful paint, 719 ms to grid insertion, 745 ms to the second thumbnail load and 776 ms to largest contentful paint. The test used 390 × 844 CSS pixels, 2× pixel density, 4× CPU slowdown, 150 ms latency and 1.6 Mbps down, with HTTP cache and service workers disabled. These measurements are simulated. Real phone hardware, camera capture and OS alert delivery still need device testing.
