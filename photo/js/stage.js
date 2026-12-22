/* 선 그림(js/lens.js)을 화면에 올립니다. lens.js가 hairline()으로 그림을 넘기면 받아 두고, 페이지가 mountLens(자리, 조리개 값이 바뀔 때)로 부릅니다. */
window.hairline = ({ name, range, mount }) => {
  window.mountLens = (stage, onRead) => {
    HL.inject(document);
    stage.setAttribute('data-hairline', name);
    const svg = HL.mk('svg', { viewBox: '0 0 400 320', 'aria-hidden': 'true' }, stage);
    const read = { set textContent(value) { onRead(value === 'rest' ? 'f/4' : value); } }; // 손대지 않은 그림은 f/4로 열려 있습니다
    return mount({ stage, svg, read }, range[1]);
  };
};
