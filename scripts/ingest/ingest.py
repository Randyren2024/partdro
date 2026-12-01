"""Orchestrator: PDF/URL -> extraction.json -> product.json -> Strapi product.

Usage:
    python ingest.py "PDF_PATH_OR_URL" --out .tmp/ingest/SLUG
        [--post] [--publish] [--skip-ai] [--skip-extract]
        [--model M] [--max-chars 30000] [--retries 2]

Env:
    STRAPI_URL        default http://localhost:1337
    STRAPI_TOKEN      Full-access token (NUXT_STRAPI_TOKEN in repo-root .env)
    STRAPI_UPLOAD_TOKEN  optional; credential for /api/upload (e.g. admin JWT).
                         Falls back to STRAPI_TOKEN when unset.

--skip-extract : the source is already an extraction.json
--skip-ai      : stop after extraction (no product.json)
--publish      : requires --post

Re-running the same source is safe: the slug is looked up first and an existing
document is PUT instead of duplicated; uploaded media with the same filename is
reused. Progress is emitted as NDJSON: start -> extract -> ai -> strapi -> done.

After a --post/--publish run you must still ship: npm run content:deploy
"""
from __future__ import annotations

import argparse
import json
import math
import os
import sys
import time
from pathlib import Path

from _shared import ensure_dir, read_json, slugify, write_json

# image slot -> (field, target aspect) from the skill contract
TARGETS = {
    "sections.overview": ("image", 0.8),
    "sections.feature-block": ("image", 1.6),
    "sections.endurance": ("image", 1.35),
    "sections.showcase": ("media", 1.78),
}
ITEM_TARGET = 1.6
READONLY = {"id", "documentId", "createdAt", "updatedAt", "publishedAt", "locale", "__publish__"}


def emit(stage: str, **kw) -> None:
    print(json.dumps({"stage": stage, **kw}, ensure_ascii=False), flush=True)


# --------------------------------------------------------------------------- #
# Image selection
# --------------------------------------------------------------------------- #
def _usable(img: dict) -> bool:
    if img.get("duplicate") or img.get("full_page"):
        return False
    w, h = img.get("width", 0), img.get("height", 0)
    if w < 500 or h < 320 or img.get("bytes", 0) < 35000:
        return False
    asp = w / h if h else 0
    return 0.45 <= asp <= 3.4


def _area(img: dict) -> int:
    return img.get("width", 0) * img.get("height", 0)


def _select_images(extraction: dict) -> tuple[list[dict], dict | None]:
    pool = [im for im in extraction.get("images", []) if _usable(im)]
    hero = None
    hero_candidates = [im for im in pool
                       if im.get("aspect", 0) >= 1.5 and im.get("width", 0) >= 1200]
    if hero_candidates:
        hero = max(hero_candidates, key=_area)
        pool = [im for im in pool if im is not hero]
    return pool, hero


def _take(pool: list[dict], target: float) -> dict | None:
    """Pick the image whose aspect is closest to target (log distance), tie-break by area."""
    if not pool:
        return None
    best = min(pool, key=lambda im: (abs(math.log((im.get("aspect", 1) or 1) / target)),
                                     -_area(im)))
    pool.remove(best)
    return best


