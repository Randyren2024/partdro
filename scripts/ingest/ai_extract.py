"""extraction.json -> product.json (AI copy + structure).

Usage:
    python ai_extract.py extraction.json --out product.json
        [--model MODEL] [--temperature 0.1] [--max-chars 30000] [--retries 2]

Provider config (env wins over scripts/ingest/ai_config.json):
    AI_API_KEY, AI_BASE_URL (default DashScope OpenAI-compatible), AI_MODEL
    (default deepseek-v4.1-flash-1017)

Hard rule enforced in the prompt: every human-readable string is natural
professional English, regardless of source language. Model codes/SKUs, units and
numbers are kept verbatim. A repair pass fixes null list entries and enforces
Strapi's "__component must be the first key" rule.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
from pathlib import Path

from _shared import read_json, slugify, write_json

DEFAULT_BASE = "https://dashscope.aliyuncs.com/compatible-mode/v1"
DEFAULT_MODEL = "deepseek-v4.1-flash-1017"

CATEGORIES = ["multi-mission", "delivery-logistics", "agriculture", "cleaning",
              "evtol", "inspection-mapping", "other"]
SECTIONS = ["sections.overview", "sections.feature-block", "sections.endurance",
            "sections.applications", "sections.showcase", "sections.editions",
            "sections.specifications", "sections.faq"]

SYSTEM_PROMPT = """You are a product content writer for Partdro (droneworld.tech), a B2B drone catalogue.
Turn the supplied source extraction into a single JSON product object.

HARD RULES:
- Every human-readable string (name, tagline, subtitle, section titles, body, items, stats labels, SEO) MUST be natural, professional English. Translate from any source language.
- Keep model codes / SKUs (e.g. D15R, C500, FP800), units (MPa, m2/h, mm, kg, min) and numbers VERBATIM.
- Output STRICT JSON only, no markdown, no commentary.

OUTPUT SHAPE:
{
  "slug": "lowercase-dashed-english-slug",
  "code": "PD-XXXX",
  "name": "English product name",
  "tagline": "one punchy English sentence",
  "subtitle": "1-3 sentence English summary",
  "category": ONE OF [multi-mission, delivery-logistics, agriculture, cleaning, evtol, inspection-mapping, other],
  "seo": {"metaTitle": "...", "metaDescription": "...", "keywords": "..."},
  "sections": [ a non-empty array of dynamic-zone entries ]
}

Each sections entry is an object whose FIRST key is "__component", one of:
  sections.overview       -> {title, body, stats:[{label,value}]}
  sections.feature-block  -> {eyebrow, title, description, items:[{title, description}]}
  sections.endurance      -> {title, description, points:[{label,value}], note}
  sections.applications   -> {title, description, items:[{title, description}]}
  sections.showcase       -> {title, description, caption}
  sections.editions       -> {title, description, kitTitle, kitList}
  sections.specifications -> {title, rows:[{label, value}]}
  sections.faq            -> {title, items:[{question, answer}]}

