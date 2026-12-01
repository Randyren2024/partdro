"""PDF -> extraction.json (+ images/).

Usage:
    python pdf_extract.py PDF_PATH --out OUT_DIR [--ocr auto|always|never]
        [--min-width 240] [--min-height 160] [--min-bytes 12000] [--max-images 80]

Output schema (extraction.json):
    {
      "source": "<path>", "title": "...", "text": "...",
      "headings": [{"text", "level"}], "tables": [[[row cells]]],
      "images": [{"file","width","height","bytes","page","bbox","pages","duplicate"}]
    }

OCR is optional: pass --ocr always (or auto when a page has no text) and install
`pytesseract` + the tesseract binary. Without it, OCR is skipped with a warning.
"""
from __future__ import annotations

import argparse
import sys
from collections import defaultdict
from pathlib import Path

from _shared import aspect, ensure_dir, is_full_page, write_json

try:
    import fitz  # PyMuPDF
except Exception as exc:  # pragma: no cover
    sys.exit(f"PyMuPDF is required (pip install PyMuPDF): {exc}")


def _page_headings(page) -> list[dict]:
    """Approximate headings from font sizes: spans clearly larger than body text."""
    out: list[dict] = []
    try:
        d = page.get_text("dict")
    except Exception:
        return out
    sizes: list[float] = []
    for block in d.get("blocks", []):
        for line in block.get("lines", []):
            for span in line.get("spans", []):
                if span.get("text", "").strip():
                    sizes.append(round(span.get("size", 0.0), 1))
    if not sizes:
        return out
    body = sorted(sizes)[len(sizes) // 2]  # median ~ body size
    for block in d.get("blocks", []):
        for line in block.get("lines", []):
            text = "".join(s.get("text", "") for s in line.get("spans", [])).strip()
            if not text or len(text) > 120:
                continue
            size = max((s.get("size", 0.0) for s in line.get("spans", [])), default=0.0)
            if size >= max(body * 1.3, body + 2):
                level = 1 if size >= body * 1.8 else 2
                out.append({"text": text, "level": level})
    return out


def _page_tables(page) -> list[list[list[str]]]:
    try:
        finder = page.find_tables()
    except Exception:
        return []
    tables = []
    for t in getattr(finder, "tables", []):
        try:
            rows = t.extract()
        except Exception:
            continue
        clean = [[("" if c is None else str(c)).strip() for c in row] for row in rows]
        if clean:
            tables.append(clean)
    return tables


def _ocr_page(page) -> str:
    try:
        import pytesseract  # type: ignore
    except Exception:
        return ""
    pix = page.get_pixmap(dpi=200)
    import io

    from PIL import Image  # type: ignore

    img = Image.open(io.BytesIO(pix.tobytes("png")))
    try:
        return pytesseract.image_to_string(img)
    except Exception:
        return ""


def extract(pdf_path: str, out_dir: str, *, ocr: str = "auto",
            min_width: int = 240, min_height: int = 160, min_bytes: int = 12000,
            max_images: int = 80) -> dict:
    out = ensure_dir(out_dir)
    images_dir = ensure_dir(out / "images")
    doc = fitz.open(pdf_path)

    text_parts: list[str] = []
    headings: list[dict] = []
    tables: list[list[list[str]]] = []
    images: list[dict] = []
    seen_xrefs: dict[int, int] = {}  # xref -> first page (0-based)
    page_areas: list[int] = []

    for page in doc:
        page_no = page.number + 1
        page_areas.append(abs(page.rect.width * page.rect.height))
        txt = page.get_text("text").strip()
        if (not txt or ocr == "always") and ocr in ("auto", "always"):
            txt = _ocr_page(page).strip() or txt
        if txt:
            text_parts.append(txt)
        headings.extend(_page_headings(page))
        tables.extend(_page_tables(page))

        for info in page.get_images(full=True):
            xref = info[0]
            try:
                rect = page.get_image_bbox(info)
                bbox = [round(rect.x0, 1), round(rect.y0, 1), round(rect.x1, 1), round(rect.y1, 1)]
            except Exception:
                bbox = None
            if xref in seen_xrefs:
                # record that this image also appears on this page
                for im in images:
                    if im.get("_xref") == xref:
                        im["pages"].append(page_no)
                continue
            try:
                data = doc.extract_image(xref)
            except Exception:
                continue
            w, h = data.get("width", 0), data.get("height", 0)
            nbytes = len(data.get("image", b""))
            if w < min_width or h < min_height or nbytes < min_bytes:
                continue
            if len(images) >= max_images:
                break
            name = f"page{page_no:03d}_img{xref:03d}.{data.get('ext', 'png')}"
            (images_dir / name).write_bytes(data["image"])
            seen_xrefs[xref] = page_no
            images.append({
                "file": f"images/{name}", "width": w, "height": h, "bytes": nbytes,
                "page": page_no, "bbox": bbox, "pages": [page_no], "duplicate": False,
                "_xref": xref,
            })

    # mark duplicates + drop internal keys + full-page flag
    page_area = max(page_areas) if page_areas else None
    for im in images:
        im.pop("_xref", None)
        im["duplicate"] = len(im.get("pages", [])) > 1
        im["full_page"] = is_full_page(im, page_area)
        im["aspect"] = round(aspect(im["width"], im["height"]), 4)

    title = (headings[0]["text"] if headings else Path(pdf_path).stem)
    result = {
        "source": pdf_path,
        "title": title,
        "text": "\n\n".join(text_parts),
        "headings": headings,
        "tables": tables,
        "images": images,
    }
    write_json(out / "extraction.json", result)
    return result


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Extract a product PDF into extraction.json")
    ap.add_argument("pdf_path")
    ap.add_argument("--out", required=True)
    ap.add_argument("--ocr", choices=["auto", "always", "never"], default="auto")
    ap.add_argument("--min-width", type=int, default=240)
    ap.add_argument("--min-height", type=int, default=160)
    ap.add_argument("--min-bytes", type=int, default=12000)
    ap.add_argument("--max-images", type=int, default=80)
    args = ap.parse_args(argv)

    res = extract(args.pdf_path, args.out, ocr=args.ocr, min_width=args.min_width,
                  min_height=args.min_height, min_bytes=args.min_bytes,
                  max_images=args.max_images)
    print(f"[extract] {len(res['images'])} images, {len(res['headings'])} headings, "
          f"{len(res['tables'])} tables -> {Path(args.out) / 'extraction.json'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())