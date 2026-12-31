# Pet health passport for vet switches

Keep your pet's shots and treatments in one place. Show a new vet or boarder a
one-page summary that marks late shots.

## What it does

- Add a pet (name, type, birth date).
- Add, edit or delete shots and treatments. You type the next due date your vet
  gave you. The app never guesses it.
- A late shot is marked **OVERDUE** in red. A newer dose with the same name
  clears the mark. Treatments are not marked.
- Print a one-page summary, or save it as a PDF, with your browser's print button.
  Long histories show the newest items and say how many are left off.
- The summary has a QR code with the pet name, shots and due dates. It has no
  owner details. Anyone who scans it can read it.
- Works with no internet after the first visit.

## Your records

They are saved in your browser, on your device, and are sent nowhere.
**Clearing browser data erases them. There is no backup, so keep your vet papers.**
Always use the same browser and the same address. A different one starts empty.

## Run it

You need [Node.js](https://nodejs.org) 22. The first install needs internet but no account.

    npm ci
    npm start

Then open http://127.0.0.1:8000. To use another port: `PORT=9000 npm start`
(records saved on one port do not show on another).

To print, add a pet, open it, choose **One-page summary**, then use your
browser's print button. The page is made for A4 or Letter paper at 100% size.

## Test it

    bash test.sh

This installs the tools and Chromium, then runs the logic tests and the browser
tests. All test pets are made up.

## Files

- `index.html`, `style.css`: the screens and the print layout
- `app.js`: buttons and forms
- `records.js`: saving, input checks, late shots, QR text
- `sw.js`: offline use
- `server.js`: the local web server
- `vendor/qrcode.js`: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator)
  2.0.4 by Kazuhiko Arase, MIT license
- `tests/`: the automatic tests
