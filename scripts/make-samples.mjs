// Draws the made-up vet papers in static/samples, and the bad photos the
// tests use. Run "npm run samples" to draw them again.
import { chromium } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

const table = (rows) => `<table>
  <tr><th>Service</th><th>Date given</th><th>Next due</th></tr>
  ${rows.map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join('')}</tr>`).join('')}
</table>`;

const PAPERS = {
  'clinic-record': {
    tilt: -4.5,
    creased: true,
    html: `<h1>Maple Street Veterinary Clinic</h1>
      <p>18 Maple Street &middot; Made-up sample, not a real clinic</p>
      <h2>Vaccination and treatment record</h2>
      <p>Patient: Biscuit &nbsp; Species: Dog &nbsp; Breed: Beagle mix</p>
      ${table([
        ['Rabies', 'Nov 12, 2026', 'Nov 12, 2029'],
        ['DHPP', 'Nov 12, 2026', 'Nov 12, 2027'],
        ['Bordetella', 'Nov 12, 2026', 'Nov 12, 2027'],
        ['Leptospirosis', '03/04/2026', '03/04/2027'],
        ['Flea and tick treatment', 'Dec 18, 2026', 'Jan 18, 2027'],
      ])}
      <p class="sign">Please bring this record to your next visit.</p>`,
  },
  'cat-certificate': {
    tilt: 0,
    creased: false,
    html: `<h1>Harbour View Animal Hospital</h1>
      <p>Certificate of vaccination &middot; Made-up sample</p>
      <h2>Patient: Miso (Cat)</h2>
      ${table([
        ['FVRCP', '14 September 2026', '14 September 2027'],
        ['Rabies', '14 September 2026', '14 September 2027'],
        ['FeLV', '2 October 2026', '2 October 2027'],
      ])}
      <p class="sign">Signed by the attending veterinarian.</p>`,
  },
  'boarding-slip': {
    tilt: 6,
    creased: true,
    html: `<h1>Northfield Pet Care</h1>
      <p>Health slip &middot; Made-up sample</p>
      <h2>Pet: Pepper</h2>
      ${table([
        ['Bordetella (Kennel Cough)', '2026-08-21', '2027-08-21'],
        ['Canine Influenza', '2026-08-21', '2027-08-21'],
        ['Deworming', '2026-10-30', '2027-01-30'],
        ['Heartworm prevention', '2026-12-05', '2027-01-05'],
      ])}
      <p class="sign">Keep this slip with your pet's papers.</p>`,
  },
};

function page({ html, tilt, creased }) {
  const crease = creased
    ? `.paper::after { content: ''; position: absolute; inset: 0; pointer-events: none; background:
        linear-gradient(178deg, transparent 32.6%, rgba(60,40,20,.16) 33%, rgba(255,255,255,.55) 33.4%, transparent 37%),
        linear-gradient(93deg, transparent 57%, rgba(60,40,20,.12) 57.4%, rgba(255,255,255,.5) 57.8%, transparent 63%),
        linear-gradient(115deg, rgba(0,0,0,.10), transparent 35%, transparent 70%, rgba(0,0,0,.16)); }`
    : '';
  return `<!doctype html><style>
    body { margin: 0; width: 1400px; height: 1500px; display: grid; place-items: center;
      background: radial-gradient(circle at 30% 20%, #6b5848, #33281f); }
    .paper { position: relative; box-sizing: border-box; width: 1160px; padding: 80px 70px;
      background: #f4f0e6; color: #24211d; box-shadow: 0 24px 60px rgba(0,0,0,.45);
      font: 27px/1.5 'Liberation Sans', Arial, sans-serif; transform: rotate(${tilt}deg); }
    h1 { font: bold 46px/1.2 'Liberation Serif', Georgia, serif; margin: 0 0 6px; color: #1f3352; }
    h2 { font-size: 32px; margin: 44px 0 8px; }
    p { margin: 6px 0; }
    table { width: 100%; border-collapse: collapse; margin: 34px 0 44px; }
    th, td { text-align: left; padding: 17px 10px; border-bottom: 2px solid #9c968a; }
    th { font-size: 23px; border-bottom-width: 4px; }
    .sign { color: #57524a; font-size: 23px; }
    ${crease}
  </style><div class="paper">${html}</div>`;
}

const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 1400, height: 1500 } });
for (const [name, paper] of Object.entries(PAPERS)) {
  await tab.setContent(page(paper));
  await tab.screenshot({ path: `${root}static/samples/${name}.jpg`, type: 'jpeg', quality: 82 });
}
// A readable letter with nothing to record, and a photo taken sideways.
await tab.setContent(page({ tilt: 0, creased: false, html: `<h1>Maple Street Veterinary Clinic</h1>
  <p>Dear owner, thank you for visiting us.</p><p>Our opening hours have changed.</p>
  <p>We look forward to seeing you and your pet again soon.</p>` }));
await tab.screenshot({ path: `${root}tests/fixtures/letter.jpg`, type: 'jpeg', quality: 80 });
await tab.setContent(page(PAPERS['cat-certificate']));
await tab.addStyleTag({ content: '.paper { transform: rotate(90deg) !important; }' });
await tab.screenshot({ path: `${root}tests/fixtures/sideways.jpg`, type: 'jpeg', quality: 80 });
// Papers that are hard to understand: other titles, split dates and unknown lines.
await tab.setContent(page({ tilt: -3, creased: false, html: `<h1>Riverbend Animal Hospital</h1>
  <p>Made-up sample &middot; Printed 12/20/2026</p><p>Pet: Otis &nbsp; DOB: 05/02/2020</p>
  <table><tr><th>Vaccine</th><th>Administered</th><th>Expires</th></tr>
  <tr><td>Rabies 1 year</td><td>5/22/2026</td><td>5/22/2027</td></tr>
  <tr><td>Simparica Trio</td><td>11/30/2026</td><td>12/30/2026</td></tr></table>` }));
await tab.screenshot({ path: `${root}tests/fixtures/expires.jpg`, type: 'jpeg', quality: 80 });
await tab.setContent(page({ tilt: 2, creased: false, html: `<h1>Northside Vets</h1><p>Made-up sample</p>
  <p>Kennel cough given 2 September 2026, next due 2 September<br>2027</p>
  <p>Worming tablet given 1 December 2026, next due 1 March 2027</p>
  <p>Zylkene capsules given 20 December 2026</p>` }));
await tab.screenshot({ path: `${root}tests/fixtures/sentences.jpg`, type: 'jpeg', quality: 80 });
// Bad photos for the tests.
await tab.setContent(page(PAPERS['clinic-record']));
await tab.addStyleTag({ content: '.paper { filter: blur(9px); }' });
await tab.screenshot({ path: `${root}tests/fixtures/blurry.jpg`, type: 'jpeg', quality: 80 });
await tab.setContent('<body style="margin:0;background:#e9e6df;height:1500px"></body>');
await tab.screenshot({ path: `${root}tests/fixtures/blank.jpg`, type: 'jpeg', quality: 80 });
await browser.close();
console.log('Sample papers drawn.');
