# Plan: Pet health passport for vet switches

Help pet owners keep shots and treatments in one place. They can show a new vet or boarder a one-page summary that marks late shots.

## What it will do
- Add a pet with a name, type and birth date.
- Add, edit or delete shots and treatments. You type the next due date from your vet. The app does not guess it.
- See late shots marked with the word OVERDUE and a color.
- Print a one-page summary, or save it as a PDF, using the browser's print button. If history is long, it shows the newest items and says how many are left off.
- Get a QR code on the summary with key facts: pet name, shots and due dates. It has no owner details.
- Use the app with no internet after the first visit. Records stay on your device and are sent nowhere. Clearing browser data erases them.

## Left out for now
- Backup, restore, and moving records to another device. Until then, keep your vet papers.
- Photos or scans of vet papers.
- Reminders and alerts.
- Putting the app online for others to use. For now, show it on your own computer.

## Tools
- Plain HTML, CSS and JavaScript: builds the app with no framework and no build step. SvelteKit is not needed.
- Browser storage (localStorage): saves the text records. Dexie is not needed.
- qrcode-generator: makes the QR code. A copy is kept in the project so it works offline.
- A small hand-written service worker: makes the app work offline. Workbox is not needed.
- Node.js: runs a small local web server and the logic tests.
- Playwright with headless Chromium: clicks through the app and makes a test PDF, with no person needed. pdf-lib is not needed.
- jsQR: used only in tests, to read the QR code and check it.

## Main files
- index.html and style.css: the screens and the print layout.
- app.js: handles buttons and forms.
- records.js: saves records, checks input, finds late shots and builds the QR text.
- sw.js: keeps the app working offline.
- vendor/: the QR code library.
- server.js: serves the app on your computer.
- tests/: the automatic tests, using made-up pets only.
- README.md and package.json: how to install, run and test. The first install needs internet but no account.

## What the tests check
- A shot due yesterday shows OVERDUE. A shot due today or later does not.
- A newer dose of the same shot clears the old OVERDUE mark, even if names differ in capital letters or extra spaces.
- An empty name, an impossible date like 30 February, or a shot given in the future shows an error and is not saved.
- A next due date before the date the shot was given is refused.
- Added, edited and deleted records stay that way after a page reload.
- A pet with 50 records still prints as exactly one page, shows late shots, and says how many items are left off.
- The QR code can be read back and matches the saved facts, including names with accents. If there are too many facts, it says the list is cut short.
- With the network off, the app reloads, saves a record and shows the summary.
