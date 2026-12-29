"""읽는 쪽 — 홈, 작업 소개, 활동, 회고."""
from __future__ import annotations

import re

from parts import GLYPH, WIRE, art, caption, deck_href, dots, esc, flow, lines, page, picture, prose, rail, tone

ROWS = (("상황", "situation"), ("막힌 곳", "stuck"), ("한 일", "did"))
LOOK_BACK = (("잘한 점", "good"), ("부족한 점", "lacking"), ("보완할 것", "next"))
DARK = 96  # 그림 바탕색의 빨강이 이보다 작으면 어두운 바탕으로 보고 글자를 희게 한다


def meta(work: dict) -> str:
    """기간과 결과. 없는 칸은 어디서 한 일인지로 채운다."""
    bits = [work.get("period") or work["kind"], work.get("result") or work["kind"]]
    return ", ".join(dict.fromkeys(bits))


def dl(rows, cls: str = "") -> str:
    """빈 값은 건너뛴다. 공개 쪽에 빈칸을 보이지 않는다."""
    body = "".join(f"<div><dt>{esc(k)}</dt><dd>{v}</dd></div>" for k, v in rows if v)
    return f'<dl{f" class={cls!r}" if cls else ""}>{body}</dl>'


def work_link(site: dict, slug: str) -> dict | None:
    return next((w for w in site["works"] if w["slug"] == slug), None)


# ── 홈 ──

def home(site: dict) -> str:
    leaves = "\n".join(pin(w["slug"]) + leaf(w, eager=w["n"] == 1) for w in site["works"])
    photos = "\n".join(pin(g["slug"], ' data-tone="dark"') + photo_leaf(g) for g in site["genres"])
    body = f"""{intro(site)}
<div class="leaves">
{leaves}
{index_leaf(site)}
{photos}
</div>"""
    return page(site, title=site["name"], desc=said(site), path="/",
                body=body, nav=rail(site, home=True), cls="home")


def pin(key: str, more: str = "") -> str:
    """낱장은 창 위쪽에 붙어 겹치므로 제자리를 알 수 없다. 번호가 찾아갈 자리를 낱장 앞에 따로 둔다."""
    return f'<i class="pin" id="{key}" data-k="{key}"{more}></i>'


def intro(site: dict) -> str:
    facts = []
    for f in site["fact"]:
        value = esc(f["value"])
        work = work_link(site, f.get("work", ""))
        if work:
            value = f'<a href="/work/{work["slug"]}/">{value}</a>'
        facts.append((f["label"], value + (f'<small>{esc(f["note"])}</small>' if f.get("note") else "")))
    mail = esc(site["email"])
    facts.append(("연락", f'<a href="mailto:{mail}">{mail}</a>'))
    return f"""<section class="intro" id="intro" data-k="intro" aria-labelledby="t-intro">
<h1 id="t-intro">{statement(site)}</h1>{dl(facts, "facts")}
</section>"""


def said(site: dict) -> str:
    """소개 문장을 선과 줄 바꿈 없이 글로만 쓴다."""
    return site["statement"].replace("{line}", "").replace(" / ", " ")


def statement(site: dict) -> str:
    """선과 그 앞뒤 낱말은 한 줄에 붙여 둔다."""
    text = lines(site["statement"])
    text = re.sub(r"(\S+)\{line\}(\S+)", lambda m: f'<span class="keep">{m[1]}{GLYPH}{m[2]}</span>', text)
    return text.replace("{line}", GLYPH)


def turned(w: dict) -> str:
    """끊긴 곳과 다시 짠 구조를 선 하나로 이은 두 문장."""
    return (f'<p class="turned"><span><span class="sr">끊긴 곳: </span>{lines(w["two"]["broken"])}</span>{WIRE}'
            f'<span><span class="sr">다시 짠 구조: </span>{lines(w["two"]["rebuilt"])}</span></p>')


def leaf(w: dict, *, eager: bool = False, head: str = "") -> str:
    """작업 하나를 창 하나에 담은 낱장. 바탕은 그 작업의 색이다."""
    href, slug = f'/work/{w["slug"]}/', w["slug"]
    which = f'<span class="sr">{esc(w["title"])} </span>'  # 링크만 모아 읽을 때 어느 작업인지 들리게
    links = f'<a href="{href}">{which}작업 보기</a>'
    if w.get("deck_item"):
        links += f'<a href="{esc(deck_href(w["deck"], w["deck_item"], "/"))}">{which}회고 읽기</a>'
    facts = dl([("맡은 일", esc(w.get("role"))), ("어디서", esc(w["kind"])),
                ("기간", esc(w.get("period"))), ("결과", esc(w.get("result")))])
    return f"""<section class="leaf" style="{tone(w)}" aria-labelledby="t-{slug}">
<header class="tab"><h2 id="t-{slug}">{head}<a href="{href}"><span class="n">{w['n']}</span>{esc(w['title'])}</a></h2><p class="what">{esc(w['line'])}</p><p class="go">{links}</p></header>
{turned(w)}
<div class="about">{facts}<span class="num" aria-hidden="true">{w['n']}</span></div>
<a class="art" href="{href}" tabindex="-1" aria-hidden="true" style="--vt:pic-{slug}">{art(w, near=True, eager=eager)}</a>
</section>"""


