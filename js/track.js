/*
 * Alodie 랜딩 측정 모듈
 * 이벤트: page_view, cta_notify_click, cta_beta_click, lead_submit, nail_feedback_submit, nail_feedback_skip
 * 보내는 곳: ① 메타 픽셀(ID가 있을 때) ② 저장 주소(endpointUrl이 있을 때) ③ localStorage 카운터(로컬 확인용)
 * 개인정보는 URL에 넣지 않습니다. 신청 내용은 저장 주소로만, POST 본문에 담아 보냅니다.
 */
(function () {
  'use strict';

  const CONFIG = window.ODEL_CONFIG || {};
  const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
  const UTM_STORE = 'odel_utm';
  const COUNT_STORE = 'odel_counts';
  const SESSION_STORE = 'odel_session';
  const PIXEL_ID_PATTERN = /^\d{6,20}$/;
  const MAX_UTM_LENGTH = 100;

  const params = new URLSearchParams(window.location.search);
  const isDebug = params.get('debug') === '1';

  /* ---------- 저장소 (사생활 보호 모드 등에서 실패해도 페이지는 동작) ---------- */
  function readJSON(storage, key, fallback) {
    try {
      const raw = storage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }
  function writeJSON(storage, key, value) {
    try {
      storage.setItem(key, JSON.stringify(value));
    } catch (_) {
      /* 저장 불가 환경: 카운터만 건너뜀 */
    }
  }

  /* ---------- UTM: 처음 들어온 값을 세션 동안 유지 ---------- */
  function cleanUtm(value) {
    return String(value).replace(/[^\w\-.~가-힣 ]/g, '').slice(0, MAX_UTM_LENGTH);
  }
  function readUtm() {
    const fromUrl = UTM_KEYS.reduce((acc, key) => {
      const v = params.get(key);
      return v ? { ...acc, [key]: cleanUtm(v) } : acc;
    }, {});
    if (Object.keys(fromUrl).length) {
      writeJSON(sessionStorage, UTM_STORE, fromUrl);
      return fromUrl;
    }
    return readJSON(sessionStorage, UTM_STORE, {});
  }
  const utm = Object.freeze(readUtm());

  function sessionId() {
    const existing = readJSON(sessionStorage, SESSION_STORE, null);
    if (existing) return existing;
    const id = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2);
    writeJSON(sessionStorage, SESSION_STORE, id);
    return id;
  }
  const sid = sessionId();

  /* ---------- ① 메타 픽셀 (ID가 있을 때만 로드) ---------- */
  const pixelId = String(CONFIG.metaPixelId || '').trim();
  const pixelOn = PIXEL_ID_PATTERN.test(pixelId);
  if (pixelOn) {
    /* 메타 공식 기본 코드 */
    !function (f, b, e, v, n, t, s) {
      if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = [];
      t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
    }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    /* 자동 설정(버튼·양식 자동 수집)을 끄고 init 합니다. 고객 정보(전화번호 등)는 절대 넘기지 않습니다.
       '자동 고급 매칭'은 이벤트 관리자에서도 꺼 주세요(README 참고). */
    window.fbq('set', 'autoConfig', false, pixelId);
    window.fbq('init', pixelId);
  }

  /* ---------- ② 저장 주소 ---------- */
  const endpoint = String(CONFIG.endpointUrl || '').trim();
  const endpointOn = /^https:\/\//.test(endpoint);

  function postToEndpoint(payload) {
    if (!endpointOn) return Promise.resolve({ sent: false });
    const body = JSON.stringify(payload);
    /* 앱스 스크립트는 사전 요청(CORS preflight)을 받지 않으므로 text/plain + no-cors로 보냅니다. */
    return fetch(endpoint, {
      method: 'POST',
      mode: 'no-cors',
      keepalive: body.length < 60000,
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body,
    }).then(() => ({ sent: true }));
  }

  /* ---------- ③ 로컬 카운터 ---------- */
  function bumpLocal(event, position) {
    if (!CONFIG.localCounter) return;
    const counts = readJSON(localStorage, COUNT_STORE, {});
    const key = position ? `${event}:${position}` : event;
    const next = { ...counts, [key]: (counts[key] || 0) + 1 };
    writeJSON(localStorage, COUNT_STORE, next);
    renderDebug(next);
  }

  /* ---------- 공통 ---------- */
  function basePayload(event, extra) {
    return {
      kind: 'event',
      event,
      ...extra,
      ...utm,
      session: sid,
      page: window.location.pathname,
      referrer: document.referrer ? new URL(document.referrer).hostname : '',
      ts: new Date().toISOString(),
    };
  }

  function track(event, extra) {
    const data = extra || {};
    bumpLocal(event, data.position);
    if (pixelOn) {
      if (event === 'page_view') window.fbq('track', 'PageView');
      else window.fbq('trackCustom', event, { position: data.position, utm_content: utm.utm_content || '' });
    }
    postToEndpoint(basePayload(event, data)).catch(() => {
      /* 측정 실패가 사용자 흐름을 막지 않도록 조용히 넘기되, 디버그 모드에서는 표시 */
      if (isDebug) renderDebug(readJSON(localStorage, COUNT_STORE, {}), '저장 주소 전송 실패');
    });
  }

  /* 응답을 읽어야 하는 저장(신청·네일 의견): {"ok":true} 일 때만 성공 */
  function postReadable(payload) {
    return fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('HTTP ' + res.status))))
      .then((json) => {
        if (!json || json.ok !== true) throw new Error('저장 실패 응답');
        return json;
      });
  }

  function newLeadId() {
    return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'L' + Date.now() + Math.random().toString(16).slice(2);
  }

  /*
   * 신청 제출: 저장 주소의 응답이 {"ok":true} 일 때만 성공으로 보고 lead_submit·메타 Lead를 보냅니다.
   * 앱스 스크립트는 text/plain 단순 요청(사전 요청 없음)이라 CORS로 응답을 읽을 수 있습니다.
   * 픽셀에는 신청 종류·업종·위치만 보내고 연락처·샵 이름·의견은 보내지 않습니다.
   */
  function submitLead(fields) {
    const leadId = newLeadId();
    if (!endpointOn) {
      bumpLocal('lead_submit_preview', fields.position);
      return Promise.resolve({ stored: false, leadId });
    }
    const payload = {
      ...basePayload('lead_submit', { position: fields.position, type: fields.type }),
      kind: 'lead',
      lead_id: leadId,
      lead: fields,
    };
    return postReadable(payload)
      .then(() => {
        bumpLocal('lead_submit', fields.position);
        if (pixelOn) {
          window.fbq('track', 'Lead', { content_name: fields.type, content_category: fields.business }, { eventID: leadId });
        }
        return { stored: true, leadId };
      });
  }


  /*
   * 네일 의견(선택): 신청이 끝난 뒤에만. 앞 신청 ID(lead_id)와 묶어 저장 주소로 보냅니다.
   * 픽셀에는 고른 개수만 trackCustom 으로 보내고, 고른 항목·직접 쓴 글은 보내지 않습니다.
   */
  function submitNailFeedback(leadId, feedback) {
    const itemCount = feedback.items.length + (feedback.other ? 1 : 0);
    const payload = {
      ...basePayload('nail_feedback_submit', { position: 'after_lead' }),
      kind: 'nail_feedback',
      lead_id: leadId,
      nail: { items: feedback.items, other: feedback.other },
    };
    const finish = (stored) => {
      bumpLocal(stored ? 'nail_feedback_submit' : 'nail_feedback_submit_preview');
      if (isDebug) renderDebug(readJSON(localStorage, COUNT_STORE, {}), `네일 의견 → 신청 ${String(leadId).slice(0, 8)}… / ${payload.nail.items.join(', ') || '항목 없음'}${payload.nail.other ? ' + 직접 적음' : ''}`, false);
      if (stored && pixelOn) window.fbq('trackCustom', 'nail_feedback_submit', { item_count: itemCount });
      return { stored };
    };
    if (!endpointOn) return Promise.resolve(finish(false));
    return postReadable(payload).then(() => finish(true));
  }

  /* ---------- ?debug=1 숫자 패널 ---------- */
  let panel = null;
  function renderDebug(counts, note, isError = true) {
    if (!isDebug) return;
    if (!panel) {
      panel = document.createElement('aside');
      panel.className = 'debug-panel';
      panel.setAttribute('aria-label', '측정 확인 패널');
      document.body.appendChild(panel);
    }
    const rows = Object.keys(counts).sort().map((k) => `<li><span>${k}</span><b>${counts[k]}</b></li>`).join('');
    const status = `픽셀 ${pixelOn ? '켜짐' : '꺼짐'} · 저장 주소 ${endpointOn ? '켜짐' : '꺼짐'}`;
    const utmLine = Object.keys(utm).length ? Object.entries(utm).map(([k, v]) => `${k}=${v}`).join(' ') : 'UTM 없음';
    panel.innerHTML = `<p>${status}</p><p class="debug-utm">${utmLine}</p><ul>${rows || '<li><span>아직 없음</span></li>'}</ul>${note ? `<p class="${isError ? 'debug-err' : 'debug-info'}"></p>` : ''}<button type="button" data-debug-reset>초기화</button>`;
    if (note) panel.querySelector(isError ? '.debug-err' : '.debug-info').textContent = note;
    panel.querySelector('[data-debug-reset]').onclick = () => {
      writeJSON(localStorage, COUNT_STORE, {});
      renderDebug({});
    };
  }

  window.AlodieTrack = Object.freeze({
    track,
    submitLead,
    submitNailFeedback,
    isDebug,
    endpointOn,
    showDebug: () => renderDebug(readJSON(localStorage, COUNT_STORE, {})),
  });
})();
