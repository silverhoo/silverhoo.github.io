"use strict";
// 화면은 셋이다. 고르기(#/) → 이름 목록(#/자아) → 펼치기(#/자아/작업/장면). 주소가 곧 상태라서 뒤로 가기와 링크 보내기가 된다.

const { selves, statement, order } = window.DATA;
const view = document.querySelector("#view"), zoom = document.querySelector("#zoom"), body = document.body;
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const byId = (list, id) => list.find((x) => x.id === id);
const START = "class"; // 처음 열 때 골라 둔 자아
const current = (a, on) => (on ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"));
let here = null, keyed = false; // 지금 화면, 마지막에 쓴 것이 키보드인지
addEventListener("keydown", () => { keyed = true; }, true);
addEventListener("pointerdown", () => { keyed = false; }, true);

/* ── 주소 ── */
function read() {
  const [a, b, c] = location.hash.replace(/^#\/?/, "").split("/");
  if (a === "all") return { all: true };
  const owner = selves.find((s) => byId(s.items, a)); // 예전 첫 화면의 자리(#req, #event)로 들어온 링크
  const self = owner ?? byId(selves, a), item = self && byId(self.items, owner ? a : b);
  return { self, item, at: item ? Math.min(Math.max(0, Math.trunc(c) || 0), panelsOf(item).length - 1) : 0 };
}
const link = (self, item, at) => `#/${[self?.id, item?.id, at || ""].filter(Boolean).join("/")}`;

/* ── 캐릭터의 움직임 ── */
const PLAY = 2550, BREATH = 2400; // 한 번 움직이는 시간과 그 뒤에 가만히 쉬는 시간(ms)
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const films = {}; // 움직이는 그림은 처음 필요할 때 한 번만 받는다. 못 받았으면 다음에 고를 때 다시 받는다
const film = (id) => (films[id] ??= fetch(`/assets/me/${id}-loop.avif`).then((r) => r.ok && r.blob()).catch(() => null).then((b) => b || void delete films[id]));
const turns = new WeakMap(); // 지금 움직이는 차례인 캐릭터

// 한 번 움직이고, 가만히 선 선명한 그림으로 쉬고, 다시 움직인다. 움직이는 그림은 한 번만 돌므로 그때마다 새 주소를 준다
async function act(el, once) {
  if (calm.matches || !el || turns.has(el)) return;
  const id = el.dataset.toy, turn = {}, mine = () => turns.get(el) === turn, going = () => mine() && el.isConnected && !calm.matches;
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

/* ── 화면 1: 고르기 ── */
const castView = () => `<section class="cast"><div class="stage"><h1 class="sr">${esc(window.DATA.name)}</h1>
${selves.map((s) => `<div class="intro" data-for="${s.id}"><h2 class="t1">${esc(s.name)}</h2>${Chips(s.note.split(", "), "wall")}${Btn(link(s), `${s.name} 열기`)}</div>`).join("")}
<div class="toys">${selves.map((s) => Toy(s.id)).join("")}</div>
${Bubble(`<p>${clauses(statement)}</p>`, "plain")}
${selves.map((s) => s.items.length ? `<div class="pile" data-for="${s.id}">${Fan(s.items, link(s))}</div>` : "").join("")}</div>
<nav class="roster" aria-label="자아 고르기"><ul>${selves.map((s, n) => `<li style="--n:${n}">${Tile(s, link(s))}</li>`).join("")}</ul></nav></section>`;

function pick(id) {
  const tile = view.querySelector(`.tile[data-self="${id}"]`);
  if (!tile || tile.matches("[aria-current]")) return;
  const n = selves.findIndex((s) => s.id === id);
  tone(id);
  view.querySelectorAll("[data-for]").forEach((el) => el.classList.toggle("on", el.dataset.for === id));
  view.querySelectorAll(".toys .toy").forEach((el, i) => { // 앞 번호는 왼쪽으로, 뒷 번호는 오른쪽으로 비켜선다
    el.style.setProperty("--side", Math.sign(i - n));
    el.classList.toggle("on", el.dataset.toy === id);
    el.classList.contains("on") ? view.querySelector(".opening") || act(el) : rest(el);
  });
  view.querySelectorAll(".tile").forEach((el, i) => { // 나머지는 고른 쪽을 쳐다본다
    current(el, el === tile);
    el.dataset.look = i === n ? "" : i < n ? "right" : "left";
  });
}

function startCast(from) {
  const cast = view.querySelector(".cast"), tiles = view.querySelector(".roster ul");
  if (!from && !calm.matches) enter(cast);
  pick(from?.self?.id ?? START);
  tiles.addEventListener("pointerover", (e) => e.pointerType === "mouse" && pick(e.target.closest(".tile")?.dataset.self));
  tiles.addEventListener("focusin", (e) => pick(e.target.closest(".tile").dataset.self));
  let touch = null; // 손가락으로는 한 번 누르면 고르고, 고른 것을 다시 누르면 들어간다. 무대를 옆으로 밀어도 바뀐다
  cast.addEventListener("pointerdown", (e) => { touch = e.pointerType === "mouse" ? null : { x: e.clientX, y: e.clientY, was: view.querySelector(".tile[aria-current]").dataset.self }; });
  tiles.addEventListener("click", (e) => {
    const id = e.target.closest(".tile")?.dataset.self;
    if (!id || !e.detail || !touch || touch.was === id) return; // detail 0 은 키보드의 Enter
    e.preventDefault();
    pick(id);
  });
  cast.querySelector(".stage").addEventListener("pointerup", (e) => {
    const dx = touch ? e.clientX - touch.x : 0;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(e.clientY - touch.y) * 1.5) return;
    pick(selves[selves.findIndex((s) => s.id === touch.was) - Math.sign(dx)]?.id);
  });
}

// 처음 열 때 한 번, 고른 자아가 무대에 내려서고 나머지가 타일에서 머리를 내민다
function enter(cast) {
  cast.classList.add("opening", "paused");
  // 그림이 오기 전에 움직이면 빈 무대만 보인다. 그림을 기다리되 2.5초를 넘기지 않는다
  const ready = Promise.allSettled([...cast.querySelectorAll(".tile .toy img")].map((i) => i.decode()));
  Promise.race([ready, pause(2500)]).then(async () => {
    cast.classList.remove("paused");
    film(START); // 서 있는 그림 다섯이 먼저 온 뒤에 받는다
    await pause(1500);
    cast.classList.remove("opening");
    act(cast.isConnected && cast.querySelector(".toys .on"));
  });
}

/* ── 화면 2: 이름 목록 ── */
// 아직 넣은 것이 없는 자아는 캐릭터만 가운데에 크게 선다
const listView = (s) => `<section class="list ${s.id} ${s.items.length ? "" : "bare"}"><div class="stage"><div class="side">${DotBtn("#/", "자아 고르기", "left")}<h1 class="t2" tabindex="-1">${esc(s.name)}</h1>${s.items.length ? "" : Chips(s.note.split(", "), "wall")}</div>
<figure class="me ${s.id === "gym" ? "two" : ""}">${Toy(s.id)}${s.id === "gym" ? `<span class="toy under">${still("chrome")}</span>` : ""}</figure>
${s.items.length ? `<div class="works"><ol style="--n:${s.items.length}">${s.items.map((i) => `<li>${Work(i, link(s, i))}</li>`).join("")}</ol></div>` : ""}</div></section>`;

const allView = () => `<section class="list all"><div class="stage"><div class="side">${DotBtn("#/", "자아 고르기", "left")}<h1 class="t2" tabindex="-1">전체 작업</h1></div>
<ol class="grid">${order.map((id) => { const s = selves.find((x) => byId(x.items, id)), i = byId(s.items, id); return `<li>${Work(i, link(s, i), { tall: true, tone: s.id })}</li>`; }).join("")}</ol></div></section>`;

function startList() {
  const works = view.querySelector(".works ol"), me = view.querySelector(".me"), toy = me?.querySelector(".toy");
  const see = (on) => { // 카드에 닿으면 캐릭터는 멈춰서 그쪽을 본다
    me.dataset.look = on ? "right" : "";
    on ? rest(toy) : act(toy);
  };
  works?.addEventListener("pointerover", (e) => see(e.target.closest(".work")));
  works?.addEventListener("focusin", () => see(true));
  works?.addEventListener("pointerleave", () => see(works.contains(document.activeElement)));
  works?.addEventListener("focusout", (e) => works.contains(e.relatedTarget) || see(false));
  me?.matches(".two") ? startUnder(me) : act(toy);
}

function startUnder(me) {
  const under = me.querySelector(".under"), room = me.parentElement;
  room.addEventListener("pointermove", (e) => {
    const r = under.getBoundingClientRect();
    me.classList.add("held");
    me.style.setProperty("--x", `${e.clientX - r.left}px`);
    me.style.setProperty("--y", `${e.clientY - r.top}px`);
  });
  room.addEventListener("pointerleave", () => me.classList.remove("held"));
}

/* ── 화면 3: 펼치기 ── */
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
    if (at !== here.at) act(view.querySelector(".who .toy"), true); // 장면이 바뀔 때만 한 번 움직인다. 읽는 동안에는 가만히 있는다
    here = { ...here, at };
    mark(at);
    history.replaceState(null, "", link(here.self, here.item, here.at));
  }), { root: play(), rootMargin: "-50% 0px -49% 0px" });
  [...play().children].forEach((p) => seen.observe(p));
}

