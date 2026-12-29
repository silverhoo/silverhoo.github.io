"""모든 쪽이 함께 쓰는 조각 — 머리, 번호 줄, 메뉴, 끊긴 선, 작업의 색과 그림, 흐름 그림."""
from __future__ import annotations

import hashlib
import html
import re
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent.parent
FONTS = ("https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@300;400"
         "&family=IBM+Plex+Sans+KR:wght@400;500;600&display=swap")
ICON = ("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Ccircle cx='16' "
        "cy='16' r='13' fill='%23fff' stroke='%23111' stroke-width='2.5'/%3E%3C/svg%3E")

# 끊긴 선. 가운데 조각(.mid)이 그어지면 이어진다.
GLYPH = ('<svg class="glyph" viewBox="0 0 88 16" width="88" height="16" aria-hidden="true">'
         '<circle cx="8" cy="8" r="6"/><circle cx="80" cy="8" r="6"/>'
         '<path d="M14 8H32"/><path d="M56 8H74"/><path class="mid" d="M32 8H56" pathLength="1"/></svg>')

# 두 문장 사이의 끊긴 선. 자리에 맞춰 길어지고, 가운데 조각이 그어지면 이어진다.
WIRE = '<i class="wire" aria-hidden="true"><i></i><i></i><i></i></i>'


def esc(s) -> str:
    return html.escape(str(s if s is not None else ""), quote=True)


def prose(s) -> str:
    """이어 읽는 글. 괄호, 따옴표 뒤의 조사와 숫자 범위(3–6)가 다음 줄 머리로 떨어지지 않게 붙인다."""
    return re.sub(r"(?<=[가-힣])(?=\()|(?<=[)’])(?=[가-힣])|(?<=\d–)(?=\d)", "\u2060", esc(s))


def lines(s: str) -> str:
    """큰 글자로 쓰는 문장. 적어 둔 자리( / )에서 줄을 바꾼다."""
    return esc(s).replace(" / ", " <br>")


def asset(rel: str) -> str:
    """고친 파일을 브라우저가 새로 받도록 내용에서 뽑은 값을 주소에 붙인다."""
    digest = hashlib.sha1((ROOT / rel).read_bytes()).hexdigest()[:8]
    return f"/{rel}?v={digest}"


def deck_href(deck: dict, item: dict, back: str) -> str:
    view = item.get("web") or item.get("pdf") or item["original"]
    base = "../projects/retro/"
    return ("/viewer/slides.html?" + "&".join([
        f"f={base}{quote(view)}", f"t={quote(deck['title'])}",
        f"o={base}{quote(item['original'])}", f"p=..{back}"]))


def tone(work: dict) -> str:
    """작업의 바탕색과 그 위의 글자색. 색이 깔리는 자리의 style 에 넣는다."""
    return f'--tone:{work["tone"]};--on:{work["ink"]}'


def menu(site: dict, here: str) -> str:
    items = [("작업", f"/#{site['works'][0]['slug']}"), ("사진", "/photo/"), ("회고", "/projects/retro/"),
             ("활동", "/activity/"), ("포트폴리오", "/portfolio/"), ("CV", "/cv/")]
    links = "".join(
        f'<a href="{href}"{" aria-current=page" if href == here else ""}>{esc(label)}</a>' for label, href in items)
    return f'<nav class="menu" id="menu" aria-label="메뉴" popover>{links}</nav>'


