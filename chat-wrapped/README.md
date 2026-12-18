# Chat Wrapped

Turn a WhatsApp chat export into shareable, Instagram-story-sized cards (1080×1920): message counts, who talks more, peak hours, streaks, top emojis and words, reply speed and fun awards.

Everything runs in the browser. The chat is read on the device and never uploaded, and there are no network requests.

## Use it
1. In WhatsApp: **Export chat → Without media**.
2. Open `chat-wrapped/index.html` (served from the repo root so it can load `../fonts`), choose the `.txt` or `.zip` file.
3. Swipe through the cards; share or download them as PNGs. Pick a year from **Period** to wrap just that year.

Run locally: `npx http-server -p 8080 .` from the repo root, then open http://localhost:8080/chat-wrapped/.

## Supported exports
- Android and iPhone formats, 12 h and 24 h clocks, `/`, `.` and `-` date separators.
- Day-first or month-first dates are detected automatically (day-first is the default when ambiguous).
- `.zip` exports (iPhone) are opened in the browser; system notices (encryption, "X added Y") are skipped.

## Files
- `analyzer.js`: parsing and stats, no DOM (tested with Node).
- `app.js`: screens, zip reading, card drawing, share/download.
- `sample.js`: a generated, fictional demo chat.
- `test/analyzer.test.js`: run with `node chat-wrapped/test/analyzer.test.js`.
