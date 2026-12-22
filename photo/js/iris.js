/* 조리개와 노이즈. 네 페이지가 같이 씁니다.
   사진(.print)은 마우스 없이도 흑백으로 다 보입니다. 마우스가 오면 그 사진을 찍은 조리개 값(data-f)에 맞춰 일곱 날 조리개가 열리고, 열린 안쪽에만 원래 색이 보입니다.
   노이즈는 늘 깔려 있지 않고, 성긴 점 한 무리가 가끔 아무 데나 약하게 떴다 사라집니다. */
(function () {
  'use strict';

  const BLADES = 7;
  const TURN = (Math.PI * 2) / BLADES;
  const WIDE = 190;             // f/1.4에서 여는 반지름(px)
  const NARROW = 64;            // f/22에서 여는 반지름
  const STOPS = 8;              // f/1.4에서 f/22까지의 단 수
  const NO_F = 4;               // 조리개 값이 남아 있지 않은 사진은 가장 많은 f/4로 엽니다
  const FULL_EDGE = 520;        // 짧은 변이 이보다 작은 사진에서는 그 비율만큼 작게 엽니다
  const BULGE = 0.045;          // 날의 휜 정도: 넓게 열수록 둥글게 보입니다
  const TWIST = 0.6;            // 닫히면서 날이 도는 각(라디안)
  const SPRING = Object.freeze({ k: 260, c: 24 });
  const FOLLOW_S = 0.045;       // 조리개가 마우스를 따라잡는 시간(초)
  const FLOOD_MS = 620;         // 사진 한 장을 활짝 열거나 닫는 시간
  const REVEAL_MS = 900;        // 들어가는 화면이 열리는 시간
  const POP_GAP = [1200, 3200]; // 노이즈가 뜨는 간격(ms). POP_MS보다 길어 한 번에 한 무리만 뜹니다
  const POP_MS = [240, 420];    // 떠 있는 시간
  const POP_SIZE = [140, 320];  // 한 무리의 폭과 높이(px)
  const POP_PEAK = [45, 75];    // 처음 뜰 때의 진하기(%)

  const root = document.documentElement;
  const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const calm = () => (root.dataset.motion ? root.dataset.motion === 'off' : reduceQuery.matches); // Motion 단추가 있는 첫 화면은 단추를, 나머지는 기기 설정을 따릅니다
  const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));
  const between = ([lo, hi]) => Math.round(lo + Math.random() * (hi - lo));
  const easeInOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - ((2 - 2 * t) ** 3) / 2);
  const add = (tag, className, parent) => {
    const node = tag === 'path' || tag === 'svg' ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
    node.setAttribute('class', className);
    if (parent) parent.append(node);
    return node;
  };

  const grain = add('div', 'grain', document.body);
  const svg = add('svg', 'iris', document.body);
  const shade = add('path', 'iris-shade', svg);
  const blades = add('path', 'iris-blades', svg);
  const edge = add('path', 'iris-edge', svg);
  const label = add('div', 'cursor label bracket', document.body);
  const act = add('span', 'cursor-act', label);
  const fnum = add('span', 'cursor-f', label);
  [grain, svg, label].forEach((node) => node.setAttribute('aria-hidden', 'true'));
  const color = new Image(); // 열린 안쪽에 보이는 원래 사진. 지금 마우스가 있는 사진 안에만 한 장 둡니다
  color.className = 'print-color';
  color.alt = '';
  color.decoding = 'sync';

  let pointer = null;   // 마지막 마우스 자리. 마우스가 창 밖이면 null
  let under = null;     // 지금 마우스 밑의 사진
  let print = null;     // 지금 열려 있는 사진. 마우스가 떠난 뒤에도 다 닫힐 때까지 남습니다
  let x = 0;            // 조리개 가운데(px, 화면 기준)
  let y = 0;
  let r = 0;            // 연 반지름
  let speed = 0;
  let tag = [0, 0];     // 이름표의 폭과 높이
  let flooding = null;  // 활짝 열거나 닫는 중이면 { from, to, start, done }
  let revealing = false; // 들어가는 화면이 열리는 중
  let raf = 0;
  let last = 0;

  /* ---------- 모양 ---------- */

  // 조리개 값에서 반지름으로: 한 단마다 같은 만큼 줄어듭니다.
  function radiusOf(node) {
    const stops = clamp(2 * Math.log2((Number(node.dataset.f) || NO_F) / 1.4), 0, STOPS);
    const share = clamp(Math.min(node.clientWidth, node.clientHeight) / FULL_EDGE, 0.5, 1);
    return (WIDE - ((WIDE - NARROW) * stops) / STOPS) * share;
  }

  function corners(cx, cy, radius) {
    const twist = (1 - clamp(radius / WIDE, 0, 1)) * TWIST;
    return Array.from({ length: BLADES }, (_, i) => {
      const a = i * TURN - Math.PI / 2 + twist;
      return [cx + radius * Math.cos(a), cy + radius * Math.sin(a)];
    });
  }

  const at = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;

  function hole(cx, cy, radius) {
    const c = corners(cx, cy, radius);
    const bend = (p, q) => [cx + ((p[0] + q[0]) / 2 - cx) * (1 + BULGE), cy + ((p[1] + q[1]) / 2 - cy) * (1 + BULGE)];
    return `M${at(c[0])}${c.map((p, i) => { const q = c[(i + 1) % BLADES]; return `Q${at(bend(p, q))} ${at(q)}`; }).join('')}Z`;
  }

  const rimOf = (radius) => radius * 1.22 + 26; // 날을 물고 있는 바깥 고리

  // 날마다 한 변을 모서리 너머 바깥 고리까지 이으면 겹친 날의 결이 됩니다.
  function bladeLines(cx, cy, radius) {
    const c = corners(cx, cy, radius);
    const rim = rimOf(radius);
    return c.map((q, i) => {
      const p = c[(i + BLADES - 1) % BLADES];
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const [ux, uy] = [(q[0] - p[0]) / d, (q[1] - p[1]) / d];
      const along = (q[0] - cx) * ux + (q[1] - cy) * uy;
      const reach = Math.sqrt(along * along + rim * rim - radius * radius) - along;
      return `M${at(q)}L${at([q[0] + ux * reach, q[1] + uy * reach])}`;
    }).join('');
  }

  function drawLines(radius) {
    const shown = radius > 1;
    const rim = rimOf(radius);
    const ring = `M${at([x - rim, y])}a${rim.toFixed(1)} ${rim.toFixed(1)} 0 1 0 ${(rim * 2).toFixed(1)} 0a${rim.toFixed(1)} ${rim.toFixed(1)} 0 1 0 ${(-rim * 2).toFixed(1)} 0Z`;
    edge.setAttribute('d', shown ? hole(x, y, radius) : '');
    shade.setAttribute('d', shown ? ring + hole(x, y, radius) : '');
    blades.setAttribute('d', shown ? bladeLines(x, y, radius) : '');
  }

  /* ---------- 사진 고르기 ---------- */

  function attach(next) {
    if (next !== print && next) next.append(color);
    print = next;
    if (!print) { color.remove(); return; }
    const source = print.querySelector('img:not(.print-color)');
    const src = source.currentSrc || source.src;
    if (color.src !== src) color.src = src; // 목록 미리보기는 같은 칸에서 사진만 바뀝니다
  }

  // 활짝 열린(색을 켠) 사진 위에서는 더 열 것이 없습니다.
  const opened = (node) => root.dataset.color === 'on' && !node.matches('.slide:not(.is-center)');

  // 마우스가 움직이거나, 사진 줄이나 화면이 움직여 마우스 밑의 사진이 바뀔 때 부릅니다.
  function aim() {
    if (flooding || revealing || !pointer || !finePointer.matches) return;
    const hit = document.elementFromPoint(pointer.x, pointer.y);
    under = hit && hit.closest('.print');
    write(hit);
    if (under && !opened(under)) attach(under);
    wake();
  }

  // 이름표에는 누르거나 끌면 되는 일과 조리개 값을 적습니다. 링크가 아닌 사진(목록 미리보기)은 조리개 값만, 선 그림 위에는 아무것도 적지 않습니다.
  function write(hit) {
    const word = under && under.matches('.slide.is-center') ? (root.dataset.color === 'on' ? 'Close' : 'Open')
      : hit && hit.closest('.view-slider') && !hit.closest('a, button, .end-lens') ? 'Drag'
      : under && under.closest('a, button') ? 'View' : '';
    const value = under && under.dataset.f ? `f/${under.dataset.f}` : '';
    label.classList.toggle('is-on', Boolean(word || value));
    if (!word && !value) return; // 흐려지는 동안 글자가 먼저 비지 않게
    act.textContent = word;
    fnum.textContent = value;
    tag = [label.offsetWidth, label.offsetHeight];
  }

  /* ---------- 움직이기 ---------- */

  const wanted = () => (print && print === under && !opened(print) ? radiusOf(print) : 0);

  function wake() {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function step(dt) {
    const goal = wanted();
    if (calm()) { r = goal; speed = 0; return false; }
    speed += (SPRING.k * (goal - r) - SPRING.c * speed) * dt;
    r = Math.max(0, r + speed * dt);
    if (Math.abs(goal - r) > 0.3 || Math.abs(speed) > 4) return true;
    r = goal;
    speed = 0;
    return false;
  }

  function flood(now) {
    const t = clamp((now - flooding.start) / FLOOD_MS, 0, 1);
    r = flooding.from + (flooding.to - flooding.from) * easeInOut(t);
    if (t < 1) return true;
    const { done } = flooding;
    flooding = null;
    speed = 0;
    done();
    return true;
  }

  function frame(now) {
    if (revealing) { raf = 0; return; }
    const dt = Math.min(0.032, Math.max(0.001, (now - last) / 1000));
    last = now;
    let moving = false;
    if (pointer && !flooding) {
      const share = calm() || r < 1 ? 1 : 1 - Math.exp(-dt / FOLLOW_S);
      x += (pointer.x - x) * share;
      y += (pointer.y - y) * share;
      moving = Math.hypot(pointer.x - x, pointer.y - y) > 0.3;
    }
    moving = (flooding ? flood(now) : step(dt)) || moving;
    let [right, bottom] = [root.clientWidth, root.clientHeight]; // 이름표가 넘지 않을 끝
    if (print) {
      const box = print.getBoundingClientRect();
      if (print === under) [right, bottom] = [Math.min(right, box.right), Math.min(bottom, box.bottom)];
      color.style.clipPath = `path("${r > 0.5 ? hole(x - box.left, y - box.top, r) : 'M0 0'}")`;
      svg.style.clipPath = `inset(${box.top}px ${root.clientWidth - box.right}px ${root.clientHeight - box.bottom}px ${box.left}px)`; // 고리가 사진 밖의 글자를 가리지 않게
      if (r <= 0.5 && !moving) attach(null);
    }
    drawLines(r);
    // 이름표는 열린 안쪽을 가리지 않게 고리의 오른쪽 아래에 붙고, 사진 밖의 글자를 가리지 않게 사진 안에 남습니다.
    const off = r > 1 ? rimOf(r) * Math.SQRT1_2 + 6 : 16;
    if (pointer && !flooding) {
      const [left, top] = r > 1 ? [x, y] : [pointer.x, pointer.y];
      label.style.transform = `translate3d(${Math.min(left + off, right - tag[0] - 8)}px, ${Math.min(top + off, bottom - tag[1] - 8)}px, 0)`;
    }
    raf = moving ? requestAnimationFrame(frame) : 0;
  }

  // 성긴 점 한 무리가 톡 떴다가, 필름 세 장이 지나듯 점 자리를 바꾸며 흐려집니다. 움직임을 끄거나 색을 켜면 뜨지 않습니다.
  function pop() {
    setTimeout(pop, between(POP_GAP));
    if (calm() || root.dataset.color === 'on') return;
    const [w, h] = [between(POP_SIZE), between(POP_SIZE)];
    const peak = between(POP_PEAK) / 100;
    grain.style.cssText = `width:${w}px;height:${h}px;left:${between([0, root.clientWidth]) - (w >> 1)}px;top:${between([0, root.clientHeight]) - (h >> 1)}px`;
    grain.animate([1, 0.65, 0.35, 0].map((share) => ({ opacity: peak * share, backgroundPosition: `${between([0, w])}px ${between([0, h])}px`, easing: 'step-end' })), between(POP_MS));
  }

  /* ---------- 다른 스크립트가 부르는 것 ---------- */

  // 사진 칸으로 만들고, 촬영 정보(43MM · F/4 · 1/640S)에서 조리개 값을 적어 둡니다.
  function mark(node, exposure) {
    const found = /F\/([\d.]+)/.exec(exposure || '');
    node.classList.add('print');
    if (found) node.dataset.f = found[1];
    else delete node.dataset.f;
    return node;
  }

  // 사진 한 장을 활짝 엽니다(open) 또는 닫습니다. 마우스가 그 위에 있으면 그 자리에서, 아니면 사진 가운데에서 움직입니다.
  function toggle(node, open) {
    const set = () => { root.dataset.color = open ? 'on' : 'off'; };
    const halfway = Boolean(flooding); // 여는 중에 다시 누르면 그 크기에서 되돌아갑니다
    flooding = null;
    if (!node || calm()) { set(); root.classList.remove('is-flooding'); aim(); return; }
    const box = node.getBoundingClientRect();
    const over = pointer && pointer.x > box.left && pointer.x < box.right && pointer.y > box.top && pointer.y < box.bottom;
    if (!over || r < 1) { x = over ? pointer.x : box.left + box.width / 2; y = over ? pointer.y : box.top + box.height / 2; }
    const full = Math.hypot(Math.max(x - box.left, box.right - x), Math.max(y - box.top, box.bottom - y)) / Math.cos(TURN / 2) + 2;
    const rest = over && finePointer.matches ? radiusOf(node) : 0;
    attach(null);
    attach(node);
    label.classList.remove('is-on');   // 다 열리거나 닫힌 뒤 aim()이 새 이름표를 답니다
    root.classList.add('is-flooding'); // 바탕 사진의 색은 조리개 밑에서 바로 바뀌어야 합니다
    if (!open) set();
    flooding = { from: open || halfway ? r : full, to: open ? full : rest, start: performance.now(), done: () => {
      if (open) { set(); r = 0; attach(null); }
      requestAnimationFrame(() => root.classList.remove('is-flooding'));
      aim();
    } };
    wake();
  }

  // 들어가는 화면의 검은 막을 가운데에서 조리개 모양으로 엽니다.
  function reveal(cover) {
    if (calm()) { cover.classList.add('is-done'); return; }
    const { innerWidth: w, innerHeight: h } = window;
    const full = Math.hypot(w, h) / 2 / Math.cos(TURN / 2) + 2;
    const start = performance.now();
    revealing = true;
    const open = (now) => {
      [x, y] = [w / 2, h / 2]; // 그사이 마우스가 움직여도 가운데에서 엽니다
      const t = clamp((now - start) / REVEAL_MS, 0, 1);
      const radius = full * easeInOut(t);
      cover.style.clipPath = `path(evenodd, "M0 0H${w}V${h}H0Z${hole(w / 2, h / 2, radius)}")`;
      drawLines(t < 1 ? radius : 0);
      if (t < 1) { requestAnimationFrame(open); return; }
      cover.classList.add('is-done');
      revealing = false;
      if (pointer) [x, y] = [pointer.x, pointer.y];
      aim();
    };
    requestAnimationFrame(open);
  }

  document.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    if (!pointer) [x, y] = [e.clientX, e.clientY];
    pointer = { x: e.clientX, y: e.clientY };
    aim();
  });
  root.addEventListener('mouseleave', () => {
    pointer = null;
    under = null;
    label.classList.remove('is-on');
    wake();
  });
  document.addEventListener('scroll', aim, { capture: true, passive: true });
  setTimeout(pop, between(POP_GAP));

  window.IRIS = Object.freeze({ mark, track: aim, toggle, reveal });
})();
