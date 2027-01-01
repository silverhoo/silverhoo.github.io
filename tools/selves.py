"""첫 화면의 자료. content/selves.toml 의 네 자아에 작업, 회고, 사진, 활동을 나눠 담아 assets/data.js 로 만든다."""
from __future__ import annotations

import json

from parts import ISLES, ROOT, TOYS, asset, deck_href


def said(site: dict) -> str:
    """소개 문장. 큰 글자로 쓸 때 줄을 바꾸는 자리( / )를 뺀다."""
    return site["statement"].replace(" / ", " ")


def work(w: dict) -> dict:
    """방에 놓이는 작업. 내용은 소개 쪽(/work/)에 있으므로 이름과 한 줄만 담는다."""
    return {"id": w["slug"], "type": "work", **{k: w[k] for k in ("title", "line", "kind") if w.get(k)}, "href": f"/work/{w['slug']}/"}


def extras(site: dict) -> dict[str, list[dict]]:
    act = site["activity"]
    book, *rest = [{"title": d["title"], "kind": d["kind"], "line": d["line"], "steps": d["steps"].split(", "), "pages": d["item"]["pages"],
                    "cover": f"/projects/retro/{d['item']['thumbs'][0]}", "href": deck_href(d, "/#/self/retro")} for d in site["decks"]]
    news = next((n for n in act["news"] if "원고" in n["what"]), {"when": "", "what": ""})
    return {
        "retro": [{"id": "retro", "type": "deck", "title": "프로젝트 회고", "kind": f"덱 {len(rest) + 1}벌", "line": site["retro"]["line"], "book": book, "rest": rest}],
        "creativity": [{"id": "creativity", "type": "note", "title": "창의성의 두 자리", "kind": "글, 진행 중",
                        "line": "AI 시대의 창의성과 모방의 가치를 문헌으로 정리하는 글입니다.", "news": news}],
        "interest": [{"id": "interest", "type": "area", "title": "관심 영역", "kind": f"{len(act['area'])}갈래", "line": act["interest"],
                      "about": act["about"], "areas": act["area"], "links": act["link"], "href": "/activity/"}],
    }


def script(site: dict) -> str:
    works, more = {w["slug"]: work(w) for w in site["works"]}, extras(site)
    selves = []
    for s in site["selves"]:
        items = [] if s.get("soon") else [works[i] for i in s.get("works", []) if i in works] + [x for k in s.get("extra", []) for x in more[k]]
        n = sum(g["total"] for g in site["genres"]) if s["id"] == "photo" else len(items)
        selves.append({"id": s["id"], "name": s["name"], "note": s["note"].format(n=n), **({"href": s["href"]} if s.get("href") else {}), "items": items})
    data = {"name": site["name"], "statement": site["statement"].split(" / "), "selves": selves, "toys": TOYS, "isles": ISLES,
            "me": {f.name: asset(f"assets/me/{f.name}") for f in sorted((ROOT / "assets/me").glob("*.*")) if f.suffix in (".avif", ".webp")}}
    return "// tools/build.py 가 만든 파일이다. 직접 고치지 않는다.\nwindow.DATA = " + json.dumps(data, ensure_ascii=False, indent=1) + ";\n"
