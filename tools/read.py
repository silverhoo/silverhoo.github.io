"""줄글로 읽는 작업 소개. content/read/<이름>.md 가 있으면 그 작업의 소개 쪽을 이 꼴로 만든다.

원고 표시: 머리는 "title: / desc: / meta: / who: / hero:", 차례는 #·##·###, "ask: 이름 = 물음", "link: 단추 글 = 주소". "- "와 "1. "은 목록, "|"로 시작하면 표(첫 줄이 머리).
"fig: 그림 … = 제목". 제목 앞의 "AI | "나 "부모 | "는 누가 하는 일인지 붙인다.
"hero: 장면 = 설명"은 맨 위 그림으로 content/read/<이름>/<장면>.html 을 넣는다.
"draw: 도식 = 제목"은 content/read/<이름>/<도식>.html 을 그대로 넣는다. "vs: 도식 = 이름 | 제목 | 가치 | 가치"는 맞서는 두 가치.
"quote: 사람 | 말 / 말 = 자리"의 사람은 머리의 "who: 사람 = 이름표 | 설명"에서 온다.
"mode: 이름 | 1–3 | 정도 | 언제", "flow: 누가 무엇 > … // 덧붙임"(없음·참고만도 누가 자리에, ↺로 시작하면 처음으로 돌아가는 선),
"fork: 물음 = 답 | 이름 | 설명 | 답 | 이름 | 설명".
"::: 배치" … "---" … ":::"는 칸을 나란히 놓는다. split은 왼쪽 그림과 오른쪽 글이고, plate는 가로로 긴 판이다.
판의 짜임은 뒤에 붙인다: half(반씩), mode(그림 하나와 글), duo(그림 둘과 글), quad(그림 넷), stack(위에서 아래로).
"lead: "는 절 첫머리의 큰 글이다. 목록의 모든 줄이 "**이름**: 설명"이면 이름과 설명을 두 칸으로 맞춘다.
글 안의 **굵게**, ==강조==. 문단 전체가 굵으면 그 절에서 말하려는 한 문장이다.
"""
from __future__ import annotations

import html
import re

from pages import SCRIPTS, SHEETS, beside, inner
from parts import ROOT, asset, btn, deck_href, esc, icon, webp_size

SOURCES = ROOT / "content/read"


def inline(text: str) -> str:
    text = re.sub(r'"(.+?)"', r"“\1”", re.sub(r"'(.+?)'", r"‘\1’", html.escape(text, quote=False)))
    text = re.sub(r"==(.+?)==", r"<mark>\1</mark>", text)
    return re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", text)


# 인용한 사람의 머리 모양, 워크플로우에서 부모가 하는 단계와 없는 단계
FACE = '<svg viewBox="0 0 40 40"><circle cx="20" cy="13" r="8"/><path d="M4 38a16 15 0 0 1 32 0Z"/></svg>'
ACTS = {"부모": "me", "없음": "off"}


def drawing(slug: str, name: str) -> str:
    """도식 하나. 안에 적힌 그림 주소에도 asset() 의 값을 붙여, 그림을 바꾸면 브라우저가 새로 받게 한다."""
    text = (SOURCES / slug / f"{name}.html").read_text(encoding="utf-8").strip()
    return re.sub(r"/(assets/read/[\w./-]+)", lambda m: asset(m[1]), text)


class Figures:
    """그림마다 크게 보기를 하나씩 붙인다. 그림 아래에는 제목만 적는다."""

    def __init__(self, slug: str):
        self.slug, self.count, self.people = slug, 0, {}

    def one(self, name: str, title: str, eager: bool = False) -> str:
        self.count += 1
        rel = f"assets/read/{self.slug}/{name}.webp"
        w, h = webp_size(ROOT / rel)
        key, alt = f"g{self.count}", esc(title)
        img = f'<img src="{asset(rel)}" width="{w}" height="{h}" alt="{alt}"'
        return (f'<button type="button" class="pic p-{re.sub(r"-?[0-9]+$", "", name)}" style="--r:{w / h:.4f}" popovertarget="{key}" aria-label="크게 보기: {alt}">'
                f'{img}{"" if eager else " loading=lazy"}></button>'
                f'<div class="large" id="{key}" popover><button type="button" popovertarget="{key}" popovertargetaction="hide">닫기</button>'
                f'{img} loading="lazy"></div>')

    def framed(self, name: str, title: str) -> str:
        who, _, title = title.rpartition(" | ")
        badge = f'<b class="who {"me" if who == "부모" else "it"}">{esc(who)}</b>' if who else ""
        return f'<figure><div class="shot">{self.one(name, title)}</div><figcaption>{badge}{esc(title)}</figcaption></figure>'

    def drawn(self, spec: str) -> str:
        name, _, title = spec.partition(" = ")
        return (f'<figure class="drawn" role="group" aria-label="{esc(title)}">{drawing(self.slug, name)}'
                f'<figcaption>{esc(title)}</figcaption></figure>')

    def block(self, spec: str) -> str:
        names, _, rest = spec.partition(" = ")
        names, title = names.split(), rest.strip()
        if len(names) == 1:
            return self.framed(names[0], title)
        titles = [t.strip() for t in title.split(",")]
        assert len(titles) == len(names), f"그림과 제목의 수가 다르다: {spec}"
        return f'<div class="row r{len(names)}">' + "".join(
            self.framed(n, t) for n, t in zip(names, titles)) + "</div>"


