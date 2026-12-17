/*
 * 랜딩 설정 — 브랜드 이름과 측정을 이 파일 한 곳에서만 바꿉니다.
 * 비밀값(키·토큰)은 여기에 넣지 않습니다. 픽셀 ID와 웹앱 주소는 공개돼도 되는 값입니다.
 * 설정 방법은 landing/README.md를 보세요.
 */
window.ODEL_CONFIG = Object.freeze({
  /* 0) 브랜드 이름 — 여기만 바꾸면 워드마크·로고·제목(title)·메타·슬로건 서명·본문 속 이름이 모두 바뀝니다.
        2026-12-18 대표 확정: Alodie(알로디)
        주의: 카카오톡·인스타 링크 미리보기(og:title)는 자바스크립트를 읽지 않으므로,
        공개 직전 이름이 확정되면 index.html의 기본 글자도 같은 이름으로 바꿔 주세요(README 참고). */
  brand: Object.freeze({
    name: 'Alodie',
    nameKo: '알로디',
    slogan: 'DESIGNED BY INTELLIGENCE',
  }),

  /* 1) 메타 픽셀 ID (숫자만). 비어 있으면 픽셀을 불러오지 않습니다. */
  metaPixelId: '2889305341470793',

  /* 2) 클릭·신청 저장 주소 (예: 구글 앱스 스크립트 웹앱 URL, https://script.google.com/macros/s/.../exec)
        비어 있으면 아무것도 보내지 않습니다. */
  endpointUrl: 'https://script.google.com/macros/s/AKfycbx56tamRo-3ffodinZke3Pj6Kiuwa5W1SQuyzlx4Lk4NloMog2liztzefO3YWixZDdG/exec',

  /* 3) 개발 확인용 로컬 카운터 (localStorage). 주소 끝에 ?debug=1 을 붙이면 화면 구석에 숫자가 보입니다. */
  localCounter: true,
});