def rail(site: dict, *, home: bool = False, work: dict | None = None) -> str:
    """0부터 23까지의 번호 줄. 홈에서는 그 자리로, 다른 쪽에서는 그 쪽으로 간다."""
    def item(n, key, title, href, sub="", current=False, w=None):
        here = ' aria-current="page"' if current else ""
        color = f' style="{tone(w)}"' if w else ""  # 동그라미가 이 번호에 오면 그 작업의 색으로 찬다
        return (f'<li><a href="{href}" data-to="{key}"{here}{color}><span class="n">{n}</span>'
                f'<span class="t">{esc(title)}</span></a>{sub}</li>')

    steps = [(p["stage"], f"p{i}") for i, p in enumerate(work["point"], 1)] if work else []
    if work and "look_back" in work:
        steps.append(("돌아보며", "back"))
    rows = [item(0, "intro", "소개", "#intro" if home else "/")]
    for w in site["works"]:
        current = work is not None and w["slug"] == work["slug"]
        sub = ""
        if current:
            sub = "<ol>" + "".join(item(f"{w['n']}.{i}", key, stage, f"#{key}", w=w)
                                   for i, (stage, key) in enumerate(steps, 1)) + "</ol>"
        href = f"#{w['slug']}" if home else f"/work/{w['slug']}/"
        rows.append(item(w["n"], w["slug"], w["title"], href, sub, current, w))
    empty = [f'<li class="empty" aria-hidden="true"><span class="n">{n}</span></li>'
             for n in range(len(site["works"]) + 1, site["photo_start"])]
    photos = [item(g["n"], g["slug"], g["title"], ("#" if home else "/#") + g["slug"]) for g in site["genres"]]
    size = f"--filled:{len(rows) + len(steps) + len(photos)};--empties:{max(len(empty), 1)}"  # 줄 높이는 창 높이를 이 수로 나눈다
    return (f'<nav class="rail" aria-label="번호" style="{size}"><div class="rail-in"><span class="dot" aria-hidden="true"></span>'
            f'<ol>{"".join(rows + empty + photos)}</ol></div></nav>')


def flow(work: dict, *, row: bool = False, state: str = "new") -> str:
    """끊긴 상태와 다시 짠 구조를 같은 자리에 그린 그림. state 가 cut 이면 끊긴 상태에서 시작한다."""
    f = work["flow"]
    nodes = [("end", f["from"]), *(("new", t) for t in f["new"]), ("end", f["to"])]
    lis = "".join(f'<li class="{kind}" style="--i:{i}"><span>{esc(text)}</span></li>'
                  for i, (kind, text) in enumerate(nodes))
    return (f'<div class="flow{" is-row" if row else ""}" style="--n:{len(nodes)}" data-state="{state}"><ol>{lis}</ol>'
            f'<p class="gap"><span class="sr">끊긴 곳: </span>{esc(f["gap"])}</p></div>')


def art(work: dict, *, near: bool = False, eager: bool = False, alt: str = "") -> str:
    """작업의 대표 그림. 바로 옆 글이 그림을 설명하는 자리에서는 대체 글을 비워 두 번 읽히지 않게 한다."""
    pic = work.get("picture")
    if not pic:
        return board(work["board"])
    src, w, h = picture(pic.get("near", pic["file"]) if near else pic["file"])
    kind = " ".join(k for k in ("cut", "bleed", "dense") if pic.get(k))
    cut = f' class="{kind}"' if kind else ""
    load = "" if eager else ' loading="lazy"'
    # 그림보다 긴 자리에서는 양옆을 자르지 않고 아래를 그림의 바탕색으로 잇는다
    fill = f' style="background:{pic["fill"]};object-fit:contain"' if pic.get("fill") else ""
    return f'<img{cut}{fill} src="{src}" width="{w}" height="{h}" alt="{esc(alt)}"{load}>'


def picture(file: str) -> tuple[str, int, int]:
    """작업 그림의 주소와 가로세로."""
    return f"/assets/work/{file}", *webp_size(ROOT / "assets/work" / file)


def caption(note: str, key: str = "", file: str = "") -> tuple[str, str]:
    """화면 가득 여는 그림과 그림 설명. file 이 없으면 설명만 있다(여닫기는 브라우저의 popover 가 한다)."""
    if not file:
        return "", esc(note)
    src, w, h = picture(file)
    big = (f'<div class="large" id="{key}" popover><button type="button" popovertarget="{key}">닫기</button>'
           f'<img src="{src}" width="{w}" height="{h}" alt="{esc(note)}" style="--w:{w}" loading="lazy"></div>')
    return big, f'{esc(note)} <button class="enlarge" type="button" popovertarget="{key}">크게 보기</button>'


