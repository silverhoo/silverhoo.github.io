"""보내는 쪽 — 포트폴리오와 CV. 화면에서 보고 그대로 PDF 로 저장한다."""
from __future__ import annotations

from pages import award_list, dl, statement, turned
from parts import GLYPH, art, esc, flow, page, tone


def portfolio(site: dict) -> str:
    picks = "".join(f'<label style="{tone(w)}"><input type="checkbox" value="{w["slug"]}" checked><span class="n">{w["n"]}</span>'
                    f'<span>{esc(w["title"])}</span></label>' for w in site["works"])
    sheets = "\n".join(sheet(site, w) for w in site["works"])
    body = f"""<form class="pick" aria-label="넣을 작업 고르기">
<div><h1>포트폴리오</h1><p>넣을 작업을 고르면 주소에 남습니다. 그 주소를 보내거나 PDF로 저장합니다.</p></div>
<fieldset><legend class="sr">작업</legend>{picks}</fieldset>
<button type="button" data-print>PDF로 저장</button>
</form>
<div class="sheets">
{cover(site)}
{sheets}
</div>"""
    return page(site, title="포트폴리오", desc=site["summary"], path="/portfolio/", body=body, cls="print",
                paper="A4 landscape; margin: 0")


def cover(site: dict) -> str:
    rows = "".join(f'<li data-slug="{w["slug"]}" style="{tone(w)}"><span class="n">{w["n"]}</span><b>{esc(w["title"])}</b>'
                   f'<span>{esc(w["broken"])}</span>{GLYPH}<span>{esc(w["rebuilt"])}</span></li>' for w in site["works"])
    host = site["url"].removeprefix("https://")
    return f"""<section class="sheet cover" aria-label="표지"><div class="in">
<p class="who"><b>{esc(site['name'])}</b><span>{esc(site['email'])}</span><a href="{site['url']}">{esc(host)}</a></p>
<p class="big">{statement(site)}</p>
<ol>{rows}</ol>
</div></section>"""


def sheet(site: dict, w: dict) -> str:
    """작업 한 장. 위는 홈의 낱장과 같은 색과 그림이고, 아래는 다시 짠 구조와 단계마다 알게 된 것이다."""
    points = "".join(f'<li><span>{esc(p["stage"])}</span><b>{esc(p["title"])}</b><p>{esc(p["learned"])}</p></li>'
                     for p in w["point"])
    a, b = w["shift"]
    facts = dl([("맡은 일", esc(w.get("role"))), ("어디서", esc(w["kind"])), ("기간", esc(w.get("period"))),
                ("결과", esc(w.get("result")))])
    return f"""<section class="sheet" data-slug="{w['slug']}" style="{tone(w)}" aria-labelledby="s-{w['slug']}"><div class="in">
<div class="tile">
<header class="tab"><h2 id="s-{w['slug']}"><span class="n">{w['n']}</span>{esc(w['title'])}</h2><p>{esc(w['line'])}</p></header>
<div class="say">{turned(w)}{facts}</div>
<div class="art">{art(w, near=True, eager=True, alt=w.get("picture", {}).get("alt", ""))}</div>
</div>
<div class="way">{flow(w, row=True)}{dl([("바꾼 기준", f"{esc(a)} → <b>{esc(b)}</b>")])}</div>
<ol class="points">{points}</ol>
</div></section>"""


def cv(site: dict) -> str:
    a = site["activity"]
    facts = {f["label"]: f for f in site["fact"]}
    note = facts["이력"].get("note")
    works = "".join(
        f'<li><time>{esc(w.get("period", ""))}</time><span><a href="/work/{w["slug"]}/">{esc(w["title"])}</a>'
        f'<small>{esc(w["line"])}</small></span><span>{esc(w["kind"])}'
        + (f'<small>{esc(w["role"])}</small>' if w.get("role") else "") + "</span></li>" for w in site["works"])
    photo = "".join(f'<div><h3>{esc(g["title"].removeprefix("사진, "))}</h3><ul class="when">' + "".join(
        f'<li><time>{esc(x.get("when", ""))}</time><span>{esc(x["what"])}'
        + (f'<small>{esc(x["note"])}</small>' if x.get("note") else "") + "</span></li>" for x in g["items"]) + "</ul></div>"
        for g in a["group"][1:])
    host = site["url"].removeprefix("https://")
    body = f"""<article class="cv">
<header><h1>{esc(site['name'])}<small lang="en">{esc(site['name_en'])}</small></h1>
<p>{esc(site['statement']).replace('{line}', '')}</p>
<p class="who"><a href="mailto:{esc(site['email'])}">{esc(site['email'])}</a><a href="{site['url']}">{esc(host)}</a>
<button type="button" data-print>PDF로 저장</button></p></header>
<section><h2>소속</h2><ul class="when"><li><time></time><span>{esc(facts['소속']['value'])}</span></li></ul></section>
<section><h2>경력</h2><ul class="when"><li><time></time><span>{esc(facts['이력']['value'])}{f'<small>{esc(note)}</small>' if note else ''}</span></li></ul></section>
<section><h2>수상</h2>{award_list(site)}</section>
<section><h2>작업</h2><ul class="when jobs">{works}</ul></section>
<section><h2>사진</h2><div class="halves">{photo}</div></section>
</article>"""
    return page(site, title="CV", desc=site["summary"], path="/cv/", body=body, cls="print is-cv",
                paper="A4; margin: 13mm 14mm")
