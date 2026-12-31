#!/usr/bin/env python3
"""content/ 의 글과 projects/retro/manifest.json, photo/js 의 목록 → 사이트의 모든 쪽과 첫 화면의 자료(assets/data.js).

  python3 tools/build.py

쪽을 다시 만들고, 아직 비어 있는 칸을 '채울 칸'으로 알려 준다.
표준 라이브러리만 쓴다(파이썬 3.11+). 첫 화면에 새 사진을 고르면 그 사진을 줄일 때만 ffmpeg 을 쓴다.
tools/sync.py 가 덱을 옮긴 뒤 build.main() 을 부른다.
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
import read  # noqa: E402
import selves  # noqa: E402
import sheets  # noqa: E402

CONTENT = ROOT / "content"
RETRO = ROOT / "projects/retro"
PHOTO_DIRS = (ROOT / "photo", ROOT.parent / "site")  # 저장소에서는 photo/, 맥의 작업 폴더에서는 옆의 site/
NEEDED = ("title", "line", "intro", "kind", "broken", "rebuilt", "shift", "shift_note", "flow", "point")
WANTED = {"period": "기간", "role": "맡은 일", "result": "결과", "look_back": "돌아보며"}


def read_toml(path: Path) -> dict:
    try:
        return tomllib.loads(path.read_text(encoding="utf-8"))
    except (OSError, tomllib.TOMLDecodeError) as e:
        sys.exit(f"{path.relative_to(ROOT)} 를 읽지 못했다: {e}")


def load_works(order: list[str], decks: list[dict], people: list[dict]) -> list[dict]:
    """hidden 인 작업은 빠진다. 작업마다 어느 자아의 것인지를 붙인다."""
    owner = {slug: s for s in people for slug in s.get("works", [])}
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
        if slug not in owner:
            sys.exit(f"작업 '{slug}' 가 content/selves.toml 의 어느 자아에도 없다")
        deck = next((d for d in decks if d.get("work") == slug), None)
        works.append({**data, "slug": slug, "self": owner[slug], "deck": deck})
    return works


def load_decks(decks: list[dict]) -> list[dict]:
    items = {it["base"]: it for it in json.loads((RETRO / "manifest.json").read_text(encoding="utf-8"))["items"]}
    named = {d["base"] for d in decks}
    for base in items.keys() - named:
        print(f"  ! 덱 '{base}' 의 소개 글이 content/site.toml 에 없어 회고 쪽에서 뺐다", file=sys.stderr)
    for base in named - items.keys():
        print(f"  ! 덱 '{base}' 가 manifest.json 에 없어 뺐다", file=sys.stderr)
    return [{**d, "item": items[d["base"]]} for d in decks if d["base"] in items]


def load_photos(genres: list[dict]) -> dict:
    """장르마다 장수와 첫 화면에 고른 여섯 장, 행사 묶음마다 든 사진을 사진 사이트의 목록에서 읽는다."""
    folder = next((d for d in PHOTO_DIRS if (d / "js/photos.js").exists()), None)
    if folder is None:
        sys.exit("사진 목록(photo/js/photos.js)이 없다")
    js = folder / "js"
    text = (js / "photos.js").read_text(encoding="utf-8")
    photos = json.loads(text[text.index("["):text.rindex("]") + 1])
    by_n = {p["n"]: p for p in photos}
    front = [int(n) for n in re.findall(r"\d+", re.sub(r"//.*", "", (js / "home.js").read_text(encoding="utf-8")))]
    out = [{**g, "total": sum(p["category"] == g["category"] for p in photos),
            "photos": [by_n[n] for n in front if by_n[n]["category"] == g["category"]]} for g in genres]
    if empty := [g["title"] for g in out if not g["photos"]]:
        sys.exit(f"photo/js/home.js 에 고른 사진이 없는 장르: {', '.join(empty)}")
    events: dict[str, list[dict]] = {}
    for p in photos:
        if p.get("event"):
            events.setdefault(p["event"], []).append(p)
    return {"genres": out, "events": events, "photo_dir": folder}


def load() -> dict:
    site = read_toml(CONTENT / "site.toml")
    people = read_toml(CONTENT / "selves.toml")["self"]
    decks = load_decks(site["deck"])
    return {**site, **load_photos(site["genre"]), "selves": people, "decks": decks, "works": load_works(site["works"], decks, people),
            "activity": read_toml(CONTENT / "activity.toml")}


def blanks(site: dict) -> list[str]:
    out = []
    for w in site["works"]:
        empty = [label for key, label in WANTED.items() if not w.get(key)]
        empty += ["회고 덱"] if not w["deck"] else []
        if empty:
            out.append(f"  {w['title']}: {', '.join(empty)}")
    if not site["activity"]["next"]:
        out.append("  활동: 앞으로 할 것")
    return out


def main() -> None:
    site = load()
    (ROOT / "assets/data.js").write_text(selves.script(site), encoding="utf-8")  # 쪽이 이 파일의 내용에서 주소를 뽑으므로 먼저 쓴다
    out = {"index.html": pages.home(site), "activity/index.html": pages.activity(site),
           "projects/retro/index.html": pages.retro(site),
           "portfolio/index.html": sheets.portfolio(site), "cv/index.html": sheets.cv(site),
           **{f"work/{w['slug']}/index.html": (read if (read.SOURCES / f"{w['slug']}.md").exists() else pages).work(site, w)
              for w in site["works"]}}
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
