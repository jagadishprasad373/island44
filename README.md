# island44 — QR Location Redirect System

Mobile-first, zero-backend QR code location system for **Tupran, Telangana 502334**.

## Flow

```
Scan QR  →  Location page (index.html)  →  Tap Get Directions  →  Google Maps
```

## Pages

| Page | Purpose |
|------|---------|
| `index.html` | Customer-facing location landing page |
| `admin.html` | Admin QR code generator (PNG, SVG, Print) |

## Deploy

See **[DEPLOY.md](DEPLOY.md)** for full instructions (GitHub Pages, Netlify, etc.).

**Quick start:** push this repo, enable GitHub Pages from the `main` branch root,  
then open `admin.html` to generate your QR code pointing to `https://<user>.github.io/<repo>/`.
