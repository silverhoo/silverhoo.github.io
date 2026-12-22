/* EUNHOO KIM — 사진 보기 세 가지(가로 줄, 격자, 목록). 라이브러리 없이 window.PHOTOS, window.EVENTS, window.HOME만 읽습니다.
   첫 화면은 home.js에 적은 사진을 장르마다 놓고 장르 끝에 '더 보기'와 '다음' 칸을 둡니다.
   ?genre=이름 주소는 그 장르의 사진 전부를, ?event=id 주소는 그 행사 묶음의 사진만 놓습니다. */
(function () {
  'use strict';

  const { IRIS } = window; // js/iris.js: 조리개, 노이즈, 마우스 이름표

  const PHOTOS = Object.freeze((window.PHOTOS || [])
    .filter((p) => p && p.src && p.thumb && p.w > 0 && p.h > 0)
    .map((p) => Object.freeze({ ...p })));
  const KO_CATEGORY = Object.freeze({ EVENT: '행사', PORTRAIT: '인물', 'STILL LIFE': '일상', LANDSCAPE: '풍경' });
  const GENRES = Object.freeze(['EVENT', 'PORTRAIT', 'STILL LIFE', 'LANDSCAPE']); // 모든 화면의 장르 순서(12월 19일 은후 님 요청, js/works.js와 같습니다)
  const HOME = Object.freeze((window.HOME || []).map(Number));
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
  const END_SHARE = 0.34;        // 장르 끝 칸의 폭(화면 폭에 대한 비율)
  const END_MIN = 260;           // 장르 끝 칸의 가장 좁은 폭(px)

  const root = document.documentElement;
  const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const byId = (id) => document.getElementById(id);
  const el = Object.freeze({
    slider: byId('viewSlider'),
    strip: byId('strip'),
    grid: byId('grid'),
    list: byId('list'),
    preview: document.querySelector('.preview'),
    previews: Array.from(document.querySelectorAll('.preview .print')),
    viewButtons: Array.from(document.querySelectorAll('.views button')),
    viewTri: document.querySelector('.views .tri'),
    sections: Array.from(document.querySelectorAll('.view')),
    cats: byId('cats'),
    count: byId('count'),
    nowTitle: byId('nowTitle'),
    nowMeta: byId('nowMeta'),
    live: byId('live'),
    color: byId('colorToggle'),
    motion: byId('motionToggle'),
    ticks: byId('ticks'),
    majors: byId('majors'),
    intro: byId('intro'),
    introCount: byId('introCount'),
    taglines: Array.from(document.querySelectorAll('[data-tagline]')),
  });

  let photos = PHOTOS;    // 지금 놓인 칸. 첫 화면에서는 사진 사이에 장르 끝 칸({ end: 장르 })이 섞입니다
  let shots = 0;          // 그 가운데 사진의 수
  let eventId = '';       // 행사 묶음 하나만 볼 때 그 id
  let genreName = '';     // 장르 전체 보기일 때 그 장르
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
  let resizeRaf = 0;

  const pad = (n) => String(n).padStart(2, '0');
  const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));
  const cssNumber = (node, name) => parseFloat(getComputedStyle(node).getPropertyValue(name)) || 0;
  const altText = (p) => `${KO_CATEGORY[p.category] || ''} 사진 ${p.n}, ${p.date} 촬영`.trim();
  const metaLine = (p) => [p.time, p.exposure].filter(Boolean).join(' · ');
  const gearLine = (p) => p.lens || p.body || '';
  const targetFor = (i) => geo.vw / 2 - (geo.centers[i] || 0);
  const slug = (name) => name.toLowerCase().replace(' ', '-'); // 주소에 쓰는 장르 이름: still-life
  const ordinal = (i) => photos.slice(0, i + 1).filter((p) => !p.end).length; // 장르 끝 칸은 세지 않습니다
  const endNote = (p) => `더 보기 ${p.total}장${p.next ? ` · 다음: ${KO_CATEGORY[p.next]}` : ''}`;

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
      const figure = document.createElement(p.end ? 'div' : 'figure');
      figure.className = p.end ? 'slide end bracket' : 'slide';
      figure.dataset.i = String(i);
      figure.setAttribute('role', 'group');
      figure.setAttribute('aria-roledescription', 'slide');
      figure.setAttribute('aria-label', p.end ? `${KO_CATEGORY[p.end]} 끝` : `${ordinal(i)} / ${shots}`);
      if (p.end) {
        figure.append(moreLink(p, 'end-link hit'), cell('end-read label', 'f/4'), cell('end-lens', ''));
        if (p.next) figure.append(nextButton(p.next));
        return figure;
      }
      const isStart = i === index; // 처음 보일 사진(주소가 고른 사진)만 먼저, 높은 우선순위로 받습니다
      const image = makeImage(p, { eager: isStart, alt: altText(p) });
      if (isStart) image.fetchPriority = 'high';
      figure.append(image);
      return IRIS.mark(figure, p.exposure);
    });
    el.strip.replaceChildren(...slides);
    el.strip.querySelectorAll('.end-lens').forEach((stage) => {
      stage.setAttribute('aria-hidden', 'true');
      window.mountLens(stage, (value) => { stage.previousElementSibling.textContent = value; });
    });
    centerIndex = -1;
  }

  // 장르 끝 칸: 그 장르의 사진 전부를 보는 링크입니다. 가로 줄, 격자, 목록에서 같이 씁니다.
  function moreLink(p, className) {
    const link = document.createElement('a');
    link.className = className;
    link.href = `?genre=${slug(p.end)}`;
    link.setAttribute('aria-label', `${KO_CATEGORY[p.end]} 사진 ${p.total}장 모두 보기`);
    link.append(cell('end-head', p.end), cell('end-more', `더 보기 ${p.total}장`));
    return link;
  }

  // 다음 장르의 첫 사진으로 넘기는 단추입니다. 줄을 저절로 옮기지 않고, 누를 때만 넘어갑니다.
  function nextButton(name) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'end-next hit';
    button.dataset.next = name;
    button.setAttribute('aria-label', `다음: ${KO_CATEGORY[name]}`);
    button.append(cell('end-label label', '다음:'), cell('end-name', KO_CATEGORY[name]));
    return button;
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
      if (p.end) {
        item.append(moreLink(p, 'grid-more bracket label'));
        return item;
      }
      const button = pickButton(i, altText(p));
      button.append(makeImage(p, { eager: false, alt: '' }));
      item.append(IRIS.mark(button, p.exposure));
      return item;
    }));
    el.grid.querySelectorAll('button[data-i]').forEach((b) => fillSource(b.firstChild, photos[Number(b.dataset.i)], false));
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
      if (p.end) {
        item.append(moreLink(p, 'row label end-row'));
        return item;
      }
      const button = pickButton(i, `${altText(p)}, ${metaLine(p)}`);
      button.className = 'row label';
      button.append(
        cell('num', `${pad(ordinal(i))}.`),
        cell('date', p.date),
        cell('time', p.time),
        cell('exp', p.exposure),
        cell('gear', gearLine(p)),
      );
      item.append(button);
      return item;
    }));
  }

  // 장르 전체 보기: 행사 묶음에서만 보이는 사진(home: false)을 빼고 그 장르의 사진을 최근 것부터 놓습니다.
  function genrePhotos(name) {
    return PHOTOS.filter((p) => p.category === name && p.home !== false);
  }

  // 첫 화면은 home.js에 적은 사진만 장르 순서대로, 장르 안에서는 적은 순서대로 놓습니다(12월 19일 요청). ALL 단추는 두지 않습니다.
  // 장르마다 마지막 사진 뒤에 끝 칸({ end, next, total })을 둡니다. home.js가 비었으면 예전처럼 사진을 다 놓습니다.
  function homePhotos() {
    const shown = PHOTOS.filter((p) => p.home !== false);
    const picked = HOME.length ? HOME.map((n) => shown.find((p) => p.n === n)).filter(Boolean) : shown;
    const genres = GENRES.filter((name) => picked.some((p) => p.category === name));
    return genres.flatMap((name, g) => [
      ...picked.filter((p) => p.category === name),
      Object.freeze({ end: name, category: name, next: genres[g + 1] || '', total: genrePhotos(name).length }),
    ]);
  }

  // 행사 묶음은 찍은 순서대로 봅니다.
  // 찍은 순서로 놓고, 그 행사의 first(js/events.js)에 적은 사진은 맨 앞으로, last에 적은 사진은 맨 뒤로 보냅니다.
  function eventPhotos(id) {
    const event = EVENTS.find((e) => e.id === id) || {};
    const last = event.last || [];
    const list = PHOTOS.filter((p) => p.event === id).reverse();
    const ordered = [...list.filter((p) => !last.includes(p.n)), ...list.filter((p) => last.includes(p.n))];
    return [...ordered.filter((p) => p.n === event.first), ...ordered.filter((p) => p.n !== event.first)];
  }

  // 장르 이름을 누르면 그 장르의 첫 사진으로 갑니다. 행사 묶음과 장르 전체 보기에서는 단추 대신 그 이름을 둡니다.
  function buildCats() {
    const event = EVENTS.find((e) => e.id === eventId);
    if (event || genreName) {
      el.cats.replaceChildren(cell('cat-title', event ? event.title : `${genreName}(${shots})`));
      return;
    }
    const buttons = GENRES.filter((name) => photos.some((p) => p.category === name)).map((name) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'hit';
      button.dataset.cat = name;
      button.setAttribute('aria-pressed', 'false');
      button.textContent = `${name}(${photos.filter((p) => p.category === name && !p.end).length})`;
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
    const genre = event ? '' : GENRES.find((name) => slug(name) === wanted('genre'));
    return Object.freeze({
      view: VIEWS.includes(wanted('view')) ? wanted('view') : VIEWS[0],
      event: event ? event.id : '',
      genre: genre || '',
      photo: Number(wanted('photo')) || 0,
    });
  }

  // 예전 주소(?photo=번호)의 사진이 첫 화면에 없으면, 그 사진이 든 장르 전체 보기나 행사 묶음을 엽니다.
  function placeOf(address) {
    const p = PHOTOS.find((q) => q.n === address.photo);
    if (!p || address.event || address.genre || homePhotos().includes(p)) return address;
    if (p.home !== false) return Object.freeze({ ...address, genre: p.category });
    return EVENTS.some((e) => e.id === p.event) ? Object.freeze({ ...address, event: p.event }) : address;
  }

  // 방문 기록은 쌓지 않고 지금 주소를 고쳐 씁니다. 이 사이트가 쓰지 않는 다른 값은 그대로 둡니다.
  function writeAddress() {
    const params = new URLSearchParams(window.location.search);
    ['view', 'filter', 'event', 'genre', 'photo'].forEach((key) => params.delete(key)); // filter는 예전 주소에 남은 값입니다
    if (view !== VIEWS[0]) params.set('view', view);
    if (eventId) params.set('event', eventId);
    if (genreName) params.set('genre', slug(genreName));
    if (index > 0 && photos[index] && photos[index].n) params.set('photo', String(photos[index].n));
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
      if (p.end) {
        const width = Math.min(vw * share, Math.max(END_MIN, vw * END_SHARE));
        return Object.freeze({ width, height: Math.min(vh, width * 1.25) });
      }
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
      if (!photos[i].end) slide.firstChild.sizes = `${Math.ceil(sizes[i].width)}px`;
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
      const left = activeCat.offsetLeft + activeCat.offsetWidth / 2 - catTri.offsetWidth / 2;
      catTri.style.transform = `translateX(${left}px)`;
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
    IRIS.track();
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
    slides.slice(Math.max(0, i - PRELOAD), i + PRELOAD + 1).forEach((s) => {
      const image = s.querySelector('img');
      if (image) image.loading = 'eager';
    });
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
    el.nowTitle.textContent = p.end ? `${p.end} — ${KO_CATEGORY[p.end]}` : p.date;
    el.nowMeta.replaceChildren(...(p.time && p.exposure ? [cell('now-time', `${p.time} · `), p.exposure] : [p.end ? endNote(p) : metaLine(p)])); // 시각은 좁은 화면에서 숨깁니다
    el.count.textContent = `${pad(ordinal(i))}/${pad(shots)}`;
  }

  function showPreview(i) {
    const p = photos[i];
    // 좁은 화면에서는 CSS가 미리보기를 숨기므로 큰 사진을 받지 않습니다.
    if (!p || p.end || i === previewIndex || el.preview.offsetParent === null) return;
    previewIndex = i;
    const [a, b] = el.previews;
    const shown = a.classList.contains('is-shown') ? a : b;
    const next = shown === a ? b : a;
    const image = next.firstElementChild;
    const reveal = () => {
      if (previewIndex !== i) return;
      next.classList.add('is-shown');
      shown.classList.remove('is-shown');
      IRIS.track();
    };
    image.onload = reveal;
    image.src = p.src;
    next.style.setProperty('--ratio', p.w / p.h);
    IRIS.mark(next, p.exposure);
    if (image.complete && image.naturalWidth) reveal();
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
    el.live.textContent = p.end
      ? `${KO_CATEGORY[p.end]} 끝. ${endNote(p)}`
      : `${ordinal(index)} / ${shots}. ${altText(p)}. ${metaLine(p)}`;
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
    if (e.target.closest('a, button')) return; // 장르 끝 칸의 링크·단추는 붙잡지 않아야 눌립니다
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
    const centred = tapped >= 0 && tapped === startIndex && tapped === index && !photos[tapped].end;
    if (tapped >= 0) moveTo(tapped, SPRING_STEP, 0);
    if (centred) toggleColor(); // 가운데 사진을 누르면 조리개가 활짝 열립니다
    else if (tapped < 0) release(from, startIndex, moved < CLICK_SLOP ? 0 : releaseVelocity(samples, e.timeStamp));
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
    IRIS.track();
    writeAddress();
  }

  // event가 있으면 그 행사 묶음을, genre가 있으면 그 장르의 사진 전부를, 둘 다 없으면 첫 화면의 사진을 놓습니다.
  // photo는 사진 번호(p.n)이고, 없으면 첫 사진에서 시작합니다.
  function setCollection({ event, genre, photo }) {
    eventId = event;
    genreName = genre;
    photos = event ? eventPhotos(event) : genre ? genrePhotos(genre) : homePhotos();
    shots = photos.filter((p) => !p.end).length;
    if (event) document.title = `${EVENTS.find((e) => e.id === event).title} — EUNHOO KIM`;
    if (genre) document.title = `${genre} — EUNHOO KIM`;
    buildCats();
    index = Math.max(0, photos.findIndex((p) => p.n === photo));
    previewIndex = -1;
    announced = -1;
    buildSlides();
    buildList();
    el.grid.replaceChildren(); // 격자는 처음 열 때 만듭니다: 숨은 격자 사진이 첫 화면 사진보다 먼저 받아지지 않게 합니다
    layout();
    slides.forEach((slide, i) => { if (!photos[i].end) fillSource(slide.firstChild, photos[i], true); });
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
    HL.setReducedMotion(!on); // 장르 끝 칸의 선 그림도 같이 멈춥니다
    el.motion.textContent = `Motion:[${on ? 'On' : 'Off'}]`;
  }

  // 흑백이 기본이고, 켜면 가운데 사진과 격자·목록이 원래 색으로 보입니다.
  function toggleColor() {
    const on = el.color.getAttribute('aria-pressed') !== 'true'; // data-color는 다 열린 뒤에 바뀌므로, 여는 중에 다시 눌러도 맞는 단추 값을 봅니다
    el.color.textContent = `Color:[${on ? 'On' : 'Off'}]`;
    el.color.setAttribute('aria-pressed', String(on));
    const centre = slides[index];
    IRIS.toggle(view === 'slider' && centre && !photos[index].end ? centre : null, on);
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

  /* ---------- 들어가는 화면 ---------- */

  function runIntro() {
    const watched = slides.slice(index, index + 1).map((s) => s.querySelector('img')).filter(Boolean); // 처음 보일 사진 한 장만 기다립니다
    let shown = 0;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      el.introCount.textContent = '100';
      setTimeout(() => IRIS.reveal(el.intro), motionOn ? INTRO_HOLD : 0);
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
    el.strip.addEventListener('click', (e) => {
      const button = e.target.closest('button[data-next]');
      if (button) jumpToGenre(button.dataset.next);
    });
    // 탭 키로 장르 끝 칸의 링크·단추에 오면 그 칸을 가운데로 옮깁니다. 브라우저가 숨은 가로 스크롤을 만들면 되돌립니다.
    el.strip.addEventListener('focusin', (e) => {
      el.slider.scrollLeft = 0;
      const item = e.target.closest('[data-i]');
      if (item && Number(item.dataset.i) !== index) moveTo(Number(item.dataset.i), SPRING_STEP, 0);
    });
    el.color.addEventListener('click', toggleColor);
    el.motion.addEventListener('click', () => setMotion(!motionOn));
    reduceQuery.addEventListener('change', (e) => setMotion(!e.matches));
    openFrom(el.grid);
    openFrom(el.list);
    bindHoverInfo(el.grid, showInfo, true);
    bindHoverInfo(el.list, (i) => { showInfo(i); showPreview(i); }, false);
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
    setCollection(placeOf(address));
    setView(address.view);
    requestAnimationFrame(() => root.classList.add('is-ready'));
    runIntro();
  }

  init();
})();
