/* Works: 행사를 뺀 장르마다 사진을 격자로 묶습니다(nadavkander.com/film의 배치만 따름).
   행사 사진은 events.html(main의 data-list="events")에만 행사 묶음마다 한 칸씩 놓고, 누르면 그 묶음이 열립니다. */
(function () {
  'use strict';

  const GENRES = Object.freeze(['EVENT', 'PORTRAIT', 'STILL LIFE', 'LANDSCAPE']); // js/app.js와 같은 순서
  const KO = Object.freeze({ EVENT: '행사', PORTRAIT: '인물', 'STILL LIFE': '일상', LANDSCAPE: '풍경' });
  const photos = Object.freeze((window.PHOTOS || []).filter((p) => p && p.thumb && p.w > 0 && p.h > 0));
  const events = Object.freeze(window.EVENTS || []);
  const main = document.getElementById('works');
  const slug = (name) => name.toLowerCase().replace(' ', '-'); // js/app.js의 주소 값과 같습니다
  const photoHref = (p) => `./?genre=${slug(p.category)}&photo=${p.n}`; // 그 장르 전체 보기에서 이 사진부터 봅니다
  const byDate = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0); // 최근 것부터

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
    const print = document.createElement('span');
    print.className = 'print';
    print.append(image);
    link.append(print, caption);
    return link;
  }

  // 행사 묶음의 대표 사진은 그 행사의 first(js/events.js)에 적은 사진입니다. first가 없으면 장르 전체 보기에도
  // 보이는 사진 가운데 가장 최근 것, 그런 사진도 없으면 가장 최근 사진이고, last에 적은 사진은 대표로 쓰지 않습니다.
  function eventGroups() {
    return events
      .map((e) => ({ e, list: photos.filter((p) => p.event === e.id) }))
      .filter(({ list }) => list.length)
      .map(({ e, list }) => {
        const own = list.filter((p) => !(e.last || []).includes(p.n));
        const cover = list.find((p) => p.n === e.first) || own.find((p) => p.home !== false) || own[0] || list[0];
        return {
          date: list[0].date,
          node: tile(`./?event=${encodeURIComponent(e.id)}`, cover, e.title, `${dateRange(list)} · ${list.length}장`),
        };
      });
  }

  function genreItems(genre) {
    return photos
      .filter((p) => p.category === genre && p.home !== false)
      .map((p) => ({ date: p.date, node: tile(photoHref(p), p, p.date, '') }));
  }

  function section(genre, items) {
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

  // 행사 사진은 Events에만 놓아 Works와 겹치지 않게 합니다(12월 20일 은후 님 요청).
  main.replaceChildren(...(main.dataset.list === 'events'
    ? [section('EVENT', eventGroups().sort(byDate))]
    : GENRES.filter((genre) => genre !== 'EVENT').map((genre) => section(genre, genreItems(genre)))).filter(Boolean));
})();
