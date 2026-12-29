"use strict";
// 고른 것 하나를 장면 여러 개로 나눈다. 장면은 { name, cls, html, thumb } 이고, 위의 장면 단추와 아래의 화면이 여기서 함께 나온다.

const WIDE = 2.1; // 이보다 납작한 그림은 글 옆에 두면 글씨가 안 보여 위에 넓게 놓는다

const board = (b, cover) => `<figure class="frame board"><div class="mat" data-cover="${cover}"><p class="t3">${esc(b.title)}</p>
<ol>${b.steps.map(([a, t]) => `<li><b>${esc(a)}</b>${esc(t)}</li>`).join("")}</ol>
<ul>${b.cards.map(([a, t]) => `<li><b class="t4">${esc(a)}</b>${esc(t)}</li>`).join("")}</ul></div></figure>`;

const dots = (d) => d ? `<figure class="dots"><span aria-hidden="true">${Array.from({ length: d.total }, (_, i) => `<i${i < d.on ? ' class="on"' : ""}></i>`).join("")}</span>
<figcaption>${esc(d.note)}</figcaption></figure>` : "";

function point(p) {
  const s = p.shots[0], cls = !s ? "alone" : s.w / s.h > WIDE ? "above" : "beside";
  return {
    name: p.stage, cls: `point ${cls} ${!s && p.dots ? "counted" : ""}`,
    html: `<h2 class="${s ? "t2" : "t1"}">${esc(p.title)}</h2>${s ? "" : dots(p.dots)}
${Blocks([["상황", p.situation], ["막힌 곳", p.stuck], ["한 일", p.did]], s ? "" : "cards linked tall")}
${s ? Frame(s, s.note, { note: s.note }) : ""}
${Bubble(`<small>알게 된 것</small>${s ? dots(p.dots) : ""}<p class="t4">${esc(p.learned)}</p>`, "tinted")}`,
  };
}

const look = (w) => ({
  name: w.look_back ? "돌아보며" : "바꾼 기준", cls: "look",
  html: `<h2 class="shift t1"><span><small>처음 기준</small><s>${esc(w.shift[0])}</s></span><span><small>바꾼 기준</small>${esc(w.shift[1])}</span></h2><p class="t4 why">${esc(w.shift_note)}</p>
${w.look_back ? Blocks([["잘한 점", w.look_back.good], ["부족한 점", w.look_back.lacking], ["보완할 것", w.look_back.next]], "cards tall") : ""}
<p class="links">${Btn(w.href, "글과 그림 전부 보기")}${w.deck ? Btn(w.deck.href, `회고 ${w.deck.pages}쪽 읽기`, "plain") : ""}</p>`,
});

const KINDS = {
  work: (w) => [
    { name: "한눈에", cls: "first", html: `<div class="txt"><h1 class="t1" data-name="${w.id}">${esc(w.title)}</h1><p class="t4">${esc(w.line)}</p><p>${esc(w.intro)}</p></div>
${Blocks([["끊긴 곳", w.broken], ["다시 짠 구조", w.rebuilt]], "cards linked")}
${w.picture ? Frame(w.picture, w.picture.alt, { ...w.picture, cover: w.id }) : board(w.board, w.id)}
<dl class="facts">${[["어디서", w.kind], ["기간", w.period], ["협업", w.team], ["맡은 일", w.role], ["방법", w.methods], ["결과", w.result]].filter(([, v]) => v).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>` },
    ...w.points.map(point), look(w),
  ],

  photo: (g) => [
    ...g.photos.map((p, i) => ({
      name: `${i + 1}번째 사진`, thumb: p.thumb, cls: "photo",
      html: `${i ? "" : `<h1 class="sr">${esc(g.title)}</h1>`}${image(p, [g.title, p.event, p.date].filter(Boolean).join(", "), i > 1 ? 'loading="lazy"' : "")}${Chips([p.event, p.date])}`,
    })),
    { name: "전부 보기", cls: "photo rest", html: `<h2 class="t1">${esc(g.title)} 사진은<br>${esc(g.kind)}입니다</h2><p class="links">${Btn(g.href, "사진 사이트에서 전부 보기")}</p>` },
  ],

  deck: (d) => [
    { name: "이론서", cls: "deck has-book", html: `<div class="txt"><h1 class="t1" data-name="${d.id}">${esc(d.title)}</h1><p class="t4">${esc(d.line)}</p></div>
<figure class="frame fill"><div class="mat" data-cover="${d.id}"><img src="${d.book.cover}" width="960" height="540" alt=""></div></figure>
<div class="about"><p class="t3">${esc(d.book.title)}</p><p>${esc(d.book.line)}</p>${Chips(d.book.steps)}${Btn(d.book.href, `${d.book.pages}쪽 읽기`)}</div>` },
    { name: "프로젝트 넷", cls: "deck", html: `<h2 class="t2">수업에서 한 네&nbsp;프로젝트를 같은 기준으로 다시 봤습니다</h2>
<ul class="books">${d.rest.map((r) => `<li><a class="work tall" href="${r.href}"><span class="cover"><img src="${r.cover}" alt=""></span><span class="txt"><b class="t4">${esc(r.title)}</b><span>${esc(r.kind)}, ${r.pages}쪽</span></span></a></li>`).join("")}</ul>` },
  ],

  note: (n) => [{ name: "지금", cls: "note", html: `<h1 class="t1" data-name="${n.id}">${esc(n.title)}</h1><p class="t2">${esc(n.line)}</p>${Blocks([[n.news.when, n.news.what]], "cards")}` }],

  area: (a) => [
    { name: "하고 싶은 것", cls: "note", html: `<h1 class="t1" data-name="${a.id}">${esc(a.title)}</h1><p class="t2">${esc(a.line)}</p><div class="two">${a.about.map((p) => `<p>${esc(p)}</p>`).join("")}</div>` },
    { name: "네 갈래", cls: "areas", html: `<h2 class="t2">공부하고 있는 네 갈래</h2>${a.areas.map((x) => `<section><h3 class="t4">${esc(x.title)}</h3><ul>${x.items.map(([t, d]) => `<li><b>${esc(t)}</b><p>${esc(d)}</p></li>`).join("")}</ul></section>`).join("")}` },
    { name: "이어서 한 일", cls: "note", html: `<h2 class="t2">관심사를 이어서 한 일</h2><ul class="pairs">${a.links.map((l) => `<li><span class="chip">${esc(l.label)}</span><b class="t4">${esc(l.work)}</b></li>`).join("")}</ul><p class="links">${Btn(a.href, "활동 전부 보기")}</p>` },
  ],

  list: (l) => [{
    name: "맡은 때와 곳", cls: "jobs", html: `<h1 class="t1" data-name="${l.id}">${esc(l.title)}</h1><div>${l.groups.map((g) => `<section><h2 class="t4">${esc(g.title.replace("사진, ", ""))}</h2><ul>${g.items.map((i) => `<li><span class="chip">${esc(i.when)}</span><b>${esc(i.what)}</b><em>${esc(i.note)}</em></li>`).join("")}</ul></section>`).join("")}</div><p class="links">${Btn(l.href, "활동 전부 보기")}</p>`,
  }],
};

const made = new Map();
const panelsOf = (item) => made.get(item) ?? made.set(item, KINDS[item.type](item)).get(item);
