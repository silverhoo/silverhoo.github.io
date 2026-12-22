/* 사진의 색. 켜진 채로 시작하고, 첫 화면에서 가운데 사진이나 Color를 눌러 끄면 모두 흑백이 됩니다.
   끈 것은 그 탭에서 다른 페이지로 가거나 뒤로 와도 이어지고, 사이트에 새로 들어오면 다시 켜져 있습니다. */
(function () {
  'use strict';

  const root = document.documentElement;
  const button = document.getElementById('colorToggle'); // 첫 화면에만 있습니다
  let on = true;

  function show() {
    root.dataset.color = on ? 'on' : 'off';
    if (!button) return;
    button.textContent = `Color:[${on ? 'On' : 'Off'}]`;
    button.setAttribute('aria-pressed', String(on));
  }

  function toggle() {
    on = !on;
    try { sessionStorage.setItem('color', on ? 'on' : 'off'); } catch { /* 저장을 막은 브라우저에서는 이 페이지에서만 바뀝니다 */ }
    show();
  }

  function recall() {
    try { on = sessionStorage.getItem('color') !== 'off'; } catch { /* 저장을 막은 브라우저에서는 페이지마다 켜진 채로 시작합니다 */ }
    show();
  }

  if (button) button.addEventListener('click', toggle);
  window.addEventListener('pageshow', recall); // 뒤로 와서 멈춰 둔 화면이 그대로 나올 때도 맞춥니다
  recall();

  window.COLOR = Object.freeze({ toggle });
})();
