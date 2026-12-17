/*
 * 브랜드 이름 적용 — js/config.js 의 brand 값을 화면 전체에 넣습니다.
 *  [data-brand]               → 글자를 브랜드 이름으로
 *  [data-brand-slogan]        → 글자를 슬로건으로
 *  [data-brand-tpl="..."]     → 글자를 틀로 ({brand}, {brandKo}, {slogan})
 *  [data-brand-attr-XXX="..."] → XXX 속성을 틀로 (예: data-brand-attr-alt, data-brand-attr-content)
 */
(function () {
  'use strict';

  const DEFAULT_BRAND = Object.freeze({ name: 'Alodie', nameKo: '알로디', slogan: 'DESIGNED BY INTELLIGENCE' });
  const NAME_PATTERN = /^[A-Za-z][A-Za-z0-9 .'-]{0,23}$/;
  const ATTR_PREFIX = 'data-brand-attr-';

  function safeText(value, fallback, max) {
    const text = String(value == null ? '' : value).trim().slice(0, max);
    return text || fallback;
  }

  function readBrand() {
    const raw = (window.ODEL_CONFIG && window.ODEL_CONFIG.brand) || {};
    const name = NAME_PATTERN.test(String(raw.name || '').trim()) ? String(raw.name).trim() : DEFAULT_BRAND.name;
    if (name !== String(raw.name || '').trim() && raw.name) {
      console.warn('[brand] 브랜드 이름은 영문으로 시작하는 24자 이하만 쓸 수 있어 기본값을 씁니다:', raw.name);
    }
    return Object.freeze({
      name,
      nameKo: safeText(raw.nameKo, DEFAULT_BRAND.nameKo, 24),
      slogan: safeText(raw.slogan, DEFAULT_BRAND.slogan, 60),
    });
  }

  const brand = readBrand();
  const fill = (tpl) => String(tpl)
    .replace(/\{brand\}/g, brand.name)
    .replace(/\{brandKo\}/g, brand.nameKo)
    .replace(/\{slogan\}/g, brand.slogan);

  document.querySelectorAll('[data-brand]').forEach((el) => { el.textContent = brand.name; });
  document.querySelectorAll('[data-brand-slogan]').forEach((el) => { el.textContent = brand.slogan; });
  document.querySelectorAll('[data-brand-tpl]').forEach((el) => { el.textContent = fill(el.getAttribute('data-brand-tpl')); });
  document.querySelectorAll('*').forEach((el) => {
    Array.from(el.attributes).forEach((attr) => {
      if (!attr.name.startsWith(ATTR_PREFIX)) return;
      el.setAttribute(attr.name.slice(ATTR_PREFIX.length), fill(attr.value));
    });
  });
  document.documentElement.dataset.brand = brand.name.toLowerCase();

  window.AlodieBrand = brand;
})();
