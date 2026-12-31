# Run Clay Diary on your computer

Use Node.js 20 or newer with npm. Clone the repository once and enter the project folder.

```sh
git clone https://github.com/nishitha-burman/clay-diary.git
cd clay-diary
```

The local diary and demo need no dependency installation, build, account or API key. Run the command for the version you want and leave the terminal open.

| Start command | Open on this computer | What you’ll see |
| --- | --- | --- |
| `npm start` | [Personal diary](http://localhost:4321/) | An empty shelf on the first visit. Your photos and notes stay in this browser. |
| `npm run demo` | [Tour](http://localhost:4322/tour) or [Explore](http://localhost:4322/explore) | A guided walkthrough or six sample pieces to edit at your own pace. |

Run both commands in separate terminals if you want both servers. Each server listens only on this computer. A phone’s localhost points to the phone itself. Stop a server with Ctrl+C and restart it with the same command.

## Keep your entries

Use the same browser profile, address and port each time. The local diary saves to IndexedDB. A service worker caches the app for offline use after a successful first visit in supported browsers. See [backups and offline use](studio-guide.md#backups-and-offline-use) before clearing site data or moving to a new browser.

Tour and Explore have separate sample databases. Replaying the tour leaves Explore edits alone. Choose **Reset** to restore the original sample pieces in Explore. The earlier [Tour](http://localhost:4322/?tour) and [Explore](http://localhost:4322/?explore) bookmarks also work.

## Preview the hosted interface

From the same project folder, run the build and start the preview server.

```sh
npm run build
npm run preview
```

Open the [web preview](http://localhost:4323/). With no Supabase configuration, sign-in is disabled. [Tour](http://localhost:4323/tour) and [Explore](http://localhost:4323/explore) still work. To configure a separate private pilot, follow the [hosting guide](hosting.md).

[Testing and performance](testing.md) · [Back to Clay Diary](../README.md)
