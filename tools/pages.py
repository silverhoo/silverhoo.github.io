"""읽는 쪽. 첫 화면, 작업 소개, 활동, 회고."""
from __future__ import annotations

from parts import (asset, blocks, board, btn, bubble, card, chips, cover, deck_href, dot_btn, dots, esc, everyone, facts, flow, foot,
                   frame, header, image, page, picture, say, steps, tag, toy)
from selves import said
import rooms

WIDE = 2.1  # 이보다 납작한 그림은 글 옆에 두면 글씨가 안 보여 위에 넓게 놓는다. assets/panels.js 와 같은 값이다
SHEETS, SCRIPTS = ("parts.css", "panels.css", "pages.css"), ("pages.js",)


def inner(site: dict, *, title: str, desc: str, path: str, body: str, tone: str, css: tuple[str, ...] = SHEETS, js: tuple[str, ...] = SCRIPTS) -> str:
    """첫 화면을 뺀 모든 읽는 쪽. 위에 방 하나가 있고 그 아래로 흰 종이가 이어진다."""
    return page(site, title=title, desc=desc, path=path, tone=tone, css=css, js=js,
                body=f'<main id="main">\n{body}\n</main>\n{foot(site)}')


def room(left: str, right: str, *, back: tuple[str, str], label: str = "", cls: str = "") -> str:
    return f"""<header class="stage room {cls}" id="top">
<div class="side">{dot_btn(*back)}{label}</div>
<div class="say">{left}</div>
{right}
</header>"""


# ── 첫 화면 ──

def home(site: dict) -> str:
    """첫 페이지, 네 문, 전시장. 이름과 작품은 assets/home.js 가 data.js 에서 채운다. 자바스크립트가 꺼져 있으면 작업과 쪽의 목록만 보인다."""
    works = "".join(f'<li><a href="/work/{w["slug"]}/">{esc(w["title"])}</a>: {say(w["line"])}</li>' for w in site["works"])
    art = lambda name: asset(f"assets/home/{name}")
    body = f"""<main>
<section class="intro" aria-label="소개">
<img class="wall" src="{art("intro-wall.avif")}" alt=""><i class="disc"></i>
<div class="me" aria-hidden="true"><canvas></canvas></div>
<p class="name" aria-hidden="true"><span class="line"></span></p>
<div class="who"><h1>{say(said(site))}</h1></div>
<p class="where">{esc(site["where"])}</p>
<a class="latest" href="/#/project/{site["works"][0]["slug"]}"><span><img src="{art(site["works"][0]["slug"] + "-wide.avif")}" alt=""></span><em>프로젝트</em><b>{esc(site["works"][0]["title"])}</b></a>
<a class="enter" href="#/all">Enter</a>
</section>
<section class="front" aria-label="네 가지 활동" hidden>
<div class="set"><video src="{art("front.mp4")}" poster="{art("front.avif")}" muted loop playsinline aria-hidden="true"></video><ul class="doors"></ul></div>
</section>
<section class="hall" aria-label="프로젝트" hidden>
<ol class="track"></ol>
<div class="actor" aria-hidden="true"><canvas></canvas></div>
<nav class="thumbs" aria-label="프로젝트 고르기"></nav>
</section>
{rooms.study(site)}
{rooms.gym()}
</main>
<noscript><style>html, body {{ height: auto; overflow: auto; }} .intro {{ display: none; }} .plain {{ padding: 88px 32px; line-height: 1.8; }} .plain a {{ text-decoration: underline; }} footer a {{ margin-right: 1em; }}</style>
<div class="plain"><p>{say(said(site))}</p><ul>{works}</ul>{foot(site)}</div></noscript>"""
    code = f"""<script type="importmap">{{"imports": {{"/assets/intro.js": "{asset("assets/intro.js")}"}}}}</script>
<script src="{asset("assets/data.js")}" defer></script>
<script type="module" src="{asset("assets/home.js")}"></script>
"""
    return page(site, title=site["name"], desc=said(site), path="/", tone="project", body=body, css=("home.css",), js=(), extra=code)


