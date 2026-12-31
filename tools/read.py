"""줄글로 읽는 작업 소개. content/read/<이름>.md 가 있으면 그 작업의 소개 쪽을 이 꼴로 만든다.

원고 표시: 머리는 "title: / desc: / meta: / hero:", 차례는 #·##·###, "fig: 그림 … = 제목 | 너비", "quote: 말 = 자리", "ask: 물음".
글 안의 **굵게**, ==강조==. 문단 전체가 굵으면 그 절에서 말하려는 한 문장이다.
"""
from __future__ import annotations

import html
import re

from pages import SCRIPTS, SHEETS, beside, inner
from parts import ROOT, btn, deck_href, esc, webp_size

SOURCES = ROOT / "content/read"


def inline(text: str) -> str:
    text = re.sub(r'"(.+?)"', r"“\1”", re.sub(r"'(.+?)'", r"‘\1’", html.escape(text, quote=False)))
    text = re.sub(r"==(.+?)==", r"<mark>\1</mark>", text)
    return re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", text)


class Figures:
    """그림마다 크게 보기를 하나씩 붙인다. 그림 아래에는 제목만 적는다."""

    def __init__(self, slug: str):
        self.slug, self.count = slug, 0

    def one(self, name: str, title: str, eager: bool = False) -> str:
        self.count += 1
        rel = f"assets/read/{self.slug}/{name}.webp"
        w, h = webp_size(ROOT / rel)
        key, alt = f"g{self.count}", esc(title)
        img = f'<img src="/{rel}" width="{w}" height="{h}" alt="{alt}"'
        return (f'<button type="button" class="pic p-{re.sub(r"-?[0-9]+$", "", name)}" popovertarget="{key}" aria-label="크게 보기: {alt}">'
                f'{img}{"" if eager else " loading=lazy"}></button>'
                f'<div class="large" id="{key}" popover><button type="button" popovertarget="{key}" popovertargetaction="hide">닫기</button>'
                f'{img} loading="lazy"></div>')

    def block(self, spec: str) -> str:
        names, _, rest = spec.partition(" = ")
        title, _, width = rest.partition(" | ")
        names, title = names.split(), title.strip()
        if len(names) == 1:
            return f'<figure class="{width.strip()}">{self.one(names[0], title)}<figcaption>{esc(title)}</figcaption></figure>'
        titles = [t.strip() for t in title.split(",")]
        assert len(titles) == len(names), f"그림과 제목의 수가 다르다: {spec}"
        return '<div class="row">' + "".join(
            f"<figure>{self.one(n, t)}<figcaption>{esc(t)}</figcaption></figure>" for n, t in zip(names, titles)) + "</div>"


def article(text: str, figs: Figures) -> tuple[str, list[tuple[int, str, str]]]:
    out, toc, opened = [], [], False
    for part in (p.strip() for p in re.split(r"\n\s*\n", text.strip())):
        if head := re.match(r"(#{1,3}) (.+)", part):
            level, title = len(head[1]), head[2]
            key = "s" + title.split()[0] if level < 3 else ""
            if level == 1:
                out.append(("</section>" if opened else "") + f'<section aria-labelledby="{key}">')
                opened = True
            if key:
                toc.append((level, key, title))
            mark = f' id="{key}"' if key else ""
            out.append(f"<h{level + 1}{mark}>{inline(title)}</h{level + 1}>")
        elif part.startswith("fig: "):
            out.append(figs.block(part[5:]))
        elif part.startswith("quote: "):
            said, _, where = part[7:].partition(" = ")
            lines = "".join(f"<p>“{inline(s.strip())}”</p>" for s in said.split(" / "))
            out.append(f'<figure class="quote"><blockquote>{lines}</blockquote><figcaption>{inline(where)}</figcaption></figure>')
        elif part.startswith("ask: "):
            out.append(f'<p class="ask">{inline(part[5:])}</p>')
        else:
            claim = re.fullmatch(r"\*\*((?:(?!\*\*).)+)\*\*", part, re.S)
            out.append(f'<p class="claim">{inline(claim[1])}</p>' if claim else f"<p>{inline(part)}</p>")
    return "\n".join([*out, "</section>"]), toc


def work(site: dict, w: dict) -> str:
    slug = w["slug"]
    head, _, text = (SOURCES / f"{slug}.md").read_text(encoding="utf-8").partition("\n# ")
    fields = [line.partition(": ")[::2] for line in head.splitlines() if line]
    one = dict(fields)
    figs = Figures(slug)
    names, _, hero_title = one["hero"].partition(" = ")
    hero = "".join(figs.one(n, hero_title, eager=True) for n in names.split())
    main, toc = article("# " + text, figs)
    assert not re.search(r"\*\*|==|\bfig: ", main), f"content/read/{slug}.md 에 풀리지 않은 표시가 남았다"
    links = "".join(f'<li class="l{level}"><a href="#{key}">{esc(title)}</a></li>' for level, key, title in toc)
    meta = "".join(f"<div><dt>{esc(k)}</dt><dd>{esc(v)}</dd></div>" for k, v in (v.split(" = ") for key, v in fields if key == "meta"))
    title = one["title"].split(" | ")
    deck = btn(deck_href(w["deck"], f"/work/{slug}/"), f'회고 {w["deck"]["item"]["pages"]}쪽 읽기') if w["deck"] else ""
    body = f"""<header class="intro">
<h1>{" <br>".join(map(esc, title))}</h1>
<dl>{meta}</dl>
</header>
<div class="heroes">{hero}</div>
<div class="cols">
<nav class="toc" aria-label="차례"><ol>{links}</ol></nav>
<article>
{main}
<p class="links">{deck}</p>
</article>
</div>
{beside(site, w)}"""
    return inner(site, title=" ".join(title), desc=one["desc"], path=f"/work/{slug}/", body=body, tone=w["self"]["id"],
                 css=(*SHEETS, "read.css"), js=(*SCRIPTS, "read.js"))
