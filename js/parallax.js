/*
 * 잎 그림자 패럴랙스 — CSS 스크롤 타임라인(animation-timeline)을 못 쓰는 브라우저용 대체.
 * transform만 바꾸고(CSS 변수 --p), 스크롤 한 번에 requestAnimationFrame 한 번만 계산합니다.
 * 모션 줄이기 설정이면 아무것도 하지 않습니다.
 */
(function () {
  'use strict';

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const nativeSupport = window.CSS && CSS.supports && CSS.supports('animation-timeline: view()');
  if (nativeSupport || reduce.matches) return;

  const layers = Array.from(document.querySelectorAll('.leaf-par')).map((el) => Object.freeze({
    el,
    box: el.parentElement,
    isHero: !el.classList.contains('par-sec'),
  }));
  if (!layers.length) return;

  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  const visible = new Set(layers);
  let queued = false;

  /* 화면 밖 층은 계산하지 않음 */
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const layer = layers.find((l) => l.box === entry.target);
        if (!layer) return;
        if (entry.isIntersecting) visible.add(layer); else visible.delete(layer);
      });
      onScroll();
    }, { rootMargin: '20% 0px' });
    layers.forEach((l) => io.observe(l.box));
  }

  function update() {
    queued = false;
    const vh = window.innerHeight;
    visible.forEach(({ el, box, isHero }) => {
      const rect = box.getBoundingClientRect();
      const p = isHero
        ? clamp(-rect.top / Math.max(rect.height, 1), 0, 1)                       /* 히어로: 빠져나가는 동안 0 → 1 */
        : clamp((vh - rect.top) / (vh + rect.height), 0, 1) * 2 - 1;             /* 섹션: 지나가는 동안 -1 → 1 */
      el.style.setProperty('--p', p.toFixed(3));
    });
  }
  function onScroll() {
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(update);
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  reduce.addEventListener('change', () => {
    if (!reduce.matches) return;
    window.removeEventListener('scroll', onScroll);
    layers.forEach(({ el }) => el.style.removeProperty('--p'));
  });
  update();
})();