def lost(site: dict) -> str:
    """없는 주소를 열었을 때 GitHub Pages 가 보여 주는 쪽."""
    return page(site, title="없는 쪽", desc="이 주소에는 쪽이 없습니다.", path="/404.html", tone="all", body=rooms.lost(), css=("home.css",), js=()).replace("<body ", '<body data-at="lost" ')


# ── 작업 소개 ──

def work(site: dict, w: dict) -> str:
    s = w["self"]
    scenes = [("한눈에", "top"), *((p["stage"], f"p{i}") for i, p in enumerate(w["point"], 1))]
    scenes += [("돌아보며", "back")] if w.get("look_back") else []
    left = (f'<h1 class="t1">{esc(w["title"])}</h1><p class="t4">{say(w["line"])}</p>'
            + chips(dict.fromkeys([w["kind"], w.get("period"), w.get("result")]), "wall"))
    body = "\n".join([
        room(left, big_picture(w) + toy(s["id"]), back=(f"/#/{s['id']}", f"{s['name']}에서 보기"), label=tag(s, f"/#/{s['id']}")),
        f'<nav class="bar" aria-label="이 쪽의 차례">{steps(scenes)}</nav>',
        f'<section class="panel brief" aria-label="작업 소개"><p class="t4">{say(w["intro"])}</p>'
        + facts([("맡은 일", w.get("role")), ("협업", w.get("team")), ("방법", w.get("methods"))]) + "</section>",
        turn(w), *(point(i, p) for i, p in enumerate(w["point"], 1)), look_back(w), beside(site, w)])
    return inner(site, title=w["title"], desc=f"{w['line']}. {w['broken']}. {w['rebuilt']}.", path=f"/work/{w['slug']}/", body=body, tone=s["id"])


def big_picture(w: dict) -> str:
    p = w.get("picture")
    if not p:
        return board(w["board"])
    return frame(p["file"], p["alt"], f"large-{w['slug']}", near=p.get("near", ""), stand=p.get("stand", ""), cut=p.get("cut", False), ground=p.get("ground", ""))


def turn(w: dict) -> str:
    """끊긴 상태와 다시 짠 구조를 위아래에 놓고, 그 아래에 바꾼 기준을 적는다."""
    a, b = w["shift"]
    rows = "".join(f'<div class="{cls}"><p class="chip">{label}</p><p class="t3">{say(text)}</p>{flow(w["flow"], cut=cut)}</div>'
                   for cls, label, text, cut in (("cut", "끊긴 곳", w["broken"], True), ("new", "다시 짠 구조", w["rebuilt"], False)))
    return f"""<section class="panel turn" aria-label="끊긴 곳과 다시 짠 구조">
{rows}
<h2 class="shift t1"><span><small>처음 기준</small><s>{say(a)}</s></span><span><small>바꾼 기준</small>{say(b)}</span></h2><p class="t4 why">{say(w["shift_note"])}</p>
</section>"""


def point(i: int, p: dict) -> str:
    """단계 하나. 놓는 꼴은 첫 화면의 장면과 같다(assets/panels.js 의 point)."""
    first, *more = p.get("shot") or [None]
    size = first and picture(first["file"])
    kind = "alone" if not first else "above" if size["w"] / size["h"] > WIDE else "beside"
    kind += " counted" if not first and p.get("dots") else ""
    rows = [("상황", p["situation"]), ("막힌 곳", p["stuck"]), ("한 일", p["did"])]
    learned = (dots(p.get("dots")) if first else "") + f'<p class="t4">{say(p["learned"])}</p>'
    return f"""<section class="panel point {kind}" id="p{i}" aria-labelledby="t-p{i}">
<div class="head"><p class="chip">{esc(p["stage"])}</p><h2 class="{"t2" if first else "t1"}" id="t-p{i}">{say(p["title"])}</h2></div>
{"" if first else dots(p.get("dots"))}{blocks(rows, "" if first else "cards linked tall")}
{shot(first, f"p{i}-1") if first else ""}{bubble(learned, "알게 된 것")}{"".join(shot(s, f"p{i}-{k}") for k, s in enumerate(more, 2))}
</section>"""


