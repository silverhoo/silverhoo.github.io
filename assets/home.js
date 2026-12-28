// 번호 줄의 동그라미와 지금 번호, 겹쳐 쌓이는 낱장, 사진 고르기, 끊긴 선 잇기, 회고 표지 넘기기, 포트폴리오 고르기.
// 이 파일이 없어도 글과 그림, 링크는 모두 보인다.
(() => {
  const root = document.documentElement;
  const page = document.body;
  const all = (sel, from = document) => [...from.querySelectorAll(sel)];
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const READ_AT = 0.45; // 화면 위에서 이만큼 내려온 높이에 걸린 것을 지금 번호로 본다
  const DARK_AT = 0.62; // 사진이 이 높이까지 올라오면 번호 줄과 메뉴도 어두워진다

  // ── 번호 줄 ──
  const rail = document.querySelector('.rail');
  const dot = rail && rail.querySelector('.dot');
  const links = new Map(rail ? all('a', rail).map((a) => [a.dataset.to, a]) : []);
  const marks = all('[data-k]');
  const photos = marks.find((m) => m.dataset.tone === 'dark');
  const theme = document.querySelector('meta[name="theme-color"]');
  const start = rail && rail.querySelector('a[aria-current]');
  const first = start ? start.dataset.to : marks.length ? marks[0].dataset.k : null;
  let here = null;

  function place(key, jump) {
    const link = links.get(key);
    if (!link) return;
    const n = link.querySelector('.n').getBoundingClientRect();
    const box = dot.parentElement.getBoundingClientRect();
    links.forEach((a) => a.classList.toggle('under', a === link));
    dot.classList.toggle('move', !jump);
    dot.style.backgroundColor = link.style.getPropertyValue('--tone');
    dot.style.transform = `translate(${n.left - box.left + (n.width - dot.offsetWidth) / 2}px, ${n.top - box.top + (n.height - dot.offsetHeight) / 2}px)`;
    dot.classList.add('set');
  }

  function reach(key) {
    if (key === here) return;
    const jump = here === null;
    here = key;
    page.dataset.at = key;
    links.forEach((a, k) => {
      a.classList.toggle('here', k === key);
      if (k === key) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
    marks.forEach((s) => s.classList.toggle('on', s.dataset.k === key));
    place(key, jump);
    const link = links.get(key);
    if (link && rail.scrollWidth > rail.clientWidth) {
      const mid = link.offsetLeft + link.offsetWidth / 2 - rail.clientWidth / 2;
      rail.scrollTo({ left: mid, behavior: jump || still.matches ? 'auto' : 'smooth' });
    }
  }

  function read() {
    const line = innerHeight * READ_AT;
    let key = first;
    for (const s of marks) {
      if (s.getBoundingClientRect().top > line) break;
      key = s.dataset.k;
    }
    const last = marks[marks.length - 1];
    if (photos && scrollY < innerHeight * 0.05) key = first; // 맨 위에서는 첫 낱장이 이미 보여도 소개를 읽는 중이다
    if (photos && scrollY + innerHeight >= root.scrollHeight - 4) key = last.dataset.k;
    reach(key);
    if (!photos) return;
    const dark = photos.getBoundingClientRect().top <= innerHeight * DARK_AT;
    if (dark === (root.dataset.tone === 'dark')) return;
    if (dark) root.dataset.tone = 'dark';
    else delete root.dataset.tone;
    theme.content = dark ? '#0a0a0a' : '#ffffff';
  }

  if (rail && first) {
    let waiting = false;
    const ask = () => {
      if (waiting) return;
      waiting = true;
      requestAnimationFrame(() => { waiting = false; read(); });
    };
    addEventListener('scroll', ask, { passive: true });
    addEventListener('resize', () => { read(); place(here, true); });
    read();
    if (document.fonts) document.fonts.ready.then(() => place(here, true));
  }

  // ── 낱장 ── 다음 낱장에 덮인 곳에 키보드 초점이 가면 그 낱장을 제자리로 부른다
  all('.leaves > .leaf').forEach((leaf) => leaf.addEventListener('focusin', (e) => {
    if (e.target.matches(':focus-visible')) leaf.previousElementSibling.scrollIntoView({ behavior: 'instant' });
  }));

  // 여덟 작업의 표에서 줄에 손을 올리면 그 번호가 켜진다
  all('.row').forEach((row) => {
    const link = links.get(row.dataset.to);
    const mark = (on) => link && link.classList.toggle('here', on);
    row.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') mark(true); });
    row.addEventListener('pointerleave', () => mark(false));
    row.addEventListener('focus', () => mark(true));
    row.addEventListener('blur', () => mark(false));
  });

  // ── 사진 ── 왼쪽 작은 사진에 손을 올리면 오른쪽에 크게 보인다. 큰 판이 올 때까지 작은 판을 늘려 둔다
  all('.is-photo').forEach((leaf) => {
    const big = leaf.querySelector('.big');
    const img = big.querySelector('img');
    const picks = all('.strip a', leaf);
    const show = (a) => {
      if (a.classList.contains('on')) return;
      picks.forEach((b) => b.classList.toggle('on', b === a));
      big.href = a.href;
      img.src = a.querySelector('img').src;
      const full = new Image();
      full.onload = () => { if (a.classList.contains('on')) img.src = full.src; };
      full.src = a.dataset.big;
    };
    picks.forEach((a) => {
      a.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') show(a); });
      a.addEventListener('focus', () => show(a));
    });
  });

  if (page.classList.contains('home')) {
    requestAnimationFrame(() => requestAnimationFrame(() => page.classList.add('joined')));
    try { sessionStorage.seen = '1'; } catch { /* 저장을 막은 브라우저에서는 올 때마다 선이 이어지는 모습부터 보인다 */ }
  }

  // ── 작업 소개 ── 두 문장 가운데 하나를 고르면 그림이 그 상태로 바뀐다
  const turn = document.querySelector('.turn');
  if (turn) {
    const flow = turn.querySelector('.flow');
    const set = (state) => {
      flow.dataset.state = state;
      all('[data-set]', turn).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.set === state)));
    };
    set(still.matches ? 'new' : 'cut');
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      seen.disconnect();
      setTimeout(() => set('new'), 700);
    }, { rootMargin: '0px 0px -30% 0px' });
    if (!still.matches) seen.observe(flow);
    all('[data-set]', turn).forEach((b) => b.addEventListener('click', () => { seen.disconnect(); set(b.dataset.set); }));
  }

  // ── 회고 ── 표지에 손을 올리면 덱의 앞장이 넘어간다
  all('.deck').forEach((deck) => {
    const pages = all('.cover img', deck);
    let at = 0;
    let timer = null;
    const go = (i) => { pages[at].classList.remove('on'); at = i; pages[at].classList.add('on'); };
    const play = () => {
      if (still.matches || timer || pages.length < 2) return;
      pages.forEach((img) => { img.loading = 'eager'; });
      timer = setInterval(() => go((at + 1) % pages.length), 680);
    };
    const stop = () => { clearInterval(timer); timer = null; go(0); };
    deck.addEventListener('pointerenter', play);
    deck.addEventListener('pointerleave', stop);
    deck.addEventListener('focusin', play);
    deck.addEventListener('focusout', stop);
  });

  // ── 포트폴리오 ── 고른 작업을 주소(?p=req,cup)에 남긴다
  const pick = document.querySelector('.pick');
  if (pick) {
    const boxes = all('input', pick);
    const asked = new URLSearchParams(location.search).get('p');
    if (asked) {
      const want = asked.split(',');
      if (boxes.some((b) => want.includes(b.value))) boxes.forEach((b) => { b.checked = want.includes(b.value); });
    }
    const apply = () => {
      const on = boxes.filter((b) => b.checked).map((b) => b.value);
      all('.sheets [data-slug]').forEach((el) => { el.hidden = !on.includes(el.dataset.slug); });
      history.replaceState(null, '', on.length === boxes.length ? location.pathname : `?p=${on.join(',')}`);
    };
    pick.addEventListener('change', apply);
    apply();
  }
  all('[data-print]').forEach((b) => b.addEventListener('click', () => print()));
})();
