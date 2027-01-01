"""컴포넌트를 그리는 함수와 모든 쪽의 틀. 생김새는 assets/parts.css 에 있다. 첫 화면은 같은 이름의 것을 assets/parts.js 가 그린다."""
from __future__ import annotations

import hashlib
import html
import re
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent.parent
FONT_HOST = "https://fastly.jsdelivr.net"

# 캐릭터마다 눈의 자리(그림에 대한 %: 왼쪽, 위, 너비, 높이), 눈높이, 머리 위의 빈 높이. 첫 화면도 data.js 로 이 값을 받는다
TOYS = {
    "project": {"eyes": [34.894, 52.34, 28.156, 12.766], "level": .519, "head": .16},
    "self": {"eyes": [36.028, 58.511, 27.943, 10.638], "level": .487, "head": .112},
    "photo": {"eyes": [38.865, 52.199, 28.085, 12.34], "level": .567, "head": .136},
    "gym": {"eyes": [36.099, 53.121, 27.801, 11.135], "level": .59, "head": .064},
}
# 자리 그림에서 캐릭터가 움직이는 네모와 눈의 자리(그림에 대한 %: 왼쪽, 위, 너비, 높이), 그림의 너비와 높이
ISLES = {
    "project": {"act": [27.778, 30.0, 51.19, 63.333], "eyes": [45.052, 51.042, 12.326, 6.667], "size": [3.6, 3.0]},
    "self": {"act": [26.587, 26.786, 42.361, 52.381], "eyes": [35.069, 50.625, 12.066, 4.688], "size": [3.6, 3.0]},
    "photo": {"act": [27.183, 27.976, 42.857, 52.024], "eyes": [36.806, 49.271, 12.326, 5.521], "size": [3.6, 3.0]},
    "gym": {"act": [25.496, 28.81, 43.452, 53.095], "eyes": [35.59, 49.271, 12.153, 5.417], "size": [3.6, 3.0]},
}
ICONS = {"right": "M5 12h14M13 6l6 6-6 6", "left": "M19 12H5M11 6l-6 6 6 6", "down": "M12 5v14M6 13l6 6 6-6"}
LONE = re.compile(r"(^|[\s(‘“])([가-힣]) (?=[가-힣])")


# ── 글 ──

def esc(s) -> str:
    return html.escape(str(s if s is not None else ""), quote=True)


def say(s) -> str:
    """화면에 읽히는 글. 한 글자 낱말, 괄호, 따옴표 뒤의 조사, 숫자 범위(3–6)가 줄 끝이나 줄 머리에 홀로 남지 않게 붙인다."""
    text = re.sub(r"(?<=[가-힣])(?=\()|(?<=[)’”%])(?=[가-힣])|(?<=\d–)(?=\d)", "\u2060", esc(s))
    text = re.sub(r" (?=[가-힣](?:[,.]|$))", "\u00a0", text)
    return LONE.sub("\\1\\2\u00a0", LONE.sub("\\1\\2\u00a0", text))


# ── 주소와 그림 ──

def asset(rel: str) -> str:
    """고친 파일을 브라우저가 새로 받도록 내용에서 뽑은 값을 주소에 붙인다."""
    digest = hashlib.sha1((ROOT / rel).read_bytes()).hexdigest()[:8]
    return f"/{rel}?v={digest}"


def deck_href(deck: dict, back: str) -> str:
    """덱 보기로 가는 주소. back 은 다 읽고 돌아올 자리다."""
    item, base = deck["item"], "../projects/retro/"
    return ("/viewer/slides.html?" + "&".join([
        f"f={base}{quote(item.get('web') or item.get('pdf') or item['original'])}", f"t={quote(deck['title'])}",
        f"o={base}{quote(item['original'])}", f"p=..{quote(back)}"]))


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


def picture(file: str) -> dict:
    """작업 그림의 주소와 가로세로."""
    w, h = webp_size(ROOT / "assets/work" / file)
    return {"src": asset(f"assets/work/{file}"), "w": w, "h": h}


def image(p: dict, alt: str = "", more: str = "") -> str:
    return f'<img src="{p["src"]}" width="{p["w"]}" height="{p["h"]}" alt="{esc(alt)}"{more}>'


# ── 컴포넌트 ──

def icon(name: str) -> str:
    return f'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="{ICONS[name]}"/></svg>'


def tag(s: dict, href: str = "") -> str:
    inner = esc(s["name"])
    return f'<a class="tag" href="{href}">{inner}</a>' if href else f'<span class="tag">{inner}</span>'


