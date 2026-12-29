"use strict";
// 컴포넌트를 그리는 함수. 첫 화면(home.js, panels.js)이 쓴다. 안쪽 쪽은 같은 이름의 것을 tools/parts.py 가 그린다.

const lone = (s) => s.replace(/(^|[\s(‘“])([가-힣]) (?=[가-힣])/g, "$1$2\u00a0"); // 한 글자 낱말을 뒷말에 붙인다
const esc = (s) => lone(lone(String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c])
  .replace(/[’”)%](?=[가-힣])/g, "$&\u2060") // 닫는 부호와 조사 사이에서 줄이 바뀌지 않게 붙인다
  .replace(/ (?=[가-힣](?:[,.]|$))/g, "\u00a0"))); // 문장 끝의 한 글자 낱말은 앞말에 붙인다
const clauses = (s) => esc(s).replace("정보 흐름", "정보\u00a0흐름").replace(/, /g, ",\n").split("\n").map((t) => `<span>${t}</span>`).join(""); // 쉼표마다 줄을 바꾼다

const ICON = { right: "M5 12h14M13 6l6 6-6 6", left: "M19 12H5M11 6l-6 6 6 6", up: "M12 19V5M6 11l6-6 6 6", down: "M12 5v14M6 13l6 6 6-6", close: "M6 6l12 12M18 6L6 18" };
const icon = (name) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[name]}"/></svg>`;

const TOYS = window.DATA.toys; // 캐릭터마다 눈의 자리, 눈높이, 머리 위의 빈 높이. tools/parts.py 에 적혀 있다
const still = (id) => `<img src="/assets/me/${id}.avif" width="1410" height="1410" alt="" decoding="async">`;
const Toy = (id, more = "") => `<span class="toy ${more}" data-toy="${id}" style="--ey:${TOYS[id].level};--head:${TOYS[id].head}">${still(id)}<i style="${["left", "top", "width", "height"].map((k, n) => `${k}:${TOYS[id].eyes[n]}%`).join(";")};background-image:url(/assets/me/${id}-eyes.avif)"></i></span>`;
const Face = (id) => `<img class="face" src="/assets/me/${id}-face.webp" width="120" height="120" alt="">`;

const Tag = (s, more = "") => `<span class="tag ${more}">${/mini/.test(more) ? "" : `<img src="/assets/me/${s.id}-prop.avif" width="320" height="320" alt="">`}${esc(s.name)}</span>`;
const Chips = (list, more = "") => { const l = list.filter(Boolean); return l.length ? `<span class="chips ${more}">${l.map((t) => `<span class="chip">${esc(t)}</span>`).join("")}</span>` : ""; };
const Btn = (href, label, more = "", dir = "right") => `<a class="btn ${more}" href="${href}">${esc(label)}<i>${icon(dir)}</i></a>`;
const DotBtn = (href, label, dir, more = "") => `<a class="dot-btn ${more}" href="${href}" aria-label="${esc(label)}">${icon(dir)}</a>`;
const Tile = (s, href) => `<a class="tile" data-tone="${s.id}" data-self="${s.id}" href="${href}"><span class="peek">${Toy(s.id)}</span>${Tag(s, "mini")}</a>`;
const Bubble = (html, more = "") => `<div class="bubble ${more}">${html}</div>`;
const Blocks = (list, more = "") => { const l = list.filter(([, v]) => v); return l.length ? `<dl class="blocks ${more}" style="--n:${l.length}">${l.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>` : ""; };

const image = (a, alt, more = "") => `<img src="${a.src}" width="${a.w}" height="${a.h}" alt="${esc(alt)}" ${more}>`;
const Frame = (a, alt, { near, stand = "", note, cover } = {}) => `<figure class="frame ${stand ?? ""} ${a.cut ? "tint" : ""}"${a.ground ? ` style="--ground:${a.ground}"${/^#[0-7]/.test(a.ground) ? " data-full" : ""}` : ""}><div class="mat"${cover ? ` data-cover="${cover}"` : ""}>
<button type="button" class="zoom" data-zoom="${a.src}" aria-label="크게 보기: ${esc(alt)}">${image(near ?? a, "")}</button></div>${note ? `<figcaption>${esc(note)}</figcaption>` : ""}</figure>`;

// 작업을 대신하는 그림. 그림이 없으면 그 작업에 이미 있는 말을 놓는다
function Cover(i, words) {
  const src = i.type === "photo" ? i.photos[0].src : i.type === "deck" ? i.book.cover : i.type === "list" ? i.cover : (i.picture?.near ?? i.picture)?.src;
  const name = ` data-cover="${i.id}"`;
  if (src) return `<span class="cover ${i.picture?.cut ? "sits" : /photo|list/.test(i.type) ? "pic" : ""}"${name}><img src="${src}" alt="" loading="lazy" decoding="async"></span>`;
  const list = words ?? i.board?.steps.map(([a]) => a) ?? i.areas?.map((a) => a.title) ?? [i.line];
  return `<span class="cover word ${list.length > 1 ? "" : "one"}"${name}>${list.map((w) => `<i>${esc(w)}</i>`).join("")}</span>`;
}
// 석 장까지만 펼친다. 처음 것이 앞 가운데에 서고, 가운데 것과 끝 것이 뒤 양옆에 선다
const spread = (l) => (l.length > 2 ? [[l[l.length >> 1], -1], [l.at(-1), 1], [l[0], 0]] : l.map((i, n) => [i, n - (l.length - 1) / 2]));
const Fan = (items, href) => `<a class="fan" href="${href}" tabindex="-1" aria-hidden="true">${spread(items).map(([i, k]) => Cover(i, [i.title]).replace('class="cover', `style="--k:${k}" class="cover`)).join("")}</a>`;
const Work = (i, href, { tall, tone } = {}) => `<a class="work ${tall ? "tall" : ""}" ${tone ? `data-tone="${tone}"` : ""} data-item="${i.id}" href="${href}">${Cover(i)}
<span class="txt"><b class="t3" data-name="${i.id}">${esc(i.title)}</b>${/work|deck/.test(i.type) ? `<span>${esc(i.line)}</span>` : ""}${tall ? "" : Chips([i.kind, i.period])}</span>${tall ? Face(tone) : `<i class="dot-btn">${icon("right")}</i>`}</a>`;
const Steps = (list, href) => `<ol class="steps ${list[0].thumb ? "thumbs" : ""}">${list.map((p, n) => `<li><a href="${href(n)}" data-step="${n}">${p.thumb ? `<img src="${p.thumb}" alt="${esc(p.name)}">` : esc(p.name)}</a></li>`).join("")}</ol>`;
