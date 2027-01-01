"use strict";
// 첫 화면(#/)과 방(#/자아). 첫 화면에는 네 자아가 나란히 서고, 하나를 고르면 그 자아의 색으로 방이 열린다.
// 네 방은 옆으로 이어져 있어서 걸어서 넘어갈 수 있고, 경계를 지나면 그 방의 차림이 된다. 좌표의 단위는 --u, x 는 오른쪽, 바닥이 0 이다.

const SEAT = { w: 3.6, h: 3, aim: .92, off: .3 }, ITEM = { w: 3.6, h: 2.9, aim: .85, off: .3 }; // 그림의 크기, 가운데의 높이, 가운데가 오른쪽으로 비켜난 만큼
const FIRST = 7.4, GAP = 5.5; // 자리에서 첫 물건까지, 물건 사이. 멈춰 서면 화면에 하나씩만 남는 거리다
const BESIDE = 1.55; // 물건을 가리지 않게 왼쪽에 비켜 선다
const ME = { project: .36, self: -.02, photo: 0, gym: 0 }; // 자리 안에서 내가 선 곳

// at 은 방 안에서 자리의 x, wide 는 방의 너비, x 는 이어 놓았을 때 방의 왼쪽 끝. 다른 사이트로 바로 가는 자아(href)는 너비가 0 이라 걸어서는 지나친다
const ROOMS = window.DATA.selves.reduce((list, s) => {
  const at = s.items.length ? 2.8 : 5, x = list.length ? list.at(-1).x + list.at(-1).wide : 0;
  return [...list, { id: s.id, self: s, x, at, wide: s.href ? 0 : s.items.length ? at + FIRST + GAP * (s.items.length - 1) + 4.6 : 13 }];
}, []);
const END = ROOMS.at(-1).x + ROOMS.at(-1).wide;
const STOPS = ROOMS.filter((r) => r.wide).flatMap((r) => [{ id: r.id, room: r, x: r.x + r.at + ME[r.id], seat: true }, ...r.self.items.map((i, n) => ({ id: i.id, room: r, item: i, x: r.x + r.at + FIRST + GAP * n - BESIDE }))]);
const roomAt = (x) => ROOMS.findLast((r) => x >= r.x) ?? ROOMS[0];

const lay = (x, { w, h, aim, off }) => `left:calc(var(--u)*${(x + off - w / 2).toFixed(3)});top:calc(var(--u)*${(-aim - h / 2).toFixed(3)});width:calc(var(--u)*${w});height:calc(var(--u)*${h})`;
const Room = (r) => `<div class="room" data-tone="${r.id}" data-self="${r.id}"><i class="beam"></i><div class="land">
<span class="seat" style="${lay(0, SEAT)}"><img src="${ART[`bare-${r.id}.avif`]}" alt="" decoding="async">${Isle(r.id)}</span>
<div class="plate lobby" data-note="${r.id}"><h2>${esc(r.self.name)}</h2><p>${esc(r.self.note)}</p>${r.self.items.length ? `<nav class="roster" aria-label="이 방에 있는 것">${r.self.items.map((i) => `<a href="${link(r.self, i)}" data-stop="${i.id}"><b>${esc(i.title)}</b><span>${esc(i.kind ?? "")}</span></a>`).join("")}</nav>` : ""}</div>
${r.self.items.map((i, n) => `<div class="plate" data-note="${i.id}" style="--at:${FIRST + GAP * n}">${i.line ? `<p class="kind">${esc(i.kind)}</p>` : ""}<h2>${esc(i.title)}</h2><p>${esc(i.line ?? i.kind ?? "")}</p><a class="enter" href="${link(r.self, i)}">자세히 보기${icon("right")}</a></div>`).join("")}
${r.self.items.map((i, n) => `<a class="item" data-stop="${i.id}" href="${link(r.self, i)}" tabindex="-1" aria-hidden="true" draggable="false" style="${lay(FIRST + GAP * n, ITEM)}"><img data-src="${ART[`item-${i.id}.avif`]}" alt=""></a>`).join("")}
<span class="walker"><img data-src="${ART[`pace-${r.id}.avif`]}" alt=""></span></div>
<a class="door" href="${link(r.self)}" draggable="false"><b>${esc(r.self.name)}</b><span>${esc(r.self.note)}</span></a></div>`;
const roamView = () => `<section class="roam">${ROOMS.map((r) => `<div class="tint" data-tone="${r.id}"></div>`).join("")}
<h1 class="intro">${statement.map((t) => `<span>${esc(t)}</span>`).join(" ")}</h1>
${ROOMS.map(Room).join("")}
<nav class="pager" aria-label="이 방에서 옮겨 가기"><button data-way="-1" aria-label="앞의 것">${icon("left")}</button><span></span><button data-way="1" aria-label="다음 것">${icon("right")}</button></nav>
<p class="heard" aria-live="polite"></p>
<p class="how"><span>방향키나 스크롤로 걸어 다닐 수 있어요</span><span>옆으로 밀면 걸어가요</span></p></section>`;

