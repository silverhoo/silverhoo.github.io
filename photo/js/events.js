// 행사 묶음입니다. id는 tools/added_photos.tsv의 여섯째 칸과 같고, 날짜와 사진 수는 사진에서 셉니다.
// 이름은 라이트룸 앨범, 사진 폴더, 학과 홈페이지, Studio INGAM 인스타그램에 적힌 이름을 따랐습니다.
// 엘바에서 맡은 울산콘텐츠코리아랩 촬영 세 번은 id 끝에 촬영한 달과 날을 붙였고, 이름은 About과 최종본 파일 이름(서포터즈 1기 발대식, 2 발대식, 1 해단식)을 따랐습니다.
// 12월 20일에 더한 묶음의 이름은 ~/Documents/인감/ 아래 활동 폴더 이름에서 날짜와 '촬영'을 떼고 앞에 찍은 해를 붙였습니다(USB_DRIVE는 USB DRIVE로 적었습니다).
// 2024년에 두 번 나오는 차르다시는 찍은 날을 보고 이름에 1학기, 2학기를 붙였습니다. 2024년 5월의 차르다시와 멜팅포인트 묶음은 엘바처럼 id 끝에 찍은 달과 날을 붙였습니다.
// last에 적은 사진은 그 묶음에서 찍은 순서와 상관없이 맨 뒤에 놓고, 묶음의 대표 사진으로 쓰지 않습니다.
// first에 적은 사진은 묶음의 대표 사진이고 묶음을 열면 맨 앞에 놓입니다. 12월 20일 은후 님이 "event의 첫 사진은 좋은 걸로 해줘. 가장 구도적으로"라고 해서 Claude가 구도를 보고 골랐습니다.
window.EVENTS = [
  { id: '2026-sight', title: 'SIGHT 2026 졸업전시', first: 203, last: [62, 84] }, // 62, 84번은 같은 곳의 동물 신문 전시입니다(12월 19일 은후 님).
  { id: '2026-design-ws', title: '2026 디자인 새내기 워크숍', first: 395 },
  { id: '2026-gaechong-2', title: '2026 2학기 디자인 개총', first: 388 },
  { id: '2026-design-expo', title: '2026 1학기 디자인 전시회', first: 385 },
  { id: '2026-group', title: '2026 단체사진', first: 375 }, // 디자인학과 단체사진(4월 2일)과 경영 전체(4월 8일) 폴더를 합쳤습니다.
  { id: '2026-gaechong-1', title: '2026 1학기 개총', first: 372 }, // 폴더 이름은 '개총'이고, '1학기'는 찍은 날(3월 12일)을 보고 붙였습니다.
  { id: '2025-esc', title: '2025 ESC', first: 213 },
  { id: '2025-bts', title: '2025 BTS 워크숍', first: 371 },
  { id: '2025-stadium', title: '2025 STadium', first: 174 },
  { id: '2025-autumn', title: '2025 UNIST 창의설계 축전', first: 187 },
  { id: '2025-chongmu', title: '2025 총무팀', first: 231 },
  { id: '2025-elba-0925', title: '2025 울산콘텐츠코리아랩 홍보 서포터즈 1기 해단식', first: 249 },
  { id: '2025-unistra', title: '2025 유니스트라', first: 149 },
  { id: '2025-elba-0918', title: '2025 울산콘텐츠코리아랩 홍보 서포터즈 2기 발대식', first: 244 },
  { id: '2025-realthon', title: '2025 리얼톤', first: 360 },
  { id: '2025-elba-0814', title: '2025 울산콘텐츠코리아랩 홍보 서포터즈 1기 발대식', first: 235 },
  { id: '2025-chonghak', title: '2025 총학 종총', first: 353 },
  { id: '2025-universe', title: '2025 UNIVERSE 봄축제', first: 80 },
  { id: '2025-pianista', title: '2025 피아니스타', first: 342 },
  { id: '2025-epidemic', title: '2025 에피데믹', first: 339 },
  { id: '2025-nest', title: '2025 네스트 커튼콜', first: 334 }, // 멜트다운과 같은 5월 20일이라, 더 늦게 끝난 이 묶음을 먼저 둡니다.
  { id: '2025-meltdown', title: '2025 멜포 멜트다운', first: 325 },
  { id: '2025-czardas', title: '2025 차르다시', first: 318 },
  { id: '2025-group', title: '2025 단체사진', first: 308 }, // 4월 2일 촬영, 4월 7일 단체, 4월 30일 인감 단체 사진 폴더를 합쳤습니다.
  { id: '2025-unplugged-esc', title: '2025 언플 + ESC', first: 316 },
  { id: '2025-usb', title: '2025 USB 새로고침', first: 306 },
  { id: '2025-ot', title: '2025 OT', first: 119 },
  { id: '2024-seonggwa', title: '2024 성과보고회', first: 304 },
  { id: '2024-usbdrive', title: '2024 USB DRIVE', first: 296 },
  { id: '2024-meltingpoint', title: '2024 멜포 마지막 공연', first: 295 },
  { id: '2024-czardas', title: '2024 2학기 차르다시', first: 289 },
  { id: '2024-nandong', title: '2024 난동', first: 70 },
  { id: '2024-unistra', title: '2024 유니스트라', first: 288 },
  { id: '2024-stadium', title: '2024 STadium', first: 87 },
  { id: '2024-unistra-concert', title: '2024 유니스트라 공연', first: 282 }, // 폴더 이름 끝의 '10:1'은 날짜로 보고 뗐습니다.
  { id: '2024-chungwoon', title: '2024 청운제', first: 280 },
  { id: '2024-crescendo', title: '2024 크레센도 공연', first: 274 },
  { id: '2024-meltingpoint-0522', title: '2024 멜팅포인트 공연', first: 268 },
  { id: '2024-czardas-0516', title: '2024 1학기 차르다시', first: 264 },
  { id: '2024-sports', title: '2024 체육대회', first: 258 },
  { id: '2024-epidemic', title: '2024 에피데믹', first: 254 }, // 폴더 이름에 디제잉, 에피데믹, 체육대회가 함께 적혀 있어, 5월 14일 저녁의 비트박스 공연을 에피데믹으로 보았습니다.
  { id: '2024-sudam', title: '2024 수담 단체사진', first: 250 },
];
