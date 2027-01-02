"""보내는 쪽. 포트폴리오와 CV. 화면에서 보고 그대로 PDF 로 저장한다."""
from __future__ import annotations

from pages import big_picture, room
from parts import chips, esc, everyone, flow, foot, icon, page, say, tag
from selves import said

PRINT = f'<button type="button" class="btn" data-print>PDF로 저장<i>{icon("down")}</i></button>'


def paper(site: dict, *, title: str, path: str, size: str, body: str) -> str:
    """size 는 PDF 로 저장할 때의 종이다."""
    return page(site, title=title, desc=site["summary"], path=path, tone="all", css=("parts.css", "panels.css", "pages.css", "print.css"),
                js=("pages.js",), extra=f"<style>@page {{ size: {size}; }}</style>\n", body=f'<main id="main">\n{body}\n</main>\n{foot(site)}')


def rows(pairs) -> str:
    """빈 값은 건너뛴다."""
    return '<dl class="facts">' + "".join(f"<div><dt>{esc(k)}</dt><dd>{v}</dd></div>" for k, v in pairs if v) + "</dl>"


# ── 포트폴리오 ──

def portfolio(site: dict) -> str:
    picks = "".join(f'<label><input type="checkbox" value="{w["slug"]}" checked><span class="chip">{esc(w["title"])}</span></label>' for w in site["works"])
    left = f"""<h1 class="t1">포트폴리오</h1><p>넣을 작업을 고르면 주소에 남습니다. 그 주소를 보내거나 PDF로 저장합니다.</p>
<fieldset class="chips picks"><legend class="sr">넣을 작업</legend>{picks}</fieldset>{PRINT}"""
    body = room(left, "", back=("/#/all", "첫 화면"), cls="low scene works") + f"""
<div class="sheets">
{front(site)}
{"".join(sheet(w) for w in site["works"])}
</div>"""
    return paper(site, title="포트폴리오", path="/portfolio/", size="A4 landscape; margin: 0", body=body)


def front(site: dict) -> str:
    """표지. 소개 문장과 작업의 차례."""
    works = "".join(f'<li data-slug="{w["slug"]}"><b>{esc(w["title"])}</b><span>{say(w["broken"])}</span>{icon("right")}<span>{say(w["rebuilt"])}</span></li>'
                    for w in site["works"])
    host = site["url"].removeprefix("https://")
    return f"""<section class="sheet front" aria-label="표지">
<p class="who"><b>{esc(site["name"])}</b><a href="mailto:{esc(site["email"])}">{esc(site["email"])}</a><a href="{site["url"]}">{esc(host)}</a></p>
<p class="t1">{say(site["statement"]).replace(" / ", " <br>")}</p>
{everyone()}
<ol>{works}</ol>
</section>"""


def sheet(w: dict) -> str:
    """작업 한 장. 위에는 자아의 방에 작업의 소개와 그림을 놓고, 아래에는 다시 짠 구조와 단계마다 알게 된 것을 놓는다."""
    points = "".join(f'<li><span class="chip">{esc(p["stage"])}</span><b>{say(p["title"])}</b><p>{say(p["learned"])}</p></li>' for p in w["point"])
    a, b = w["shift"]
    said_two = "".join(f'<p><span class="chip">{label}</span>{say(text)}</p>' for label, text in (("끊긴 곳", w["broken"]), ("다시 짠 구조", w["rebuilt"])))
    about = rows([("맡은 일", say(w.get("role"))), ("어디서", say(w["kind"])), ("기간", say(w.get("period"))), ("결과", say(w.get("result")))])
    return f"""<section class="sheet" data-slug="{w["slug"]}" data-tone="{w["self"]["id"]}" aria-labelledby="s-{w["slug"]}">
<div class="stage">
<div class="say">{tag(w["self"])}<h2 class="t2" id="s-{w["slug"]}">{esc(w["title"])}</h2><p>{say(w["line"])}</p><div class="two">{said_two}</div>{about}</div>
{big_picture(w)}
</div>
<div class="way">{flow(w["flow"])}<p><span class="chip">바꾼 기준</span><s>{say(a)}</s><b>{say(b)}</b></p></div>
<ol class="points">{points}</ol>
</section>"""


# ── CV ──

def cv(site: dict) -> str:
    a = site["activity"]
    facts = {f["label"]: f for f in site["fact"]}
    host, mail = site["url"].removeprefix("https://"), esc(site["email"])
    works = "".join(line(w.get("period", ""), f'<a href="/work/{w["slug"]}/">{esc(w["title"])}</a>', say(w["line"]),
                         f'{say(w["kind"])}{small(say(w.get("role")))}') for w in site["works"])
    photo = "".join(f'<div><h3>{esc(g["title"].removeprefix("사진, "))}</h3><ul>'
                    + "".join(line(x.get("when", ""), say(x["what"]), say(x.get("note"))) for x in g["items"]) + "</ul></div>" for g in a["group"][1:])
    body = f"""<article class="cv">
<header><h1 class="t1">{esc(site["name"])}<small lang="en">{esc(site["name_en"])}</small></h1>
<p class="t4">{say(said(site))}</p>
<p class="who"><a href="mailto:{mail}">{mail}</a><a href="{site["url"]}">{esc(host)}</a>{PRINT}</p></header>
<section><h2>소속</h2><ul>{line("", say(facts["소속"]["value"]))}</ul></section>
<section><h2>경력</h2><ul>{line("", say(facts["이력"]["value"]), say(facts["이력"].get("note")))}</ul></section>
<section><h2>수상</h2><ul>{"".join(line(x["when"], say(x["what"]), say(x.get("note"))) for x in a["award"])}</ul></section>
<section><h2>작업</h2><ul class="works">{works}</ul></section>
<section><h2>사진</h2><div class="halves">{photo}</div></section>
</article>"""
    return paper(site, title="CV", path="/cv/", size="A4; margin: 0", body=body)


def small(text: str) -> str:
    return f"<small>{text}</small>" if text else ""


def line(when: str, what: str, note: str = "", more: str = "") -> str:
    """때, 한 일, 덧붙이는 말. 넘기는 글은 이미 HTML 이다."""
    return f"<li><time>{esc(when)}</time><span>{what}{small(note)}</span>{f'<span>{more}</span>' if more else ''}</li>"