def chips(texts, more: str = "") -> str:
    inner = "".join(f'<span class="chip">{say(t)}</span>' for t in texts if t)
    return f'<p class="chips {more}">{inner}</p>' if inner else ""


def btn(href: str, label: str, more: str = "") -> str:
    return f'<a class="btn {more}" href="{esc(href)}">{esc(label)}<i>{icon("right")}</i></a>'


def dot_btn(href: str, label: str) -> str:
    return f'<a class="dot-btn" href="{href}" aria-label="{esc(label)}">{icon("left")}</a>'


def toy(key: str) -> str:
    t = TOYS[key]
    eyes = ";".join(f"{k}:{v}%" for k, v in zip(("left", "top", "width", "height"), t["eyes"]))
    return (f'<span class="toy" data-toy="{key}" data-look="right" aria-hidden="true"><img src="{asset(f"assets/me/{key}.avif")}" width="1410" height="1410" alt="">'
            f'<i style="{eyes};background-image:url({asset(f"assets/me/{key}-eyes.avif")})"></i></span>')


def everyone() -> str:
    """네 캐릭터가 함께 선 그림. 어느 한 자아의 것이 아닌 쪽에 놓는다."""
    return f'<img class="everyone" src="{asset("assets/me/all.avif")}" width="1824" height="580" alt="">'


def bubble(inner: str, label: str = "") -> str:
    head = f"<small>{esc(label)}</small>" if label else ""
    return f'<div class="bubble tinted">{head}{inner}</div>'


def blocks(rows, more: str = "") -> str:
    """빈 값은 건너뛴다. 공개 쪽에 빈칸을 보이지 않는다."""
    rows = [(k, v) for k, v in rows if v]
    body = "".join(f"<div><dt>{esc(k)}</dt><dd>{say(v)}</dd></div>" for k, v in rows)
    return f'<dl class="blocks {more}" style="--n:{len(rows)}">{body}</dl>' if rows else ""


def facts(rows) -> str:
    return '<dl class="facts">' + "".join(f"<div><dt>{esc(k)}</dt><dd>{say(v)}</dd></div>" for k, v in rows if v) + "</dl>"


def frame(file: str, note: str, key: str, *, near: str = "", stand: str = "", cut: bool = False, ground: str = "", zoom: bool = True) -> str:
    """그림 틀. 누르면 화면 가득 연다(여닫기는 브라우저의 popover 가 한다). near 는 틀 안에만 쓰는 더 당겨 자른 판이다."""
    big, small = picture(file), picture(near or file)
    dark = ' data-full' if re.match("#[0-7]", ground) else ""
    style = f'--ar:{small["w"] / small["h"]:.3f}' + (f";--ground:{ground}" if ground else "")
    img = image(small, more=' loading="lazy"')
    if zoom:
        mat = f'<button type="button" class="zoom" popovertarget="{key}" aria-label="크게 보기: {esc(note)}">{img}</button>'
        full = (f'<div class="large" id="{key}" popover><button type="button" popovertarget="{key}" popovertargetaction="hide">닫기</button>'
                f'{image(big, note, " loading=lazy")}</div>')
    else:
        mat, full = f'<span class="zoom">{img}</span>', ""
    return (f'<figure class="frame {stand} {"tint" if cut else ""}" style="{style}"{dark}><div class="mat">{mat}</div>'
            f'<figcaption>{say(note)}</figcaption>{full}</figure>')


def board(b: dict) -> str:
    """그림으로 보일 수 없는 작업에 놓는 구조 그림."""
    steps = "".join(f"<li><b>{esc(k)}</b>{say(v)}</li>" for k, v in b["steps"])
    cards = "".join(f'<li><b class="t4">{esc(k)}</b>{say(v)}</li>' for k, v in b["cards"])
    note = f'<figcaption>{say(b["note"])}</figcaption>'
    return f'<figure class="frame board"><div class="mat"><p class="t3">{esc(b["title"])}</p><ol>{steps}</ol><ul>{cards}</ul></div>{note}</figure>'


def dots(d: dict | None) -> str:
    """전체 가운데 몇인지를 동그라미로 센 그림."""
    if not d:
        return ""
    row = '<i class="on"></i>' * d["on"] + "<i></i>" * (d["total"] - d["on"])
    return f'<figure class="dots"><span aria-hidden="true">{row}</span><figcaption>{say(d["note"])}</figcaption></figure>'