def items(part: str) -> list[str]:
    return [inline(re.sub(r"^(?:-|\d+\.) ", "", line)) for line in part.splitlines()]


def table(part: str) -> str:
    head, *rows = [[inline(c.strip()) for c in line.strip("| ").split("|")] for line in part.splitlines()]
    assert all(len(r) == len(head) for r in rows), f"표의 칸 수가 다르다: {part[:40]}"
    top = "".join(f'<th scope="col">{c}</th>' for c in head)
    body = "".join(f'<tr><th scope="row">{r[0]}</th>' + "".join(f'<td data-h="{h}">{c}</td>' for h, c in zip(head[1:], r[1:])) + "</tr>" for r in rows)
    return f"<table><thead><tr>{top}</tr></thead><tbody>{body}</tbody></table>"


def block(part: str, figs: Figures) -> str:
    """제목이 아닌 문단 하나를 HTML로 바꾼다."""
    kind, _, rest = part.partition(": ")
    if kind == "fig":
        return figs.block(rest)
    if kind == "draw":
        return figs.drawn(rest)
    if kind == "quote":
        person, _, rest = rest.partition(" | ")
        said, _, where = rest.partition(" = ")
        turn, about = figs.people[person]
        lines = "".join(f"<p>“{inline(s.strip())}”</p>" for s in said.split(" / "))
        heads = FACE * (2 if person == "부부" else 1)
        return (f'<figure class="quote"><div class="speaker"><span aria-hidden="true">{heads}</span><b>{esc(turn)}</b><small>{esc(about)}</small></div>'
                f'<div class="said"><blockquote>{lines}</blockquote><figcaption>{inline(where)}</figcaption></div></figure>')
    if kind == "mode":
        name, level, says, when = (w.strip() for w in rest.split(" | "))
        dots = "".join(f'<i{" class=full" if n < int(level) else ""}></i>' for n in range(3))
        return (f'<div class="mode-head"><h4>{esc(name)} 모드</h4><p class="level">{esc(says)} <span aria-hidden="true">{dots}</span></p>'
                f'<p class="when">{esc(when)}</p></div>')
    if kind == "fork":
        ask, _, ways = rest.partition(" = ")
        w = [esc(x.strip()) for x in ways.split(" | ")]
        return (f'<div class="fork"><p class="fork-ask">{esc(ask)}</p>'
                + "".join(f'<p class="way{" yes" if n == 0 else ""}"><b>{w[n]}</b><strong>{w[n + 1]}</strong><span>{w[n + 2]}</span></p>' for n in (0, 3)) + "</div>")
    if kind == "lead":
        return f'<p class="lead">{inline(rest)}</p>'
    if kind == "ask":
        name, _, question = rest.partition(" = ")
        return f'<p class="ask"><b>{inline(name)}</b>{inline(question)}</p>'
    if kind == "link":
        label, _, href = rest.partition(" = ")
        return f'<p class="links">{btn(href, label)}</p>'
    if kind == "vs":
        pic, _, words = rest.partition(" = ")
        name, title, one, other = (esc(w.strip()) for w in words.split("|"))
        return (f'<div class="vs">{drawing(figs.slug, pic)}<p><b>{name}</b><strong>{title}</strong>'
                f'<span>{one} <i aria-label="대">↔</i> {other}</span></p></div>')
    if kind == "flow":
        steps, _, note = rest.partition(" // ")
        cells = "".join(f'<li class="{ACTS.get(who, "it")}"><span>{esc(what)}</span><small>{esc(who)}</small></li>'
                        for who, _, what in (step.strip().partition(" ") for step in steps.split(">")))
        note = f'<p class="{"again" if note.startswith("↺") else "none"}">{esc(note.removeprefix("↺ "))}</p>' if note else ""
        return f'<div class="work-flow"><p>AI와 부모가 맡는 단계</p><div><ol>{cells}</ol>{note}</div></div>'
    if part.startswith("|"):
        return table(part)
    if named := [re.fullmatch(r"- \*\*(.+?)\*\*: (.+)", line) for line in part.splitlines()] if part.startswith("- ") else []:
        if all(named):
            return '<dl class="named">' + "".join(f"<div><dt>{inline(m[1])}</dt><dd>{inline(m[2])}</dd></div>" for m in named) + "</dl>"
    if re.match(r"- |1\. ", part):
        tag = "ul" if part[0] == "-" else "ol"
        return f'<{tag} class="list">' + "".join(f"<li>{i}</li>" for i in items(part)) + f"</{tag}>"
    claim = re.fullmatch(r"\*\*((?:(?!\*\*).)+)\*\*", part, re.S)
    return f'<p class="claim">{inline(claim[1])}</p>' if claim else f"<p>{inline(part)}</p>"


