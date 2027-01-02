import * as intro from '/assets/intro.js';

// 이름과 작품은 tools/build.py 가 만든 assets/data.js 에서 온다. 네 문의 자리는 렌더링한 그림에 맞춘 값(너비에 대한 %)이다
const { selves, art } = window.DATA, AT = { project: 16.0, self: 38.6, photo: 61.1, gym: 83.9 };
const WORKS = selves.find(s => s.id === 'project').items.map(w => [w.id, w.title, w.line, w.kind]);
const DOORS = selves.map(s => ({ ...s, x: AT[s.id], href: s.href ?? (s.id === 'project' ? '#/project/' + WORKS[0][0] : '#/' + s.id) }));
WORKS.push(['end', '전시장의 끝', '', '']);                     // 마지막 작품 다음의 저녁 창가
// 전시장을 렌더링한 카메라의 값(만들기/gallery.py, actor.py)과 같다. 길이는 미터.
const ROOM = {
  wide: { w: 5.60, h: 3.50, feet: .8632, at: .118, size: 1, box: [.25714, .09763, .92143, .57505] },
  tall: { w: 2.30, h: 4.98, feet: .8386, at: .215, size: .78, box: [.0611, .08285, .9389, .51705] },
};
const FRAME = { w: 1.40, h: 2.10, feet: .923 };
const CYCLE = .742;                       // 걸음 한 바퀴에 몸이 나아가는 거리. 만들기/gait.py 와 같아야 발이 미끄러지지 않는다
const CLIPS = { idle: [48, 14], walkR: [48], walkL: [48], startR: [16, 32], startL: [16, 32], stopR: [18, 34], stopL: [18, 34], stopR2: [18, 34], stopL2: [18, 34] };      // [장 수, 1초에 몇 장]. stop…2 는 반대 발로 멈춘다
const COLS = 8;

const $ = s => document.querySelector(s);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const front = $('.front'), hall = $('.hall'), track = $('.track'), actor = $('.actor'), thumbs = $('.thumbs');

$('.doors').innerHTML = DOORS.map(d => `<li style="left:${d.x}%">${d.href ? `<a class="door" href="${d.href}" data-id="${d.id}">` : '<div class="door">'}<b>${d.name}</b><span>${d.note}</span>${d.href ? '</a>' : '</div>'}</li>`).join('');
const MAIL = 'silverhoo@unist.ac.kr', END = `<li class="bay" data-id="end"><img alt="" draggable="false"><a class="post" href="mailto:${MAIL}" aria-label="메일 쓰기" draggable="false"></a><div class="label last"><span>프로젝트는 여기까지입니다.</span><b><a href="mailto:${MAIL}">${MAIL}</a></b><nav><a href="/portfolio/">포트폴리오</a><a href="/cv/">CV</a><a href="#/all">네 문으로</a></nav></div></li>`;
track.innerHTML = WORKS.map(([id, title, line, kind]) => id === 'end' ? END : `<li class="bay" data-id="${id}"><img alt="" draggable="false"><a class="work" href="/work/${id}/" draggable="false"><span class="art"><img alt="" draggable="false"></span><span class="label"><b>${title}</b><em>${kind}</em><span>${line}</span><i>자세히 보기</i></span></a></li>`).join('');
thumbs.innerHTML = WORKS.map(([id, title]) => `<a href="#/project/${id}" aria-label="${title}" title="${title}"><img src="${art[`thumb-${id}.avif`]}" alt=""></a>`).join('');
const bays = [...track.children], dots = [...thumbs.children];

// ── 걷는 사람의 그림 ──
const sheets = {};
function load(name) {
  sheets[name] ??= new Promise((ok, no) => { const i = new Image(); i.onload = () => i.decode().then(() => ok(i), no); i.onerror = no; i.src = art[`${name}.webp`]; }).catch(e => { delete sheets[name]; throw e; });      // 못 받은 그림은 다음에 다시 받는다
  return sheets[name];
}

