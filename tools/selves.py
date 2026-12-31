"""첫 화면의 자료. content/selves.toml 의 네 자아에 작업, 회고, 사진, 활동을 나눠 담아 assets/data.js 로 만든다."""
from __future__ import annotations

import json
import re
import shutil
import subprocess
from pathlib import Path

from parts import ISLES, ROOT, TOYS, asset, deck_href, picture

LONG_SIDE, THUMB = 1500, 260
SHOOT = 157  # 「맡은 촬영」의 표지(2025 STadium). 첫 화면에 고른 행사 사진 가운데 하나여야 한다
KEEP = ("title", "line", "intro", "kind", "period", "team", "role", "methods", "result", "shift", "shift_note", "look_back", "board",
        "broken", "rebuilt")
POINT = ("stage", "title", "situation", "stuck", "did", "learned", "dots")


def said(site: dict) -> str:
    """소개 문장. 큰 글자로 쓸 때 줄을 바꾸는 자리( / )를 뺀다."""
    return site["statement"].replace(" / ", " ")


def work(w: dict) -> dict:
    p = w.get("picture")
    shown = p and {**picture(p["file"]), **{k: p.get(k) for k in ("alt", "stand", "cut")}, "near": p.get("near") and picture(p["near"])}
    points = [{**{k: q.get(k) for k in POINT}, "shots": [{**picture(s["file"]), "note": s["note"], "ground": s.get("ground")} for s in q.get("shot", [])]}
              for q in w["point"]]
    deck = w["deck"] and {"href": deck_href(w["deck"], f"/#/{w['self']['id']}/{w['slug']}"), "pages": w["deck"]["item"]["pages"]}
    return {"id": w["slug"], "type": "work", **{k: w[k] for k in KEEP if w.get(k)}, "picture": shown, "points": points,
            "deck": deck, "href": f"/work/{w['slug']}/"}


def photo(p: dict, names: dict, folder: Path) -> dict:
    small = f"assets/photo/{p['n']}"
    made = shrink(folder / p["src"], ROOT / f"{small}.webp", LONG_SIDE, 76) and shrink(folder / p["src"], ROOT / f"{small}s.webp", THUMB, 72)
    src, thumb = (f"/{small}.webp", f"/{small}s.webp") if made else (f"/photo/{p['src']}", f"/photo/{p['thumb']}")
    return {"src": src, "thumb": thumb, "w": p["w"], "h": p["h"], "date": p["date"], "event": names.get(p.get("event"), "")}


def shrink(src: Path, out: Path, side: int, quality: int) -> bool:
    """사진 사이트의 큰 사진을 첫 화면에 쓸 크기로 줄인다. 이미 있으면 그대로 두고, ffmpeg 이 없으면 큰 사진을 그대로 쓴다."""
    if out.exists():
        return True
    if not shutil.which("ffmpeg"):
        return False
    fit = f"scale='if(gt(iw,ih),min({side},iw),-2)':'if(gt(iw,ih),-2,min({side},ih))'"
    out.parent.mkdir(parents=True, exist_ok=True)
    part = out.with_suffix(".part.webp")  # 줄이다 멈추면 반쪽 그림이 남으므로, 다 된 뒤에 제 이름을 준다
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(src), "-vf", fit, "-c:v", "libwebp", "-quality", str(quality), str(part)], check=True)
    part.replace(out)
    return True


def extras(site: dict) -> dict[str, list[dict]]:
    act, folder = site["activity"], site["photo_dir"]
    names = dict(re.findall(r"id: '([^']+)', title: '([^']+)'", (folder / "js/events.js").read_text(encoding="utf-8")))
    genres = [{"id": g["slug"], "type": "photo", "title": g["title"], "kind": f"{g['total']}장", "photos": [photo(p, names, folder) for p in g["photos"]],
               "href": f"/photo/?genre={g['slug']}"} for g in site["genres"]]
    book, *rest = [{"title": d["title"], "kind": d["kind"], "line": d["line"], "steps": d["steps"].split(", "), "pages": d["item"]["pages"],
                    "cover": f"/projects/retro/{d['item']['thumbs'][0]}", "href": deck_href(d, "/#/self/retro")} for d in site["decks"]]
    news = next((n for n in act["news"] if "원고" in n["what"]), {"when": "", "what": ""})
    return {
        "retro": [{"id": "retro", "type": "deck", "title": "프로젝트 회고", "kind": f"덱 {len(rest) + 1}벌", "line": site["retro"]["line"], "book": book, "rest": rest}],
        "creativity": [{"id": "creativity", "type": "note", "title": "창의성의 두 자리", "kind": "글, 진행 중",
                        "line": "AI 시대의 창의성과 모방의 가치를 문헌으로 정리하는 글입니다.", "news": news}],
        "interest": [{"id": "interest", "type": "area", "title": "관심 영역", "kind": f"{len(act['area'])}갈래", "line": act["interest"],
                      "about": act["about"], "areas": act["area"], "links": act["link"], "href": "/activity/"}],
        "genres": genres,
        "shoots": [{"id": "shoots", "type": "list", "title": "맡은 촬영", "kind": "Studio INGAM, 의뢰받은 일", "cover": f"/assets/photo/{SHOOT}.webp",
                    "groups": [g for g in act["group"] if g["title"].startswith("사진")], "href": "/activity/"}],
    }


def script(site: dict) -> str:
    works, more = {w["slug"]: work(w) for w in site["works"]}, extras(site)
    selves = []
    for s in site["selves"]:
        items = [works[i] for i in s.get("works", []) if i in works] + [x for k in s.get("extra", []) for x in more[k]]
        n = sum(g["total"] for g in site["genres"]) if s["id"] == "photo" else len(items)
        selves.append({"id": s["id"], "name": s["name"], "note": s["note"].format(n=n), "items": items})
    data = {"name": site["name"], "statement": site["statement"].split(" / "), "selves": selves, "toys": TOYS, "isles": ISLES,
            "me": {f.name: asset(f"assets/me/{f.name}") for f in sorted((ROOT / "assets/me").glob("*.*")) if f.suffix in (".avif", ".webp")}}
    return "// tools/build.py 가 만든 파일이다. 직접 고치지 않는다.\nwindow.DATA = " + json.dumps(data, ensure_ascii=False, indent=1) + ";\n"