def board(b: dict) -> str:
    """그림으로 보일 수 없는 작업에 놓는 구조 그림."""
    steps = "".join(f"<li><b>{esc(k)}</b><span>{esc(v)}</span></li>" for k, v in b["steps"])
    stops = f'<p class="stops" aria-hidden="true">{"<i></i>" * len(b["steps"])}</p>'  # 첫 카드는 따로, 둘째 카드는 한 줄로 이어진 상황
    cards = "".join(f"<li><b>{esc(k)}</b><span>{esc(v)}</span>{stops}</li>" for k, v in b["cards"])
    return f'<div class="board"><p>{esc(b["title"])}</p><ol>{steps}</ol><ul>{cards}</ul></div>'


def dots(d: dict) -> str:
    """전체 가운데 몇인지를 큰 숫자와 동그라미로 센 그림. 숫자는 설명에도 있으므로 그림은 읽지 않는다."""
    row = '<i class="on"></i>' * d["on"] + "<i></i>" * (d["total"] - d["on"])
    return (f'<figure class="dots"><p class="n" aria-hidden="true"><b>{d["on"]}</b>/{d["total"]}</p>'
            f'<div aria-hidden="true">{row}</div><figcaption>{esc(d["note"])}</figcaption></figure>')


def webp_size(path: Path) -> tuple[int, int]:
    """WebP 머리에서 가로세로를 읽는다(그림이 늦게 와도 자리가 밀리지 않게)."""
    b = path.read_bytes()[:30]
    if b[12:16] == b"VP8 ":
        return int.from_bytes(b[26:28], "little") & 0x3FFF, int.from_bytes(b[28:30], "little") & 0x3FFF
    if b[12:16] == b"VP8L":
        bits = int.from_bytes(b[21:25], "little")
        return (bits & 0x3FFF) + 1, ((bits >> 14) & 0x3FFF) + 1
    if b[12:16] == b"VP8X":
        return int.from_bytes(b[24:27], "little") + 1, int.from_bytes(b[27:30], "little") + 1
    raise ValueError(f"WebP 가 아니다: {path}")


def page(site: dict, *, title: str, desc: str, path: str, body: str, nav: str = "", cls: str = "", paper: str = "") -> str:
    full = site["name"] if path == "/" else f"{title} | {site['name']}"
    bar = (f'<div class="bar">{nav}<button class="menu-button" type="button" popovertarget="menu"><span>메뉴</span><span>닫기</span></button></div>'
           if nav else "")
    if paper:  # 종이로 저장하는 쪽
        paper = (f'<link rel="stylesheet" href="{asset("assets/print.css")}">\n'
                 f'<style>@page {{ size: {paper}; }}</style>\n')
    return f"""<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{esc(full)}</title>
<meta name="description" content="{esc(desc)}">
<meta name="theme-color" content="#ffffff">
<link rel="canonical" href="{site['url']}{path}">
<meta property="og:type" content="website">
<meta property="og:title" content="{esc(full)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{site['url']}{path}">
<meta property="og:image" content="{site['url']}/assets/og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="{ICON}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="{esc(FONTS)}">
<link rel="stylesheet" href="{asset('assets/home.css')}">
{paper}<script>(c=>{{c.add('js');try{{sessionStorage.seen&&c.add('seen')}}catch{{}}}})(document.documentElement.classList)</script>
</head>
<body class="{cls}">
<a class="skip" href="#main">본문으로 가기</a>
<header class="top"><a class="name" href="/">{esc(site['name'])}</a>{menu(site, path)}</header>
{bar}
<main id="main">
{body}
</main>
{foot(site)}
<script src="{asset('assets/home.js')}" defer></script>
</body>
</html>
"""


def foot(site: dict) -> str:
    mail = esc(site["email"])
    return (f'<footer class="foot"><a class="mail" href="mailto:{mail}">{mail}</a>'
            '<p><a href="/portfolio/">포트폴리오</a><a href="/cv/">CV</a><a href="/photo/">사진</a>'
            '<a href="#main">맨 위로</a></p></footer>')
