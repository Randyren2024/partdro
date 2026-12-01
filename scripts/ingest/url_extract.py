"""URL -> extraction.json (+ images/).

Usage:
    python url_extract.py URL --out OUT_DIR [--max-images 80]

Produces the same schema as pdf_extract.py. Images are downloaded, filtered by
size/aspect, and stored under OUT_DIR/images/.
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path
from urllib.parse import urljoin, urlparse

from _shared import aspect, download, ensure_dir, image_dimensions, safe_filename, slugify, write_json

try:
    from bs4 import BeautifulSoup
except Exception as exc:  # pragma: no cover
    sys.exit(f"beautifulsoup4 is required (pip install beautifulsoup4): {exc}")


def _visible_text(soup: BeautifulSoup) -> str:
    for tag in soup(["script", "style", "noscript", "svg"]):
        tag.decompose()
    return "\n\n".join(
        t.strip() for t in soup.stripped_strings if len(t.strip()) > 1
    )


def extract(url: str, out_dir: str, *, max_images: int = 80) -> dict:
    out = ensure_dir(out_dir)
    images_dir = ensure_dir(out / "images")
    html, ctype = download(url)
    if "html" not in ctype and not html.lstrip()[:15].lower().startswith(b"<!doctype") \
            and b"<html" not in html[:2000].lower():
        sys.exit(f"URL did not return HTML (content-type={ctype!r})")

    soup = BeautifulSoup(html, "html.parser")
    title = (soup.title.string.strip() if soup.title and soup.title.string else "") or \
            (soup.h1.get_text(strip=True) if soup.h1 else "") or slugify(urlparse(url).path)

    headings = [{"text": h.get_text(strip=True), "level": int(h.name[1])}
                for h in soup.find_all(["h1", "h2", "h3", "h4", "h5", "h6"])
                if h.get_text(strip=True)]

    tables: list[list[list[str]]] = []
    for tbl in soup.find_all("table"):
        rows = []
        for tr in tbl.find_all("tr"):
            cells = [c.get_text(" ", strip=True) for c in tr.find_all(["td", "th"])]
            if cells:
                rows.append(cells)
        if rows:
            tables.append(rows)

    images: list[dict] = []
    seen_urls: set[str] = set()
    # lazy-loaded sites keep the real URL in data-src and a placeholder in src
    PLACEHOLDER = ("imgbg", "nopic", "blank", "spacer", "placeholder",
                   "loading", "lazy", "1x1", "transparent")
    for img in soup.find_all("img"):
        if len(images) >= max_images:
            break
        src = (img.get("data-src") or img.get("data-original")
               or img.get("data-lazy") or img.get("src"))
        if not src or src.startswith("data:"):
            continue
        full = urljoin(url, src)
        base = Path(urlparse(full).path).name.lower()
        if any(p in base for p in PLACEHOLDER):
            continue
        if full in seen_urls or Path(urlparse(full).path).suffix.lower() == ".svg":
            continue
        seen_urls.add(full)
        try:
            data, mime = download(full)
        except Exception:
            continue
        if not mime.startswith("image/") or mime == "image/svg+xml":
            continue
        dims = image_dimensions(data)
        if not dims:
            continue
        w, h = dims
        name = safe_filename(Path(urlparse(full).path).name or f"img{len(images):03d}.png")
        (images_dir / name).write_bytes(data)
        images.append({
            "file": f"images/{name}", "width": w, "height": h, "bytes": len(data),
            "page": 1, "bbox": None, "pages": [1], "duplicate": False,
            "full_page": False, "aspect": round(aspect(w, h), 4),
        })

    result = {
        "source": url,
        "title": title,
        "text": _visible_text(soup),
        "headings": headings,
        "tables": tables,
        "images": images,
    }
    write_json(out / "extraction.json", result)
    return result


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Extract a product URL into extraction.json")
    ap.add_argument("url")
    ap.add_argument("--out", required=True)
    ap.add_argument("--max-images", type=int, default=80)
    args = ap.parse_args(argv)

    res = extract(args.url, args.out, max_images=args.max_images)
    print(f"[extract] {len(res['images'])} images, {len(res['headings'])} headings, "
          f"{len(res['tables'])} tables -> {Path(args.out) / 'extraction.json'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())