# --------------------------------------------------------------------------- #
# Strapi
# --------------------------------------------------------------------------- #
class Strapi:
    def __init__(self) -> None:
        import requests

        self.base = os.getenv("STRAPI_URL", "http://localhost:1337").rstrip("/")
        self.token = os.getenv("STRAPI_TOKEN") or os.getenv("NUXT_STRAPI_TOKEN")
        if not self.token:
            sys.exit("No STRAPI_TOKEN / NUXT_STRAPI_TOKEN in env")
        # Image upload can require a different credential (admin JWT). Fall back
        # to the write token when STRAPI_UPLOAD_TOKEN is not set.
        self.upload_token = os.getenv("STRAPI_UPLOAD_TOKEN") or self.token
        self.s = requests.Session()
        self.s.headers.update({"Authorization": f"Bearer {self.token}"})
        self.upload_s = requests.Session()
        self.upload_s.headers.update({"Authorization": f"Bearer {self.upload_token}"})

    def _media_id(self, name: str, path: Path) -> int:
        # reuse by filename (upload session may use a different credential)
        r = self.upload_s.get(f"{self.base}/api/upload/files",
                              params={"filters[name][$eq]": name}, timeout=60)
        if r.ok:
            for m in r.json():
                if m.get("name") == name:
                    return m["id"]
        import mimetypes
        ctype = mimetypes.guess_type(name)[0] or "application/octet-stream"
        with path.open("rb") as fh:
            up = self.upload_s.post(f"{self.base}/api/upload",
                                    files={"files": (name, fh, ctype)}, timeout=180)
        up.raise_for_status()
        return up.json()[0]["id"]

    def find(self, slug: str) -> dict | None:
        r = self.s.get(f"{self.base}/api/products",
                       params={"filters[slug][$eq]": slug, "pagination[pageSize]": 1},
                       timeout=60)
        r.raise_for_status()
        rows = r.json().get("data", [])
        return rows[0] if rows else None

    def write(self, product: dict, slug: str) -> dict:
        payload = {k: v for k, v in product.items() if k not in READONLY}
        existing = self.find(slug)
        if existing:
            doc_id = existing["documentId"]
            r = self.s.put(f"{self.base}/api/products/{doc_id}",
                           json={"data": payload}, timeout=180)
            action = "put"
        else:
            r = self.s.post(f"{self.base}/api/products",
                            json={"data": payload}, timeout=180)
            action = "post"
        if r.status_code >= 400:
            print(f"[strapi] {action} {r.status_code}: {r.text[:600]}", file=sys.stderr)
        r.raise_for_status()
        body = r.json()
        if existing and product.get("__publish__"):
            pub = self.s.put(f"{self.base}/api/products/{existing['documentId']}",
                             json={"data": {"publishedAt": "2020-01-01T00:00:00.000Z"}},
                             timeout=180)
            pub.raise_for_status()
            body = pub.json()
        return {"action": action, "data": body.get("data", body)}

    def attach_images(self, product: dict, extraction: dict) -> dict:
        out_dir = Path(extraction["_out_dir"])
        pool, hero = _select_images(extraction)
        used: dict[str, int] = {}
        self._upload_ok = True  # flips False on first upload failure (e.g. API token 401)

        def bind(img: dict | None) -> int | None:
            if not img or not self._upload_ok:
                return None
            fname = Path(img["file"]).name
            if fname not in used:
                try:
                    used[fname] = self._media_id(fname, out_dir / img["file"])
                except Exception as exc:  # upload needs admin JWT; API token -> 401
                    self._upload_ok = False
                    print(f"[strapi] image upload failed ({exc}); continuing text-only",
                          file=sys.stderr)
                    return None
            return used[fname]

        if hero:
            hid = bind(hero)
            if hid:
                product["heroImage"] = hid
        for sec in product.get("sections", []):
            comp = sec.get("__component")
            if comp in TARGETS:
                field, target = TARGETS[comp]
                img = _take(pool, target)
                iid = bind(img) if img else None
                if iid:
                    sec[field] = iid
            if comp in ("sections.feature-block", "sections.applications"):
                for item in sec.get("items", []) or []:
                    img = _take(pool, ITEM_TARGET)
                    iid = bind(img) if img else None
                    if iid:
                        item["image"] = iid
        return product


# --------------------------------------------------------------------------- #
# Main
# --------------------------------------------------------------------------- #
def run(source: str, out_dir: str, *, post: bool, publish: bool,
        skip_ai: bool, skip_extract: bool, model: str | None,
        max_chars: int, retries: int) -> dict:
    out = ensure_dir(out_dir)
    emit("start", source=source, out=str(out))

    # 1. extract
    if skip_extract:
        extraction_path = source
        extraction = read_json(extraction_path)
        emit("extract", skipped=True, images=len(extraction.get("images", [])))
    else:
        import pdf_extract
        import url_extract
        if source.lower().startswith(("http://", "https://")):
            extraction = url_extract.extract(source, str(out))
        else:
            extraction = pdf_extract.extract(source, str(out))
        extraction_path = str(out / "extraction.json")
        emit("extract", images=len(extraction.get("images", [])),
             headings=len(extraction.get("headings", [])))

    if skip_ai:
        emit("done", skipped="ai")
        return {"extraction": extraction_path}

    # 2. AI
    import ai_extract
    product_path = str(out / "product.json")
    product = ai_extract.run(extraction_path, product_path, model=model,
                             max_chars=max_chars, retries=retries)
    emit("ai", sections=len(product["sections"]), category=product["category"])

    # 3. publish
    extraction["_out_dir"] = str(out)
    slug = product.get("slug") or slugify(product.get("name", "product"))
    if post or publish:
        api = Strapi()
        product = api.attach_images(product, extraction)
        product["__publish__"] = publish
        result = api.write(product, slug)
        write_json(out / "strapi_response.json", result)
        emit("strapi", action=result["action"], slug=slug, publish=publish)
        emit("done", slug=slug, documentId=result["data"].get("documentId"))
        return result

    emit("done", slug=slug, note="not posted (pass --post)")
    return {"slug": slug, "product": product_path}


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Partdro ingest orchestrator")
    ap.add_argument("source")
    ap.add_argument("--out", required=True)
    ap.add_argument("--post", action="store_true")
    ap.add_argument("--publish", action="store_true")
    ap.add_argument("--skip-ai", action="store_true")
    ap.add_argument("--skip-extract", action="store_true")
    ap.add_argument("--model")
    ap.add_argument("--max-chars", type=int, default=30000)
    ap.add_argument("--retries", type=int, default=2)
    args = ap.parse_args(argv)
    if args.publish and not args.post:
        ap.error("--publish requires --post")
    run(args.source, args.out, post=args.post, publish=args.publish,
        skip_ai=args.skip_ai, skip_extract=args.skip_extract, model=args.model,
        max_chars=args.max_chars, retries=args.retries)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())