# silverhoo.github.io

김은후의 개인 사이트입니다. 첫 페이지에서 Enter를 누르거나 아래로 굴리면 네 자아(프로젝트, 개인 활동, 사진가, 헬스)의 문이 나오고, 프로젝트 문으로 들어가면 작품이 걸린 전시장을 걸으며 봅니다. GitHub Pages로 배포합니다.

## 고치는 곳

글은 모두 `content/`에 있습니다. 고친 뒤 `python3 tools/build.py`를 돌리면 쪽이 다시 만들어지고, 비어 있는 칸을 알려 줍니다.

| 하려는 일 | 고칠 파일 |
|---|---|
| 작업 글을 고치거나 새로 쓰기 | `content/work/<이름>.toml` |
| 작업 소개 쪽을 줄글로 길게 쓰기 | `content/read/<이름>.md` (그림은 `assets/read/<이름>/`). 있으면 소개 쪽만 이 글로 바뀝니다. 도식은 `content/read/<이름>/`에 둡니다(표시법은 `tools/read.py` 머리) |
| 작업의 차례를 바꾸기 | `content/site.toml`의 `works` |
| 자아의 이름, 자아마다 들어갈 작업 | `content/selves.toml` |
| 작업을 잠시 내리기 | 그 작업 파일 맨 위에 `hidden = true` |
| 소개 문장, 소속, 이력, 수상, 연락처 | `content/site.toml` |
| 활동, 관심사, 근황, 앞으로 할 것 | `content/activity.toml` |
| 작업 그림 | `assets/work/`에 넣고 작업 파일의 `file`에 이름을 적습니다 |

작업 파일 하나에서 첫 화면의 카드와 펼친 내용, 소개 쪽, 포트폴리오 한 장, CV 한 줄이 함께 나옵니다. 새 작업을 더할 때는 `content/work/nest.toml`을 베껴 시작하고, `content/site.toml`의 `works`와 `content/selves.toml`의 자아 하나에 이름을 적습니다. 전시장에 걸 그림 다섯 장(`<이름>-wide`, `<이름>-tall`, `wide-<이름>`, `tall-<이름>`, `thumb-<이름>`.avif)도 `assets/home/`에 있어야 쪽이 만들어집니다.

첫 화면에서 사진가를 누르면 사진 사이트(`/photo/`)로 바로 갑니다. 사진 장수는 `photo/js/photos.js`에서 읽습니다.

## 작업 그림

작업 파일에서 그림에 관한 칸은 아래와 같습니다.

| 칸 | 뜻 |
|---|---|
| `[picture]`의 `file`, `alt` | 대표 그림과 그 설명 |
| `near` | 그림 틀 안에 놓는, 더 당겨 자른 그림. 없으면 `file`을 씁니다. 크게 볼 때는 늘 `file`이 나옵니다 |
| `ground` | 그림의 바탕색. 그림 틀도 이 색으로 채웁니다 |
| `cut = true` | 바탕을 오려 낸 그림(투명한 webp) |
| `stand` | `"fill"`은 틀을 가득 채우는 사진, `"sits"`는 아래가 잘려 틀의 바닥에 붙이는 그림 |
| `[[point.shot]]` | 과정 그림. 바탕이 어두운 그림은 `ground`를 적으면 틀이 같은 색이 됩니다 |
| `[board]` | 제품 화면을 보일 수 없는 작업에서 `[picture]` 대신 쓰는 구조 그림 |

## 구조

```
index.html  work/  activity/  portfolio/  cv/     만들어진 쪽 (직접 고치지 않습니다)
content/                                          글
assets/parts.css  panels.css                      색, 글자, 부품
assets/home.css  home.js  intro.js  data.js       첫 화면 (data.js 는 만들어진 파일)
assets/home/                                      첫 화면의 그림과 움직임
assets/parts.js  panels.js  roam.css  roam.js     앞 첫 화면의 파일 (지금은 쓰지 않습니다)
assets/pages.css  pages.js  print.css             소개·활동·회고 쪽, 포트폴리오와 CV
assets/read.css  read.js  read/                   줄글로 읽는 소개 쪽과 그 그림
assets/me/  photo/  work/                         캐릭터, 줄인 사진, 작업 그림
photo/                                            사진 사이트
projects/retro/                                   회고 덱 (index.html 은 만들어진 쪽)
projects/creativity/                              창의성과 AI
viewer/                                           덱 보기 (PDF.js)
tools/build.py  parts.py  selves.py  pages.py  read.py  sheets.py     쪽을 만드는 도구
tools/check.py                                    깨진 링크와 없는 그림 찾기
tools/sync.py                                     맥 폴더의 덱을 projects/ 로 옮기는 도구
```

색은 `assets/parts.css` 맨 위에 자아마다 한 벌씩 적혀 있습니다. 글자색과 바탕색의 대비는 4.5:1 이상으로 고릅니다.

## 올리는 순서

```
python3 tools/build.py
python3 tools/check.py
git add -A && git commit && git push
```

푸시하면 배포가 준비되고, 저장소의 github-pages 환경에서 승인하면 반영됩니다.

## 덱을 옮길 때

`python3 tools/sync.py retro`는 `sources.local.yml`에 적은 맥 폴더에서 덱을 가져옵니다. 공개하지 않는 덱은 그 파일의 `exclude`에 적습니다. `--force`는 옮긴 뒤에 손본 덱까지 원본으로 덮어쓰므로, 쓰기 전에 맥 폴더의 원본을 먼저 확인합니다.

## 필요한 것

쪽 만들기와 점검은 파이썬 3.11 이상이면 됩니다. 덱 옮기기에는 PyYAML, Pillow, poppler가 필요하고, Ghostscript와 LibreOffice는 있으면 씁니다.
