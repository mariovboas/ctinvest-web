/**
 * Lead Gate: bloqueio inicial pedindo Nome, E-mail e WhatsApp.
 * Grava em public.site_leads via REST nativo (sem CDN supabase-js) e libera a pagina.
 *
 * Marcador HTML:
 *   <div data-lead-gate="aprenda-forex" hidden></div>
 *   <div data-lead-gate="copy-b3" hidden></div>
 */
(function () {
  'use strict';

  var UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
  var UTM_STORAGE_KEY = 'ctinvest_utm';
  var VISITOR_KEY = 'ctinvest_visitor_id';
  var PROFILE_KEY = 'ctinvest_lead_profile';
  var STYLE_ID = 'ctinvest-lead-gate-styles';

  function safe(fn) {
    try {
      return fn();
    } catch (e) {
      return undefined;
    }
  }

  function unlockKey(sourcePage) {
    return 'ctinvest_lead_unlocked_' + sourcePage;
  }

  function legacyUnlockKey(sourcePage) {
    return 'ctinvest_lead_gate_unlocked_' + sourcePage;
  }

  function isUnlocked(sourcePage) {
    return !!safe(function () {
      var modern = localStorage.getItem(unlockKey(sourcePage));
      if (modern === 'true' || modern === '1') return true;
      var legacy = localStorage.getItem(legacyUnlockKey(sourcePage));
      if (legacy === '1' || legacy === 'true') return true;
      var sessionModern = sessionStorage.getItem(unlockKey(sourcePage));
      if (sessionModern === 'true' || sessionModern === '1') return true;
      var sessionLegacy = sessionStorage.getItem(legacyUnlockKey(sourcePage));
      return sessionLegacy === '1' || sessionLegacy === 'true';
    });
  }

  function markUnlocked(sourcePage) {
    safe(function () {
      localStorage.setItem(unlockKey(sourcePage), 'true');
      sessionStorage.setItem(unlockKey(sourcePage), 'true');
      localStorage.setItem(legacyUnlockKey(sourcePage), '1');
      sessionStorage.setItem(legacyUnlockKey(sourcePage), '1');
    });
  }

  function makeId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function getOrCreateVisitorId() {
    var existing = safe(function () {
      return (localStorage.getItem(VISITOR_KEY) || '').trim();
    }) || '';
    if (existing) return existing;
    var vid = makeId();
    safe(function () {
      localStorage.setItem(VISITOR_KEY, vid);
    });
    return vid;
  }

  function readUtms() {
    var utm = {};
    safe(function () {
      var params = new URLSearchParams(window.location.search || '');
      var found = false;
      UTM_KEYS.forEach(function (key) {
        var value = params.get(key);
        if (value) {
          utm[key] = value;
          found = true;
        }
      });
      if (found) return;
      var raw = sessionStorage.getItem(UTM_STORAGE_KEY);
      if (!raw) return;
      var stored = JSON.parse(raw) || {};
      UTM_KEYS.forEach(function (key) {
        if (stored[key]) utm[key] = stored[key];
      });
    });
    return utm;
  }

  function onlyDigits(value) {
    return String(value || '').replace(/\D/g, '');
  }

  function normalizeBrPhoneDigits(value) {
    var d = onlyDigits(value);
    if (d.indexOf('0055') === 0 && d.length >= 14) d = d.slice(4);
    if (d.indexOf('55') === 0 && d.length >= 12) d = d.slice(2);
    return d.slice(0, 11);
  }

  function formatWhatsApp(value) {
    var d = normalizeBrPhoneDigits(value);
    if (d.length <= 2) return d.length ? '(' + d : '';
    if (d.length <= 7) return '(' + d.slice(0, 2) + ') ' + d.slice(2);
    return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
  }

  function privacyHref() {
    try {
      var path = window.location.pathname || '';
      if (path.indexOf('/aprenda-forex') !== -1 || path.indexOf('/copy-b3') !== -1) {
        return '../privacidade/';
      }
    } catch (e) {}
    return '/privacidade/';
  }

  function supabaseRestConfig() {
    var url = String(window.LUIGI_SUPABASE_URL || '').trim();
    var key = String(window.LUIGI_SUPABASE_ANON_KEY || '').trim();
    if (!url || !key || url.indexOf('[YOUR_') !== -1 || key.indexOf('[YOUR_') !== -1) {
      throw new Error('Configure LUIGI_SUPABASE_URL e LUIGI_SUPABASE_ANON_KEY.');
    }
    return { url: url.replace(/\/$/, ''), key: key };
  }

  function restHeaders(key) {
    return {
      apikey: key,
      Authorization: 'Bearer ' + key,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal'
    };
  }

  function insertSiteLead(payload) {
    var cfg = supabaseRestConfig();
    return fetch(cfg.url + '/rest/v1/site_leads', {
      method: 'POST',
      headers: restHeaders(cfg.key),
      body: JSON.stringify(payload),
      keepalive: true,
      mode: 'cors',
      credentials: 'omit'
    }).then(function (response) {
      if (!response.ok) {
        return response.text().then(function (text) {
          var err = new Error(text || ('HTTP ' + response.status));
          err.status = response.status;
          throw err;
        });
      }
      return true;
    });
  }

  function insertLeadCapturedLog(input) {
    return safe(function () {
      var cfg = supabaseRestConfig();
      var row = {
        lead_id: input.leadId || null,
        visitor_id: input.visitorId || null,
        lead_name: input.fullName || null,
        lead_email: input.email || null,
        event_type: 'lead_captured',
        page_path: window.location.pathname || ('/' + input.sourcePage),
        action_label: 'Preencheu cadastro (' + input.sourcePage + ')'
      };
      return fetch(cfg.url + '/rest/v1/site_lead_logs', {
        method: 'POST',
        headers: restHeaders(cfg.key),
        body: JSON.stringify(row),
        keepalive: true,
        mode: 'cors',
        credentials: 'omit'
      }).then(function () {
        return true;
      }).catch(function () {
        return false;
      });
    }) || Promise.resolve(false);
  }

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = [
      'html.ctinvest-lead-gate-locked, body.ctinvest-lead-gate-locked { overflow: hidden !important; }',
      '#ctinvestLeadGateOverlay {',
      '  position: fixed; inset: 0; z-index: 9999;',
      '  display: flex; align-items: center; justify-content: center;',
      '  padding: 16px; background: rgba(2, 6, 23, 0.92);',
      '  box-sizing: border-box;',
      '}',
      '#ctinvestLeadGateOverlay * { box-sizing: border-box; }',
      '#ctinvestLeadGateCard {',
      '  width: 100%; max-width: 28rem;',
      '  background: #020617; border: 1px solid #1e293b;',
      '  border-radius: 16px; padding: 24px;',
      '  color: #e2e8f0; font-family: inherit;',
      '  box-shadow: 0 24px 60px rgba(0,0,0,0.45);',
      '}',
      '#ctinvestLeadGateCard h2 {',
      '  margin: 0; font-size: 1.35rem; font-weight: 800; color: #fff; line-height: 1.25;',
      '}',
      '#ctinvestLeadGateCard .lead-gate-sub {',
      '  margin: 10px 0 0; font-size: 0.875rem; color: #94a3b8; line-height: 1.5;',
      '}',
      '#ctinvestLeadGateCard label {',
      '  display: block; margin: 14px 0 6px; font-size: 0.75rem;',
      '  font-weight: 600; color: #cbd5e1; letter-spacing: 0.02em;',
      '}',
      '#ctinvestLeadGateCard label .req { color: #f87171; margin-left: 2px; }',
      '#ctinvestLeadGateCard .lead-gate-required-note {',
      '  margin: 8px 0 0; font-size: 0.7rem; color: #64748b; line-height: 1.4;',
      '}',
      '#ctinvestLeadGateCard .lead-gate-required-note .req { color: #f87171; }',
      '#ctinvestLeadGateCard input {',
      '  width: 100%; padding: 12px 14px; border-radius: 10px;',
      '  border: 1px solid #334155; background: #0f172a; color: #f8fafc;',
      '  font-size: 0.9375rem; outline: none;',
      '}',
      '#ctinvestLeadGateCard input:focus { border-color: #38bdf8; }',
      '#ctinvestLeadGateCard .lead-gate-privacy {',
      '  margin: 14px 0 0; font-size: 0.75rem; color: #64748b; line-height: 1.45;',
      '}',
      '#ctinvestLeadGateCard .lead-gate-privacy a { color: #38bdf8; text-decoration: none; }',
      '#ctinvestLeadGateCard .lead-gate-privacy a:hover { text-decoration: underline; }',
      '#ctinvestLeadGateSubmit {',
      '  margin-top: 16px; width: 100%; padding: 14px 16px; border: 0; border-radius: 12px;',
      '  background: #10b981; color: #020617; font-weight: 800; font-size: 0.875rem;',
      '  letter-spacing: 0.04em; text-transform: uppercase; cursor: pointer;',
      '}',
      '#ctinvestLeadGateSubmit:disabled { opacity: 0.7; cursor: wait; }',
      '#ctinvestLeadGateError {',
      '  display: none; margin-top: 12px; padding: 10px 12px; border-radius: 10px;',
      '  border: 1px solid #9f1239; background: rgba(136, 19, 55, 0.35);',
      '  color: #fecdd3; font-size: 0.75rem; line-height: 1.45;',
      '}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(style);
  }

  function setBodyLocked(locked) {
    var root = document.documentElement;
    var body = document.body;
    if (!root || !body) return;
    if (locked) {
      root.classList.add('ctinvest-lead-gate-locked');
      body.classList.add('ctinvest-lead-gate-locked');
    } else {
      root.classList.remove('ctinvest-lead-gate-locked');
      body.classList.remove('ctinvest-lead-gate-locked');
    }
  }

  function showError(el, message) {
    if (!el) return;
    if (!message) {
      el.style.display = 'none';
      el.textContent = '';
      return;
    }
    el.style.display = 'block';
    el.textContent = message;
  }

  function removeOverlay() {
    var overlay = document.getElementById('ctinvestLeadGateOverlay');
    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    setBodyLocked(false);
  }

  function trackSubmit(sourcePage) {
    safe(function () {
      if (typeof window.ctInvestTrack === 'function') {
        window.ctInvestTrack('lead_gate_submitted', { source_page: sourcePage });
      }
    });
  }

  function subtitleFor(sourcePage) {
    if (sourcePage === 'aprenda-forex') {
      return 'Preencha seus dados abaixo para liberar a Aula 1 gratuita agora.';
    }
    if (sourcePage === 'copy-b3') {
      return 'Preencha seus dados abaixo para liberar as informações e o acesso do Copy B3.';
    }
    return 'Preencha seus dados abaixo para liberar o acesso agora.';
  }

  function renderGate(sourcePage) {
    injectStyles();
    setBodyLocked(true);

    var overlay = document.createElement('div');
    overlay.id = 'ctinvestLeadGateOverlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'ctinvestLeadGateTitle');

    var privacyUrl = privacyHref();
    overlay.innerHTML = [
      '<div id="ctinvestLeadGateCard">',
      '  <h2 id="ctinvestLeadGateTitle">Você está a um passo...</h2>',
      '  <p class="lead-gate-sub"></p>',
      '  <p class="lead-gate-required-note"><span class="req">*</span> Campos obrigatórios</p>',
      '  <form id="ctinvestLeadGateForm" novalidate>',
      '    <label for="leadGateFullName">Nome completo <span class="req" aria-hidden="true">*</span></label>',
      '    <input id="leadGateFullName" name="full_name" type="text" autocomplete="name" required placeholder="Seu nome completo">',
      '    <label for="leadGateEmail">E-mail <span class="req" aria-hidden="true">*</span></label>',
      '    <input id="leadGateEmail" name="email" type="email" autocomplete="email" required placeholder="seu@email.com">',
      '    <label for="leadGateWhatsapp">WhatsApp com DDD <span class="req" aria-hidden="true">*</span></label>',
      '    <input id="leadGateWhatsapp" name="whatsapp" type="tel" autocomplete="tel" inputmode="tel" required maxlength="16" placeholder="(99) 99999-9999">',
      '    <p class="lead-gate-privacy">Seus dados são usados apenas para liberar seu acesso e manter o contato do funil. Veja nossa <a href="' + privacyUrl + '" target="_blank" rel="noopener noreferrer">Política de Privacidade</a>.</p>',
      '    <button id="ctinvestLeadGateSubmit" type="submit">Liberar acesso agora</button>',
      '    <div id="ctinvestLeadGateError" role="alert"></div>',
      '  </form>',
      '</div>'
    ].join('');

    overlay.querySelector('.lead-gate-sub').textContent = subtitleFor(sourcePage);
    document.body.appendChild(overlay);

    var form = document.getElementById('ctinvestLeadGateForm');
    var fullNameInput = document.getElementById('leadGateFullName');
    var emailInput = document.getElementById('leadGateEmail');
    var whatsappInput = document.getElementById('leadGateWhatsapp');
    var submitBtn = document.getElementById('ctinvestLeadGateSubmit');
    var errorEl = document.getElementById('ctinvestLeadGateError');

    if (whatsappInput) {
      function applyWhatsAppMask() {
        var formatted = formatWhatsApp(whatsappInput.value);
        if (whatsappInput.value !== formatted) whatsappInput.value = formatted;
      }
      ['input', 'change', 'blur', 'keyup', 'paste'].forEach(function (evt) {
        whatsappInput.addEventListener(evt, applyWhatsAppMask);
      });
      applyWhatsAppMask();
    }

    if (fullNameInput) {
      setTimeout(function () {
        try { fullNameInput.focus(); } catch (e) {}
      }, 50);
    }

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      showError(errorEl, '');

      var fullName = (fullNameInput.value || '').trim();
      var email = (emailInput.value || '').trim();
      whatsappInput.value = formatWhatsApp(whatsappInput.value);
      var whatsappDigits = normalizeBrPhoneDigits(whatsappInput.value || '');

      if (!fullName) {
        showError(errorEl, 'Informe seu nome completo.');
        fullNameInput.focus();
        return;
      }
      if (!email || email.indexOf('@') === -1) {
        showError(errorEl, 'Informe um e-mail válido.');
        emailInput.focus();
        return;
      }
      if (whatsappDigits.length < 10 || whatsappDigits.length > 11) {
        showError(errorEl, 'Informe um WhatsApp válido com DDD, sem o código do país (+55).');
        whatsappInput.focus();
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Enviando...';

      var utm = readUtms();
      var visitorId = getOrCreateVisitorId();
      var leadId = makeId();
      var payload = {
        id: leadId,
        visitor_id: visitorId,
        full_name: fullName,
        email: email,
        whatsapp: whatsappDigits,
        source_page: sourcePage,
        utm_source: utm.utm_source || null,
        utm_medium: utm.utm_medium || null,
        utm_campaign: utm.utm_campaign || null,
        utm_content: utm.utm_content || null,
        utm_term: utm.utm_term || null
      };

      insertSiteLead(payload)
        .then(function () {
          safe(function () {
            localStorage.setItem(unlockKey(sourcePage), 'true');
            localStorage.setItem(PROFILE_KEY, JSON.stringify({
              lead_id: leadId,
              full_name: fullName,
              email: email,
              whatsapp: whatsappDigits,
              lead_name: fullName,
              lead_email: email,
              source_page: sourcePage,
              visitor_id: visitorId
            }));
          });
          markUnlocked(sourcePage);
          trackSubmit(sourcePage);

          return insertLeadCapturedLog({
            leadId: leadId,
            visitorId: visitorId,
            fullName: fullName,
            email: email,
            sourcePage: sourcePage
          }).then(function () {
            removeOverlay();
          });
        })
        .catch(function (err) {
          var message = (err && (err.message || err.error_description)) ||
            'Não foi possível liberar o acesso agora. Tente novamente.';
          if (String(message).length > 180) {
            message = 'Não foi possível liberar o acesso agora. Tente novamente.';
          }
          showError(errorEl, message);
          submitBtn.disabled = false;
          submitBtn.textContent = 'Liberar acesso agora';
        });
    });
  }

  function isValidReturnParam(value) {
    var v = String(value || '').trim();
    if (!v) return false;
    if (v.length < 8 || v.length > 80) return false;
    if (/\s/.test(v)) return false;
    return true;
  }

  function cleanLidVidFromUrl() {
    safe(function () {
      var url = new URL(window.location.href);
      if (!url.searchParams.has('lid') && !url.searchParams.has('vid')) return;
      url.searchParams.delete('lid');
      url.searchParams.delete('vid');
      var clean = url.pathname + (url.search || '') + (url.hash || '');
      window.history.replaceState({}, document.title, clean);
    });
  }

  /**
   * Retorno via WhatsApp (?lid=&vid=): libera o gate sem novo cadastro.
   * Preferencialmente usa window.ctInvestApplyReturnUnlock do analytics.js.
   */
  function applyReturnUnlockFromUrl(sourcePage) {
    if (typeof window.ctInvestApplyReturnUnlock === 'function') {
      safe(function () {
        window.ctInvestApplyReturnUnlock();
      });
      return isUnlocked(sourcePage);
    }

    return !!safe(function () {
      var params = new URLSearchParams(window.location.search || '');
      var lid = String(params.get('lid') || '').trim();
      var vid = String(params.get('vid') || '').trim();
      var hasLid = isValidReturnParam(lid);
      var hasVid = isValidReturnParam(vid);
      if (!hasLid && !hasVid) return false;

      if (sourcePage) markUnlocked(sourcePage);

      if (hasVid) {
        localStorage.setItem(VISITOR_KEY, vid);
      }

      var profile = {};
      try {
        profile = JSON.parse(localStorage.getItem(PROFILE_KEY) || '{}') || {};
      } catch (e) {
        profile = {};
      }
      if (hasLid) {
        profile.id = lid;
        profile.lead_id = lid;
      }
      if (hasVid) profile.visitor_id = vid;
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));

      var dedupeKey = 'ctinvest_lead_return_unlocked_' +
        (hasLid ? lid : '') + '_' +
        (hasVid ? vid : '') + '_' +
        (window.location.pathname || '/');
      if (sessionStorage.getItem(dedupeKey) !== '1') {
        sessionStorage.setItem(dedupeKey, '1');
        if (typeof window.sendSiteLeadLog === 'function') {
          window.sendSiteLeadLog({
            event_type: 'lead_return_unlocked',
            action_label: 'Retornou com lid/vid e liberou o acesso',
            metadata: {
              source_page: sourcePage || null,
              from_lid: hasLid,
              from_vid: hasVid
            }
          });
        }
      }

      cleanLidVidFromUrl();
      return true;
    });
  }

  function init() {
    var marker = document.querySelector('[data-lead-gate]');
    if (!marker) return;

    var sourcePage = (marker.getAttribute('data-lead-gate') || '').trim();
    if (!sourcePage) return;

    // Antes de bloquear: se veio ?lid/?vid, libera e nao mostra o modal
    applyReturnUnlockFromUrl(sourcePage);
    if (isUnlocked(sourcePage)) return;

    renderGate(sourcePage);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
