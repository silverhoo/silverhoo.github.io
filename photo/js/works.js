/* Works: 장르마다 사진을 격자로 묶습니다(nadavkander.com/film의 배치만 따름). 행사는 행사 묶음마다 한 칸이고, 누르면 그 묶음이 열립니다. */
(function () {
  'use strict';

  const GENRES = Object.freeze(['LANDSCAPE', 'STILL LIFE', 'EVENT', 'PORTRAIT']); // js/app.js와 같은 순서
  const KO = Object.freeze({ LANDSCAPE: '풍경', 'STILL LIFE': '정물', EVENT: '행사', PORTRAIT: '인물' });
  const photos = Object.freeze((window.PHOTOS || []).filter((p) => p && p.thumb && p.w > 0 && p.h > 0));
  const events = Object.freeze(window.EVENTS || []);
  const main = document.getElementById('works');

  // 예: 2025.09.26–27, 2025.05.26–05.31, 2024.11.21
  function dateRange(list) {
    const dates = list.map((p) => p.date).sort();
    const [first, last] = [dates[0], dates[dates.length - 1]];
    if (first === last) return first;
    if (first.slice(0, 7) === last.slice(0, 7)) return `${first}–${last.slice(8)}`;
    return first.slice(0, 4) === last.slice(0, 4) ? `${first}–${last.slice(5)}` : `${first}–${last}`;
  }

  function tile(href, p, title, note) {
    const link = document.createElement('a');
    link.className = 'work';
    link.href = href;
    const image = new Image(p.w, p.h);
    image.src = p.thumb;
    image.alt = '';
    image.loading = 'lazy';
    image.decoding = 'async';
    const caption = document.createElement('p');
    caption.className = 'work-cap label';
    const name = document.createElement('span');
    name.textContent = title;
    caption.append(name);
    if (note) {
      const small = document.createElement('span');
      small.className = 'work-note';
      small.textContent = note;
      caption.append(small);
    }
    link.append(image, caption);
    return link;
  }

  // 행사 묶음의 대표 사진은 첫 화면에도 있는 사진 가운데 가장 최근 것입니다.
  function eventItems() {
    const grouped = events
      .map((e) => ({ e, list: photos.filter((p) => p.event === e.id) }))
      .filter(({ list }) => list.length)
      .map(({ e, list }) => ({
        date: list[0].date,
        node: tile(`./?event=${encodeURIComponent(e.id)}`, list.find((p) => p.home !== false) || list[0],
          e.title, `${dateRange(list)} · ${list.length}장`),
      }));
    const single = photos
      .filter((p) => p.category === 'EVENT' && !p.event && p.home !== false)
      .map((p) => ({ date: p.date, node: tile(`./?photo=${p.n}`, p, p.date, '') }));
    return [...grouped, ...single].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }

  function genreItems(genre) {
    if (genre === 'EVENT') return eventItems();
    return photos
      .filter((p) => p.category === genre && p.home !== false)
      .map((p) => ({ date: p.date, node: tile(`./?photo=${p.n}`, p, p.date, '') }));
  }

  function section(genre) {
    const items = genreItems(genre);
    if (!items.length) return null;
    const block = document.createElement('section');
    block.className = 'genre';
    block.setAttribute('aria-labelledby', `genre-${genre.replace(' ', '-')}`);
    const head = document.createElement('h2');
    head.className = 'genre-head label';
    head.id = `genre-${genre.replace(' ', '-')}`;
    const ko = document.createElement('span');
    ko.textContent = KO[genre];
    head.append(`${genre}(${items.length})`, ko);
    const grid = document.createElement('div');
    grid.className = 'works-grid';
    grid.append(...items.map((item) => item.node));
    block.append(head, grid);
    return block;
  }

  main.replaceChildren(...GENRES.map(section).filter(Boolean));
})();
