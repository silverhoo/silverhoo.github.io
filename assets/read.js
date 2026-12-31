'use strict';
// 지금 읽는 절을 차례에서 굵게 보인다. 이 파일이 없어도 차례는 눌러서 쓸 수 있다.
const links = [...document.querySelectorAll('.toc a')];
const heads = links.map((a) => document.getElementById(a.hash.slice(1)));
const mark = () => {
  const now = Math.max(0, heads.findLastIndex((h) => h.getBoundingClientRect().top < innerHeight * 0.35));
  links.forEach((a, i) => (i === now ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
};
addEventListener('scroll', () => requestAnimationFrame(mark), { passive: true });
mark();