def article(text: str, figs: Figures) -> tuple[str, list[tuple[int, str, str]]]:
    toc: list[tuple[int, str, str]] = []

    def blocks(text: str) -> list[str]:
        made = []
        for part in filter(None, (p.strip() for p in re.split(r"\n\s*\n", text))):
            head = re.match(r"### (.+)", part)
            made.append(f"<h4>{inline(head[1])}</h4>" if head else block(part, figs))
        return made

    def cells(part: str) -> str:
        name, _, rest = part[3:-3].strip().partition("\n")
        made = "".join(f'<div>{"".join(blocks(cell))}</div>' for cell in re.split(r"^---$", rest, flags=re.M))
        return f'<div class="cells {name}">{made}</div>'

    def flow(text: str) -> str:
        # 나란히 놓는 칸과 절 제목을 먼저 떼고, 남은 글은 문단으로 나눈다
        out = []
        for part in re.split(r"^(:::.+?^:::$|#{1,2} [^\n]+$)", text, flags=re.S | re.M):
            if head := re.match(r"(#{1,2}) (.+)", part):
                level, title = len(head[1]), head[2]
                key = "s" + title.split()[0]
                if level == 1:
                    out.append(("</section>" if toc else "") + f'<section aria-labelledby="{key}">')
                toc.append((level, key, title))
                out.append(f'<h{level + 1} id="{key}">{inline(title)}</h{level + 1}>')
            elif part.startswith(":::"):
                out.append(cells(part))
            else:
                out += blocks(part)
        return "\n".join(out)

    return flow(text) + "\n</section>", toc


def result(slug: str, line: str) -> str:
    """머리의 result 한 줄(종류 | 제목 | 설명 = 주소 = 그림 이름)을 새 창으로 여는 카드로 만든다."""
    words, href, pic = line.split(" = ")
    kind, title, about = words.split(" | ")
    rel = f"assets/read/{slug}/{pic}.webp"
    w, h = webp_size(ROOT / rel)
    return (f'<a class="result" href="{esc(href)}" target="_blank" rel="noopener"><img src="{asset(rel)}" width="{w}" height="{h}" alt="">'
            f'<span><small>{esc(kind)}</small><strong>{esc(title)}</strong><em>{esc(about)}</em></span>{icon("right")}</a>')


def work(site: dict, w: dict) -> str:
    slug = w["slug"]
    head, _, text = (SOURCES / f"{slug}.md").read_text(encoding="utf-8").partition("\n# ")
    fields = [line.partition(": ")[::2] for line in head.splitlines() if line]
    one = dict(fields)
    figs = Figures(slug)
    name, _, hero_alt = one["hero"].partition(" = ")
    hero = drawing(slug, name)
    figs.people = {name: about.split(" | ") for name, about in (v.split(" = ") for key, v in fields if key == "who")}
    main, toc = article("# " + text, figs)
    assert not re.search(r"\*\*|==|:::|\b(?:fig|draw|lead|ask|vs|flow|fork|mode|quote): ", main), f"content/read/{slug}.md 에 풀리지 않은 표시가 남았다"
    links = "".join(f'<li class="l{level}"><a href="#{key}">{esc(title)}</a></li>' for level, key, title in toc)
    meta = "".join(f"<div><dt>{esc(k)}</dt><dd>{esc(v)}</dd></div>" for k, v in (v.split(" = ") for key, v in fields if key == "meta"))
    results = "".join(result(slug, v) for key, v in fields if key == "result")
    more, _, more_href = one.get("more", "").partition(" = ")
    opener = f'<section class="results" aria-labelledby="results"><h2 id="results">결과물 바로 보기</h2><a class="all" href="{esc(more_href)}" target="_blank" rel="noopener">{esc(more)}</a>{results}</section>' if results else ""
    title = one["title"].split(" | ")
    deck = btn(deck_href(w["deck"], f"/work/{slug}/"), f'회고 {w["deck"]["item"]["pages"]}쪽 읽기') if w["deck"] else ""
    body = f"""<div class="hung" style="--wall:url({asset(f"assets/home/wall-{slug}.avif")})"><header class="intro">
<h1>{" <br>".join(map(esc, title))}</h1>
<dl>{meta}</dl>
</header>
{opener}
<div class="heroes" role="img" aria-label="{esc(hero_alt)}">{hero}</div></div>
<div class="cols" data-work="{slug}">
<nav class="toc" aria-label="차례"><ol>{links}</ol></nav>
<article>
{main}
<p class="links">{deck}</p>
</article>
</div>
{beside(site, w)}"""
    return inner(site, title=" ".join(title), desc=one["desc"], path=f"/work/{slug}/", body=body, tone=w["self"]["id"],
                 css=(*SHEETS, "read.css"), js=(*SCRIPTS, "read.js"))