def flow(f: dict, *, cut: bool = False) -> str:
    """처음과 끝이 같은 흐름. cut 이면 가운데가 끊긴 상태를, 아니면 그 사이를 채운 단계를 그린다."""
    middle = [("gap", f["gap"])] if cut else [("new", t) for t in f["new"]]
    rows = [("end", f["from"]), *middle, ("end", f["to"])]
    return '<ol class="flow">' + "".join(f'<li class="{kind}">{say(text)}</li>' for kind, text in rows) + "</ol>"


def cover(w: dict) -> str:
    """작업을 대신하는 그림. 그림이 없으면 그 작업에 이미 있는 말을 놓는다."""
    p = w.get("picture")
    if p:
        return f'<span class="cover {"sits" if p.get("cut") else ""}">{image(picture(p.get("near", p["file"])), more=" loading=lazy")}</span>'
    return f'<span class="cover word">{"".join(f"<i>{esc(k)}</i>" for k, _ in w["board"]["steps"])}</span>'


def card(href: str, pic: str, title: str, line: str, bits=(), more: str = "") -> str:
    """가로형 작업 카드."""
    inner = "".join(f'<span class="chip">{say(t)}</span>' for t in bits if t)
    return (f'<a class="work" href="{href}"{more}>{pic}<span class="txt"><b class="t3">{esc(title)}</b><span>{say(line)}</span>'
            f'<span class="chips">{inner}</span></span><i class="dot-btn">{icon("right")}</i></a>')


def steps(rows) -> str:
    return '<ol class="steps">' + "".join(f'<li><a href="#{key}">{esc(name)}</a></li>' for name, key in rows) + "</ol>"


# ── 쪽의 틀 ──

def header(site: dict, path: str, tone: str) -> str:
    """모든 쪽의 맨 위. 왼쪽은 이름, 가운데는 자아 넷, 오른쪽은 바로 가기."""
    here = lambda s: ' aria-current="true"' if s["id"] == tone and path != "/" else ""
    faces = "".join(f'<a href="{s.get("href") or "/#/" + s["id"]}" title="{esc(s["name"])}" aria-label="{esc(s["name"])}"{here(s)}>'
                    f'<img class="face" src="{asset("assets/me/" + s["id"] + "-face.webp")}" width="120" height="120" alt=""></a>' for s in site["selves"])
    outs = "".join(f'<a href="{href}"{" aria-current=page" if href == path else ""}>{label}</a>' for label, href in (
        ("프로젝트", "/#/project"), ("포트폴리오", "/portfolio/"), ("CV", "/cv/"), ("메일", f"mailto:{esc(site['email'])}")))
    return f"""<header class="top">
<a class="home" href="{"#/" if path == "/" else "/"}">{esc(site["name"])}</a>
<nav class="switch" aria-label="자아">{faces}</nav>
<nav class="out" aria-label="바로 가기">{outs}</nav>
</header>"""


def foot(site: dict) -> str:
    mail = esc(site["email"])
    links = "".join(f'<a href="{href}">{label}</a>' for label, href in (
        ("프로젝트", "/#/project"), ("사진", "/photo/"), ("회고", "/projects/retro/"), ("활동", "/activity/"), ("포트폴리오", "/portfolio/"), ("CV", "/cv/")))
    return f'<footer class="foot"><a class="mail" href="mailto:{mail}">{mail}</a><nav aria-label="다른 쪽">{links}</nav></footer>'


def page(site: dict, *, title: str, desc: str, path: str, body: str, tone: str, css: tuple[str, ...], js: tuple[str, ...], extra: str = "") -> str:
    full = site["name"] if path == "/" else f"{title} | {site['name']}"
    sheets = "\n".join(f'<link rel="stylesheet" href="{asset(f"assets/{name}")}">' for name in css)
    scripts = "\n".join(f'<script src="{asset(f"assets/{name}")}" defer></script>' for name in js)
    return f"""<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{esc(full)}</title>
<meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{site['url']}{path}">
<meta property="og:type" content="website">
<meta property="og:title" content="{esc(full)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{site['url']}{path}">
<meta property="og:image" content="{site['url']}{asset("assets/og.png")}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="{asset("assets/icon.png")}">
<link rel="apple-touch-icon" href="{asset("assets/icon.png")}">
<link rel="preconnect" href="{FONT_HOST}" crossorigin>
{sheets}
{extra}{scripts}
</head>
<body data-tone="{tone}">
{header(site, path, tone)}
{body}
</body>
</html>
"""
