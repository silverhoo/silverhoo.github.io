"""첫 화면에 딸린 방(자기 이해, 헬스)과 없는 주소의 쪽. 배경은 렌더링한 그림이고 그 위의 글과 링크는 여기서 놓는다."""
from __future__ import annotations

from parts import ROOT, asset, deck_href, esc, say

# 책꽂이에 선 회고 덱의 자리(왼쪽, 위, 오른쪽, 아래를 화면에 놓인 그림에 대한 비율로 적었다). 가로 그림, 세로 그림의 값이고,
# 가로 그림은 비스듬해서 덱의 네 모서리를 그 자리 안의 비율로 함께 적는다
SPOTS = {
    "peurojekteu-hoego-mit-ironseo": ([0.4309, 0.2581, 0.6169, 0.4847], [0.1385, 0.1157, 0.4829, 0.216],
        "1.8% 0.0%, 99.2% 21.9%, 100.0% 100.0%, 0.0% 83.0%"),
    "raihoego": ([0.647, 0.3436, 0.7826, 0.519], [0.5342, 0.1194, 0.8649, 0.216],
        "0.0% 0.0%, 96.6% 19.7%, 100.0% 100.0%, 1.5% 84.2%"),
    "sdfhoego": ([0.3929, 0.5599, 0.5404, 0.7302], [0.1389, 0.2561, 0.4829, 0.3572],
        "2.4% 0.0%, 100.0% 13.9%, 99.8% 100.0%, 0.0% 90.4%"),
    "aixdhoego": ([0.5542, 0.5859, 0.6857, 0.7464], [0.5342, 0.2598, 0.8646, 0.3572],
        "0.0% 0.0%, 98.1% 13.2%, 100.0% 100.0%, 0.0% 90.9%"),
    "uxdrmhoego": ([0.6957, 0.6092, 0.8165, 0.7609], [0.1392, 0.3996, 0.4829, 0.5017],
        "0.0% 0.0%, 96.0% 12.6%, 100.0% 100.0%, 2.3% 91.4%"),
}
# 기록판에 적는 종목. 무게는 으누가 정하기 전이라 비워 둔다
LIFTS = (("스쿼트", ""), ("벤치프레스", ""), ("데드리프트", ""))


# 동작마다 영상이 덮는 자리(그림에 대한 비율: 왼쪽, 위, 오른쪽, 아래). 가로 그림과 세로 그림의 값이다. 적힌 순서가 나오는 순서이고,
# 헬스와 자기 이해의 멈춘 그림에는 사람이 없어서 home.js 가 동작을 하나씩 바꿔 보여 준다
LIVE = {
    "gym": {
        "": ([0, 0.25, 0.52, 1], [0, 0.5, 0.9, 0.92]),
        "squat": ([0.04, 0.27, 0.55, 1], [0, 0.5, 1, 0.9]),
        "pull": ([0.02, 0, 0.42, 0.95], [0, 0.33, 0.75, 0.84]),
        "curl": ([0.19, 0.28, 0.54, 1], [0.12, 0.5, 0.92, 0.92]),
    },
    "study": {
        "": ([0, 0, 0.46, 1], [0, 0.46, 0.62, 0.93]),
        "walk": ([0.04, 0.19, 0.49, 1], [0, 0.55, 0.62, 0.96]),
        "think": ([0.04, 0.08, 0.47, 1], [0.2, 0.54, 0.64, 0.96]),
        "desk": ([0.12, 0.25, 0.52, 1], [0, 0.64, 0.8, 1]),
        "read": ([0.06, 0.3, 0.47, 1], [0, 0.5, 0.62, 0.95]),
    },
    "lost": {
        "": ([0.2, 0.28, 0.83, 1], [0.12, 0.47, 1, 0.9]),
    },
}
ONCE = ("walk",)                # 되풀이하지 않고 한 번 걸어간 뒤 다음으로 넘어가는 동작


def place(slug: str) -> str:
    *boxes, corners = SPOTS[slug]
    sides = zip("wt", boxes)
    return f"--corners:polygon({corners});" + ";".join(f"--{k}x:{a};--{k}y:{b};--{k}w:{c - a:.4f};--{k}h:{d - b:.4f}" for k, (a, b, c, d) in sides)


# 사파리는 숨은 방에서 <source media> 를 늘 안 맞음으로 보고 다시 고르지 않는다. 그래서 조건을 달지 않고, 보이는 영상만 스크립트가 튼다
PLAY = ("<script>{const play = () => document.querySelectorAll('.live').forEach(v => getComputedStyle(v).display === 'none' ? v.pause() : v.play().catch(() => {}));"
        "play(); matchMedia('(max-aspect-ratio: 1/1)').addEventListener('change', play);}</script>")


def scene(name: str) -> str:
    """멈춘 그림 위에 사람이 움직이는 자리만 영상으로 덮는다. data-act 가 있으면 동작이 여럿인 방이다. 방이 열리면 home.js 가 틀고, 그것이 없는 쪽은 PLAY 를 붙인다"""
    clips = ""
    for act, kind, (a, b, c, d) in ((act, kind, box) for act, boxes in LIVE[name].items() for kind, box in zip(("wide", "tall"), boxes)):
        file = f"assets/home/{name}-{act + '-' if act else ''}{kind}"; still = (ROOT / f"{file}-still.avif").exists()
        edge = "".join(f";--{side}:0%" for side, at_edge in (("ml", a == 0), ("mt", b == 0), ("mr", c == 1), ("mb", d == 1)) if at_edge)     # 그림 끝에 닿은 쪽은 흐리지 않는다
        clips += (f'<video class="live {kind}" style="left:{a:.1%};top:{b:.1%};width:{c - a:.1%};height:{d - b:.1%}{edge}" muted{"" if act in ONCE else " loop"} playsinline aria-hidden="true" '
                  + (f'data-act="{act or "first"}" data-still="{asset(f"{file}-still.avif")}" ' if still else "") + f'preload="none"><source src="{asset(f"{file}.mp4")}" type="video/mp4"></video>')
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
    return (f'<main><section class="room" data-room="lost" aria-label="없는 쪽"><div class="set">{scene("lost")}'
            '<div class="empty"><h1>이 주소에는 걸린 그림이 없습니다.</h1><p><a href="/#/project">프로젝트 보기</a><a href="/">첫 화면</a></p></div></div></section></main>' + PLAY)
