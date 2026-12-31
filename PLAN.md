# Plan: Pet health passport for vet switches

Help pet owners bring a pet's health history to a new vet or boarder. Snap an old vet paper, check what the app read, and get a beautiful pet passport that shows what is late.

## Why it stands out
- Wow feature: Paper to Passport. A scan line moves over a photo of an old vet paper. Shot names and dates lift off the page into a list you can fix. After you save, they drop into the pet's timeline.
- Every item read stays linked to its spot on the paper. Tap a date to see a close-up of where it came from. Unsure items say "Check this". Many pet apps make you type it all in.
- The paper is read on your own device, even with no internet. No account. The photo is never uploaded.

## The 30-second demo
- Open the app. A passport is already there for Biscuit, a made-up dog, with a portrait, a health timeline and one late shot in red.
- Tap "Scan a vet paper" and pick a sample: a tilted, creased clinic record. Watch the scan line find the shots and dates.
- Tap a date to see it up close on the paper. Fix one item marked "Check this". Tap "Add to passport". The stamps land on the timeline and the late mark clears.
- Tap "Ready for boarding?" and pick a day next summer. The pet's card shows which shots and treatments will be out of date by then.
- Tap "Share card" to get a passport card with the photo, key facts and a QR code.

## What it will do
- Scan a vet paper: take or choose a photo, turn it if needed, check and correct what was read, then save. Nothing is saved until you approve it. You can still type records by hand.
- Ready for boarding? Pick a date and see what will be out of date by then. It uses only your saved due dates. Each boarder has its own rules, so it does not promise your pet will be accepted.
- Browse a passport for each pet, with a photo and a timeline of shots and treatments. Late ones of both kinds are marked in words and colour.
- Add, edit and delete pets and records. Deleting a pet asks you to confirm first.
- Print a one-page summary, or share a passport card as a picture. The QR code holds pet and health facts only, with no owner details.
- Keep your version 1 records. They move into the new passport on first open, and the old copy is kept as a safety net.

## How it will look
- Mood: a real travel passport, warm and calm. Deep navy cover, cream paper, gold lines. Red is only for late, amber for due soon, green for up to date. Each also has a word.
- Letters: an elegant serif for pet names and headings. A clear plain font for facts. Dates line up like in a passport. Fonts are saved inside the app.
- Main screen: the pet's photo page at the top, a clear status line, a big "Scan a vet paper" button, and the timeline with round ink stamps.
- Scan screen: the paper on one side and the found items on the other (stacked on a phone). Soft motion, which turns off if your device asks for less motion.
- Sample pets have drawn portraits and a "Sample" tag. You can remove them in one tap. They are not added if you already have version 1 records.

## Left out for now
- Reading handwriting. The scan is made for printed English papers. It can make mistakes, so you always check, and can type by hand.
- Backup and moving records to another device. Records stay in this browser, and clearing its data erases them.
- Reminders and alerts.
- Putting the app online. For now it runs from your own computer.

## Tools
- Svelte, TypeScript and Vite: build smooth screens and motion, and catch coding mistakes. SvelteKit is not needed, as there is no server side.
- Tesseract.js: free text reader that runs on your device. Its language files are downloaded at install.
- Dexie.js: stores records and photos in the browser. The old storage is too small for photos.
- vite-plugin-pwa (uses Workbox): saves the app and the reader files for offline use.
- node-qrcode: makes the QR code. Cards and printing use the browser's own tools, so pdf-lib is not needed.
- Node.js: installs and runs the project.
- Vitest and Playwright: test the rules, then use the app in a hidden browser with no person.
- jsQR: used only in tests, to read the QR code back.

## Main files
- src/screens/: passport, scan, boarding check and summary screens.
- src/scan/: cleans up the photo, reads it, and picks out shot names and dates.
- src/records/: saving, checking input, late and boarding rules, and moving version 1 records over.
- src/card/: the share card, print page and QR code.
- static/samples/: made-up vet papers, pet portraits and sample pets.
- scripts/: copies the reader files into place at install and makes the sample papers.
- tests/: automatic tests, including a set of saved version 1 records.
- README.md and package.json: how to install, run and test.

## What the tests check
- Each sample paper, read by the real text reader, gives the expected shot names and dates. A tilted one is included.
- A blurry or blank photo, or a file that is not a picture, shows a friendly message and saves nothing. Cancelling a scan also saves nothing.
- An unclear date like 03/04/2025 is marked "Check this" and must be confirmed. Impossible dates, future given dates, and due dates before the given date are refused.
- Scanning the same paper twice warns about repeats and does not add them unless you say so.
- Boarding check: due the day before the chosen date is out of date. Due on that day is fine. A newer dose clears an old one. A pet with no records is never shown as ready.
- Version 1 records appear unchanged in version 2 after an upgrade at the same web address, including after a reload. Edited or deleted pets stay that way.
- With the network off, the app opens, scans a sample paper, saves it and shows the card. No data is sent to other websites.
- The summary prints as one page even with 50 records, and says how many are left off. The QR code reads back correctly, including names with accents.
