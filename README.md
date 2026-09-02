# QR Location Redirect — Tupran, Telangana 502334

A one-tap location page for a printed QR code.

```
QR code  →  this website  →  "Get Directions"  →  Google Maps  →  Tupran, Telangana 502334
```

The QR code points at **this website**, not at Google Maps. That extra hop is deliberate:
the destination link can be changed at any time by editing one file, and the already printed
QR codes keep working. A direct "scan → Google Maps" QR code is also supported if you want it.

No backend, no database, no login, no payments, no cookies, no tracking, no external requests —
just static files that can be hosted anywhere over HTTPS.

## Pages

| Page | Purpose |
| --- | --- |
| `index.html` | The customer-facing location page. Big place name, pincode, **🗺️ Get Directions** button, **Open in Google Maps** link, and a copy-address helper. |
| `qr.html` | Admin QR generator. Builds the QR code in the browser, downloads it as PNG or SVG, and prints it. Not linked from the public page and excluded from search engines. |
| `404.html` | Fallback page with a link back to the directions page. |

## Project structure

```
.
├── index.html              Location landing page
├── qr.html                 Admin QR code generator (print / PNG / SVG)
├── 404.html                Not-found page
├── robots.txt              Allows the landing page, hides the admin page
├── sitemap.xml             Update the <loc> to your real domain
├── site.webmanifest        Add-to-home-screen metadata
└── assets/
    ├── css/styles.css      All styling (mobile-first, dark-mode aware, print styles)
    ├── img/favicon.svg     Location-pin icon
    └── js/
        ├── config.js       ← the only file you normally edit
        ├── app.js          Landing page behaviour and Google Maps hand-off
        ├── qr-admin.js     Admin page: render, download, print
        └── vendor/qrcode.js  Self-contained QR encoder (no CDN, no npm)
```

## Changing the destination later

Edit `assets/js/config.js` and redeploy. Everything on both pages — headings, address line,
structured data for search engines, the button target and the QR payload — reads from it.

```js
window.LOCATION_CONFIG = {
  name: 'Tupran',
  region: 'Telangana',
  pincode: '502334',
  addressLine: 'Tupran, Telangana 502334',
  coordinates: { lat: 17.8411095, lng: 78.4771627 },
  directionsUrl: 'https://www.google.com/maps/dir//Tupran,+Telangana+502334/@17.8424755,…',
  siteUrl: ''   // optional: your public URL, used as the QR generator's default payload
};
```

Set `siteUrl` to your live address (for example `https://your-domain.com/`) once you have
deployed, so the admin page always offers the right payload. Left empty, it uses whatever
origin the admin page is being served from.

**Printed QR codes never need to change** as long as `siteUrl` stays the same — only
`directionsUrl` moves.

## How the Google Maps hand-off works

Both buttons are ordinary links whose `href` is already the Google Maps URL, so the page works
even with JavaScript disabled. With JavaScript enabled:

- **Android** — navigates to an `intent://` URL targeting `com.google.android.apps.maps`. The
  Google Maps app opens when installed; when it is not, the browser follows the
  `S.browser_fallback_url` and opens the same link on the web. A 1.2 s timer is a second safety
  net for browsers that do not support intent URLs.
- **iPhone, iPad, desktop** — navigates straight to the Google Maps URL. iOS treats it as a
  universal link, so the app opens when installed and Safari handles it otherwise.
- **Always** — the customer ends up at the same destination, `Tupran, Telangana 502334`.

## Generating the QR code

1. Open `qr.html` on the deployed site (for example `https://your-domain.com/qr.html`).
2. Choose the destination:
   - **This website (recommended)** — `Scan → location page → Google Maps`. Reprint-free.
   - **Google Maps directly** — `Scan → Google Maps`. Fixed once printed.
3. Optionally adjust the content field, the error-correction level and the download size.
   - `M` suits most printing. Use `Q` or `H` if the code will be small, laminated, curved or
     placed where it may get scuffed — higher levels stay readable when partly damaged.
4. **Download PNG** (flyers, social posts), **Download SVG** (any print size, stays sharp), or
   **Print** for a ready-to-cut card with the "Scan for directions" caption.

Printing tips: keep the code at least 3 cm × 3 cm for close-up scanning (2.5 cm of printed code
per metre of scanning distance is a good rule of thumb), keep the white margin around it, and
print in solid black on a light background.

## Deploying

Any static host works. There is nothing to build and no server-side code.

**GitHub Pages**

1. Push this repository to GitHub.
2. Settings → Pages → Source: *Deploy from a branch* → pick the branch and `/ (root)`.
3. The site appears at `https://<user>.github.io/<repo>/` (HTTPS is automatic).
4. Put that address in `siteUrl` in `assets/js/config.js`, commit, then generate the QR code.

**Netlify** — drag the folder onto the Netlify dashboard, or connect the repository with an
empty build command and the repository root as the publish directory.

**Vercel** — `vercel deploy` from the project root, or import the repository. No framework preset.

**Cloudflare Pages** — connect the repository, leave the build command empty, output directory `/`.

**Your own web server** — copy the files into the document root. Serve over HTTPS: camera-based
scanners and the clipboard helper require a secure context.

After deploying, update `sitemap.xml` with your real domain (and the `Sitemap:` line in
`robots.txt` if you use an absolute URL).

**Local preview**

```bash
python3 -m http.server 8000
# then open http://127.0.0.1:8000/
```

## Testing the complete flow

The build was verified end to end: the generated QR code was decoded back to its URL, that URL
was opened in a mobile browser, and the **Get Directions** button was tapped.

1. Generate and download the QR code from `qr.html`.
2. Scan it with a phone camera — the location page opens, showing 📍 Tupran, Telangana / 502334.
3. Tap **Get Directions** — Google Maps opens (app when installed, browser otherwise) with
   directions to Tupran, Telangana 502334.
4. Repeat on Android and on iPhone, and once with the Google Maps app uninstalled to confirm the
   browser fallback.

## Browser support

Modern Android and iOS browsers, plus current Chrome, Safari, Firefox and Edge on desktop.
The page degrades gracefully: with JavaScript off, both buttons still link to Google Maps.
