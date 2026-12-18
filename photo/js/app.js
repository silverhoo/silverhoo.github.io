/* EUNHOO KIM — 사진 보기 세 가지(가로 줄, 격자, 목록). 라이브러리 없이 window.PHOTOS와 window.EVENTS만 읽습니다.
   첫 화면은 장르끼리 묶은 사진을, ?event=id 주소는 그 행사 묶음의 사진만 놓습니다. */
(function () {
  'use strict';

  const PHOTOS = Object.freeze((window.PHOTOS || [])
    .filter((p) => p && p.src && p.thumb && p.w > 0 && p.h > 0)
    .map((p) => Object.freeze({ ...p })));
  const KO_CATEGORY = Object.freeze({ LANDSCAPE: '풍경', 'STILL LIFE': '정물', EVENT: '행사', PORTRAIT: '인물' });
  const GENRES = Object.freeze(['LANDSCAPE', 'STILL LIFE', 'EVENT', 'PORTRAIT']); // 첫 화면의 장르 순서(tools/make_photos.py의 CATEGORIES와 같습니다)
  const EVENTS = Object.freeze((window.EVENTS || []).filter((e) => e && e.id && e.title && PHOTOS.some((p) => p.event === e.id)));
  const THUMB_EDGE = 720;        // tools/make_photos.py의 SMALL과 같아야 합니다
  const COMMIT_PX = 48;          // 이만큼 끌거나 굴리면 다음 사진으로 넘어갑니다
  const CLICK_SLOP = 6;          // 이보다 덜 움직였으면 끌기가 아니라 누르기입니다
  const RUBBER = 0.55;           // 양 끝을 넘겨 끌 때 처음 따라오는 비율
  const RUBBER_MAX = 0.25;       // 양 끝을 넘겨 끌 수 있는 거리의 한도(화면 폭에 대한 비율)
  const PROJECT_S = 0.16;        // 놓은 속도로 더 갈 거리를 셀 시간(초)
  const VELOCITY_WINDOW = 100;   // 놓기 직전 이만큼(ms)의 움직임으로 속도를 잽니다
  const WHEEL_IDLE = 140;        // 휠이 멈추고 자리 잡기까지(ms)
  const SPRING_THROW = Object.freeze({ k: 220, c: 24 }); // 끌다 놓을 때: 아주 조금 넘쳤다가 섭니다
  const SPRING_STEP = Object.freeze({ k: 320, c: 36 });  // 키·누르기: 넘치지 않습니다(c ≈ 2√k)
  const SUBSTEPS = 4;
  const SETTLE_PX = 0.4;
  const PRELOAD = 2;             // 가운데 사진 양옆으로 미리 받아 둘 장 수
  const VIEWS = Object.freeze(['slider', 'grid', 'list']); // 첫째가 기본 보기이고, 주소에는 기본이 아닐 때만 씁니다
  const INTRO_FAILSAFE = 4000;
  const INTRO_HOLD = 300;

  const root = document.documentElement;
  const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const byId = (id) => document.getElementById(id);
  const el = Object.freeze({
    slider: byId('viewSlider'),
    strip: byId('strip'),
    grid: byId('grid'),
    list: byId('list'),
    preview: document.querySelector('.preview'),
    previewImgs: Array.from(document.querySelectorAll('.preview img')),
    viewButtons: Array.from(document.querySelectorAll('.views button')),
    viewTri: document.querySelector('.views .tri'),
    sections: Array.from(document.querySelectorAll('.view')),
    cats: byId('cats'),
    count: byId('count'),
    nowTitle: byId('nowTitle'),
    nowMeta: byId('nowMeta'),
    live: byId('live'),
    motion: byId('motionToggle'),
    ticks: byId('ticks'),
    majors: byId('majors'),
    cursor: byId('cursor'),
    intro: byId('intro'),
    introCount: byId('introCount'),
    taglines: Array.from(document.querySelectorAll('[data-tagline]')),
  });

  let photos = PHOTOS;
  let eventId = '';       // 행사 묶음 하나만 볼 때 그 id
  let view = 'slider';
  let slides = [];
  let geo = Object.freeze({ vw: 0, centers: [], minX: 0, maxX: 0, tick: 56 });
  let index = 0;          // 자리 잡을 사진
  let centerIndex = -1;   // 지금 화면 가운데에 가장 가까운 사진
  let announced = -1;     // 화면 읽기 프로그램에 마지막으로 알린 사진
  let x = 0;              // 줄의 가로 위치(px)
  let velocity = 0;       // px/s
  let target = 0;
  let spring = SPRING_STEP;
  let rafId = 0;
  let lastFrame = 0;
  let drag = null;
  let wheel = null;
  let wheelTimer = 0;
  let previewIndex = -1;
  let motionOn = !reduceQuery.matches;
  let cursorLabel = '';
  let cursorRaf = 0;
  let cursorX = 0;
  let cursorY = 0;
  let resizeRaf = 0;

  const pad = (n) => String(n).padStart(2, '0');
  const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));
  const cssNumber = (node, name) => parseFloat(getComputedStyle(node).getPropertyValue(name)) || 0;
  const altText = (p) => `${KO_CATEGORY[p.category] || ''} 사진 ${p.n}, ${p.date} 촬영`.trim();
  const metaLine = (p) => [p.time, p.exposure].filter(Boolean).join(' · ');
  const gearLine = (p) => p.lens || p.body || '';
  const targetFor = (i) => geo.vw / 2 - (geo.centers[i] || 0);

  /* ---------- 만들기 ---------- */

  function makeImage(p, { eager, alt }) {
    const image = new Image();
    image.alt = alt;
    image.width = p.w;
    image.height = p.h;
    image.decoding = 'async';
    image.loading = eager ? 'eager' : 'lazy';
    image.draggable = false;
    return image;
  }

  // 주소는 layout()이 sizes를 정한 뒤에 넣습니다. 그래야 처음 받는 사진도 화면에 맞는 크기 하나만 고릅니다.
  function fillSource(image, p, large) {
    if (large) {
      const thumbWidth = Math.round((p.w * THUMB_EDGE) / Math.max(p.w, p.h));
      image.srcset = `${p.thumb} ${thumbWidth}w, ${p.src} ${p.w}w`;
    }
    image.src = large ? p.src : p.thumb;
  }

  function buildSlides() {
    slides = photos.map((p, i) => {
      const figure = document.createElement('figure');
      figure.className = 'slide';
      figure.dataset.i = String(i);
      figure.setAttribute('role', 'group');
      figure.setAttribute('aria-roledescription', 'slide');
      figure.setAttribute('aria-label', `${i + 1} / ${photos.length}`);
      const isStart = i === index; // 처음 보일 사진(주소가 고른 사진)만 먼저, 높은 우선순위로 받습니다
      const image = makeImage(p, { eager: isStart, alt: altText(p) });
      if (isStart) image.fetchPriority = 'high';
      figure.append(image);
      return figure;
    });
    el.strip.replaceChildren(...slides);
    centerIndex = -1;
  }

  function pickButton(i, label) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.i = String(i);
    button.setAttribute('aria-label', `${label}. 가로 줄에서 보기`);
    return button;
  }

  function buildGrid() {
    el.grid.replaceChildren(...photos.map((p, i) => {
      const item = document.createElement('li');
      const button = pickButton(i, altText(p));
      button.append(makeImage(p, { eager: false, alt: '' }));
      item.append(button);
      return item;
    }));
    el.grid.querySelectorAll('img').forEach((image, i) => fillSource(image, photos[i], false));
    markCurrent(el.grid, centerIndex);
  }

  function cell(className, text) {
    const span = document.createElement('span');
    span.className = className;
    span.textContent = text;
    return span;
  }

  function buildList() {
    el.list.replaceChildren(...photos.map((p, i) => {
      const item = document.createElement('li');
      const button = pickButton(i, `${altText(p)}, ${metaLine(p)}`);
      button.className = 'row label';
      button.append(
        cell('num', `${pad(i + 1)}.`),
        cell('date', p.date),
        cell('time', p.time),
        cell('exp', p.exposure),
        cell('gear', gearLine(p)),
      );
      item.append(button);
      return item;
    }));
  }

  // 첫 화면은 장르끼리 묶고 장르 안에서는 최근 사진부터 놓습니다(12월 18일 은후 님 요청). ALL 단추는 두지 않습니다.
  // 행사 묶음에서만 보이는 사진(home: false)은 첫 화면에 넣지 않습니다.
  function homePhotos() {
    const rank = (p) => (GENRES.includes(p.category) ? GENRES.indexOf(p.category) : GENRES.length);
    return PHOTOS.filter((p) => p.home !== false).sort((a, b) => rank(a) - rank(b)); // 같은 장르 안에서는 PHOTOS의 날짜 순서가 그대로 남습니다
  }

  // 행사 묶음은 찍은 순서대로 봅니다.
  function eventPhotos(id) {
    return PHOTOS.filter((p) => p.event === id).reverse();
  }

  // 장르 이름을 누르면 그 장르의 첫 사진으로 갑니다. 행사 묶음에서는 장르 대신 행사 이름을 둡니다.
  function buildCats() {
    const event = EVENTS.find((e) => e.id === eventId);
    if (event) {
      el.cats.replaceChildren(cell('cat-title', event.title));
      return;
    }
    const buttons = GENRES.filter((name) => photos.some((p) => p.category === name)).map((name) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'hit';
      button.dataset.cat = name;
      button.setAttribute('aria-pressed', 'false');
      button.textContent = `${name}(${photos.filter((p) => p.category === name).length})`;
      return button;
    });
    const tri = document.createElement('span');
    tri.className = 'tri tri-move';
    tri.setAttribute('aria-hidden', 'true');
    el.cats.replaceChildren(...buttons, tri);
  }

  function writeTaglines() {
    const years = PHOTOS.map((p) => String(p.date || '').slice(0, 4)).filter(Boolean).sort();
    if (!years.length) return;
    const first = years[0];
    const last = years[years.length - 1];
    const range = first === last ? first : `${first} — ${last}`;
    const kinds = [...new Set(PHOTOS.map((p) => p.category))];
    const kind = kinds.length === 1 ? `${kinds[0]} PHOTOGRAPHS,` : 'PHOTOGRAPHS,';
    el.taglines.forEach((node) => node.replaceChildren(kind, document.createElement('br'), `${range}.`));
  }

  /* ---------- 주소: 보기, 분류, 지금 사진을 담아 두어 주소를 보내면 같은 화면이 열립니다 ---------- */

  // 없는 값은 버리고 기본값을 씁니다. 대소문자는 가리지 않습니다.
  function readAddress() {
    const params = new URLSearchParams(window.location.search);
    const wanted = (key) => (params.get(key) || '').toLowerCase();
    const event = EVENTS.find((e) => e.id === wanted('event'));
    return Object.freeze({
      view: VIEWS.includes(wanted('view')) ? wanted('view') : VIEWS[0],
      event: event ? event.id : '',
      photo: Number(wanted('photo')) || 0,
    });
  }

  // 방문 기록은 쌓지 않고 지금 주소를 고쳐 씁니다. 이 사이트가 쓰지 않는 다른 값은 그대로 둡니다.
  function writeAddress() {
    const params = new URLSearchParams(window.location.search);
    ['view', 'filter', 'event', 'photo'].forEach((key) => params.delete(key)); // filter는 예전 주소에 남은 값입니다
    if (view !== VIEWS[0]) params.set('view', view);
    if (eventId) params.set('event', eventId);
    if (index > 0 && photos[index]) params.set('photo', String(photos[index].n));
    const query = params.toString();
    const next = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`;
    if (next === `${window.location.pathname}${window.location.search}${window.location.hash}`) return;
    try {
      history.replaceState(history.state, '', next);
    } catch (error) {
      // file://로 열었을 때처럼 브라우저가 주소 바꾸기를 막으면 주소만 그대로 두고 사진 보기는 계속됩니다.
    }
  }

  /* ---------- 자리 재기 ---------- */

  function layout() {
    const vw = el.slider.clientWidth;
    const vh = el.slider.clientHeight;
    const share = cssNumber(el.slider, '--slide-share') || 0.8;
    const gap = parseFloat(getComputedStyle(el.strip).columnGap) || 0;
    const sizes = photos.map((p) => {
      const ratio = p.w / p.h;
      const height = Math.min(vh, (vw * share) / ratio);
      return Object.freeze({ width: height * ratio, height });
    });
    let left = 0;
    const centers = sizes.map(({ width }) => {
      const center = left + width / 2;
      left += width + gap;
      return center;
    });
    slides.forEach((slide, i) => {
      slide.style.width = `${sizes[i].width}px`;
      slide.style.height = `${sizes[i].height}px`;
      slide.firstChild.sizes = `${Math.ceil(sizes[i].width)}px`;
    });
    const last = Math.max(0, centers.length - 1);
    geo = Object.freeze({
      vw,
      centers: Object.freeze(centers),
      maxX: vw / 2 - (centers[0] || 0),
      minX: vw / 2 - (centers[last] || 0),
      tick: cssNumber(root, '--tick') || 56,
    });
    layoutRuler();
    jump(index);
  }

  /* 눈금자 안쪽 좌표 vw가 첫 사진입니다. 큰 눈금은 사진 한 장마다, 잔눈금은 그 사이를 넷으로 나눕니다. */
  function layoutRuler() {
    const span = Math.max(0, photos.length - 1) * geo.tick;
    el.ticks.style.width = `${span + geo.vw * 2}px`;
    el.ticks.style.backgroundPosition = `${geo.vw % (geo.tick / 4)}px 100%`;
    el.majors.style.left = `${geo.vw}px`;
    el.majors.style.width = `${span + 1}px`;
  }

  function placeTriangles() {
    const activeView = el.viewButtons.find((b) => b.dataset.view === view);
    if (activeView) {
      const left = activeView.offsetLeft + activeView.offsetWidth / 2 - el.viewTri.offsetWidth / 2;
      el.viewTri.style.transform = `translateX(${left}px)`;
    }
    const catTri = el.cats.querySelector('.tri');
    const activeCat = el.cats.querySelector('button[aria-pressed="true"]');
    if (catTri && activeCat) {
      const top = activeCat.offsetTop + activeCat.offsetHeight / 2 - catTri.offsetHeight / 2;
      catTri.style.transform = `translateY(${top}px)`;
    }
  }

  function rubber(excess) {
    const limit = geo.vw * RUBBER_MAX;
    return limit > 0 ? limit * (1 - 1 / ((excess * RUBBER) / limit + 1)) : 0;
  }

  function band(value) {
    if (value > geo.maxX) return geo.maxX + rubber(value - geo.maxX);
    if (value < geo.minX) return geo.minX - rubber(geo.minX - value);
    return value;
  }

  function nearest(position) {
    const point = geo.vw / 2 - position;
    return geo.centers.reduce((best, c, i) => (Math.abs(c - point) < Math.abs(geo.centers[best] - point) ? i : best), 0);
  }

  function fractional(position) {
    const c = geo.centers;
    if (c.length < 2) return 0;
    const point = geo.vw / 2 - position;
    let i = 0;
    while (i < c.length - 2 && point > c[i + 1]) i += 1;
    return i + (point - c[i]) / (c[i + 1] - c[i]);
  }

  /* ---------- 그리기 ---------- */

  function render() {
    el.strip.style.transform = `translate3d(${x}px, 0, 0)`;
    el.ticks.style.transform = `translate3d(${-geo.vw / 2 - fractional(x) * geo.tick}px, 0, 0)`;
    const near = nearest(x);
    if (near !== centerIndex) setCenter(near);
  }

  function markCurrent(container, i) {
    container.querySelectorAll('.is-current').forEach((node) => {
      node.classList.remove('is-current');
      node.removeAttribute('aria-current');
    });
    const node = container.querySelector(`[data-i="${i}"]`);
    if (!node) return;
    node.classList.add('is-current');
    node.setAttribute('aria-current', 'true');
  }

  function setCenter(i) {
    if (slides[centerIndex]) slides[centerIndex].classList.remove('is-center');
    if (slides[i]) slides[i].classList.add('is-center');
    slides.slice(Math.max(0, i - PRELOAD), i + PRELOAD + 1).forEach((s) => { s.firstChild.loading = 'eager'; });
    markCurrent(el.grid, i);
    markCurrent(el.list, i);
    centerIndex = i;
    showInfo(i);
    markGenre(i);
  }

  // 가운데 사진의 장르 이름을 밝힙니다.
  function markGenre(i) {
    const p = photos[i];
    if (!p || eventId) return;
    let changed = false;
    el.cats.querySelectorAll('button[data-cat]').forEach((b) => {
      const on = String(b.dataset.cat === p.category);
      if (b.getAttribute('aria-pressed') === on) return;
      b.setAttribute('aria-pressed', on);
      changed = true;
    });
    if (changed) placeTriangles();
  }

  function showInfo(i) {
    const p = photos[i];
    if (!p) return;
    el.nowTitle.textContent = p.date;
    el.nowMeta.textContent = metaLine(p);
    el.count.textContent = `${pad(i + 1)}/${pad(photos.length)}`;
  }

  function showPreview(i) {
    const p = photos[i];
    // 좁은 화면에서는 CSS가 미리보기를 숨기므로 큰 사진을 받지 않습니다.
    if (!p || i === previewIndex || el.preview.offsetParent === null) return;
    previewIndex = i;
    const [a, b] = el.previewImgs;
    const shown = a.classList.contains('is-shown') ? a : b;
    const next = shown === a ? b : a;
    const reveal = () => {
      if (previewIndex !== i) return;
      next.classList.add('is-shown');
      shown.classList.remove('is-shown');
    };
    next.onload = reveal;
    next.src = p.src;
    if (next.complete && next.naturalWidth) reveal();
  }

  /* ---------- 움직이기: 끄는 동안은 손을 그대로 따르고, 놓으면 스프링이 자리를 잡습니다 ---------- */

  function stopMotion() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
  }

  function jump(i) {
    stopMotion();
    index = clamp(i, 0, photos.length - 1);
    target = targetFor(index);
    x = target;
    velocity = 0;
    render();
  }

  function settle() {
    const p = photos[index];
    if (!p || index === announced) return;
    announced = index;
    el.live.textContent = `${index + 1} / ${photos.length}. ${altText(p)}. ${metaLine(p)}`;
    writeAddress();
  }

  function moveTo(i, kind, throwVelocity) {
    cancelWheel();
    if (!motionOn && kind === SPRING_STEP) {
      jump(i);
      settle();
      return;
    }
    index = clamp(i, 0, photos.length - 1);
    target = targetFor(index);
    spring = motionOn ? kind : SPRING_STEP;
    if (kind === SPRING_THROW) velocity = motionOn ? throwVelocity : 0;
    if (rafId) return; // 움직이는 중이면 지금 속도를 이어받아 새 자리로 갑니다
    lastFrame = performance.now();
    rafId = requestAnimationFrame(frame);
  }

  function frame(now) {
    const dt = Math.min(0.032, Math.max(0, (now - lastFrame) / 1000));
    const h = dt / SUBSTEPS;
    lastFrame = now;
    for (let s = 0; s < SUBSTEPS; s += 1) {
      velocity += (-spring.k * (x - target) - spring.c * velocity) * h;
      x += velocity * h;
    }
    if (Math.abs(x - target) < SETTLE_PX && Math.abs(velocity) < 8) {
      rafId = 0;
      x = target;
      velocity = 0;
      render();
      settle();
      return;
    }
    render();
    rafId = requestAnimationFrame(frame);
  }

  function release(from, startIndex, v) {
    const projected = nearest(x + v * PROJECT_S);
    const travelled = x - from;
    const nudged = projected === startIndex && Math.abs(travelled) > COMMIT_PX
      ? startIndex + (travelled < 0 ? 1 : -1)
      : projected;
    moveTo(nudged, SPRING_THROW, v);
  }

  function cancelWheel() {
    clearTimeout(wheelTimer);
    wheel = null;
  }

  function onPointerDown(e) {
    if (drag || view !== 'slider' || (e.pointerType === 'mouse' && e.button !== 0)) return;
    stopMotion();
    cancelWheel();
    velocity = 0;
    drag = Object.freeze({
      id: e.pointerId,
      startX: e.clientX,
      from: x,
      startIndex: nearest(x),
      samples: Object.freeze([{ t: e.timeStamp, x: e.clientX }]),
      moved: 0,
    });
    el.slider.setPointerCapture(e.pointerId);
    root.classList.add('is-dragging');
  }

  function onPointerMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.startX;
    const samples = [...drag.samples, { t: e.timeStamp, x: e.clientX }].filter((s) => e.timeStamp - s.t <= VELOCITY_WINDOW);
    drag = Object.freeze({ ...drag, samples: Object.freeze(samples), moved: Math.max(drag.moved, Math.abs(dx)) });
    x = band(drag.from + dx);
    render();
  }

  function releaseVelocity(samples, now) {
    const recent = samples.filter((s) => now - s.t <= VELOCITY_WINDOW);
    if (recent.length < 2) return 0;
    const first = recent[0];
    const last = recent[recent.length - 1];
    const seconds = (last.t - first.t) / 1000;
    return seconds > 0 ? (last.x - first.x) / seconds : 0;
  }

  // 포인터를 붙잡은 동안에는 클릭이 줄 전체로 가므로, 누른 자리의 사진을 좌표로 찾습니다.
  function tappedSlide(e) {
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    const figure = hit && hit.closest('.slide');
    return figure ? Number(figure.dataset.i) : -1;
  }

  function onPointerUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const { samples, from, startIndex, moved } = drag;
    drag = null;
    root.classList.remove('is-dragging');
    const tapped = moved < CLICK_SLOP && e.type === 'pointerup' ? tappedSlide(e) : -1;
    if (tapped >= 0) moveTo(tapped, SPRING_STEP, 0);
    else release(from, startIndex, moved < CLICK_SLOP ? 0 : releaseVelocity(samples, e.timeStamp));
  }

  function endWheel() {
    if (!wheel) return;
    const { from, startIndex } = wheel;
    wheel = null;
    release(from, startIndex, 0);
  }

  function onWheel(e) {
    if (view !== 'slider' || drag || e.ctrlKey) return; // ctrl+휠은 브라우저 확대에 맡깁니다
    e.preventDefault();
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? geo.vw : 1;
    stopMotion();
    const current = wheel || { from: x, raw: x, startIndex: nearest(x) };
    wheel = Object.freeze({ ...current, raw: current.raw - delta * unit });
    x = band(wheel.raw);
    render();
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(endWheel, WHEEL_IDLE);
  }

  function onKeyDown(e) {
    if (view !== 'slider' || drag || e.altKey || e.ctrlKey || e.metaKey) return;
    const next = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: photos.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    moveTo(next, SPRING_STEP, 0);
  }

  /* ---------- 보기, 분류, 움직임 끄기 ---------- */

  function setView(next) {
    if (next === view) return;
    view = next;
    root.dataset.view = next;
    el.viewButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === next)));
    el.sections.forEach((s) => { s.inert = s.dataset.view !== next; });
    if (next === 'slider') layout();
    if (next === 'grid' && !el.grid.firstChild) buildGrid();
    if (next === 'list') showPreview(index);
    const container = { grid: el.grid, list: el.list }[next];
    const current = container && container.querySelector(`[data-i="${index}"]`);
    if (current) current.scrollIntoView({ block: 'nearest' });
    showInfo(index);
    placeTriangles();
    setCursor('');
    writeAddress();
  }

  // id가 있으면 그 행사 묶음을, 없으면 첫 화면의 사진을 놓습니다. photoNumber는 사진 번호(p.n)이고, 없으면 첫 사진에서 시작합니다.
  function setCollection(id, photoNumber = 0) {
    eventId = id;
    photos = id ? eventPhotos(id) : homePhotos();
    if (id) document.title = `${EVENTS.find((e) => e.id === id).title} — EUNHOO KIM`;
    buildCats();
    index = Math.max(0, photos.findIndex((p) => p.n === photoNumber));
    previewIndex = -1;
    announced = -1;
    buildSlides();
    buildList();
    el.grid.replaceChildren(); // 격자는 처음 열 때 만듭니다: 숨은 격자 사진이 첫 화면 사진보다 먼저 받아지지 않게 합니다
    layout();
    slides.forEach((slide, i) => fillSource(slide.firstChild, photos[i], true));
    if (view === 'grid') buildGrid();
    if (view === 'list') showPreview(index);
    markGenre(index);
    placeTriangles();
    writeAddress();
  }

  function jumpToGenre(name) {
    const i = photos.findIndex((p) => p.category === name);
    if (i < 0) return;
    if (view === 'slider') {
      moveTo(i, SPRING_STEP, 0);
      return;
    }
    jump(i);
    const node = (view === 'grid' ? el.grid : el.list).querySelector(`[data-i="${i}"]`);
    if (node) node.scrollIntoView({ block: 'start' });
    if (view === 'list') showPreview(i);
    writeAddress();
  }

  function setMotion(on) {
    motionOn = on;
    root.dataset.motion = on ? 'on' : 'off';
    el.motion.textContent = `Motion:[${on ? 'On' : 'Off'}]`;
  }

  function openFrom(container) {
    container.addEventListener('click', (e) => {
      const button = e.target.closest('button[data-i]');
      if (!button) return;
      index = Number(button.dataset.i);
      setView('slider');
      el.slider.focus({ preventScroll: true });
    });
  }

  function bindHoverInfo(container, onPick, restoreOnLeave) {
    const pick = (e) => {
      const button = e.target.closest('button[data-i]');
      if (button) onPick(Number(button.dataset.i));
    };
    container.addEventListener('pointerover', pick);
    container.addEventListener('focusin', pick);
    if (restoreOnLeave) container.addEventListener('pointerleave', () => showInfo(centerIndex));
  }

  /* ---------- 커서 이름표 ---------- */

  function setCursor(label) {
    if (label === cursorLabel) return;
    cursorLabel = label;
    if (label) el.cursor.textContent = label;
    el.cursor.classList.toggle('is-on', Boolean(label));
  }

  function drawCursor() {
    cursorRaf = 0;
    el.cursor.style.transform = `translate3d(${cursorX + 16}px, ${cursorY + 16}px, 0)`;
  }

  function onCursorMove(e) {
    if (e.pointerType !== 'mouse' || !finePointer.matches) return;
    cursorX = e.clientX;
    cursorY = e.clientY;
    const onStrip = view === 'slider' && el.slider.contains(e.target);
    const onTile = view === 'grid' && Boolean(e.target.closest('.grid button'));
    setCursor(onStrip ? 'Drag' : onTile ? 'View' : '');
    if (!cursorRaf) cursorRaf = requestAnimationFrame(drawCursor);
  }

  /* ---------- 들어가는 화면 ---------- */

  function runIntro() {
    const watched = slides.slice(index, index + 1).map((s) => s.firstChild); // 처음 보일 사진 한 장만 기다립니다
    let shown = 0;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      el.introCount.textContent = '100';
      setTimeout(() => el.intro.classList.add('is-done'), motionOn ? INTRO_HOLD : 0);
    };
    const progress = () => watched.filter((image) => image.complete).length / Math.max(1, watched.length);
    const count = () => {
      if (finished) return;
      const goal = progress() * 100;
      shown = motionOn ? shown + (goal - shown) * 0.2 : goal;
      el.introCount.textContent = String(Math.round(shown));
      if (goal >= 100 && shown > 99.5) finish();
      else requestAnimationFrame(count);
    };
    setTimeout(finish, INTRO_FAILSAFE);
    requestAnimationFrame(count);
  }

  /* ---------- 시작 ---------- */

  function onResize() {
    if (resizeRaf) return;
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = 0;
      layout();
      placeTriangles();
      if (view === 'list') showPreview(index);
    });
  }

  function bind() {
    el.slider.addEventListener('pointerdown', onPointerDown);
    el.slider.addEventListener('pointermove', onPointerMove);
    el.slider.addEventListener('pointerup', onPointerUp);
    el.slider.addEventListener('pointercancel', onPointerUp);
    el.slider.addEventListener('lostpointercapture', onPointerUp);
    el.slider.addEventListener('wheel', onWheel, { passive: false });
    document.addEventListener('keydown', onKeyDown);
    el.viewButtons.forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));
    el.cats.addEventListener('click', (e) => {
      const button = e.target.closest('button[data-cat]');
      if (button) jumpToGenre(button.dataset.cat);
    });
    el.motion.addEventListener('click', () => setMotion(!motionOn));
    reduceQuery.addEventListener('change', (e) => setMotion(!e.matches));
    openFrom(el.grid);
    openFrom(el.list);
    bindHoverInfo(el.grid, showInfo, true);
    bindHoverInfo(el.list, (i) => { showInfo(i); showPreview(i); }, false);
    document.addEventListener('pointermove', onCursorMove);
    root.addEventListener('mouseleave', () => setCursor(''));
    window.addEventListener('resize', onResize);
    if (document.fonts) document.fonts.ready.then(placeTriangles);
  }

  function init() {
    if (!PHOTOS.length) {
      el.intro.classList.add('is-done');
      el.nowTitle.textContent = 'No photographs';
      return;
    }
    setMotion(motionOn);
    writeTaglines();
    bind();
    el.sections.forEach((s) => { s.inert = s.dataset.view !== view; });
    const address = readAddress();
    setCollection(address.event, address.photo);
    setView(address.view);
    requestAnimationFrame(() => root.classList.add('is-ready'));
    runIntro();
  }

  init();
})();