const SPEED = 4, PACE = 17, OPEN = 900, WAYS = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }; // 1초에 가는 거리, 1초에 넘기는 걸음 장수, 방이 열리는 시간(ms)
const ease = (t) => (t < .5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2), mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
let roam = null; // 지금 떠 있는 첫 화면. 주소가 바뀌면 home.js 가 roam.show(자아) 를 부른다

function startRoam(from, now) {
  const el = view.querySelector(".roam"), pager = el.querySelector(".pager"), ticks = pager.querySelector("span"), ends = new AbortController();
  const on = (t, k, f, o) => t.addEventListener(k, f, { signal: ends.signal, ...o });
  const tints = el.querySelectorAll(".tint"), boxes = el.querySelectorAll(".room");
  const rooms = ROOMS.map((r, n) => { const box = boxes[n], q = (s) => box.querySelector(s); return { ...r, box, tint: tints[n], land: q(".land"), seat: q(".seat"), isle: q(".isle"), man: q(".walker"), sheet: q(".walker img") }; });
  const of = (id) => rooms.find((r) => r.id === id), p = { x: STOPS[0].x, side: 1, t: 0, still: 9 }, held = new Set(), drag = { x: null, moved: false };
  let W = 0, H = 0, u = 1, inside = false, open = 0, cam = null, target = null, stop, room = null, time = 0, talk = 3.6, turn = -1, dirty = true, cutting = 0;

  const size = () => {
    W = el.clientWidth; H = el.clientHeight; u = W / H < .8 ? Math.min(H / 5.8, W / 3.25) : Math.min(H / 5.1, W / 7.2);
    el.style.setProperty("--u", `${u}px`); el.classList.toggle("tall", W / H < .8);
    dirty = true;
  };
  const cell = (n) => { // 첫 화면에서 n 번째 자리가 서는 칸
    const tall = W / H < .8, cols = tall ? 2 : 4, w = W / cols, top = H * (tall ? .34 : 0), h = (H - top) / (4 / cols), bottom = top + (Math.floor(n / cols) + 1) * h;
    return { x: (n % cols) * w, y: bottom - h, w, h, k: Math.min(w / (tall ? 2.55 : 3), h * (tall ? .55 : .5) / 2.05) / u, floor: bottom - H * (tall ? .11 : .185) };
  };
  const aim = () => { // 화면이 볼 곳. 지금 방 안에 머물러서 옆방의 색이 끼어들지 않는다
    const r = roomAt(p.x), half = Math.min(W / u, r.wide) / 2;
    return clamp(p.x - (stop?.seat ? ME[r.id] : 0) + (W / H < .8 ? (stop?.item ? 1.05 : .1) : 1.4), r.x + half, r.x + r.wide - half);
  };

  const draw = () => {
    const t = ease(open), tall = W / H < .8;
    rooms.forEach((r, n) => {
      const c = cell(n), left = (r.x - cam) * u + W / 2, right = left + r.wide * u, far = t === 1 && (right < -u || left > W + u);
      r.box.style.visibility = r.tint.style.visibility = far ? "hidden" : "";
      if (far) return;
      const cut = (m) => `inset(${mix(c.y, 0, t).toFixed(1)}px ${(mix(W - c.x - c.w, W - right, t) - m).toFixed(1)}px ${mix(H - c.y - c.h, 0, t).toFixed(1)}px ${(mix(c.x, left, t) - m).toFixed(1)}px)`;
      r.tint.style.clipPath = cut(0); r.box.style.clipPath = t ? cut(c.w * .3 * (1 - t)) : "none"; // 첫 화면에서는 옆자리로 넘어간 그림자를 자르지 않는다
      r.land.style.transform = `translate(${mix(c.x + c.w / 2 + (r.id === "project" ? .06 : -.06) * u * c.k, left + r.at * u, t).toFixed(2)}px,${mix(c.floor, H * (tall ? .47 : .72), t).toFixed(2)}px) scale(${mix(c.k, 1, t).toFixed(4)})`;
      const seen = inside && p.x > r.x - 1.4 && p.x < r.x + r.wide + 1.2, frame = p.still ? 8 : Math.floor(p.t * PACE) % 8;
      r.man.style.visibility = seen ? "" : "hidden";
      r.man.style.transform = `translateX(${((p.x - r.x - r.at) * u).toFixed(1)}px)`;
      r.sheet.style.transform = `translate(${-frame * 100 / 9}%,${p.side > 0 ? 0 : -50}%)`;
    });
  };
  const load = (r) => r?.box.querySelectorAll("img[data-src]").forEach((i) => { i.src = i.dataset.src; i.removeAttribute("data-src"); }); // 방의 그림은 들어갈 때 받는다
  const seats = () => rooms.forEach((r) => { // 내가 그 방을 걷는 동안에는 자리가 빈다
    const mine = inside && r.id === room?.id, home = !mine || (stop?.seat && p.still > .1);
    r.seat.classList.toggle("empty", !home); r.man.classList.toggle("gone", !!(mine && home));
  });
  const enter = (r) => { // 방이 바뀌면 색, 차례, 주소가 따라 바뀐다
    if (r === room) return;
    room = r;
    const way = rooms.filter((o) => o.wide), n = way.findIndex((o) => o.id === r.id); [way[n], way[n + 1], way[n - 1]].forEach(load);
    ticks.innerHTML = [r.self, ...r.self.items].map((i) => `<a href="${link(r.self, i === r.self ? null : i)}" data-stop="${i.id}" aria-label="${esc(i.title ?? i.name)}"></a>`).join("");
    pager.hidden = !r.self.items.length; el.dataset.tone = r.id; settle(r.self);
    if (read().self !== r.self) history.replaceState(null, "", link(r.self));
  };
  const meet = (s) => { // 앞에 선 것의 이름을 보인다
    if (s === stop) return;
    if (stop?.seat) rest(of(stop.id).isle);
    stop = s; el.classList.toggle("met", !!s);
    ticks.querySelectorAll("a").forEach((a) => current(a, a.dataset.stop === s?.id));
    el.querySelectorAll(".plate").forEach((n) => n.classList.toggle("on", n.dataset.note === s?.id));
    if (!s) return;
    history.replaceState(s.item ? { stop: s.id } : null, ""); // 소개 쪽에서 뒤로 오면 서 있던 것 앞에 다시 선다
    el.querySelector(".heard").textContent = s.item?.title ?? s.room.self.name;
    if (s.seat) act(of(s.id).isle);
  };
  const near = () => { const s = STOPS.filter((s) => s.room === room).reduce((a, b) => (Math.abs(b.x - p.x) < Math.abs(a.x - p.x) ? b : a)); return Math.abs(s.x - p.x) < .9 ? s : null; };
  const rejoin = () => { // 물건과 물건 사이에서 멈추면 가던 쪽의 것 앞까지 마저 걷는다
    const by = (a, b) => (Math.abs(b.x - p.x) < Math.abs(a.x - p.x) ? b : a), ahead = STOPS.filter((s) => (s.x - p.x) * p.side > 0);
    if (Math.abs(STOPS.reduce(by).x - p.x) > .05) target = (ahead.length ? ahead : STOPS).reduce(by).x;
  };
  const walk = (dt) => {
    const key = [...held].reduce((v, k) => v + WAYS[k], 0); if (key) target = null;
    const d = target === null ? 0 : target - p.x, way = Math.sign(key) || (Math.abs(d) < .03 ? 0 : Math.sign(d));
    const v = key ? SPEED * 1.25 : clamp(SPEED + Math.abs(d) * .9, SPEED, SPEED * 4), x = clamp(p.x + way * (key ? v * dt : Math.min(Math.abs(d), v * dt)), 1, END - 1);
    if (x === p.x) { target = null; p.still += dt; if (p.still > .5 && drag.x === null) rejoin(); return; }
    Object.assign(p, { x, side: way, t: p.t + dt * Math.min(1.7, v / SPEED), still: 0 }); el.classList.add("walked");
  };
  const loop = (ms) => {
    if (!el.isConnected) return leave();
    const dt = Math.min(.05, (ms - (time || ms)) / 1000), was = open; time = ms;
    open = calm.matches ? Number(inside) : clamp(open + (inside ? 1 : -1) * dt * 1000 / OPEN, 0, 1);
    if (inside) { walk(dt); enter(roomAt(p.x)); meet(near()); }
    const want = aim(), next = cam === null || calm.matches ? want : cam + (want - cam) * (1 - Math.exp(-dt * 4));
    dirty ||= Math.abs(next - cam) > .0005 || was !== open || !p.still; cam = next;
    seats(); if (dirty) draw(); dirty = p.still < .1; // 멈춘 뒤 선 자세까지 한 번 더 그린다
    if (!inside && (talk += dt) > 4.4) { talk = 0; turn = (turn + 1) % 4; act(rooms[turn].isle, true); } // 첫 화면에서는 한 사람씩 번갈아 움직인다
    requestAnimationFrame(loop);
  };
  const leave = () => { ends.abort(); if (roam?.el === el) roam = null; };
  const go = (x) => { target = clamp(x, 1, END - 1); if (calm.matches) { p.x = target; target = null; } };
  const jump = (x) => { // 먼 것을 고르면 사이를 다 걷지 않고, 옅어졌다가 몇 걸음 앞에서 이어 걷는다
    const d = x - p.x;
    if (calm.matches || Math.abs(d) < 8) return go(x);
    el.classList.add("cut"); clearTimeout(cutting);
    cutting = setTimeout(() => { p.x = x - Math.sign(d) * 3; p.side = Math.sign(d); enter(roomAt(p.x)); cam = aim(); go(x); el.classList.remove("cut"); }, 200);
  };

  // 주소가 가리키는 곳을 보인다. 첫 화면에서 고르면 그 자리에서 방이 열리고, 방에서 고르면 걸어간다. now 는 전환 없이 바로 보일 때다
  const show = (id, item, now) => {
    const s = STOPS.find((s) => s.id === (item ?? id) && s.room.id === id), was = inside;
    inside = !!s; dirty = true; el.classList.toggle("inside", inside); body.dataset.view = inside ? "room" : "cast";
    rooms.forEach((r) => { rest(r.isle); }); lit(); stop = undefined;
    if (!s) { target = room = null; held.clear(); el.classList.remove("met", "walked"); delete el.dataset.tone; return settle(null); }
    if (was) return jump(s.x);
    Object.assign(p, { x: s.x, side: 1, still: 9 }); target = null; cam = aim();
    if (now) open = 1;
    enter(s.room);
  };

  const lit = (r) => boxes.forEach((b) => b.classList.toggle("lit", b.dataset.self === r?.id), el.classList.toggle("some", !!r)), over = (e) => rooms.find((r) => r.box.contains(e.target));
  on(el, "pointerover", (e) => { if (inside || e.pointerType !== "mouse") return; const r = over(e); lit(r); if (r) { talk = 0; act(r.isle, true); } });
  on(el, "pointerleave", () => lit());
  on(el, "focusin", (e) => { if (!keyed) return; inside ? e.target.matches("[data-stop]") && jump(STOPS.find((s) => s.id === e.target.dataset.stop).x) : lit(over(e)); });
  const step = (way) => { const n = STOPS.reduce((a, s, i) => (Math.abs(s.x - (target ?? p.x)) < Math.abs(STOPS[a].x - (target ?? p.x)) ? i : a), 0), s = STOPS[clamp(n + way, 0, STOPS.length - 1)]; go(s.x); };
  on(document, "click", (e) => { if (inside && e.target.closest(".switch a[aria-current]")) { e.preventDefault(); jump(STOPS.find((s) => s.seat && s.room === room).x); } });
  on(el, "click", (e) => {
    if (!inside || e.metaKey || e.ctrlKey || e.shiftKey || e.target.closest(".enter")) return;
    if (drag.moved) return e.preventDefault();
    const way = Number(e.target.closest("[data-way]")?.dataset.way);
    if (way) return step(way);
    const id = e.target.closest("[data-stop]")?.dataset.stop, s = STOPS.find((s) => s.id === id);
    if (s && s === stop && s.item && e.target.closest(".item")) return; // 앞에 서 있는 것을 다시 누르면 들어간다
    e.preventDefault();
    if (s) jump(s.x); else if (!e.target.closest(".plate, .pager")) go(cam + (e.clientX - W / 2) / u);
  });
  on(el, "pointerdown", (e) => Object.assign(drag, { x: e.pointerType === "mouse" || e.target.closest(".plate.on, .pager") ? null : e.clientX, moved: false, from: target ?? p.x }));
  on(el, "pointermove", (e) => { if (!inside || drag.x === null) return; const d = drag.x - e.clientX; if (Math.abs(d) > 8) { drag.moved = true; go(drag.from + d / u * 2); } });
  for (const k of ["pointerup", "pointercancel"]) on(el, k, () => { drag.x = null; });
  on(el, "wheel", (e) => { if (!inside || e.ctrlKey) return; e.preventDefault(); go((target ?? p.x) + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode ? 40 : 1) / u * 1.8); }, { passive: false });
  on(document, "keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || zoom.open) return;
    const way = WAYS[e.code];
    if (way && inside) { e.preventDefault(); held.add(e.code); }
    else if (way) { const all = [...el.querySelectorAll(".door")], n = all.indexOf(document.activeElement); e.preventDefault(); all[n < 0 ? 0 : (n + way + 4) % 4].focus(); }
    else if (inside && stop?.item && /^(Enter|Space)$/.test(e.code) && !e.target.closest("a, button")) { e.preventDefault(); location.href = link(stop.room.self, stop.item); }
  });
  on(document, "keyup", (e) => held.delete(e.code));
  on(window, "blur", () => held.clear());
  on(window, "resize", () => { size(); cam = null; });
  document.fonts.ready.then(() => el.isConnected && size());

  size(); roam = { el, show };
  show(now.self?.id, from?.item && from.self === now.self ? from.item.id : history.state?.stop, true);
  cam ??= aim(); draw(); requestAnimationFrame(loop);
}
