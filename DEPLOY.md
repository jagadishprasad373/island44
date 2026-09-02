# Deployment Guide — island44 Location QR System

## What this is

A zero-backend, mobile-first QR location redirect system.  
Scan the QR → land on the website → tap **Get Directions** → Google Maps opens with navigation to **Tupran, Telangana 502334**.

---

## Project structure

```
island44/
├── index.html            ← Location landing page (QR target)
├── admin.html            ← QR code generator (admin only)
├── assets/
│   ├── css/style.css     ← Shared design tokens & base styles
│   └── js/
│       └── qrcode-browser.js  ← Bundled QR encoder (no CDN needed)
└── DEPLOY.md             ← This file
```

---

## Deploying

### Option A — GitHub Pages (free, HTTPS, zero config)

1. Push this repo to GitHub.
2. Go to **Settings → Pages → Source → Deploy from branch → main → / (root)**.
3. GitHub will publish at `https://<username>.github.io/<repo>/`.
4. Your landing page URL is `https://<username>.github.io/<repo>/index.html`  
   (or just `https://<username>.github.io/<repo>/` — both work).

### Option B — Netlify / Vercel / Cloudflare Pages

Drop the repo root into any of these platforms.  
Set the publish directory to `/` (root).  
HTTPS is automatic.

### Option C — Any static web host (Hostinger, cPanel, etc.)

Upload all files maintaining the directory structure.  
Enable HTTPS (required for the clipboard API and for deep links).

---

## Generating the QR code

1. Open `admin.html` in a browser (after deploying or locally via `file://`).
2. Paste your deployed landing page URL, e.g. `https://yourname.github.io/island44/`.
3. Click **Generate QR Code**.
4. Download as **PNG** (for digital use) or **SVG** (for print, scalable).
5. Click **Print** to get a printer-ready page.

> **Recommended flow:**  
> QR code → `index.html` → Get Directions → Google Maps  
> This way, the QR code never changes if you move premises — just update `MAPS_URL` in `index.html` and redeploy.

### Direct QR (advanced)

Switch to **Direct Maps** mode in `admin.html`.  
The QR code will embed the Google Maps URL directly.  
Changing the destination later requires printing a new QR code.

---

## Customising the destination

Edit **`index.html`** — find and update these two lines near the bottom:

```js
var MAPS_URL = 'https://www.google.com/maps/dir//...';   // directions link
```

Replace the URL with any Google Maps directions link for the new address.

---

## Local testing

No server required — open `index.html` directly in a browser (`file://`).  
The **Get Directions** button will navigate to Google Maps as expected.  
The admin page (`admin.html`) also works offline after the first load.

---

## Browser / device support

| Device | Behaviour |
|--------|-----------|
| Android (Maps installed) | Tapping "Get Directions" launches Google Maps app via intent |
| Android (no Maps app) | Falls back to Google Maps in the browser |
| iPhone / iPad | iOS prompts to open in Maps or navigate in Safari |
| Desktop | Opens Google Maps in a new tab |
