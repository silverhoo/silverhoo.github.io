"use strict";
// 화면은 셋이다. 네 자아(#/) → 방(#/자아) → 펼치기(#/자아/회고나 글/장면). 작업은 펼치지 않고 소개 쪽(/work/)으로 바로 간다. 앞의 둘은 roam.js 가 그린다. 주소가 곧 상태라서 뒤로 가기와 링크 보내기가 된다.

const { selves, statement } = window.DATA;
const view = document.querySelector("#view"), zoom = document.querySelector("#zoom"), body = document.body;
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const byId = (list, id) => list.find((x) => x.id === id);
const current = (a, on) => (on ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"));
let here = null, keyed = false; // 지금 화면, 마지막에 쓴 것이 키보드인지
addEventListener("keydown", () => { keyed = true; }, true);
addEventListener("pointerdown", () => { keyed = false; }, true);

/* ── 주소 ── */
function read() {
  const [a, b, c] = location.hash.replace(/^#\/?/, "").split("/");
  const owner = selves.find((s) => byId(s.items, a)); // 예전 첫 화면의 자리(#cup, #retro)로 들어온 링크
  const self = owner ?? byId(selves, /^(class|field|all)$/.test(a) ? "project" : a), // 수업과 대외활동으로 나뉘어 있던 때의 링크
    item = self && byId(self.items, owner ? a : b);
  return { self, item, at: item && item.type !== "work" ? Math.min(Math.max(0, Math.trunc(c) || 0), panelsOf(item).length - 1) : 0 };
}
const link = (self, item, at) => !item && self?.href ? self.href : item?.type === "work" ? item.href : `#/${[self?.id, item?.id, at || ""].filter(Boolean).join("/")}`;

/* ── 캐릭터의 움직임 ── */
const PLAY = 2550, BREATH = 2400; // 한 번 움직이는 시간과 그 뒤에 가만히 쉬는 시간(ms)
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const films = {}; // 움직이는 그림은 처음 필요할 때 한 번만 받는다. 못 받았으면 다음에 고를 때 다시 받는다
const film = (id) => (films[id] ??= fetch(id).then((r) => r.ok && r.blob()).catch(() => null).then((b) => b || void delete films[id]));
const turns = new WeakMap(); // 지금 움직이는 차례인 캐릭터

// 한 번 움직이고, 가만히 선 선명한 그림으로 쉬고, 다시 움직인다. 움직이는 그림은 한 번만 돌므로 그때마다 새 주소를 준다
async function act(el, once) {
  if (calm.matches || !el?.dataset.film || turns.has(el)) return; // 펼친 화면의 상반신은 눈만 움직인다
  const id = el.dataset.film, turn = {}, mine = () => turns.get(el) === turn, going = () => mine() && el.isConnected && !calm.matches;
  turns.set(el, turn);
  const blob = await film(id);
  while (going() && blob) {
    const img = Object.assign(new Image(), { className: "loop", alt: "", decoding: "sync" });
    img.src = URL.createObjectURL(blob);
    const read = await img.decode().then(() => true, () => false);
    if (read && going()) {
      el.append(img);
      el.classList.add("live");
      await pause(PLAY);
      if (mine()) el.classList.remove("live");
      img.remove();
    }
    URL.revokeObjectURL(img.src);
    if (!read || once) break; // 이 형식을 못 읽는 브라우저에서는 가만히 서 있는다
    await pause(BREATH);
  }
  if (mine()) turns.delete(el);
}
function rest(el) {
  if (!el || !turns.delete(el)) return;
  el.classList.remove("live");
  el.querySelector(".loop")?.remove();
}

/* ── 펼치기 ── */
function openView(s, item, at) {
  const scenes = panelsOf(item), next = s.items[(s.items.indexOf(item) + 1) % s.items.length];
  return `<section class="open is-${item.type}"><div class="stage"><aside class="rail"><div class="side">${DotBtn(link(s), `${s.name} 목록`, "left")}${Tag(s)}</div>
<ol class="items">${s.items.map((i) => `<li><a href="${link(s, i)}"${i === item ? ' aria-current="true"' : ` data-name="${i.id}"`}>${esc(i.title)}</a></li>`).join("")}</ol>
<span class="who" data-look="right">${Toy(s.id)}</span></aside>
<article class="sheet"><header class="bar">${Steps(scenes, (n) => link(s, item, n))}<div class="turns">${DotBtn("#", "앞 장면", "up", "tinted")}${DotBtn("#", "다음 장면", "down", "tinted")}</div></header>
<div class="play" tabindex="0" role="region" aria-label="${esc(item.title)}">${scenes.map((p, n) => `<section class="panel ${p.cls}" data-at="${n}">${p.html}${
    n === scenes.length - 1 && next !== item ? `<a class="next" href="${link(s, next)}"><small>다음</small><b class="t4">${esc(next.title)}</b>${icon("right")}</a>` : ""}</section>`).join("")}</div></article></div></section>`;
}

const play = () => view.querySelector(".play");
const go = (n, smooth = true) => play()?.children[n]?.scrollIntoView({ block: "start", behavior: smooth && !calm.matches ? "smooth" : "instant" });

function mark(n) {
  const now = view.querySelector(`[data-step="${n}"]`), steps = view.querySelector(".steps"), last = play().children.length - 1;
  view.querySelectorAll("[data-step]").forEach((a) => current(a, a === now));
  steps.style.setProperty("--x", `${now.offsetLeft}px`);
  steps.style.setProperty("--w", `${now.offsetWidth}px`);
  steps.scrollTo({ left: now.offsetLeft - (steps.clientWidth - now.offsetWidth) / 2, behavior: calm.matches ? "instant" : "smooth" });
  view.querySelectorAll(".turns a").forEach((a, i) => {
    const to = n + (i ? 1 : -1), end = to < 0 || to > last;
    a.setAttribute("aria-disabled", end);
    a.href = link(here.self, here.item, Math.min(last, Math.max(0, to)));
  });
}

const remark = () => here?.item && mark(here.at); // 글꼴이 늦게 오거나 창 크기가 바뀌면 고른 장면의 자리를 다시 잰다
document.fonts.addEventListener("loadingdone", remark);
addEventListener("resize", remark);

// 휠 한 칸, 트랙패드 한 번이 한 장면이다. 브라우저의 붙기만 쓰면 휠 한 칸(100px)은 제자리로 돌아온다
const REST = 160, TURN = 600, PUSH = 30; // 쉬면 새 손짓(ms), 넘어가는 시간(ms), 넘기는 데 드는 힘(px)
const STILL = { peak: 0, low: 0, sum: 0 };
let wheel = { ...STILL, last: 0, until: 0 };

function onWheel(e) {
  const box = play(), p = box.children[here.at], way = Math.sign(e.deltaY), now = e.timeStamp;
  const force = Math.abs(e.deltaY) * (e.deltaMode ? 40 : 1);
  if (!way || e.ctrlKey) return;
  const above = box.scrollTop - (p.offsetTop - box.offsetTop), below = p.offsetHeight - box.clientHeight - above;
  const turning = now < wheel.until, inside = !turning && (way > 0 ? below : above) > 2; // 화면보다 긴 장면은 안에서 마저 읽는다
  if (!inside) e.preventDefault();
  // 트랙패드는 손을 떼도 잦아드는 신호가 1초쯤 이어진다. 잦아들다가 다시 세지면 새 손짓이다
  const again = now - wheel.last > REST || (wheel.low < wheel.peak * 0.6 && force > Math.max(20, wheel.low * 1.6));
  const was = again ? STILL : wheel, sum = inside ? -Infinity : was.sum + force, step = !turning && sum >= PUSH;
  wheel = {
    peak: Math.max(was.peak, force), low: force >= was.peak ? force : Math.min(was.low, force),
    sum: step ? -Infinity : sum, last: now, until: step ? now + TURN : wheel.until,
  };
  if (step) go(here.at + way);
}

function startOpen(at) {
  go(at, false);
  mark(at);
  play().focus({ preventScroll: true, focusVisible: keyed });
  play().addEventListener("wheel", onWheel, { passive: false });
  const seen = new IntersectionObserver((list) => list.forEach((e) => {
    if (!e.isIntersecting || !here?.item) return;
    const at = Number(e.target.dataset.at);
    here = { ...here, at };
    mark(at);
    history.replaceState(null, "", link(here.self, here.item, here.at));
  }), { root: play(), rootMargin: "-50% 0px -49% 0px" });
  [...play().children].forEach((p) => seen.observe(p));
}

/* ── 그리기 ── */
function tone(id) { // 색 짝 한 벌을 화면 전체에 건다
  body.dataset.tone = id;
}

function settle(self, item) { // 제목, 색, 머리의 얼굴을 지금 보이는 자아에 맞춘다
  document.title = [item?.title, self?.name, "김은후"].filter(Boolean).join(" | ");
  document.querySelectorAll(".switch a").forEach((a, n) => current(a, selves[n] === self));
  tone(self?.id ?? "night");
  if (!item) here = { self: self ?? undefined, at: 0 };
}

function draw(to, from) {
  const { self, item, at } = here = to;
  if (item) { body.dataset.view = "open"; settle(self, item); }
  view.innerHTML = item ? openView(self, item, at) : roamView();
  item ? startOpen(at) : startRoam(from, to);
}

// 같은 작업의 표지와 이름이 화면이 바뀌어도 이어지게 이름을 붙인다. 가려진 것에는 붙이지 않는다
function label() {
  view.querySelectorAll("[data-cover], [data-name]").forEach((el) => {
    const { cover, name } = el.dataset, off = el.closest("[data-for]:not(.on)") || (here?.at > 0 && el.closest(".panel"));
    el.style.viewTransitionName = off ? "" : cover ? `c-${cover}` : `n-${name}`;
  });
}

function move() {
  const next = read(), from = here;
  if (next.item?.type === "work") return location.replace(next.item.href); // 예전 요약 화면으로 들어온 링크
  if (next.self?.href) return location.replace(next.self.href); // 사진은 방 없이 사진 사이트로 바로 간다
  zoom.close();
  if (from?.item && from.item === next.item) return go(next.at);
  if (roam && !next.item) return roam.show(next.self?.id);
  const change = () => {
    const to = read(); // 전환을 기다리는 사이에 주소가 또 바뀌었을 수 있다
    draw(to, from);
  };
  if (!from || !document.startViewTransition || calm.matches) return change();
  label();
  document.startViewTransition(() => { change(); label(); });
}

/* ── 손 ── */
document.addEventListener("click", (e) => {
  const big = e.target.closest("[data-zoom]");
  if (big) {
    Object.assign(zoom.querySelector("img"), { src: big.dataset.zoom, alt: big.getAttribute("aria-label").replace("크게 보기: ", "") });
    zoom.showModal();
  }
  else if (e.target.closest("#zoom")) zoom.close();
  else if (e.target.closest("[aria-disabled=true]")) e.preventDefault();
});

document.addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || zoom.open) return;
  const way = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (e.target.closest?.("[aria-disabled=true]")) return;
  if (e.key === "Escape" && here.self) location.hash = here.item ? link(here.self) : "#/";
  if (roam || !way || (here.item && /Up|Down/.test(e.key) && play().contains(document.activeElement))) return; // 흰 면 안의 ↑↓ 는 브라우저가 넘긴다
  e.preventDefault();
  go(here.at + way);
});

addEventListener("hashchange", move);
// 앱 안의 브라우저는 크기가 0 인 채로 열 때가 있다. 크기가 생긴 뒤에 그려야 처음 자리가 맞는다
innerWidth && innerHeight ? move() : addEventListener("resize", move, { once: true });
