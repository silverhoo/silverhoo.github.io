#!/usr/bin/env python3
"""올리기 전에 만든 쪽을 훑는다. 깨진 링크, 없는 그림, 겹친 id, 대체 글 없는 그림을 찾으면 1 로 끝난다.

  python3 tools/check.py [사이트 폴더]
"""
from __future__ import annotations

import os
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import parse_qs, unquote, urljoin, urlsplit

ROOT = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).parent.parent).resolve()
SITE = "https://silverhoo.github.io"
MADE = ["index.html", "activity/index.html", "projects/retro/index.html", "portfolio/index.html", "cv/index.html"]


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


def check(rel: str) -> list[str]:
    page = Page((ROOT / rel).read_text(encoding="utf-8"))
    bad = page.bad + [f"겹친 id {i}" for i in sorted({i for i in page.ids if page.ids.count(i) > 1})]
    base = "/" + rel.removesuffix("index.html")
    for link in dict.fromkeys(page.links):
        url = urljoin(base, link.removeprefix(SITE) or "/")
        if urlsplit(url).scheme or link.startswith("//"):
            continue
        files = [target(url)]
        if "/viewer/" in url:  # 덱 보기는 주소 안에 PDF 자리를 들고 있다
            q = parse_qs(urlsplit(url).query)
            files += [target(urljoin("/viewer/", q[k][0])) for k in ("f", "o", "p") if k in q]
        bad += [f"없는 파일 {f.relative_to(ROOT)} ← {link}" for f in files if not exists(f)]
        part = urlsplit(url).fragment
        if part and exists(files[0]) and part not in Page(files[0].read_text(encoding="utf-8")).ids:
            bad.append(f"없는 자리 {link}")
    return bad


if __name__ == "__main__":
    pages = MADE + sorted(str(p.relative_to(ROOT)) for p in (ROOT / "work").glob("*/index.html"))
    found = {rel: check(rel) for rel in pages}
    for rel, bad in found.items():
        print(*[f"{rel}: {b}" for b in bad], sep="\n", end="\n" if bad else "")
    print(f"check: {len(pages)}쪽, 문제 {sum(map(len, found.values()))}개")
    sys.exit(any(found.values()))