// ── 크기 ──
let kind, room, unit, bay, view;
function measure() {
  const H = innerHeight; view = innerWidth;
  const k = view / H < 1.36 ? 'tall' : 'wide';
  room = ROOM[k]; unit = H / room.h; bay = room.w * unit;
  document.documentElement.style.setProperty('--h', H + 'px');
  hall.style.setProperty('--bay', bay + 'px');
  if (k !== kind) {
    kind = k; const [x0, y0, x1, y1] = room.box;
    for (const b of bays) {
      const pics = b.querySelectorAll('img'); pics[0].src = art[`${k}-${b.dataset.id}.avif`]; if (pics[1]) pics[1].src = art[`${b.dataset.id}-${k}.avif`];
      b.style.cssText = `--ax:${x0 * 100}%;--ay:${y0 * 100}%;--aw:${(x1 - x0) * 100}%;--ah:${(y1 - y0) * 100}%`;
    }
  }
  const s = room.size * unit; actor.style.width = FRAME.w * s + 'px'; actor.style.height = FRAME.h * s + 'px';
  for (const c of actor.children) { c.width = 576; c.height = 864; }
  drawn = ''; paint();
}

// ── 움직임 ── 사람이 걷고 카메라가 따라간다. 걸음은 서서히 빨라졌다가 멈추기 전에 느려진다
let now = 0, cam = 0, vel = 0, me = 0, body = 0, clip = 'idle', at = 0, clock = 0, pace = 1, done = 0, brake = 0, last = 0, raf = 0, drawn = '', jump = 0;
const stepOf = () => CYCLE * room.size / room.w;              // 한 바퀴를 칸 너비로 잰 값
const START = .24, STOP = .26;                                // 출발과 멈춤이 나아가는 거리(바퀴)
const SLOW = 43, QUICK = 94, FOLLOW = 7;                       // 걷는 그림은 48장이 한 바퀴다. 1초에 두 바퀴를 넘기지 않는다
const face = () => clip.includes('L') ? -1 : 1;
const left = () => now - me;
const togo = () => left() * face() / stepOf();                // 남은 거리를 바퀴로 잰 값. 지나쳤으면 음수다
const hold = v => Math.max(0, Math.min(WORKS.length - 1, v));   // 카메라는 벽의 끝을 넘어가지 않는다

function play(name) { clip = name; at = 0; }
function walkOn() {                                           // 반 바퀴마다, 더 걸을지 멈출지 정한다. 발이 미끄러지지 않게 반 바퀴의 배수로 나눠 걷는다
  const go = togo() - STOP, d = face() < 0 ? 'L' : 'R';
  if (go < .25) { brake = Math.abs(go) < .25 ? left() : face() * STOP * stepOf(); play('stop' + d + (clip.startsWith('walk') && at === CLIPS[clip][0] / 2 ? '2' : '')); return; }      // 지나쳤으면 멈춰 선 뒤에 돌아간다
  pace = Math.min(1.25, Math.max(.8, go / Math.max(.5, Math.round(go * 2) / 2)));
  if (clip.startsWith('walk')) at %= CLIPS[clip][0]; else { play('walk' + d); done = 0; }
}
function stride() {                                           // 이 장면 한 장 동안 나아가는 거리
  const [n] = CLIPS[clip], s = stepOf();
  if (clip.startsWith('walk')) return face() * pace * s / n;
  if (clip.startsWith('start')) return face() * START * s * 2 * (at + 1) / (n * (n + 1));
  if (clip.startsWith('stop')) return brake * 2 * (n - at) / (n * (n + 1));
  return 0;
}
function speed() {
  if (!clip.startsWith('walk')) return CLIPS[clip][1];
  const near = Math.min(1, done + .1, Math.max(0, togo() - STOP));      // 첫 바퀴에서 빨라지고 마지막 바퀴에서 느려진다
  return SLOW + (QUICK - SLOW) * near * (2 - near);
}
function advance() {
  const [n] = CLIPS[clip]; me += stride(); at++;
  if (clip.startsWith('walk')) { done += 1 / n; if (at % (n / 2) === 0) walkOn(); return; }
  if (at < n) return;
  if (clip === 'idle') at = 0;
  else if (clip.startsWith('start')) walkOn();
  else { if (Math.abs(left()) < .02) me = now; play('idle'); }
}
function tick(t) {
  const dt = Math.min(.05, (t - last) / 1000 || 0); last = t;
  if (clip === 'idle' && Math.abs(left()) > .02) play(left() > 0 ? 'startR' : 'startL');
  clock += dt * speed(); while (clock >= 1) { clock--; advance(); }
  const was = hold(body); body = me + stride() * clock; const eye = hold(body);                                                       // 두 장 사이의 자리까지 이어서 잰다
  if (dt) { vel += ((eye - cam) * FOLLOW * FOLLOW + 2 * FOLLOW * ((eye - was) / dt - vel)) * dt; cam += vel * dt; }
  place(); raf = requestAnimationFrame(tick);
}
const middle = () => view / 2 - bay / 2;
function place() {
  track.style.transform = `translate3d(${middle() - cam * bay}px,0,0)`;
  const s = room.size * unit, x = middle() + (body - cam + room.at) * bay - FRAME.w * s / 2, y = room.feet * room.h * unit - FRAME.feet * FRAME.h * s;
  actor.style.transform = `translate3d(${x}px,${y}px,0)`; paint();
}
const ready = {};
function paint() {
  const key = clip + at; if (key === drawn) return;
  const img = ready[clip]; if (!img) return;
  drawn = key; const w = img.width / COLS, h = img.height / Math.ceil(CLIPS[clip][0] / COLS);
  for (const c of actor.children) { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.drawImage(img, at % COLS * w, Math.floor(at / COLS) * h, w, h, 0, 0, c.width, c.height); }
}

