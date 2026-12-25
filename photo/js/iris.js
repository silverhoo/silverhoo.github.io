/* 들어가는 화면을 조리개 모양으로 여는 것과 노이즈, 휴대폰의 메뉴. 네 페이지가 같이 씁니다.
   노이즈는 늘 깔려 있지 않고, 성긴 점 한 무리가 가끔 아무 데나 약하게 떴다 사라집니다. */
(function () {
  'use strict';

  const BLADES = 7;
  const TURN = (Math.PI * 2) / BLADES;
  const BULGE = 0.045;          // 날의 휜 정도: 넓게 열수록 둥글게 보입니다
  const TWIST = 0.6;            // 열리면서 날이 도는 각(라디안)
  const TWIST_PX = 190;         // 반지름이 이만큼 열리면 다 돕니다
  const REVEAL_MS = 900;        // 들어가는 화면이 열리는 시간
  const POP_GAP = [1200, 3200]; // 노이즈가 뜨는 간격(ms). POP_MS보다 길어 한 번에 한 무리만 뜹니다
  const POP_MS = [240, 420];    // 떠 있는 시간
  const POP_SIZE = [140, 320];  // 한 무리의 폭과 높이(px)
  const POP_PEAK = [45, 75];    // 처음 뜰 때의 진하기(%)

  const SVG = 'http://www.w3.org/2000/svg';
  const root = document.documentElement;
  const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const calm = () => (root.dataset.motion ? root.dataset.motion === 'off' : reduceQuery.matches); // Motion 단추가 있는 첫 화면은 단추를, 나머지는 기기 설정을 따릅니다
  const between = ([lo, hi]) => Math.round(lo + Math.random() * (hi - lo));
  const easeInOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - ((2 - 2 * t) ** 3) / 2);

  const grain = document.createElement('div');
  grain.className = 'grain';
  grain.setAttribute('aria-hidden', 'true');
  document.body.append(grain);

  // 일곱 날 조리개의 구멍
  function hole(cx, cy, radius) {
    const twist = (1 - Math.min(radius / TWIST_PX, 1)) * TWIST;
    const c = Array.from({ length: BLADES }, (_, i) => {
      const a = i * TURN - Math.PI / 2 + twist;
      return [cx + radius * Math.cos(a), cy + radius * Math.sin(a)];
    });
    const at = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
    const bend = (p, q) => [cx + ((p[0] + q[0]) / 2 - cx) * (1 + BULGE), cy + ((p[1] + q[1]) / 2 - cy) * (1 + BULGE)];
    return `M${at(c[0])}${c.map((p, i) => { const q = c[(i + 1) % BLADES]; return `Q${at(bend(p, q))} ${at(q)}`; }).join('')}Z`;
  }

  // 들어가는 화면의 검은 막을 가운데에서 조리개 모양으로 엽니다.
  function reveal(cover) {
    if (calm()) { cover.classList.add('is-done'); return; }
    const { innerWidth: w, innerHeight: h } = window;
    const full = Math.hypot(w, h) / 2 / Math.cos(TURN / 2) + 2;
    const svg = document.createElementNS(SVG, 'svg'); // 열리는 가장자리의 가는 선
    const edge = document.createElementNS(SVG, 'path');
    svg.setAttribute('class', 'iris');
    svg.setAttribute('aria-hidden', 'true');
    svg.append(edge);
    document.body.append(svg);
    const start = performance.now();
    const open = (now) => {
      const t = Math.min(Math.max((now - start) / REVEAL_MS, 0), 1);
      if (t === 1) {
        cover.classList.add('is-done');
        svg.remove();
        return;
      }
      const shape = hole(w / 2, h / 2, full * easeInOut(t));
      cover.style.clipPath = `path(evenodd, "M0 0H${w}V${h}H0Z${shape}")`;
      edge.setAttribute('d', shape);
      requestAnimationFrame(open);
    };
    requestAnimationFrame(open);
  }

  // 성긴 점 한 무리가 톡 떴다가, 필름 세 장이 지나듯 점 자리를 바꾸며 흐려집니다. 움직임을 끄면 뜨지 않습니다.
  function pop() {
    setTimeout(pop, between(POP_GAP));
    if (calm()) return;
    const [w, h] = [between(POP_SIZE), between(POP_SIZE)];
    const peak = between(POP_PEAK) / 100;
    grain.style.cssText = `width:${w}px;height:${h}px;left:${between([0, root.clientWidth]) - (w >> 1)}px;top:${between([0, root.clientHeight]) - (h >> 1)}px`;
    grain.animate([1, 0.65, 0.35, 0].map((share) => ({ opacity: peak * share, backgroundPosition: `${between([0, w])}px ${between([0, h])}px`, easing: 'step-end' })), between(POP_MS));
  }
  setTimeout(pop, between(POP_GAP));

  // 메뉴를 열고 닫는 일은 popover가 합니다. 메뉴의 링크로 나갔다가 뒤로 왔을 때, 보기를 바꿀 때, 접는 휴대폰을 펴서 넓은 화면이 됐을 때만 닫아 줍니다.
  const closeMenu = () => document.getElementById('menu').hidePopover?.();
  window.addEventListener('pageshow', (e) => { if (e.persisted) closeMenu(); });
  document.querySelector('.views')?.addEventListener('click', closeMenu); // 메뉴 밖을 눌러도 저절로 닫지 않는 iOS 18.2까지의 사파리
  matchMedia('(max-width: 760px), (max-height: 480px)').addEventListener('change', closeMenu); // style.css의 휴대폰 배치와 같은 조건

  window.IRIS = Object.freeze({ reveal });
})();
