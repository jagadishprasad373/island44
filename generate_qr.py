#!/usr/bin/env python3
"""Generate printable QR codes for the location redirect site.

Usage:
    python3 generate_qr.py                       # regenerate qr-google-maps.png
    python3 generate_qr.py https://example.com/  # QR for your deployed site
    python3 generate_qr.py https://example.com/ qr-website.png

Requires: pip install "qrcode[pil]"
"""
import re
import sys
from pathlib import Path

import qrcode

ROOT = Path(__file__).resolve().parent
CONFIG = ROOT / "assets" / "js" / "config.js"


def maps_url() -> str:
    """Read mapsUrl straight out of config.js so there is one source of truth."""
    match = re.search(r"mapsUrl:\s*\n?\s*'([^']+)'", CONFIG.read_text(encoding="utf-8"))
    if not match:
        raise SystemExit(f"Could not find mapsUrl in {CONFIG}")
    return match.group(1)


def write_qr(url: str, outfile: Path) -> None:
    qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M, box_size=10, border=4)
    qr.add_data(url)
    qr.make(fit=True)
    qr.make_image(fill_color="black", back_color="white").save(outfile)
    print(f"{outfile.name}  (version {qr.version})  ->  {url}")


def main() -> None:
    url = sys.argv[1] if len(sys.argv) > 1 else maps_url()
    default_name = "qr-website.png" if len(sys.argv) > 1 else "qr-google-maps.png"
    outfile = ROOT / (sys.argv[2] if len(sys.argv) > 2 else default_name)
    write_qr(url, outfile)


if __name__ == "__main__":
    main()