Do NOT invent image filenames; image slots are filled later by aspect ratio.
Prefer 5-9 sections. specifications and overview are usually expected."""


def load_config() -> dict:
    cfg = {}
    path = Path(__file__).with_name("ai_config.json")
    if path.exists():
        try:
            cfg = json.loads(path.read_text(encoding="utf-8"))
        except Exception:
            cfg = {}
    return {
        "api_key": os.getenv("AI_API_KEY") or cfg.get("api_key") or cfg.get("AI_API_KEY"),
        "base_url": os.getenv("AI_BASE_URL") or cfg.get("base_url") or DEFAULT_BASE,
        "model": os.getenv("AI_MODEL") or cfg.get("model") or DEFAULT_MODEL,
    }


def _extract_json(text: str) -> dict:
    text = text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```[a-zA-Z]*\n?", "", text)
        text = re.sub(r"\n?```$", "", text).strip()
    try:
        return json.loads(text)
    except Exception:
        m = re.search(r"\{.*\}", text, re.S)
        if not m:
            raise
        return json.loads(m.group(0))


def _repair(obj: object) -> object:
    """Drop null list entries, rebuild dicts with __component first."""
    if isinstance(obj, list):
        return [_repair(v) for v in obj if v is not None]
    if isinstance(obj, dict):
        out: dict = {}
        if "__component" in obj:
            out["__component"] = obj["__component"]
        for k, v in obj.items():
            if k == "__component":
                continue
            if v is None and k not in ("__component",):
                # keep nulls out of the payload; Strapi rejects stray nulls in lists
                continue
            out[k] = _repair(v)
        return out
    return obj


def _validate(product: dict) -> dict:
    product = _repair(product)  # type: ignore[arg-type]
    if not isinstance(product, dict):
        sys.exit("AI output was not a JSON object")
    product.setdefault("slug", slugify(product.get("name", "product")))
    product["slug"] = slugify(product["slug"])
    if product.get("category") not in CATEGORIES:
        product["category"] = "other"
    sections = product.get("sections")
    if not isinstance(sections, list) or not sections:
        sys.exit("AI output has no sections")
    for sec in sections:
        comp = sec.get("__component")
        if comp not in SECTIONS:
            sys.exit(f"Unknown section __component: {comp!r}")
    # Strapi shared.seo length limits (maxLength validation -> 400 otherwise)
    seo = product.get("seo")
    if isinstance(seo, dict):
        if seo.get("metaTitle"):
            seo["metaTitle"] = seo["metaTitle"][:60]
        if seo.get("metaDescription"):
            seo["metaDescription"] = seo["metaDescription"][:160]
    # sections.editions.kitList is a text field; coerce a list to a string
    for sec in sections:
        if sec.get("__component") == "sections.editions" and isinstance(sec.get("kitList"), list):
            sec["kitList"] = "\n".join(str(x) for x in sec["kitList"])
    return product


def run(extraction_path: str, out_path: str, *, model: str | None = None,
        temperature: float = 0.1, max_chars: int = 30000, retries: int = 2) -> dict:
    import requests

    cfg = load_config()
    if not cfg["api_key"]:
        sys.exit("No AI key: set AI_API_KEY or add scripts/ingest/ai_config.json")
    model = model or cfg["model"]

    extraction = read_json(extraction_path)
    blob = json.dumps({
        "title": extraction.get("title"),
        "text": (extraction.get("text") or "")[:max_chars],
        "headings": extraction.get("headings", [])[:60],
        "tables": extraction.get("tables", [])[:10],
    }, ensure_ascii=False)

    payload = {
        "model": model,
        "temperature": temperature,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": blob},
        ],
    }
    url = cfg["base_url"].rstrip("/") + "/chat/completions"
    headers = {"Authorization": f"Bearer {cfg['api_key']}", "Content-Type": "application/json"}

    last_err: Exception | None = None
    for attempt in range(retries + 1):
        try:
            resp = requests.post(url, json=payload, headers=headers, timeout=180)
            resp.raise_for_status()
            content = resp.json()["choices"][0]["message"]["content"]
            product = _validate(_extract_json(content))
            write_json(out_path, product)
            return product
        except Exception as exc:  # noqa: BLE001
            last_err = exc
            print(f"[ai] attempt {attempt + 1}/{retries + 1} failed: {exc}", file=sys.stderr)
    sys.exit(f"AI extraction failed after {retries + 1} attempts: {last_err}")


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="AI-extract product.json from extraction.json")
    ap.add_argument("extraction")
    ap.add_argument("--out", required=True)
    ap.add_argument("--model")
    ap.add_argument("--temperature", type=float, default=0.1)
    ap.add_argument("--max-chars", type=int, default=30000)
    ap.add_argument("--retries", type=int, default=2)
    args = ap.parse_args(argv)

    product = run(args.extraction, args.out, model=args.model,
                  temperature=args.temperature, max_chars=args.max_chars,
                  retries=args.retries)
    print(f"[ai] {len(product['sections'])} sections, category={product['category']} "
          f"-> {args.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())