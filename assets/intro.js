// 첫 페이지. 둥근 창 앞의 캐릭터가 포인터를 따라 고개를 돌리고, 창이 커지면서 다음 화면이 열린다.
const $ = s => document.querySelector(s);
const intro = $('.intro'), canvas = $('.me canvas'), g = canvas.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
// 렌더링한 그림의 크기. 머리 그림 33장은 왼쪽 끝부터 오른쪽 끝까지 돌아본다.
const BODY = [630, 1050], HEAD = { size: 560, x: 35, y: 14, n: 33, cols: 6 }, EYES = { w: 448, h: 180, x: 56, y: 280, cols: 3 };
const SMOOTH = 5.5, BLINK = .11, SEAM = 24, FLOW = .055;                        // 고개가 따라가는 빠르기, 눈을 감고 있는 시간(초), 이름이 1초에 흐르는 거리(화면 너비)

const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => i.decode().then(() => ok(i), no); i.onerror = () => no(new Error(src)); i.src = src; });
// 이름 한 벌을 되풀이해 놓고, 한 벌만큼 흐르면 처음으로 돌려 끊기지 않게 한다
const ONE = '김은후 — EUNHOO KIM — ', line = $('.line'); let span = 1, drift = 0;
function lay() { line.textContent = ONE; span = line.offsetWidth || 1; line.textContent = ONE.repeat(Math.ceil(innerWidth / span) + 2); drift %= span; }
addEventListener('resize', () => { if (!intro.hidden) lay(); });

// 왼쪽 벽의 작은 그림은 프로젝트를 차례로 보인다
const hung = $('.latest'), works = window.DATA.selves.find(s => s.id === 'project').items; let nth = 0;
function change() {
  if (intro.hidden || hung.matches(':hover, :focus-visible') || calm.matches || document.hidden) return;
  const w = works[nth = (nth + 1) % works.length], img = new Image(); img.alt = ''; img.src = window.DATA.art[`${w.id}-wide.avif`];
  img.decode().then(() => { const box = hung.querySelector('span'); box.append(img); img.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: 'ease' }).finished.then(() => { while (box.children.length > 1) box.firstChild.remove(); }); hung.querySelector('b').textContent = w.title; hung.href = '/#/project/' + w.id; }, () => {});
}
setInterval(change, 4500);

let pics, want = .5, at = .5, last = 0, raf = 0, nextBlink = 2.4, clock = 0, moved = -9, drawn = '';

function paint() {
  const i = Math.round(at * (HEAD.n - 1)), shut = clock > nextBlink && clock < nextBlink + BLINK, key = i + '|' + shut;
  if (key === drawn || !pics) return; drawn = key;
  const [body, head, eyes] = pics, s = HEAD.size;
  const sx = i % HEAD.cols * s, sy = Math.floor(i / HEAD.cols) * s, cut = s - SEAM, strip = (y, h) => g.drawImage(head, sx, sy + y, s, h, HEAD.x, HEAD.y + y, s, h);
  g.clearRect(0, 0, ...BODY); g.drawImage(body, 0, 0); g.clearRect(HEAD.x, HEAD.y, s, cut); strip(0, cut);
  for (let y = 0; y < SEAM; y += 4) { g.globalAlpha = 1 - (y + 2) / SEAM; strip(cut + y, 4); }          // 머리 그림의 아래쪽은 몸 그림에 서서히 섞는다
  g.globalAlpha = 1;
  if (shut) g.drawImage(eyes, i % EYES.cols * EYES.w, Math.floor(i / EYES.cols) * EYES.h, EYES.w, EYES.h, HEAD.x + EYES.x, HEAD.y + EYES.y, EYES.w, EYES.h);
}
function tick(t) {
  const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; clock += dt;
  if (clock > nextBlink + BLINK) nextBlink = clock + 2.2 + Math.random() * 3;
  const aim = clock - moved < 4 ? want : .5 + .16 * Math.sin(clock * .55);       // 포인터가 쉬면 천천히 둘러본다
  drift = (drift + FLOW * innerWidth * dt) % span; line.style.transform = `translate3d(${-drift}px,0,0)`;
  at += (aim - at) * (1 - Math.exp(-SMOOTH * dt)); paint(); raf = requestAnimationFrame(tick);
}
addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; want = Math.max(0, Math.min(1, e.clientX / innerWidth)); moved = clock; });

