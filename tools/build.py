#!/usr/bin/env python3
"""content/ 의 글과 projects/retro/manifest.json, photo/js 의 목록 → 사이트의 모든 쪽.

  python3 tools/build.py

쪽을 다시 만들고, 아직 비어 있는 칸을 '채울 칸'으로 알려 준다.
표준 라이브러리만 쓴다(파이썬 3.11+). tools/sync.py 가 덱을 옮긴 뒤 build.main() 을 부른다.
"""
from __future__ import annotations

import json
import re
import sys
import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))

import pages  # noqa: E402
import sheets  # noqa: E402

CONTENT = ROOT / "content"
RETRO = ROOT / "projects/retro"
PHOTO_DIRS = (ROOT / "photo", ROOT.parent / "site")  # 저장소에서는 photo/, 맥의 작업 폴더에서는 옆의 site/
NEEDED = ("title", "line", "intro", "kind", "broken", "rebuilt", "shift", "shift_note", "flow", "point",
          "tone", "ink")
WANTED = {"period": "기간", "role": "맡은 일", "result": "결과", "look_back": "돌아보며"}


def read_toml(path: Path) -> dict:
    try:
        return tomllib.loads(path.read_text(encoding="utf-8"))
    except (OSError, tomllib.TOMLDecodeError) as e:
        sys.exit(f"{path.relative_to(ROOT)} 를 읽지 못했다: {e}")


def load_works(order: list[str], decks: list[dict]) -> list[dict]:
    """번호는 순서에서 나온다. hidden 인 작업은 빠지고 번호가 당겨진다."""
    works = []
    for slug in order:
        data = {k: v for k, v in read_toml(CONTENT / "work" / f"{slug}.toml").items()
                if k != "look_back" or any(v.values())}  # 칸만 있고 빈 '돌아보며'는 없는 것으로 본다
        missing = [k for k in NEEDED if k not in data]
        if missing:
            sys.exit(f"content/work/{slug}.toml 에 {', '.join(missing)} 칸이 없다")
        if "picture" not in data and "board" not in data:
            sys.exit(f"content/work/{slug}.toml 에 [picture] 나 [board] 가 있어야 한다")
        if data.get("hidden"):
            continue
        deck = next((d for d in decks if d.get("work") == slug), None)
        two = {k: data[k] for k in ("broken", "rebuilt")}  # 줄 바꿀 자리가 적힌 채로 큰 글자에 쓴다
        works.append({**data, **{k: v.replace(" / ", " ") for k, v in two.items()}, "two": two, "slug": slug, "n": len(works) + 1,
                      "deck": deck, "deck_item": deck and deck["item"]})
    return works


def load_decks(decks: list[dict]) -> list[dict]:
    items = {it["base"]: it for it in json.loads((RETRO / "manifest.json").read_text(encoding="utf-8"))["items"]}
    named = {d["base"] for d in decks}
    for base in items.keys() - named:
        print(f"  ! 덱 '{base}' 의 소개 글이 content/site.toml 에 없어 회고 쪽에서 뺐다", file=sys.stderr)
    for base in named - items.keys():
        print(f"  ! 덱 '{base}' 가 manifest.json 에 없어 뺐다", file=sys.stderr)
    return [{**d, "item": items[d["base"]]} for d in decks if d["base"] in items]


def load_photos(genres: list[dict], start: int) -> tuple[list[dict], dict[str, list[dict]]]:
    """장르마다 장수와 첫 화면에 고른 여섯 장, 행사 묶음마다 든 사진을 사진 사이트의 목록에서 읽는다."""
    js = next((d / "js" for d in PHOTO_DIRS if (d / "js/photos.js").exists()), None)
    if js is None:
        sys.exit("사진 목록(photo/js/photos.js)이 없다")
    text = (js / "photos.js").read_text(encoding="utf-8")
    photos = json.loads(text[text.index("["):text.rindex("]") + 1])
    by_n = {p["n"]: p for p in photos}
    front = [int(n) for n in re.findall(r"\d+", re.sub(r"//.*", "", (js / "home.js").read_text(encoding="utf-8")))]
    out = []
    for i, g in enumerate(genres):
        mine = [p for p in photos if p["category"] == g["category"]]
        out.append({**g, "n": start + i,
                    "total": len(mine), "count": sum(p.get("home") is not False for p in mine),
                    "photos": [by_n[n] for n in front if by_n[n]["category"] == g["category"]]})
    events: dict[str, list[dict]] = {}
    for p in photos:
        if p.get("event"):
            events.setdefault(p["event"], []).append(p)
    return out, events


def load() -> dict:
    site = read_toml(CONTENT / "site.toml")
    decks = load_decks(site["deck"])
    works = load_works(site["works"], decks)
    if len(works) >= site["photo_start"]:
        sys.exit(f"작업이 {len(works)}개라 사진 번호({site['photo_start']})와 겹친다. photo_start 를 올린다")
    genres, events = load_photos(site["genre"], site["photo_start"])
    return {**site, "works": works, "decks": decks, "genres": genres, "events": events,
            "activity": read_toml(CONTENT / "activity.toml")}


def blanks(site: dict) -> list[str]:
    out = []
    for w in site["works"]:
        empty = [label for key, label in WANTED.items() if not w.get(key)]
        empty += ["회고 덱"] if not w["deck"] else []
        if empty:
            out.append(f"  {w['n']} {w['title']}: {', '.join(empty)}")
    if not site["activity"]["next"]:
        out.append("  활동: 앞으로 할 것")
    return out


def main() -> None:
    site = load()
    out = {"index.html": pages.home(site), "activity/index.html": pages.activity(site),
           "projects/retro/index.html": pages.retro(site),
           "portfolio/index.html": sheets.portfolio(site), "cv/index.html": sheets.cv(site),
           **{f"work/{w['slug']}/index.html": pages.work(site, w) for w in site["works"]}}
    for rel, text in out.items():
        path = ROOT / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")
    shown = {w["slug"] for w in site["works"]}
    for old in (ROOT / "work").glob("*/index.html"):
        if old.parent.name not in shown:
            old.unlink()  # 내린 작업의 쪽이 주소로 열리지 않게 지운다
            print(f"build: work/{old.parent.name}/ 를 내렸다")
    print(f"build: {len(out)}쪽, 작업 {len(shown)}개, 회고 덱 {len(site['decks'])}벌")
    empty = blanks(site)
    if empty:
        print("채울 칸\n" + "\n".join(empty))


if __name__ == "__main__":
    main()