def shot(s: dict, key: str) -> str:
    return frame(s["file"], s["note"], key, ground=s.get("ground", ""), zoom=s.get("enlarge", True))


def look_back(w: dict) -> str:
    back = w.get("look_back")
    if not back:
        return ""
    deck = btn(deck_href(w["deck"], f"/work/{w['slug']}/"), f'회고 {w["deck"]["item"]["pages"]}쪽 읽기') if w["deck"] else ""
    return f"""<section class="panel back" id="back" aria-labelledby="t-back">
<h2 class="t2" id="t-back">돌아보며</h2>
{blocks([("잘한 점", back.get("good")), ("부족한 점", back.get("lacking")), ("보완할 것", back.get("next"))], "cards")}
<p class="links">{deck}</p>
</section>"""


def beside(site: dict, w: dict) -> str:
    """글을 다 읽으면 전시장의 다음 그림 앞에 선다. 마지막 작품 다음은 전시장의 끝이다."""
    works, at = site["works"], site["works"].index(w)
    last = at + 1 == len(works)
    slug, name, line, kind = ("end", "전시장의 끝", "메일, 포트폴리오, CV", "") if last else [works[at + 1][k] for k in ("slug", "title", "line", "kind")]
    art = "" if last else f'<span class="art"><img src="{asset(f"assets/home/{slug}-wide.avif")}" alt="" loading="lazy"></span>'
    href = "/#/project/end" if last else f"/work/{slug}/"
    before = f'<a class="before" href="/work/{works[at - 1]["slug"]}/">이전 작품<b>{esc(works[at - 1]["title"])}</b></a>' if at else '<a class="before" href="/#/project/cup">전시장으로</a>'
    return f"""<nav class="onward" aria-label="이전과 다음"><a class="bay" href="{href}"><img src="{asset(f"assets/home/wide-{slug}.avif")}" alt="" loading="lazy">{art}
<img class="walker" src="{asset("assets/home/walker.webp")}" alt="" loading="lazy"><span class="label"><small>{"" if last else "다음 작품"}</small><b>{esc(name)}</b><span>{say(line)}</span><em>{esc(kind)}</em></span></a>{before}</nav>"""


# ── 활동 ──

def activity(site: dict) -> str:
    a = site["activity"]
    left = '<h1 class="t1">활동</h1>' + "".join(f"<p>{say(t)}</p>" for t in a["about"])
    projects, *photos = a["group"]
    coming = f'<section class="panel rows"><h2 class="t2">앞으로 할 것</h2><ul>{"".join(f"<li><b>{say(t)}</b></li>" for t in a["next"])}</ul></section>' if a["next"] else ""
    news = "".join(f'<li><span class="chip">{esc(n["when"])}</span><b>{say(n["what"])}</b></li>' for n in a["news"])
    body = "\n".join([
        room(left, "", back=("/#/all", "첫 화면"), cls="low scene people"),
        f'<section class="panel rows"><h2 class="t2">수상</h2>{done(site, a["award"])}</section>',
        f'<section class="panel rows"><h2 class="t2">해 온 일</h2><h3 class="t4">{esc(projects["title"])}</h3>{done(site, projects["items"])}'
        f'<div class="jobs">{"".join(group(site, g) for g in photos)}</div></section>',
        coming, interests(a),
        f'<section class="panel rows"><h2 class="t2">근황</h2><ul>{news}</ul></section>'])
    return inner(site, title="활동", desc=a["interest"], path="/activity/", body=body, tone="all")