const EASE = 'cubic-bezier(.22, 1, .36, 1)', AWAY = 'cubic-bezier(.5, 0, .75, 0)', OPEN = 'cubic-bezier(.7, 0, .2, 1)';
const play = (el, frames, o) => el.animate(frames, { fill: 'both', ...o, duration: calm.matches ? 0 : o.duration, delay: calm.matches ? 0 : o.delay || 0 }).finished;
const letters = [$('.line')], words = [...document.querySelectorAll('.who, .where, .latest, .enter')], me = $('.me');

function rise(from) {
  letters.forEach((l, k) => play(l, [{ translate: '0 110%' }, { translate: '0 0' }], { duration: 1000, delay: from + 90 * k, easing: EASE }));
  play(me, [{ scale: '0' }, { scale: '1' }], { duration: 900, delay: from + 120, easing: 'cubic-bezier(.3, 1.35, .5, 1)' });
  words.forEach((w, k) => play(w, [{ opacity: 0 }, { opacity: 1 }], { duration: 600, delay: from + 450 + 80 * k, easing: 'ease' }));
}
function sink() {
  letters.forEach((l, k) => play(l, [{ translate: '0 0' }, { translate: '0 110%' }], { duration: 420, delay: 40 * k, easing: AWAY }));
  words.forEach(w => play(w, [{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'ease' }));
  return play(me, [{ scale: '1' }, { scale: '0' }], { duration: 380, easing: AWAY });
}
/** 가로 화면에서는 네 사람이 모두 창 안에 들어오는 크기에서 펼친다 */
const tiny = () => innerWidth > innerHeight ? '.46' : '.72';
/** 둥근 창의 자리와 크기 그대로 next 를 오려 두었다가 화면 끝까지 넓힌다 */
function hole() {
  const r = intro.querySelector('.disc').getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  return [`circle(${r.width / 2 - 2}px at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`];
}

const LATE = 2500, FONT = '400 100px "LINE Seed KR"';                            // 이만큼 기다려도 안 오면 이름부터 보인다(ms)
const pause = ms => new Promise(r => setTimeout(r, ms));
[canvas.width, canvas.height] = BODY; let turn = 0;
const films = () => Promise.all(['me-body.webp', 'me-head.webp', 'me-eyes.webp'].map(f => load(window.DATA.art[f]))).then(p => { pics = p; drawn = ''; paint(); }, e => console.warn('캐릭터 그림을 받지 못했습니다', e));
export async function open() {
  const mine = ++turn; intro.hidden = false; cancelAnimationFrame(raf);
  const face = pics ? null : films();
  if (!intro.classList.contains('ready')) {
    const type = document.fonts.load(FONT, ONE).then(() => { if (!intro.hidden) lay(); }, () => {});
    await Promise.race([Promise.all([face, type]), pause(LATE)]); if (mine !== turn) return;
    intro.classList.add('ready'); rise(0);
  }
  lay(); drawn = ''; paint(); last = performance.now(); if (!calm.matches) raf = requestAnimationFrame(tick);
}
export function close() { turn++; cancelAnimationFrame(raf); intro.hidden = true; }
/** 첫 페이지에서 다음 화면으로 */
export async function unfold(next) {
  turn++; center(next); await sink(); const [small, big] = hole(); next.hidden = false;
  play(next, [{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'linear' });
  play(next.querySelector('.set'), [{ scale: tiny() }, { scale: '1' }], { duration: 1150, easing: OPEN });
  await play(next, [{ clipPath: small }, { clipPath: big }], { duration: 1150, easing: OPEN });
  clear(next); close();
}
/** 다음 화면을 둥근 창으로 접고 첫 페이지로 */
export async function fold(next) {
  center(next); intro.hidden = false; me.getAnimations().forEach(a => a.cancel()); play(me, [{ scale: '0' }, { scale: '0' }], { duration: 1 }); letters.forEach(l => play(l, [{ translate: '0 110%' }, { translate: '0 110%' }], { duration: 1 })); words.forEach(w => play(w, [{ opacity: 0 }, { opacity: 0 }], { duration: 1 }));
  const [small, big] = hole(); play(next.querySelector('.set'), [{ scale: '1' }, { scale: tiny() }], { duration: 800, easing: OPEN });
  await play(next, [{ clipPath: big }, { clipPath: small }], { duration: 800, easing: OPEN });
  play(next, [{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: 'linear' }).then(() => { next.hidden = true; clear(next); }); rise(60);
}
const center = el => { el.querySelector('.set').style.transformOrigin = innerWidth > innerHeight ? '50% 32%' : ''; };     // 네 문이 둥근 창의 가운데로 모인다
const clear = el => [el, el.querySelector('.set')].forEach(e => e.getAnimations().forEach(a => a.cancel()));