def index_leaf(site: dict) -> str:
    """여덟 작업을 한눈에 견주는 표. 줄에 손을 올리면 그 작업의 색이 깔린다."""
    rows = "\n".join(
        f'<li style="--i:{w["n"]};{tone(w)}"><a class="row" href="/work/{w["slug"]}/" data-to="{w["slug"]}">'
        f'<span class="n">{w["n"]}</span><b>{esc(w["title"])}</b>'
        f'<span class="was"><span class="sr">끊긴 곳: </span>{esc(w["broken"])}</span>{WIRE}'
        f'<span><span class="sr">다시 짠 구조: </span>{esc(w["rebuilt"])}</span></a></li>' for w in site["works"])
    return f"""{pin("all")}<section class="leaf is-index" aria-labelledby="t-index">
<h2 id="t-index">{esc(site["summary"])}</h2>
<ol>
{rows}
</ol>
</section>"""


def photo_leaf(g: dict) -> str:
    """왼쪽에서 고른 사진이 오른쪽에 크게 보인다. 사진을 누르면 사진 사이트의 그 사진으로 간다."""
    href = f'/photo/?genre={g["slug"]}'
    first = next((p for p in g["photos"] if 1.3 < p["w"] / p["h"] < 1.7), g["photos"][0])  # 큰 자리를 채우는 가로 사진부터 보인다
    strip = "".join(
        f'<a href="{href}&amp;photo={p["n"]}"{" class=on" if p is first else ""} data-big="/photo/{p["src"]}">'
        f'<img src="/photo/{p["thumb"]}" width="{p["w"]}" height="{p["h"]}" loading="lazy" '
        f'alt="{esc(g["title"])} 사진, {esc(p["date"])}"></a>' for p in g["photos"])
    links = f'<a href="{href}">{esc(g["title"])} 사진 {g["count"]}장</a>'
    if g["category"] == "EVENT":
        links += f'<a href="/photo/events.html">행사별로 {g["total"]}장</a>'
    line = f'<p class="what">{esc(g["line"])}</p>' if g.get("line") else ""
    return f"""<section class="leaf is-photo" aria-labelledby="t-{g['slug']}">
<header class="tab"><h2 id="t-{g['slug']}"><a href="{href}"><span class="n">{g['n']}</span>{esc(g['title'])}</a></h2>{line}<p class="go">{links}</p></header>
<div class="strip">{strip}</div>
<a class="big" href="{href}&amp;photo={first["n"]}" tabindex="-1" aria-hidden="true"><img src="/photo/{first["src"]}" width="{first["w"]}" height="{first["h"]}" loading="lazy" alt=""></a>
</section>"""


# ── 작업 소개 ──

def work(site: dict, w: dict) -> str:
    points = "\n".join(point(w, i, p) for i, p in enumerate(w["point"], 1))
    body = f"""<article class="case" style="{tone(w)}">
{case_cover(w)}
{brief(w)}
{turn(w)}
{points}
{look_back(w)}
</article>
{next_leaf(site, w)}"""
    return page(site, title=w["title"], desc=f"{w['line']}. {w['broken']}. {w['rebuilt']}.",
                path=f"/work/{w['slug']}/", body=body, nav=rail(site, work=w), cls="project")


def case_cover(w: dict) -> str:
    """홈의 낱장과 같은 색, 같은 그림에서 이어지는 첫 화면."""
    bits = " ".join(f"<span>{esc(x)}</span>" for x in (w["kind"], w.get("period"), w.get("result")) if x)
    if w.get("picture"):
        big, note = caption(w["picture"]["alt"], "large", w["picture"]["file"])
        pic = (f'<button class="art" type="button" popovertarget="large" tabindex="-1" aria-hidden="true" style="--vt:pic-{w["slug"]}">'
               f'{art(w, eager=True)}</button>')
    else:
        big, note = "", esc(w["board"]["note"])
        pic = f'<div class="art" style="--vt:pic-{w["slug"]}">{art(w)}</div>'
    return f"""<header class="front">
<h1><span class="n">{w['n']}</span>{esc(w['title'])}</h1>
<div class="gist"><p class="line">{esc(w['line'])}</p><p class="bits">{bits}</p></div>
{pic}
</header>
<p class="note">{note}</p>{big}"""


