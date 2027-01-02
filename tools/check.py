#!/usr/bin/env python3
"""올리기 전에 만든 쪽과 첫 화면의 자료(assets/data.js)를 훑는다. 깨진 링크, 없는 그림, 겹친 id, 대체 글 없는 그림을 찾으면 1 로 끝난다.

  python3 tools/check.py [사이트 폴더]
"""
from __future__ import annotations

import json
import os
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import parse_qs, unquote, urljoin, urlsplit

ROOT = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).parent.parent).resolve()
SITE = "https://silverhoo.github.io"
MADE = ["index.html", "404.html", "activity/index.html", "projects/retro/index.html", "portfolio/index.html", "cv/index.html"]


class Page(HTMLParser):
    def __init__(self, text: str):
        super().__init__()
        self.links, self.ids, self.bad = [], [], []
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        self.links += [a[k] for k in ("href", "src") if a.get(k)]
        self.links += [s.split()[0] for s in (a.get("srcset") or "").split(",") if s.strip()]
        self.links += [a["content"]] if a.get("property") == "og:image" else []
        self.links += ["#" + a["popovertarget"]] if a.get("popovertarget") else []
        self.ids += [a["id"]] if "id" in a else []
        if tag == "img" and "alt" not in a:
            self.bad.append(f"대체 글이 없는 그림 {a.get('src')}")


def target(url: str) -> Path:
    path = ROOT / unquote(urlsplit(url).path).lstrip("/")
    return path / "index.html" if path.is_dir() or url.split("?")[0].endswith("/") else path


def exists(path: Path) -> bool:
    """맥은 파일 이름의 대소문자를 가리지 않지만 GitHub Pages 는 가린다."""
    return path.exists() and all(p.name in os.listdir(p.parent) for p in (path, *path.parents) if ROOT in p.parents)


def data() -> dict:
    text = (ROOT / "assets/data.js").read_text(encoding="utf-8")
    return json.loads(text[text.index("{"):text.rindex("}") + 1])


def strings(value) -> list[str]:
    """자료 안의 모든 글. 주소는 그 가운데 / 로 시작하는 것이다."""
    if isinstance(value, dict):
        value = list(value.values())
    return [value] if isinstance(value, str) else [s for v in value for s in strings(v)] if isinstance(value, list) else []


def screens() -> set[str]:
    """첫 화면 안의 자리. #/ 뒤에 자아, 작업이 온다."""
    return {"/", "/all", "/project/end"} | {p for s in data()["selves"] for p in (f"/{s['id']}", *(f"/{s['id']}/{i['id']}" for i in s["items"]))}


def check(rel: str) -> list[str]:
    page = Page((ROOT / rel).read_text(encoding="utf-8"))
    bad = page.bad + [f"겹친 id {i}" for i in sorted({i for i in page.ids if page.ids.count(i) > 1})]
    return bad + follow("/" + rel.removesuffix("index.html"), page.links)


def follow(base: str, links: list[str]) -> list[str]:
    bad = []
    for link in dict.fromkeys(links):
        url = urljoin(base, link.removeprefix(SITE) or "/")
        if urlsplit(url).scheme or link.startswith("//"):
            continue
        file = target(url)
        if "/viewer/" in url:  # 덱 보기는 주소 안에 PDF 자리와 돌아올 자리를 들고 있다
            q = parse_qs(urlsplit(url).query)
            bad += follow("/viewer/", [q[k][0] for k in ("f", "o", "p") if k in q])
        bad += [] if exists(file) else [f"없는 파일 {file.relative_to(ROOT)} ← {link}"]
        part = unquote(urlsplit(url).fragment)
        if part.startswith("/"):
            bad += [] if file == ROOT / "index.html" and part in screens() else [f"없는 화면 {link}"]
        elif part and exists(file) and part not in Page(file.read_text(encoding="utf-8")).ids:
            bad.append(f"없는 자리 {link}")
    return bad


if __name__ == "__main__":
    pages = MADE + sorted(str(p.relative_to(ROOT)) for p in (ROOT / "work").glob("*/index.html"))
    found = {rel: check(rel) for rel in pages}
    found["assets/data.js"] = follow("/", [s for s in strings(data()) if s.startswith("/")])
    for rel, bad in found.items():
        print(*[f"{rel}: {b}" for b in bad], sep="\n", end="\n" if bad else "")
    print(f"check: {len(pages)}쪽, 문제 {sum(map(len, found.values()))}개")
    sys.exit(any(found.values()))