/* ── 그리기 ── */
const home = document.querySelector(".home img");
function tone(id) { // 색 짝 한 벌을 화면 전체에 건다
  body.dataset.tone = id;
  home.hidden = id === "all";
  if (id !== "all") home.src = `/assets/me/${id}-prop.avif`;
}

function draw(to, from) {
  const { self, item, all, at } = here = to;
  document.title = [item?.title, self?.name ?? (all && "전체 작업"), "김은후"].filter(Boolean).join(" | ");
  body.dataset.view = item ? "open" : self || all ? "list" : "cast";
  document.querySelectorAll(".switch a").forEach((a, n) => current(a, selves[n] === self));
  if (self || all) tone(self?.id ?? "all");
  view.innerHTML = item ? openView(self, item, at) : all ? allView() : self ? listView(self) : castView();
  item ? startOpen(at) : self || all ? startList() : startCast(from);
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
  zoom.close();
  if (from?.item && from.item === next.item) return go(next.at);
  const change = () => {
    const to = read(); // 전환을 기다리는 사이에 주소가 또 바뀌었을 수 있다
    draw(to, from);
    if (!keyed || !from || to.item) return; // 키보드로 돌아오면 떠난 자리에, 새로 들어가면 그 화면의 제목에 초점을 둔다
    const tile = from.self || !(to.self || to.all); // 고르기로 돌아오면 타일로
    view.querySelector(from.item ? `[data-item="${from.item.id}"]` : tile ? `.tile[${from.self ? `data-self="${from.self.id}"` : "aria-current"}]` : ".side h1")?.focus({ focusVisible: true });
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
  if (e.key === "Escape" && (here.self || here.all)) location.hash = here.item ? link(here.self) : "#/";
  if (!way || (here.item && /Up|Down/.test(e.key) && play().contains(document.activeElement))) return; // 흰 면 안의 ↑↓ 는 브라우저가 넘긴다
  e.preventDefault();
  if (here.item) return go(here.at + way);
  const all = [...view.querySelectorAll(".tile, .work")], now = all.indexOf(document.activeElement), on = all.findIndex((a) => a.matches("[aria-current]"));
  all[now < 0 && on < 0 ? 0 : ((now < 0 ? on : now) + way + all.length) % all.length]?.focus();
});

addEventListener("hashchange", move);
// 앱 안의 브라우저는 크기가 0 인 채로 열 때가 있다. 크기가 생긴 뒤에 그려야 처음 자리가 맞는다
innerWidth && innerHeight ? move() : addEventListener("resize", move, { once: true });