def group(site: dict, g: dict) -> str:
    return f'<section><h3 class="t4">{esc(g["title"].removeprefix("사진, "))} 사진</h3>{done(site, g["items"])}</section>'


def done(site: dict, items: list[dict]) -> str:
    """때와 한 일. 작업이나 사진 묶음이 있는 활동은 그 자리로 이어진다."""
    rows = ""
    for x in items:
        w = next((w for w in site["works"] if w["slug"] == x.get("work")), None)
        shots = site["events"].get(x.get("event"), [])
        more = ""
        if w:
            more = f'<a class="more" href="/work/{w["slug"]}/">작업 보기</a>'
        elif shots:
            more = (f'<a class="more" href="/photo/?event={x["event"]}"><img src="/photo/{shots[0]["thumb"]}" width="{shots[0]["w"]}" height="{shots[0]["h"]}" '
                    f'alt="" loading="lazy"><span><span class="sr">{esc(x["what"])} </span>{len(shots)}장</span></a>')
        when = f'<span class="chip">{esc(x["when"])}</span>' if x.get("when") else "<span></span>"
        note = f'<em>{say(x["note"])}</em>' if x.get("note") else ""
        rows += f'<li>{when}<b>{say(x["what"])}</b>{note}{more}</li>'
    return f"<ul>{rows}</ul>"


def interests(a: dict) -> str:
    areas = ""
    for g in a["area"]:
        items = "".join(f'<li><b>{say(name)}</b><p>{say(text)}</p>' + (f'<p class="term" lang="en">{esc(term[0])}</p>' if term else "") + "</li>"
                        for name, text, *term in g["items"])
        areas += f'<section><h3 class="t4">{say(g["title"])}</h3><ul>{items}</ul></section>'
    pairs = "".join(f'<li><span class="chip">{say(x["label"])}</span><b class="t4">'
                    + (f'<a href="{esc(x["href"])}">{say(x["work"])}</a>' if x.get("href") else say(x["work"])) + "</b></li>" for x in a["link"])
    return f"""<section class="panel areas"><h2 class="t2">관심사</h2><p class="t3">{say(a["interest"])}</p>
{areas}
<h3 class="t3">관심사 사이를 잇는 것과, 그 연결에서 한 일</h3><ul class="pairs">{pairs}</ul></section>"""


# ── 회고 ──

def retro(site: dict) -> str:
    s = next(x for x in site["selves"] if "retro" in x.get("extra", []))
    left = f'<h1 class="t1">회고</h1><p class="t4">{say(site["retro"]["line"])}</p>'
    body = room(left, "", back=("/#/self", "자기 이해"), label=tag(s), cls="low scene notes") + "\n" + "\n".join(
        deck(site, d) for d in site["decks"])
    return inner(site, title="회고", desc=site["retro"]["line"], path="/projects/retro/", body=body, tone=s["id"])


def deck(site: dict, d: dict) -> str:
    """덱 한 벌. 표지에 손을 올리면 앞장이 차례로 넘어간다(assets/pages.js)."""
    item, href = d["item"], deck_href(d, "/projects/retro/")
    covers = "".join(image({"src": f"/projects/retro/{t}", "w": 960, "h": 540}, more=' class="on"' if i == 0 else " loading=lazy")
                     for i, t in enumerate(item["thumbs"]))
    w = next((w for w in site["works"] if w["slug"] == d.get("work")), None)
    see = btn(f"/work/{w['slug']}/", "작업 보기", "plain") if w else ""
    return f"""<section class="panel deck-row" aria-labelledby="t-{d["base"]}">
<a class="covers" href="{esc(href)}" tabindex="-1" aria-hidden="true">{covers}</a>
<div class="about">{chips([d["kind"]])}<h2 class="t2" id="t-{d["base"]}">{say(d["title"])}</h2><p>{say(d["line"])}</p>{chips(d["steps"].split(", "))}
<p class="links">{btn(href, f"{item['pages']}쪽 읽기")}{see}</p></div>
</section>"""
