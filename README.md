# silverhoo.github.io

김은후의 개인 사이트입니다. 작업, 사진, 회고, 활동, 포트폴리오, CV가 한 번호 체계(0–23)로 이어집니다. GitHub Pages로 배포합니다.

## 고치는 곳

글은 모두 `content/`에 있습니다. 고친 뒤 `python3 tools/build.py`를 돌리면 쪽이 다시 만들어지고, 비어 있는 칸을 알려 줍니다.

| 하려는 일 | 고칠 파일 |
|---|---|
| 작업 글을 고치거나 새로 쓰기 | `content/work/<이름>.toml` |
| 작업을 더하거나 순서를 바꾸기 | `content/site.toml`의 `works`. 번호는 이 순서에서 나옵니다 |
| 작업을 잠시 내리기 | 그 작업 파일 맨 위에 `hidden = true` |
| 소개 문장, 소속, 이력, 수상, 연락처 | `content/site.toml` |
| 활동, 관심사, 근황, 앞으로 할 것 | `content/activity.toml` |
| 작업 그림 | `assets/work/`에 넣고 작업 파일의 `file`에 이름을 적습니다 |

작업 파일 하나에서 홈의 낱장과 표 한 줄, 소개 쪽, 포트폴리오 한 장, CV 한 줄이 함께 나옵니다. 사진 장수와 홈에 보이는 사진은 `photo/js/photos.js`와 `photo/js/home.js`에서 읽습니다.

## 작업의 색과 그림

작업 파일의 모양에 관한 칸은 아래와 같습니다. 새 작업을 더할 때는 `content/work/req.toml`을 베껴 시작합니다.

| 칸 | 뜻 |
|---|---|
| `tone`, `ink` | 작업의 바탕색과 그 위 글자색. 홈의 낱장, 번호 줄의 동그라미, 소개 쪽의 띠, 포트폴리오가 이 색을 씁니다. 두 색의 대비는 4.5:1 이상으로 고릅니다 |
| `broken`, `rebuilt` | 끊긴 곳과 다시 짠 구조. 큰 글자에서 줄을 바꿀 자리를 ` / `로 적습니다 |
| `[picture]`의 `file`, `alt` | 대표 그림과 그 설명 |
| `near` | 홈의 낱장과 포트폴리오에 놓는, 더 당겨 자른 그림. 없으면 `file`을 씁니다 |
| `fill` | 대표 그림의 바탕색. 자리가 그림보다 길 때 아래를 이 색으로 잇습니다 |
| `cut = true` | 바탕을 오려 낸 그림(투명한 webp) |
| `bleed = true` | 인쇄물이나 사진처럼 창틀이 없는 그림. 모서리를 둥글리지 않고 오른쪽 끝까지 잇습니다 |
| `dense = true` | 글씨가 작은 그림. 폰에서는 통째로 줄이지 않고 왼쪽 위를 크게 보입니다 |
| `[[point.shot]]`의 `ground` | 과정 그림의 바탕색. 적으면 그림이 화면 폭 띠로 놓이고, 없으면 작업의 색을 옅게 깐 띠 위에 놓입니다 |
| `[board]` | 제품 화면을 보일 수 없는 작업에서 `[picture]` 대신 쓰는 구조 그림 |

## 구조

```
index.html  work/  activity/  portfolio/  cv/     만들어진 쪽 (직접 고치지 않습니다)
content/                                          글
assets/home.css  home.js  print.css  work/        모양, 움직임, 인쇄, 작업 그림
photo/                                            사진 사이트
projects/retro/                                   회고 덱 (index.html 은 만들어진 쪽)
projects/creativity/                              창의성과 AI
viewer/                                           덱 보기 (PDF.js)
tools/build.py  parts.py  pages.py  sheets.py     쪽을 만드는 도구
tools/check.py                                    깨진 링크와 없는 그림 찾기
tools/sync.py                                     맥 폴더의 덱을 projects/ 로 옮기는 도구
```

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