def brief(w: dict) -> str:
    facts = dl([("맡은 일", esc(w.get("role"))), ("협업", esc(w.get("team"))), ("방법", esc(w.get("methods")))])
    return f'<section class="brief" aria-label="작업 소개">{facts}<p>{prose(w["intro"])}</p></section>'


def turn(w: dict) -> str:
    """끊긴 상태와 다시 짠 구조를 두 문장으로 고르고, 그 아래 그림이 바뀐다."""
    a, b = w["shift"]
    return f"""<section class="turn" aria-label="끊긴 곳과 다시 짠 구조">
<div class="turned">
<button type="button" data-set="cut" aria-pressed="false"><span>끊긴 곳</span><b>{lines(w['two']['broken'])}</b></button>{WIRE}
<button type="button" data-set="new" aria-pressed="true"><span>다시 짠 구조</span><b>{lines(w['two']['rebuilt'])}</b></button>
</div>
{flow(w, row=True, state="cut")}
<div class="shift"><p class="lab">바꾼 기준</p><p class="ab"><span>{esc(a)}</span><i aria-hidden="true">→</i><span class="sr">에서 </span><b>{esc(b)}</b></p><p class="why">{prose(w['shift_note'])}</p></div>
</section>"""


def point(w: dict, i: int, p: dict) -> str:
    rows = dl([(label, prose(p[key])) for label, key in ROWS])
    shots = "".join(shot(f"p{i}-{k}", s) for k, s in enumerate(p.get("shot", []), 1))
    return f"""<section class="point" id="p{i}" data-k="p{i}" aria-labelledby="t-p{i}">
<p class="mark"><span class="n">{w['n']}.{i}</span><span>{esc(p['stage'])}</span></p>
<h2 id="t-p{i}">{esc(p['title'])}</h2>
{rows}
<dl class="learned"><div><dt>알게 된 것</dt><dd>{prose(p['learned'])}</dd></div></dl>
{dots(p["dots"]) if p.get("dots") else ""}{shots}
</section>"""


def shot(key: str, s: dict) -> str:
    """과정 그림 한 장. 창 폭을 다 쓰는 띠 위에 놓인다. ground 를 적은 그림은 그 색으로 띠를 채워 이어 붙인다."""
    src, w, h = picture(s["file"])
    big, note = caption(s["note"], key, s["file"] if s.get("enlarge", True) else "")
    ground = s.get("ground")
    cls = "step" + (" is-set" if ground else "") + (" is-dark" if ground and int(ground[1:3], 16) < DARK else "")
    style = f' style="--ground:{ground}"' if ground else ""
    return (f'<figure class="{cls}"{style}><img src="{src}" width="{w}" height="{h}" alt="" loading="lazy">'
            f'<figcaption>{note}</figcaption>{big}</figure>')


def look_back(w: dict) -> str:
    back = w.get("look_back")
    if not back:
        return ""
    cols = dl([(label, prose(back.get(key))) for label, key in LOOK_BACK])
    deck = ""
    if w.get("deck_item"):
        href = esc(deck_href(w["deck"], w["deck_item"], f"/work/{w['slug']}/"))
        deck = f'<p class="go"><a href="{href}">이 작업의 회고 {w["deck_item"]["pages"]}쪽 전부 읽기</a></p>'
    return f"""<section class="back" id="back" data-k="back" aria-labelledby="t-back">
<p class="mark"><span class="n">{w['n']}.{len(w['point']) + 1}</span></p><h2 id="t-back">돌아보며</h2>
{cols}{deck}
</section>"""


def next_leaf(site: dict, w: dict) -> str:
    """다음 작업의 낱장이 이어진다. 마지막 작업 다음은 사진이다."""
    works = site["works"]
    before = ""
    if w["n"] > 1:
        x = works[w["n"] - 2]
        before = (f'<p class="before"><a href="/work/{x["slug"]}/" rel="prev"><span>이전 작업</span>'
                  f'<span class="n">{x["n"]}</span>{esc(x["title"])}</a></p>')
    after = leaf(works[w["n"]], head='<span class="sr">다음 작업 </span>') if w["n"] < len(works) else photo_leaf(site["genres"][0])
    return f'<nav class="next" aria-label="이전과 다음 작업">{before}{after}</nav>'


# ── 활동 ──

