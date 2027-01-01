"""첫 화면의 자료. content/selves.toml 의 네 자아에 작업을 나눠 담아 assets/data.js 로 만든다."""
from __future__ import annotations

import json
import sys

from parts import ROOT, asset


def said(site: dict) -> str:
    """소개 문장. 큰 글자로 쓸 때 줄을 바꾸는 자리( / )를 뺀다."""
    return site["statement"].replace(" / ", " ")


def work(w: dict) -> dict:
    """방에 놓이는 작업. 내용은 소개 쪽(/work/)에 있으므로 이름과 한 줄만 담는다."""
    missing = [n for n in (f"{w['slug']}-wide", f"{w['slug']}-tall", f"wide-{w['slug']}", f"tall-{w['slug']}", f"thumb-{w['slug']}") if not (ROOT / f"assets/home/{n}.avif").exists()]
    if missing:
        sys.exit(f"전시장에 걸 그림이 없다: assets/home/ 의 {', '.join(missing)}")
    return {"id": w["slug"], "type": "work", **{k: w[k] for k in ("title", "line", "kind") if w.get(k)}, "href": f"/work/{w['slug']}/"}


def script(site: dict) -> str:
    works = {w["slug"]: work(w) for w in site["works"]}
    selves = []
    for s in site["selves"]:
        items = [] if s.get("soon") else [works[i] for i in s.get("works", []) if i in works]
        n = sum(g["total"] for g in site["genres"]) if s["id"] == "photo" else len(items)
        selves.append({"id": s["id"], "name": s["name"], "note": s["note"].format(n=n), **({"href": s["href"]} if s.get("href") else {}), "items": items})
    data = {"name": site["name"], "selves": selves,
            "art": {f.name: asset(f"assets/home/{f.name}") for f in sorted((ROOT / "assets/home").iterdir()) if f.suffix in (".avif", ".webp", ".mp4")}}
    return "// tools/build.py 가 만든 파일이다. 직접 고치지 않는다.\nwindow.DATA = " + json.dumps(data, ensure_ascii=False, indent=1) + ";\n"