function go(i) {
  now = Math.max(0, Math.min(WORKS.length - 1, i));
  bays.forEach((b, k) => { b.toggleAttribute('data-on', k === now); b.querySelectorAll('a').forEach(a => { a.tabIndex = k === now ? 0 : -1; a.style.viewTransitionName = ''; }); const pic = b.querySelector('.art'); if (pic) pic.style.viewTransitionName = k === now ? 'piece' : ''; });
  dots.forEach((d, k) => k === now ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current'));
  if (calm.matches) { cam = me = body = now; vel = 0; clip = 'idle'; at = 0; place(); }
}
const visit = i => { const k = Math.max(0, Math.min(WORKS.length - 1, i)); if (k !== now) location.hash = '#/project/' + WORKS[k][0]; };

// ── 화면 바꾸기 ──
async function openHall(i) {
  const mine = ++jump;
  if (hall.hidden) {
    hall.hidden = false; track.classList.remove('skip'); measure(); now = i; cam = i; vel = 0; me = body = calm.matches ? i : i - 1.5 * stepOf(); clip = 'idle'; at = 0;
    const names = calm.matches ? ['idle'] : Object.keys(CLIPS);
    names.forEach(n => load(n).then(pic => { ready[n] = pic; drawn = ''; paint(); }, () => console.warn('걷는 그림을 받지 못했습니다', n)));      // 기다리지 않는다. 늦게 와도 벽과 이름은 먼저 쓸 수 있다
    last = performance.now(); cancelAnimationFrame(raf); if (!calm.matches) raf = requestAnimationFrame(tick);
  }
  else if (!calm.matches && Math.abs(i - me) > 1.6) {                                       // 멀리 건너뛸 때는 벽을 잠깐 가리고 옆 칸에서 걸어온다
    track.classList.add('skip'); await wait(200); if (mine !== jump || hall.hidden) return;
    me = body = cam = i - Math.sign(i - me) * 4 * stepOf(); vel = 0; track.classList.remove('skip');
  }
  go(i); document.title = WORKS[i][1] + ' | 김은후'; place();
}
function openFront() {
  cancelAnimationFrame(raf); hall.hidden = true; front.hidden = false; front.classList.remove('leaving'); document.body.dataset.at = 'front'; document.title = '김은후';
  if (!calm.matches) Object.keys(CLIPS).forEach(n => load(n).catch(() => {}));              // 전시장에 들어가자마자 걸을 수 있게 미리 받는다
  const v = $('.front video'); calm.matches ? v.pause() : v.play().catch(() => {});       // 자동 재생이 막히면 첫 장면이 그대로 보인다
}
const wait = ms => new Promise(r => setTimeout(r, calm.matches ? 0 : ms));
let busy = null;                                                                        // 화면이 바뀌는 동안 들어온 이동은 끝난 뒤에 한 번만 따른다
function route() { busy = (busy ?? Promise.resolve()).then(show).catch(e => console.error('화면을 열지 못했습니다', e)); return busy; }
async function show() {
  const id = location.hash.match(/^#\/project\/?(\w*)/)?.[1], was = document.body.dataset.at, door = location.hash.match(/^#\/(self|gym)\b/)?.[1];
  document.querySelectorAll('.switch a').forEach(a => a.toggleAttribute('data-here', a.hash === '#/' + (door ?? (id === undefined ? '-' : 'project'))));
  if (door) return enter(door, was);
  rooms.forEach(r => { r.hidden = true; live(r); });
  if (id === undefined && /^#\/\w/.test(location.hash)) {                                 // #/all, 그리고 앞 사이트의 #/self 같은 주소
    if (was === 'front') return;
    if (was === 'intro') { document.body.dataset.at = 'front'; $('.front video').play().catch(() => {}); await intro.unfold(front); }
    intro.close(); return openFront();
  }
  if (id === undefined) {
    if (was === 'intro') return;
    document.body.dataset.at = 'intro'; document.title = '김은후'; cancelAnimationFrame(raf); hall.hidden = true;
    if (was === 'front') await intro.fold(front); else front.hidden = true;

    intro.open(); return;                                                               // 그림을 받는 동안에도 다음 이동을 받는다
  }
  intro.close();
  const i = Math.max(0, WORKS.findIndex(w => w[0] === id));
  if (!front.hidden && document.body.dataset.at === 'front') { await lean('project'); }
  document.body.dataset.at = 'hall'; openHall(i).catch(e => console.error('전시장 그림을 불러오지 못했습니다', e)); front.hidden = true;
}
// 자기 이해와 헬스의 방
const rooms = [...document.querySelectorAll('.room')];
// 한 방에서 하는 일이 여럿이면 STAY 만큼 하고 다음 것으로 바꾼다. 헬스는 아무거나, 자기 이해는 내려와 걸어서 자리를 옮기는 순서가 있다
const STAY = 11000, FADE = 900, later = new Map();
const acts = r => [...r.querySelectorAll('.live[data-act]')].filter(v => getComputedStyle(v).display !== 'none');
function live(r) {
  clearTimeout(later.get(r)); const all = acts(r);
  r.querySelectorAll('.live').forEach(v => { if (r.hidden || !all.includes(v)) { v.pause(); delete v.dataset.on; } });
  if (r.hidden || !all.length) return;
  const loops = all.filter(v => v.loop), on = all.find(v => 'on' in v.dataset);
  act(r, on ?? (calm.matches ? loops[0] : loops[Math.floor(Math.random() * loops.length)]));
}
function act(r, v) {
  const all = acts(r), still = () => { v.poster ||= v.dataset.still; };
  const next = r.dataset.room === 'gym' ? pick(all.filter(x => x !== v)) : all[(all.indexOf(v) + 1) % all.length];
  const show = () => { if (r.hidden || !acts(r).includes(v)) return; for (const x of all) if (x !== v && 'on' in x.dataset) { delete x.dataset.on; setTimeout(() => { if (!('on' in x.dataset)) x.pause(); }, FADE); } v.dataset.on = ''; };
  const after = (f, ms) => { clearTimeout(later.get(r)); later.set(r, setTimeout(() => { if (!r.hidden) f(); }, ms)); }, turn = ms => after(() => act(r, next), ms);
  still(); if (calm.matches) { v.pause(); return show(); }
  if (!v.loop) v.currentTime = 0;
  const frozen = () => { show(); turn(STAY); }; after(frozen, 2500);                      // 영상을 못 받거나 늦으면 멈춘 모습부터 보인다
  v.play().then(() => { show(); next.preload = 'auto'; next.poster ||= next.dataset.still; if (v.loop) turn(STAY); else { v.onended = () => turn(0); turn(6000); } },
    () => { if (!r.hidden) frozen(); });
}
const pick = a => a[Math.floor(Math.random() * a.length)];
async function enter(door, was) {
  if (was === 'front') await lean(door);
  intro.close(); cancelAnimationFrame(raf); hall.hidden = front.hidden = true; document.body.dataset.at = door;
  rooms.forEach(r => { r.hidden = r.dataset.room !== door; live(r); }); document.title = selves.find(s => s.id === door).name + ' | 김은후';
}
for (const m of [calm, matchMedia('(max-aspect-ratio: 1/1)')]) m.addEventListener('change', () => rooms.forEach(live));
for (const r of rooms) {                                                                // 책에 손을 대면 아래의 글이 그 책의 것으로 바뀐다
  const head = r.querySelector('.told h2'), line = r.querySelector('.told p'), rest = [head.textContent, line.textContent];
  const tell = ([a, b]) => { head.textContent = a; line.textContent = b; };
  r.querySelectorAll('.books a').forEach(a => {
    for (const on of ['pointerenter', 'focus']) a.addEventListener(on, () => tell([a.dataset.title, a.dataset.line]));
    for (const off of ['pointerleave', 'blur']) a.addEventListener(off, () => tell(rest));
  });
}
async function lean(id) {                                                               // 고른 문으로 다가간다
  const d = DOORS.find(q => q.id === id); $('.set').style.transformOrigin = `${(3.1 * d.x - 50) / 2.1}% 52%`; front.classList.add('leaving'); await wait(850);
}
front.addEventListener('click', async e => {
  const a = e.target.closest('a.door'); if (!a || a.dataset.id !== 'photo' || e.metaKey || e.ctrlKey) return;
  e.preventDefault(); await lean('photo'); location.href = a.href;
});
addEventListener('pageshow', e => { if (e.persisted) route(); });
addEventListener('hashchange', route);
addEventListener('resize', () => { if (!hall.hidden) { measure(); place(); } else document.documentElement.style.setProperty('--h', innerHeight + 'px'); });
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;                                        // 브라우저의 단축키
  const where = document.body.dataset.at, free = !e.target.closest('a, button');
  if (where === 'intro' && ((e.key === 'Enter' || e.key === ' ') && free || ['ArrowDown', 'PageDown'].includes(e.key))) { e.preventDefault(); location.hash = '#/all'; }
  if (where === 'front' && ['ArrowUp', 'PageUp', 'Escape'].includes(e.key)) { e.preventDefault(); location.hash = '#/'; }
  if (['self', 'gym'].includes(where) && ['ArrowUp', 'Escape'].includes(e.key)) { e.preventDefault(); location.hash = '#/all'; }
  if (where !== 'hall') return;
  if (e.key === 'ArrowRight') visit(now + 1); else if (e.key === 'ArrowLeft') visit(now - 1); else if (e.key === 'Escape') location.hash = '#/all';
});
let rest = 0;
hall.addEventListener('wheel', e => {
  if (e.ctrlKey) return;                                                                // 화면 확대
  e.preventDefault(); const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY, t = performance.now();
  if (t < rest || Math.abs(d) < 12) return; rest = t + 750; visit(now + Math.sign(d));
}, { passive: false });
// 첫 페이지와 네 문 사이는 위아래로 굴리거나 밀어서 오간다
const turn = d => { const w = document.body.dataset.at; if (w === 'intro' && d > 0) location.hash = '#/all'; if (w === 'front' && d < 0) location.hash = '#/'; };
addEventListener('wheel', e => { const t = performance.now(); if (e.ctrlKey || !hall.hidden || rooms.some(r => !r.hidden) || t < rest || Math.abs(e.deltaY) < 12 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; rest = t + 1900; turn(e.deltaY); }, { passive: true });
let touch = null;
addEventListener('touchstart', e => { touch = e.touches.length > 1 ? null : [e.touches[0].clientX, e.touches[0].clientY]; }, { passive: true });
addEventListener('touchend', e => { if (!touch || !hall.hidden) return; const x = e.changedTouches[0].clientX - touch[0], y = e.changedTouches[0].clientY - touch[1]; touch = null; if (Math.abs(y) > 50 && Math.abs(y) > Math.abs(x) * 1.3) turn(-y); }, { passive: true });
let down = null;
hall.addEventListener('pointerdown', e => { down = { x: e.clientX, moved: false }; });
hall.addEventListener('pointerup', e => { if (down && Math.abs(e.clientX - down.x) > 40) { down.moved = true; visit(now + (e.clientX < down.x ? 1 : -1)); } });
hall.addEventListener('pointercancel', () => { down = null; });
track.addEventListener('click', e => {
  const k = bays.indexOf(e.target.closest('.bay')), dragged = e.detail && down?.moved;      // detail 이 0 이면 키보드로 누른 것
  if (dragged || (k >= 0 && k !== now)) { e.preventDefault(); if (!dragged) visit(k); }
});

document.documentElement.style.setProperty('--h', innerHeight + 'px');
route();