def activity(site: dict) -> str:
    a = site["activity"]
    about = "".join(f"<p>{esc(t)}</p>" for t in a["about"])
    groups = "".join(activity_group(site, g) for g in a["group"])
    coming = ""
    if a["next"]:
        coming = '<section><h2>앞으로 할 것</h2><ul class="plain">' + "".join(
            f"<li>{esc(t)}</li>" for t in a["next"]) + "</ul></section>"
    news = "".join(f'<li><time>{esc(n["when"])}</time><span>{esc(n["what"])}</span></li>' for n in a["news"])
    body = f"""<div class="doc">
<header class="doc-head"><h1>활동</h1><div class="lead">{about}</div></header>
<section><h2>수상</h2>{award_list(site)}</section>
<section><h2>해 온 일</h2><div>{groups}</div></section>
{coming}
<section><h2>관심사</h2>{interests(a)}</section>
<section><h2>근황</h2><ul class="when">{news}</ul></section>
</div>"""
    return page(site, title="활동", desc=a["interest"], path="/activity/", body=body, nav=rail(site), cls="docs")


def award_list(site: dict) -> str:
    return '<ul class="when">' + "".join(activity_item(site, x) for x in site["activity"]["award"]) + "</ul>"


def activity_group(site: dict, g: dict) -> str:
    return (f'<h3>{esc(g["title"])}</h3><ul class="when">'
            + "".join(activity_item(site, x) for x in g["items"]) + "</ul>")


def activity_item(site: dict, x: dict) -> str:
    """작업이나 사진 묶음이 있는 활동은 그 자리로 이어진다."""
    note = f'<small>{esc(x["note"])}</small>' if x.get("note") else ""
    link = ""
    work = work_link(site, x.get("work", ""))
    if work:
        link = f'<a href="/work/{work["slug"]}/"><span class="n">{work["n"]}</span>작업 보기</a>'
    elif x.get("event"):
        shots = site["events"][x["event"]]
        link = (f'<a class="look" href="/photo/?event={x["event"]}"><span><span class="sr">{esc(x["what"])} </span>사진 {len(shots)}장</span>'
                f'<img src="/photo/{shots[0]["thumb"]}" width="{shots[0]["w"]}" height="{shots[0]["h"]}" alt="" loading="lazy"></a>')
    return f'<li><time>{esc(x.get("when", ""))}</time><span>{esc(x["what"])}{note}</span>{link}</li>'


def interests(a: dict) -> str:
    areas = ""
    for g in a["area"]:
        items = "".join(f'<li><b>{esc(name)}</b><p>{esc(text)}</p>'
                        + (f'<p class="term" lang="en">{esc(term[0])}</p>' if term else "") + "</li>"
                        for name, text, *term in g["items"])
        areas += f'<div class="area"><h3>{esc(g["title"])}</h3><ul>{items}</ul></div>'
    links = ""
    for x in a["link"]:
        did = f'<a href="{esc(x["href"])}">{esc(x["work"])}</a>' if x.get("href") else esc(x["work"])
        links += f"<li><b>{esc(x['label'])}</b><span>{did}</span></li>"
    return (f'<div><p class="big">{esc(a["interest"])}</p>{areas}'
            f'<h3>관심사 사이를 잇는 것과, 그 연결에서 한 일</h3><ul class="pairs">{links}</ul></div>')


# ── 회고 ──

def retro(site: dict) -> str:
    items = "".join(retro_item(site, d) for d in site["decks"])
    body = f"""<div class="doc">
<header class="doc-head"><h1>회고</h1><div class="lead"><p>{esc(site['retro']['line'])}</p></div></header>
<ul class="decks">{items}</ul>
</div>"""
    return page(site, title="회고", desc=site["retro"]["line"], path="/projects/retro/", body=body,
                nav=rail(site), cls="docs")


def retro_item(site: dict, d: dict) -> str:
    item = d["item"]
    href = esc(deck_href(d, item, "/projects/retro/"))
    covers = "".join(f'<img src="/projects/retro/{esc(t)}" alt="" width="960" height="540"'
                     f'{" class=on" if i == 0 else " loading=lazy"}>' for i, t in enumerate(item["thumbs"]))
    work = work_link(site, d.get("work", ""))
    see = f'<a href="/work/{work["slug"]}/"><span class="n">{work["n"]}</span>작업 보기</a>' if work else ""
    mat = f' style="{tone(work)}"' if work else ""
    return f"""<li class="deck"{mat}><a class="mat" href="{href}" tabindex="-1" aria-hidden="true"><span class="cover">{covers}</span></a>
<div><h2><a href="{href}">{esc(d['title'])}</a></h2><p class="meta">{esc(d['kind'])}</p><p>{esc(d['line'])}</p>
<p class="meta">{esc(d['steps'])}</p><p class="go"><a href="{href}">{item['pages']}쪽 읽기</a>{see}</p></div></li>"""
