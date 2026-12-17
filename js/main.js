/* Alodie 랜딩 — 화면 동작과 신청 양식 */
(function () {
  'use strict';

  const T = window.AlodieTrack;
  const LIMITS = Object.freeze({ shop: 40, contact: 40, msg: 300 });
  const PHONE = /^0\d{1,2}-?\d{3,4}-?\d{4}$/;
  const KAKAO_ID = /^[A-Za-z0-9._-]{4,20}$/;
  const CONTROL_CHARS = /[\u0000-\u001F\u007F]/g;

  /* ---------- 페이지 방문 ---------- */
  T.track('page_view', { position: 'page' });
  if (T.isDebug) T.showDebug();

  /* ---------- 등장 모션: 히어로 한 번만 ---------- */
  requestAnimationFrame(() => document.documentElement.classList.add('is-ready'));

  /* 아래 단계 화면은 보일 때 살짝 떠오르게 (모션 줄이기 설정이면 바로 표시) */
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const revealTargets = document.querySelectorAll('.step-shots, .step-cards');
  if (!reduce && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('in');
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -12% 0px' });
    revealTargets.forEach((el) => { el.classList.add('reveal'); io.observe(el); });
  }

  /* ---------- CTA 클릭 측정 + 양식 종류 미리 고르기 ---------- */
  const form = document.getElementById('leadForm');
  let lastPosition = 'direct';

  function selectType(type) {
    const radio = form.querySelector(`input[name="type"][value="${type}"]`);
    if (radio) radio.checked = true;
    syncDevice();
  }

  document.addEventListener('click', (e) => {
    const cta = e.target.closest('[data-cta]');
    if (!cta) return;
    const type = cta.dataset.cta === 'notify' ? 'notify' : 'beta';
    const position = cta.dataset.pos || 'unknown';
    lastPosition = position;
    T.track(type === 'notify' ? 'cta_notify_click' : 'cta_beta_click', { position });
    selectType(type);
    closeMenus();
    /* 이동 뒤 첫 입력칸으로 포커스 (스크롤 끝난 뒤) */
    window.setTimeout(() => document.getElementById('contact').focus({ preventScroll: true }), reduce ? 0 : 600);
  });

  /* ---------- 메뉴(모바일)·언어 ---------- */
  const menuBtn = document.getElementById('menuBtn');
  const mobileMenu = document.getElementById('mobileMenu');
  const langBtn = document.getElementById('langBtn');
  const langMenu = document.getElementById('langMenu');

  function toggle(btn, panel, open) {
    const next = typeof open === 'boolean' ? open : btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(next));
    panel.hidden = !next;
  }
  function closeMenus() {
    toggle(menuBtn, mobileMenu, false);
    toggle(langBtn, langMenu, false);
  }
  menuBtn.addEventListener('click', () => toggle(menuBtn, mobileMenu));
  langBtn.addEventListener('click', () => toggle(langBtn, langMenu));
  mobileMenu.addEventListener('click', (e) => { if (e.target.closest('a')) closeMenus(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenus(); });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.lang')) toggle(langBtn, langMenu, false);
    if (!e.target.closest('#mobileMenu, #menuBtn')) toggle(menuBtn, mobileMenu, false);
  });

  /* ---------- 양식 검증 ---------- */
  function clean(value, max) {
    return String(value || '').replace(CONTROL_CHARS, '').trim().slice(0, max);
  }

  const ROLES = ['owner_solo', 'owner_staff', 'staff', 'student', 'customer_other'];
  const DEVICES = ['iphone', 'android', 'tablet'];

  function validate(data) {
    const errors = {};
    if (!data.contact) errors.contact = '휴대폰 번호나 카카오톡 ID를 적어 주세요.';
    else if (!PHONE.test(data.contact) && !KAKAO_ID.test(data.contact)) {
      errors.contact = '휴대폰 번호(예: 010-1234-5678)나 카카오톡 ID(영문·숫자 4~20자)로 적어 주세요.';
    }
    if (!['lash', 'nail', 'both'].includes(data.biz)) errors.biz = '업종을 골라 주세요.';
    if (!ROLES.includes(data.role)) errors.role = '어떤 분이신지 골라 주세요.';
    if (data.type === 'beta' && !DEVICES.includes(data.device)) errors.device = '체험하실 기기를 골라 주세요.';
    if (!data.agree) errors.agree = '필수 동의에 체크해 주셔야 신청할 수 있어요.';
    return errors;
  }

  function readForm() {
    const fd = new FormData(form);
    const type = fd.get('type') === 'notify' ? 'notify' : 'beta';
    return Object.freeze({
      type,
      contact: clean(fd.get('contact'), LIMITS.contact).replace(/\s/g, ''),
      biz: String(fd.get('biz') || ''),
      role: String(fd.get('role') || ''),
      device: type === 'beta' ? String(fd.get('device') || '') : '',
      shop: clean(fd.get('shop'), LIMITS.shop),
      msg: clean(fd.get('msg'), LIMITS.msg),
      agree: fd.get('agree') === 'on',
      promo: fd.get('promo') === 'on',
      honeypot: clean(fd.get('website'), 100),
    });
  }

  /* 오류 칸: 키 → 포커스할 요소 */
  const FIELD_TARGETS = {
    contact: () => document.getElementById('contact'),
    biz: () => form.querySelector('input[name="biz"]'),
    role: () => form.querySelector('input[name="role"]'),
    device: () => form.querySelector('input[name="device"]'),
    agree: () => document.getElementById('agree'),
  };
  function showErrors(errors) {
    Object.keys(FIELD_TARGETS).forEach((key) => {
      const msgEl = document.getElementById(`${key}Err`);
      if (msgEl) msgEl.textContent = errors[key] || '';
      form.querySelectorAll(key === 'contact' || key === 'agree' ? `#${key}` : `input[name="${key}"]`)
        .forEach((el) => el.setAttribute('aria-invalid', String(Boolean(errors[key]))));
    });
    const first = Object.keys(FIELD_TARGETS).find((k) => errors[k]);
    if (first) FIELD_TARGETS[first]().focus();
  }

  /* 기기 칸은 체험 신청일 때만 보여 줌 */
  const deviceField = document.getElementById('deviceField');
  function syncDevice() {
    const isBeta = form.querySelector('input[name="type"]:checked').value === 'beta';
    deviceField.hidden = !isBeta;
  }
  form.addEventListener('change', (e) => { if (e.target.name === 'type') syncDevice(); });
  syncDevice();

  const statusEl = document.getElementById('formStatus');
  const submitBtn = form.querySelector('.submit');

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = readForm();
    const errors = validate(data);
    showErrors(errors);
    if (Object.keys(errors).length) return;
    if (data.honeypot) { statusEl.textContent = '신청을 받았어요.'; return; }

    submitBtn.disabled = true;
    submitBtn.textContent = '보내는 중…';
    statusEl.className = 'form-status';
    statusEl.textContent = '';

    const lead = { type: data.type, contact: data.contact, business: data.biz, role: data.role, device: data.device, shop: data.shop, message: data.msg, consent_required: true, consent_marketing: data.promo, position: lastPosition };
    T.submitLead(lead)
      .then((result) => {
        form.reset();
        selectType(data.type);
        showDone(data.type, result);
      })
      .catch(() => {
        statusEl.className = 'form-status bad';
        statusEl.textContent = '보내지 못했어요. 인터넷 연결을 확인하고 잠시 뒤 다시 눌러 주세요.';
      })
      .finally(() => {
        submitBtn.disabled = false;
        submitBtn.textContent = '신청하기';
      });
  });

  /* ---------- 신청 완료 → 네일 의견(선택) ---------- */
  const NAIL_ITEMS = ['shape_recommend', 'reason_card', 'grow_plan', 'record_photos', 'art_library', 'foreign_guest', 'other'];
  const NAIL_OTHER_MAX = 200;
  const done = document.getElementById('leadDone');
  const doneMsg = document.getElementById('doneMsg');
  const nailForm = document.getElementById('nailForm');
  const nailOtherCheck = document.getElementById('nailOtherCheck');
  const nailOtherField = document.getElementById('nailOtherField');
  const nailOther = document.getElementById('nailOther');
  const nailErr = document.getElementById('nailErr');
  const nailStatus = document.getElementById('nailStatus');
  const nailSubmit = document.getElementById('nailSubmit');
  const nailThanks = document.getElementById('nailThanks');
  let currentLeadId = '';

  function showDone(type, result) {
    currentLeadId = result.leadId;
    const base = type === 'notify'
      ? '출시하면 가장 먼저 알려 드릴게요.'
      : '체험 준비가 되면 순서대로 연락드릴게요.';
    doneMsg.textContent = result.stored ? base : `${base} (미리보기 모드라 신청 내용은 저장되지 않았어요.)`;
    form.hidden = true;
    done.hidden = false;
    done.focus({ preventScroll: true });
    done.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }

  function finishNail(message) {
    nailForm.hidden = true;
    nailThanks.textContent = message;
    nailThanks.hidden = false;
  }

  function readNail() {
    const items = Array.from(nailForm.querySelectorAll('input[name="nail"]:checked'))
      .map((el) => el.value)
      .filter((v) => NAIL_ITEMS.includes(v) && v !== 'other');
    const other = nailOtherCheck.checked ? clean(nailOther.value, NAIL_OTHER_MAX) : '';
    return Object.freeze({ items, other, otherChecked: nailOtherCheck.checked });
  }

  function clearNailError() {
    nailErr.textContent = '';
    nailOther.setAttribute('aria-invalid', 'false');
  }
  nailForm.addEventListener('change', clearNailError);
  nailOther.addEventListener('input', clearNailError);

  nailOtherCheck.addEventListener('change', () => {
    nailOtherField.hidden = !nailOtherCheck.checked;
    if (nailOtherCheck.checked) nailOther.focus();
  });

  document.getElementById('nailSkip').addEventListener('click', () => {
    T.track('nail_feedback_skip', { position: 'after_lead' });
    finishNail('알겠어요. 신청은 그대로 접수돼 있어요.');
  });

  nailForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const nail = readNail();
    let error = '';
    if (nail.otherChecked && !nail.other) error = '바라는 기능을 적어 주시거나 "그 밖에" 체크를 풀어 주세요.';
    else if (!nail.items.length && !nail.other) error = '하나 이상 고르시거나 건너뛰기를 눌러 주세요.';
    nailErr.textContent = error;
    nailOther.setAttribute('aria-invalid', String(Boolean(error && nail.otherChecked && !nail.other)));
    if (error) { (nail.otherChecked && !nail.other ? nailOther : nailForm.querySelector('input[name="nail"]')).focus(); return; }

    nailSubmit.disabled = true;
    nailSubmit.textContent = '보내는 중…';
    nailStatus.className = 'form-status';
    nailStatus.textContent = '';
    T.submitNailFeedback(currentLeadId, { items: nail.items, other: nail.other })
      .then((result) => {
        finishNail(result.stored
          ? '고마워요. 네일 기능을 만들 때 꼭 참고할게요.'
          : '고마워요. (미리보기 모드라 의견은 저장되지 않았어요.)');
      })
      .catch(() => {
        nailStatus.className = 'form-status bad';
        nailStatus.textContent = '보내지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요. 신청은 이미 접수됐어요.';
      })
      .finally(() => {
        nailSubmit.disabled = false;
        nailSubmit.textContent = '의견 보내기';
      });
  });
})();
