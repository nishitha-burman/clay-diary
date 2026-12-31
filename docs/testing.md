# Tests and mobile performance

Run these commands in the [project folder](local-setup.md) with Node.js 20 or newer.

```sh
npm test
npm run budget
```

`npm test` covers stage changes, dates, reminders, archive behavior, backup validation, the static build, authentication and sync. It uses local fixtures, sends no email and needs no live database. It also checks the web welcome page’s download budget. `npm run budget` checks the local diary’s offline assets.

| What’s measured | Total budget | JavaScript budget |
| --- | ---: | ---: |
| [Hosted welcome page](../test/pilot.test.js) | 110 KiB | 6 KiB |
| [Local diary](../test/budget.js) | 128 KiB | 24 KiB |

Both checks use the local server’s gzip policy and count each asset once. They exclude HTTP headers, retries and diary photos. The app serves [DynaPuff](../public/fonts/dynapuff-LICENSE.txt) and [Nunito](../public/fonts/nunito-LICENSE.txt) locally under the SIL Open Font License.

## Photo handling and offline updates

The diary uses native JavaScript modules, resizes photos one at a time and loads thumbnails as they approach the screen. Photos are saved as JPEGs with a maximum long edge of 1,600 pixels. Previews use at most 500 pixels. The browser must be able to decode the original format.

When changing cached local app files, bump the cache version in [the service worker](../public/sw.js). Reload after the new worker installs. The [hosted build](../build.js) excludes that worker.

## Mobile simulation

In a local test with 24 pieces in IndexedDB, only six thumbnails loaded initially. The following times are medians from three cold Chrome 159 runs.

| Milestone | Time |
| --- | ---: |
| First contentful paint | 536 ms |
| Photo grid added to the page | 719 ms |
| Second thumbnail loaded | 745 ms |
| Largest contentful paint | 776 ms |

The test used a 390 × 844 CSS pixel viewport, 2× pixel density, 4× CPU slowdown, 150 ms latency and 1.6 Mbps download. HTTP cache and service workers were disabled. These measurements describe the local test. Physical phone performance, camera capture and operating system alert delivery still need device testing.

For background on sizing the app for modest phones, see [The Performance Inequality Gap](https://completefrontend.com/web-performance/performance-inequality-gap) and [CSE 134B’s JavaScript guidance](https://cse134.site/interaction/javascript/modest/).

[Local setup](local-setup.md) · [Hosting guide](hosting.md) · [Back to Clay Diary](../README.md)
