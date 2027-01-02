"""첫 화면에 딸린 방(자기 이해, 헬스)과 없는 주소의 쪽. 배경은 렌더링한 그림이고 그 위의 글과 링크는 여기서 놓는다."""
from __future__ import annotations

from parts import asset, deck_href, esc, say

# 책꽂이에 선 회고 덱의 자리(왼쪽, 위, 오른쪽, 아래를 화면에 놓인 그림에 대한 비율로 적었다). 가로 그림, 세로 그림의 값이고,
# 가로 그림은 비스듬해서 덱의 네 모서리를 그 자리 안의 비율로 함께 적는다
SPOTS = {
    "peurojekteu-hoego-mit-ironseo": ([0.4118, 0.2138, 0.5945, 0.4118], [0.1356, 0.1099, 0.4828, 0.2134],
        "0.0% 0.0%, 96.2% 10.7%, 100.0% 100.0%, 2.9% 95.1%"),
    "raihoego": ([0.619, 0.2663, 0.7536, 0.4205], [0.5345, 0.1137, 0.8679, 0.2134],
        "0.0% 0.0%, 94.8% 9.1%, 100.0% 100.0%, 4.5% 95.5%"),
    "sdfhoego": ([0.3886, 0.5152, 0.5295, 0.6629], [0.1359, 0.2515, 0.4828, 0.3558],
        "0.0% 0.0%, 96.5% 1.4%, 100.0% 96.6%, 2.7% 100.0%"),
    "aixdhoego": ([0.5379, 0.5174, 0.6664, 0.6574], [0.5345, 0.2553, 0.8676, 0.3558],
        "0.0% 0.0%, 95.5% 1.3%, 100.0% 96.8%, 3.9% 100.0%"),
    "uxdrmhoego": ([0.6725, 0.5194, 0.7902, 0.6525], [0.1362, 0.3962, 0.4828, 0.5014],
        "0.0% 0.0%, 94.4% 1.2%, 100.0% 96.9%, 5.0% 100.0%"),
}
# 기록판에 적는 종목. 무게는 으누가 정하기 전이라 비워 둔다
LIFTS = (("스쿼트", ""), ("벤치프레스", ""), ("데드리프트", ""))


# 방마다 움직이는 영상이 덮는 자리(그림에 대한 비율: 왼쪽, 위, 오른쪽, 아래). 가로 그림과 세로 그림의 값이다
LIVE = {
    "gym": ([0.015, 0.28, 0.6, 0.95], [0, 0.5, 1, 0.87]),
    "study": ([0.31, 0.13, 0.45, 0.7], [0.06, 0.57, 0.52, 0.9]),
    "lost": ([0.31, 0.39, 0.5, 0.9], [0.16, 0.53, 0.5, 0.85]),
}


def place(slug: str) -> str:
    *boxes, corners = SPOTS[slug]
    sides = zip("wt", boxes)
    return f"--corners:polygon({corners});" + ";".join(f"--{k}x:{a};--{k}y:{b};--{k}w:{c - a:.4f};--{k}h:{d - b:.4f}" for k, (a, b, c, d) in sides)


def scene(name: str, auto: bool = False) -> str:
    """멈춘 그림 위에 사람이 움직이는 자리만 영상으로 덮는다. 방이 열리면 home.js 가 틀고, 스크립트가 없는 쪽은 auto 로 스스로 튼다"""
    clips = ""
    for kind, media, (a, b, c, d) in zip(("wide", "tall"), ("not all and (max-aspect-ratio: 1/1)", "(max-aspect-ratio: 1/1)"), LIVE[name]):
        clips += (f'<video class="live {kind}" style="left:{a:.1%};top:{b:.1%};width:{c - a:.1%};height:{d - b:.1%}" muted loop playsinline aria-hidden="true" '
                  f'{"autoplay" if auto else 'preload="none"'}><source media="{media}" src="{asset(f"assets/home/{name}-{kind}.mp4")}" type="video/mp4"></video>')
    return (f'<div class="stage"><picture><source media="(max-aspect-ratio: 1/1)" srcset="{asset(f"assets/home/{name}-tall.avif")}">'
            f'<img src="{asset(f"assets/home/{name}-wide.avif")}" alt="" loading="lazy"></picture>{clips}</div>')


def told(title: str, line: str, links) -> str:
    more = "".join(f'<a href="{href}">{esc(label)}</a>' for label, href in links)
    return f'<div class="told"><h2>{esc(title)}</h2><p>{say(line)}</p><nav aria-label="{esc(title)}에서 이어 보기">{more}</nav></div>'


def study(site: dict) -> str:
    art = f'--wide:url({asset("assets/home/study-wide.avif")});--tall:url({asset("assets/home/study-tall.avif")})'
    books = "".join(f'<li style="{place(d["base"])}"><a href="{esc(deck_href(d, "/#/self"))}" data-title="{esc(d["title"])}" data-line="{esc(d["line"])}" '
                    f'aria-label="회고 {esc(d["title"])}, {d["item"]["pages"]}쪽 읽기"><i></i></a></li>' for d in site["decks"] if d["base"] in SPOTS)
    return (f'<section class="room" data-room="self" aria-label="자기 이해" style="{art}" hidden><div class="set">{scene("study")}<ul class="books">{books}</ul>'
            + told("자기 이해", site["retro"]["line"], (("회고 모두 보기", "/projects/retro/"), ("활동과 수상", "/activity/"), ("네 문으로", "#/all"))) + "</div></section>")


def gym() -> str:
    rows = "".join(f"<div><dt>{name}</dt><dd>{kg or '○○'}<small>kg</small></dd></div>" for name, kg in LIFTS)
    return ('<section class="room" data-room="gym" aria-label="헬스" hidden><div class="set">' + scene("gym") + f'<dl class="board">{rows}</dl>'
            + told("헬스", "기록은 정리하는 중입니다.", (("네 문으로", "#/all"),)) + "</div></section>")


def lost() -> str:
    return (f'<main><section class="room" data-room="lost" aria-label="없는 쪽"><div class="set">{scene("lost", auto=True)}'
            '<div class="empty"><h1>이 주소에는 걸린 그림이 없습니다.</h1><p><a href="/#/project">프로젝트 보기</a><a href="/">첫 화면</a></p></div></div></section></main>')
