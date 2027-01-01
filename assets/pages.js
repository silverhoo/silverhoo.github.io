'use strict';
// 안쪽 쪽의 손과 움직임. 이 파일이 없어도 글과 그림은 모두 보인다.
const all = (q, el = document) => [...el.querySelectorAll(q)];

// 작업 소개: 지금 읽는 단계의 단추에 색을 깐다
const steps = document.querySelector('.steps');
if (steps) {
  const links = all('a', steps);
  const mark = (id) => links.forEach((a) => {
    const on = a.hash === `#${id}`;
    on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
    if (!on) return;
    steps.style.setProperty('--x', `${a.offsetLeft}px`);
    steps.style.setProperty('--w', `${a.offsetWidth}px`);
    steps.scrollTo({ left: a.offsetLeft - (steps.clientWidth - a.offsetWidth) / 2 });
  });
  const now = () => steps.querySelector('[aria-current]')?.hash.slice(1) ?? 'top';
  const seen = new IntersectionObserver((list) => list.forEach((e) => e.isIntersecting && mark(e.target.id)), { rootMargin: '-40% 0px -59% 0px' });
  links.forEach((a) => seen.observe(document.querySelector(a.hash)));
  mark('top');
  document.fonts.addEventListener('loadingdone', () => mark(now()));
  addEventListener('resize', () => mark(now()));
}

// 회고: 표지에 손을 올리면 덱의 앞장이 차례로 넘어간다
const FLIP = 680; // 한 장을 보이는 시간(ms)
all('.deck-row').forEach((row) => {
  const pages = all('.covers img', row);
  let at = 0, timer = null;
  const show = (i) => { pages[at].classList.remove('on'); at = i; pages[at].classList.add('on'); };
  const play = () => {
    if (timer || pages.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    pages.forEach((img) => { img.loading = 'eager'; });
    timer = setInterval(() => show((at + 1) % pages.length), FLIP);
  };
  const stop = () => { clearInterval(timer); timer = null; show(0); };
  row.addEventListener('pointerenter', play);
  row.addEventListener('pointerleave', stop);
  row.addEventListener('focusin', play);
  row.addEventListener('focusout', stop);
});

// 포트폴리오: 고른 작업을 주소(?p=nest,cup)에 남긴다
const picks = document.querySelector('.picks');
if (picks) {
  const boxes = all('input', picks);
  const asked = new URLSearchParams(location.search).get('p')?.split(',') ?? [];
  if (boxes.some((b) => asked.includes(b.value))) boxes.forEach((b) => { b.checked = asked.includes(b.value); });
  const apply = () => {
    const on = boxes.filter((b) => b.checked).map((b) => b.value);
    all('.sheets [data-slug]').forEach((el) => { el.hidden = !on.includes(el.dataset.slug); });
    history.replaceState(null, '', on.length === boxes.length ? location.pathname : `?p=${on.join(',')}`);
  };
  picks.addEventListener('change', apply);
  apply();
}
all('[data-print]').forEach((b) => b.addEventListener('click', () => print()));
