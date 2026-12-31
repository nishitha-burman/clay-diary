# Using Clay Diary in the studio

[Open Clay Diary](https://clay-diary.vercel.app/) · [Watch the tour](https://clay-diary.vercel.app/tour) · [Try Explore](https://clay-diary.vercel.app/explore)

## Start with a sample

The **Tour** walks through a trim check, a piece’s history, a finished glaze recipe and a lesson from a broken vase. Tap, scroll or type to take over. **Replay** starts the tour from the beginning.

In **Explore**, try a few edits to the six fictional pieces. Their pottery photos are AI-generated. Changes stay in this browser, separate from the tour and your own diary. **Reset** removes your practice edits and photos. Use sample photos here. Neither demo offers backup import, browser alerts or account sync.

## Follow a piece from wheel to kiln

1. **Add a piece.** Take a photo or choose one from your library. Give the piece a name, check the start date and pick its current stage. If you threw four bowls, choose four photos together. Each gets its own entry. You can apply the same drying settings once and change them individually later.
2. **Plan a trim check.** Choose uncovered, half covered or fully covered. The suggested waits of one, two or four days are estimates. Adjust the date and time to suit your clay and studio.
3. **Check the clay.** The piece appears in **Needs Attention** under **In Progress** at 6 pm local time the evening before. If it’s too soft, tap the clock to reschedule. Missed checks stay on the list. After trimming, tick **Trim & Carve** to record today and move the piece to drying for bisque.
4. **Update the history.** Open the card to advance a stage or use the arrow to catch up. Record the dates your piece comes back from bisque and final firing. Tap a pencil to edit a date, photo or note. You can fill in skipped stages later. Keep the dates in stage order.

### Remember a glaze

Open a piece and select **Add glaze**. Record each layer in the order you applied it. For example, put one glaze on the whole outside, another on the top half and a third on the rim.

To copy layers, open the new piece and choose **Reuse recipe**, or find the original recipe in **Glaze book** and choose **Use on piece**. Editing the copy leaves the original unchanged.

After the final firing, add a photo of the result. Tap the heart beside the recipe to find it later in **Glaze book → Favorites**.

### Keep a lesson from a break

Choose **Move to Broken Beauties** at any stage. The diary keeps the piece’s photos and history and clears its trim check. Open the archived piece to add a date, photo or lesson. Use **Undo** immediately or **Restore piece** later.

## Reminders away from the studio

- **Calendar alert.** Before the reminder evening, open the piece and choose **Reschedule → Download calendar alert**. Save the check in the diary, import the file into your calendar and allow calendar notifications. The calendar controls delivery while the app is closed. Remove old events manually when a check moves or is canceled.
- **Browser alert.** In the [local diary](local-setup.md), you can opt in under **Settings**. Keep the page open and the device awake that evening. Choose one reminder method to avoid duplicates.

## Use a private diary on two devices

The hosted pilot supports a limited set of email addresses. If you don’t have access, you can keep a [local diary](local-setup.md) without an account.

1. Open [Clay Diary](https://clay-diary.vercel.app/) and choose **Send sign-in email**. For new and returning users, open the latest email link in the **same browser on the same device** that requested it. If the email includes a code, you can enter it on the sign-in page instead.
2. Wait for **Saved** before switching devices. Sign in with the same address on the other device. The diary refreshes when you return or tap **Refresh**. Close any open editor to allow the refresh. Photos load as you need them.
3. If another device saved a newer version, the app rejects the conflicting save in full. Copy any unsaved notes, close the panel, refresh and apply the change again.

Use a trusted browser. It stores your session for return visits. The hosted app keeps private entries and photos in page memory while open. **Sign out** clears the session across tabs in that browser and asks the server to revoke it when online. Other devices remain signed in.

## Backups and offline use

Choose **Settings → Download backup** regularly and before changing devices or browsers. Store the private `.clay` file somewhere safe outside Git. It contains unencrypted notes and resized photos. Keep your original photos separately.

**Restoring replaces the entire destination diary.** Make a backup of that diary first. Choose **Settings → Restore from file** and select your `.clay` file. Clay Diary checks the file index and decodes the photos. Review the counts and, for a synced diary, the account email before choosing **Replace and restore**.

| Where you keep your diary | What happens offline | What a restore replaces |
| --- | --- | --- |
| Local diary | After the first successful load, supported browsers can reopen the app and save changes offline. | Only the diary in this browser profile at this address and port. |
| Hosted private diary | Reconnect to save. Offline edits are never queued. Keep the page open and check the shelf before retrying a save. | The signed-in account’s diary across devices. |

The local diary uses browser storage. Clearing site data, using private browsing or running out of storage can erase it. Request persistent storage in **Settings** where available and keep making backups.

### Move a local diary to the hosted pilot

Download a backup in the original browser at the [local diary address](http://localhost:4321/). Open the hosted diary and check the account email in **Settings**. Back up any existing synced entries, then restore the local file there. Your local copy stays independent. Nothing uploads automatically.

[Back to Clay Diary](../README.md)
