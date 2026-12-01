"""Shared helpers for the Partdro ingest pipeline.

Kept dependency-light on purpose: only the standard library plus Pillow are
imported here. The extraction / AI / publish scripts build on top of these.
"""
from __future__ import annotations

import json
import os
import re
import unicodedata
from pathlib import Path
from typing import Any

try:
    from PIL import Image  # type: ignore
except Exception:  # pragma: no cover - Pillow is optional at import time
    Image = None  # type: ignore


# --------------------------------------------------------------------------- #
# Filesystem / JSON
# --------------------------------------------------------------------------- #
def ensure_dir(path: str | os.PathLike[str]) -> Path:
    p = Path(path)
    p.mkdir(parents=True, exist_ok=True)
    return p


def write_json(path: str | os.PathLike[str], data: Any) -> None:
    p = Path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    tmp = p.with_suffix(p.suffix + ".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(p)


def read_json(path: str | os.PathLike[str]) -> Any:
    # utf-8-sig transparently strips a BOM if present (some tools emit one).
    return json.loads(Path(path).read_text(encoding="utf-8-sig"))


# --------------------------------------------------------------------------- #
# Slugs / names
# --------------------------------------------------------------------------- #
def slugify(value: str) -> str:
    """ASCII slug: lowercase, dashes, no leading/trailing separators."""
    value = unicodedata.normalize("NFKD", value or "")
    value = value.encode("ascii", "ignore").decode("ascii")
    value = re.sub(r"[^a-zA-Z0-9]+", "-", value).strip("-").lower()
    return value or "product"


def safe_filename(name: str) -> str:
    name = re.sub(r"[^a-zA-Z0-9._-]+", "_", name).strip("_")
    return name or "image.png"


# --------------------------------------------------------------------------- #
# Images
# --------------------------------------------------------------------------- #
def image_dimensions(data: bytes) -> tuple[int, int] | None:
    """Return (width, height) from raw image bytes, or None if undecodable."""
    if Image is None:
        return None
    import io

    try:
        with Image.open(io.BytesIO(data)) as im:
            return im.width, im.height
    except Exception:
        return None


def aspect(width: int, height: int) -> float:
    return (width / height) if height else 0.0


def is_full_page(img: dict, page_area: int | None) -> bool:
    """Heuristic: artwork that spans >=3 pages or covers most of a page."""
    pages = img.get("pages") or []
    if len(pages) >= 3:
        return True
    bbox = img.get("bbox")
    if page_area and bbox and len(bbox) == 4:
        x0, y0, x1, y1 = bbox
        cover = abs((x1 - x0) * (y1 - y0)) / page_area
        if cover >= 0.90:
            return True
    return False


def download(url: str, timeout: int = 60) -> tuple[bytes, str]:
    """Download a URL, returning (content_bytes, content_type)."""
    import requests

    resp = requests.get(url, timeout=timeout, headers={"User-Agent": "partdro-ingest/1.0"})
    resp.raise_for_status()
    ctype = resp.headers.get("Content-Type", "").split(";")[0].strip().lower()
    return resp.content, ctype