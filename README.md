# Pet health passport for vet switches

Changing vet or booking a boarder? Snap an old vet paper, check what the app
read, and get a pet passport that shows what is late.

![The passport of Biscuit, a made-up dog, with one late shot](docs/passport.png)

## Why it stands out

- **Paper to Passport.** A scan line moves over a photo of a printed vet record.
  Shot names and dates move into a list you can fix.
- **Every date points back to the paper.** Tap it to see a close-up of where it
  came from.
- **It says when it is not sure.** A date like 03/04/2026 is marked "Check
  this", and you choose which day is meant. Lines it does not understand are
  shown too, so nothing is left out in silence. Nothing is saved until you approve.
- **Private.** The paper is read on your own device, even with no internet. No
  account, and the photo is never uploaded.

![Checking a scan: the unclear date, with a close-up from the paper](docs/scan.png)

## Try the demo (30 seconds)

[Open the online demo](https://harishragavendra07.github.io/pet-health-passport/), or start
the app on your computer (see below). Biscuit, a made-up dog, is already there.

1. Tap **Scan a vet paper** and pick the **Clinic record** sample.
2. Tap a date to see it up close. For the item marked **Check this**, choose the
   right dates.
3. Tap **Add to passport**. The stamps land on the timeline and the late mark
   clears.
4. Tap **Ready for boarding?** and then **Next summer**.
5. Go back and tap **Share card** for a picture with a QR code.

| Ready for boarding? | Share card |
| --- | --- |
| <img src="docs/boarding.png" alt="What will be out of date next summer" width="260"> | <img src="docs/card.png" alt="The passport card with a photo and a QR code" width="520"> |

## What else it does

- A passport for each pet, with a photo and a timeline. Late shots and
  treatments are marked in words and colour.
- Add, edit and delete pets and records by hand.
- A one-page summary to print. If the history is too long, it says how many
  items are left off.
- Records from version 1 move over on first open. The old copy is kept.

## Run it

You need [Node.js](https://nodejs.org) 22.12 or newer. The first install needs
internet.

    npm ci
    npm start

Open http://127.0.0.1:8000.

If you used version 1, start this at the same address and in the same browser.
That is how it finds your records. To use another port: `PORT=9000 npm start`.

## Good to know

- The scan is for **printed English** papers. It does not read handwriting. It
  can make mistakes, so always compare with your paper.
- A paper is read best when it is flat, well lit and fills most of the photo.
  It was tested on made-up sample papers drawn by a script, not on photos of
  real clinic records.
- "Ready for boarding?" looks only at your saved due dates. Each boarder has
  its own rules.
- The QR code holds pet and health facts, with no owner details. Anyone who
  scans it can read it.
- Records stay in this browser. **Clearing its data erases them. There is no
  backup**, so keep your vet papers.
- There are no reminders.

## Test it

    bash test.sh

This installs everything (Chromium too), checks the types, runs the logic tests,
builds the app and runs the browser tests. All test pets are made up.

## Files

- `src/screens/`: passport, scan, boarding check, summary and share screens
- `src/scan/`: cleans up the photo, reads it, and picks out names and dates
- `src/records/`: saving, input checks, late and boarding rules, version 1 move
- `src/card/`: share card, print page and QR code
- `src/theme.css`: colours, letters and spaces
- `static/samples/`: made-up vet papers, portraits and sample pets
- `scripts/`: copies the reader files at install, draws the samples, takes the
  screenshots
- `tests/`: the automatic tests. `tests/v1-app/` is version 1, used to test the
  upgrade.

## Built with

Svelte, TypeScript and Vite.
[Tesseract.js](https://github.com/naptha/tesseract.js) reads the paper (Apache
2.0), [Dexie.js](https://dexie.org) stores records, and
[node-qrcode](https://github.com/soldair/node-qrcode) draws the QR code. Icons
are from [Lucide](https://lucide.dev) and the letters are EB Garamond and Source
Sans 3. The licences of the icons and letters are in `src/assets/`.
