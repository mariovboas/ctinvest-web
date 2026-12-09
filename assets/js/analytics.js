/**
 * CT Invest - Analytics global (GA4)
 * Measurement ID: G-8FN36VEHSY
 *
 * PADRAO OBRIGATORIO: toda pagina HTML nova deste repo deve incluir este arquivo.
 * Ver regra: .cursor/rules/analytics.mdc
 *
 * Inclusao:
 *   <script src="assets/js/analytics.js" defer></script>          // raiz
 *   <script src="../assets/js/analytics.js" defer></script>       // subpasta
 *
 * Uso nos CTAs:
 *   data-analytics-event="cta_click"
 *   data-analytics-cta="tickmill_open_account"
 *   data-analytics-location="hero"
 *   data-analytics-destination="tickmill"
 *
 * API manual:
 *   window.ctInvestTrack('event_name', { key: 'value' });
 *
 * TODO: plugar GTM (gtmContainerId) se migrar para Tag Manager.
 * TODO: centralizar Meta Pixel aqui (metaPixelId) se unificar pixels.
 * TODO: disparar aula_2_progress / aula_3_progress quando o Luigi liberar as aulas.
 */
(function () {
  'use strict';

  try {
    window.CTINVEST_ANALYTICS_CONFIG = {
      ga4MeasurementId: 'G-8FN36VEHSY'
      // TODO: gtmContainerId: '',
      // TODO: metaPixelId: '',
    };

    var MEASUREMENT_ID = window.CTINVEST_ANALYTICS_CONFIG.ga4MeasurementId || 'G-8FN36VEHSY';
    var UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
    var STORAGE_KEY = 'ctinvest_utm';

    function safe(fn) {
      try {
        return fn();
      } catch (e) {
        return undefined;
      }
    }

    function readUtmsFromUrl() {
      var params = new URLSearchParams(window.location.search || '');
      var utm = {};
      var found = false;
      UTM_KEYS.forEach(function (key) {
        var value = params.get(key);
        if (value) {
          utm[key] = value;
          found = true;
        }
      });
      return found ? utm : null;
    }

    function pickUtmObject(raw) {
      if (!raw || typeof raw !== 'object') return null;
      var utm = {};
      var found = false;
      UTM_KEYS.forEach(function (key) {
        if (raw[key]) {
          utm[key] = raw[key];
          found = true;
        }
      });
      return found ? utm : null;
    }

    function loadStoredUtms() {
      return safe(function () {
        var sessionRaw = sessionStorage.getItem(STORAGE_KEY);
        if (sessionRaw) {
          var fromSession = pickUtmObject(JSON.parse(sessionRaw));
          if (fromSession) return fromSession;
        }
        var localRaw = localStorage.getItem(STORAGE_KEY);
        if (localRaw) {
          var fromLocal = pickUtmObject(JSON.parse(localRaw));
          if (fromLocal) return fromLocal;
        }
        var lastTouch = localStorage.getItem('ctinvest_last_touch_attribution');
        if (lastTouch) {
          var fromLast = pickUtmObject(JSON.parse(lastTouch));
          if (fromLast) return fromLast;
        }
        var firstTouch = localStorage.getItem('ctinvest_first_touch_attribution');
        if (firstTouch) {
          var fromFirst = pickUtmObject(JSON.parse(firstTouch));
          if (fromFirst) return fromFirst;
        }
        return {};
      }) || {};
    }

    function storeUtms(utm) {
      safe(function () {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(utm));
        localStorage.setItem(STORAGE_KEY, JSON.stringify(utm));
        localStorage.setItem('ctinvest_last_touch_attribution', JSON.stringify(Object.assign({
          captured_at: new Date().toISOString()
        }, utm)));
        if (!localStorage.getItem('ctinvest_first_touch_attribution')) {
          localStorage.setItem('ctinvest_first_touch_attribution', JSON.stringify(Object.assign({
            captured_at: new Date().toISOString()
          }, utm)));
        }
      });
    }

    function getUtmParams() {
      var fromUrl = readUtmsFromUrl();
      if (fromUrl) {
        storeUtms(fromUrl);
        return fromUrl;
      }
      return loadStoredUtms();
    }

    var utmParams = getUtmParams();

    window.dataLayer = window.dataLayer || [];
    function gtag() {
      try {
        window.dataLayer.push(arguments);
      } catch (e) {
        /* ad blocker / script bloqueado */
      }
    }
    window.gtag = window.gtag || gtag;

    safe(function () {
      var script = document.createElement('script');
      script.async = true;
      script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(MEASUREMENT_ID);
      script.onerror = function () {
        /* silencioso quando bloqueado */
      };
      var first = document.getElementsByTagName('script')[0];
      if (first && first.parentNode) {
        first.parentNode.insertBefore(script, first);
      } else if (document.head) {
        document.head.appendChild(script);
      }
    });

    gtag('js', new Date());

    var configParams = {
      send_page_view: true,
      anonymize_ip: true
    };
    Object.keys(utmParams).forEach(function (key) {
      configParams[key] = utmParams[key];
    });
    gtag('config', MEASUREMENT_ID, configParams);

    function track(eventName, params) {
      safe(function () {
        if (!eventName || typeof window.gtag !== 'function') return;
        var payload = {};
        Object.keys(utmParams).forEach(function (key) {
          payload[key] = utmParams[key];
        });
        if (params && typeof params === 'object') {
          Object.keys(params).forEach(function (key) {
            if (params[key] !== undefined && params[key] !== null && params[key] !== '') {
              payload[key] = params[key];
            }
          });
        }
        window.gtag('event', eventName, payload);
      });
    }

    window.ctInvestTrack = track;

    // TODO: window.ctInvestTrack('aula_2_unlocked', { source: 'luigi' }) quando liberar Aula 2
    // TODO: window.ctInvestTrack('aula_3_unlocked', { source: 'luigi' }) quando liberar Aula 3
    // TODO: window.ctInvestTrack('aula_progress', { aula: 2, step: 'started' }) na progressão do funil no Luigi

    var VISITOR_KEY = 'ctinvest_visitor_id';
    var LEAD_PROFILE_KEY = 'ctinvest_lead_profile';
    var LESSON1_STARTED_SESSION = 'ctinvest_lesson_1_started';
    var lesson1CompletedLogged = false;
    var lesson1StartedLogged = false;
    var lesson1PollId = null;
    var lesson1PlayerInited = false;
    var lesson1MessageBound = false;
    var lesson1ListenPollId = null;
    var lesson1YtPlayer = null;
    var lesson1LastCurrent = 0;
    var lesson1LastDuration = 0;

    function uuid() {
      return safe(function () {
        if (window.crypto && typeof window.crypto.randomUUID === 'function') {
          return window.crypto.randomUUID();
        }
        return 'v-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
      }) || ('v-' + String(Date.now()));
    }

    function getVisitorId() {
      return safe(function () {
        var id = localStorage.getItem(VISITOR_KEY);
        if (!id) {
          id = uuid();
          localStorage.setItem(VISITOR_KEY, id);
        }
        return id;
      }) || uuid();
    }

    function getLeadProfile() {
      return safe(function () {
        var raw = localStorage.getItem(LEAD_PROFILE_KEY);
        return raw ? JSON.parse(raw) : {};
      }) || {};
    }

    function isValidReturnParam(value) {
      var v = String(value || '').trim();
      if (!v) return false;
      if (v.length < 8 || v.length > 80) return false;
      if (/\s/.test(v)) return false;
      return true;
    }

    function detectSourcePage() {
      return safe(function () {
        var marker = document.querySelector('[data-lead-gate]');
        if (marker) {
          var fromMarker = (marker.getAttribute('data-lead-gate') || '').trim();
          if (fromMarker) return fromMarker;
        }
        var path = String(window.location.pathname || '');
        if (path.indexOf('aprenda-forex') !== -1) return 'aprenda-forex';
        if (path.indexOf('copy-b3') !== -1) return 'copy-b3';
        return '';
      }) || '';
    }

    function unlockSourcePage(sourcePage) {
      if (!sourcePage) return;
      safe(function () {
        localStorage.setItem('ctinvest_lead_unlocked_' + sourcePage, 'true');
        sessionStorage.setItem('ctinvest_lead_unlocked_' + sourcePage, 'true');
        localStorage.setItem('ctinvest_lead_gate_unlocked_' + sourcePage, '1');
        sessionStorage.setItem('ctinvest_lead_gate_unlocked_' + sourcePage, '1');
      });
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
     * Retorno via WhatsApp (?lid=&vid=): libera gate, reatacha lead/visitor e limpa a URL.
     * Deve rodar antes de page_view / getVisitorId criar IDs novos.
     */
    function applyReturnUnlockFromUrl() {
      return safe(function () {
        var params = new URLSearchParams(window.location.search || '');
        var lid = String(params.get('lid') || '').trim();
        var vid = String(params.get('vid') || '').trim();
        var hasLid = isValidReturnParam(lid);
        var hasVid = isValidReturnParam(vid);
        if (!hasLid && !hasVid) return false;

        var sourcePage = detectSourcePage();
        if (sourcePage) unlockSourcePage(sourcePage);

        if (hasVid) {
          localStorage.setItem(VISITOR_KEY, vid);
        }

        if (hasLid || hasVid) {
          var profile = getLeadProfile();
          if (hasLid) {
            profile.id = lid;
            profile.lead_id = lid;
          }
          if (hasVid) {
            profile.visitor_id = vid;
          }
          localStorage.setItem(LEAD_PROFILE_KEY, JSON.stringify(profile));
        }

        var dedupeKey = 'ctinvest_lead_return_unlocked_' +
          (hasLid ? lid : '') + '_' +
          (hasVid ? vid : '') + '_' +
          (window.location.pathname || '/');
        var alreadyLogged = sessionStorage.getItem(dedupeKey) === '1';
        if (!alreadyLogged) {
          sessionStorage.setItem(dedupeKey, '1');
          sendSiteLeadLog({
            event_type: 'lead_return_unlocked',
            action_label: 'Retornou com lid/vid e liberou o acesso',
            metadata: {
              source_page: sourcePage || null,
              from_lid: hasLid,
              from_vid: hasVid
            }
          });
        }

        cleanLidVidFromUrl();
        return true;
      }) || false;
    }

    window.ctInvestApplyReturnUnlock = applyReturnUnlockFromUrl;

    function lesson1CompletedKey(visitorId) {
      return 'ctinvest_lesson_1_completed_' + visitorId;
    }

    function hasLesson1Completed(visitorId) {
      return !!safe(function () {
        return localStorage.getItem(lesson1CompletedKey(visitorId)) === '1';
      });
    }

    function markLesson1Completed(visitorId) {
      safe(function () {
        localStorage.setItem(lesson1CompletedKey(visitorId), '1');
      });
    }

    /**
     * Insert-only em public.site_lead_logs via REST (anon INSERT).
     * Nunca usa .select() / Prefer return=representation.
     * Leitura de visitor/lead sempre no momento do disparo.
     */
    function sendSiteLeadLog(input) {
      return safe(function () {
        var opts = input || {};
        var eventType = opts.event_type || '';
        var actionLabel = opts.action_label || eventType;
        var metadata = opts.metadata || null;
        var url = window.LUIGI_SUPABASE_URL || '';
        var key = window.LUIGI_SUPABASE_ANON_KEY || '';
        if (!url || !key || !eventType) return Promise.resolve(false);

        var visitorId = getVisitorId();
        var profile = getLeadProfile();
        var row = {
          event_type: eventType,
          page_path: window.location.pathname || '/',
          action_label: actionLabel,
          visitor_id: visitorId || profile.visitor_id || null,
          lead_id: profile.lead_id || profile.id || null,
          lead_name: profile.lead_name || profile.full_name || null,
          lead_email: profile.lead_email || profile.email || null
        };
        if (metadata && typeof metadata === 'object') {
          row.metadata = metadata;
        }

        return fetch(String(url).replace(/\/$/, '') + '/rest/v1/site_lead_logs', {
          method: 'POST',
          headers: {
            apikey: key,
            Authorization: 'Bearer ' + key,
            'Content-Type': 'application/json',
            Prefer: 'return=minimal'
          },
          body: JSON.stringify(row),
          keepalive: true,
          mode: 'cors',
          credentials: 'omit'
        }).then(function (res) {
          return !!(res && res.ok);
        }).catch(function () {
          return false;
        });
      }) || Promise.resolve(false);
    }

    function logLeadEvent(eventType, actionLabel, extra) {
      var metadata = null;
      if (extra && typeof extra === 'object') {
        metadata = extra.metadata || extra;
      }
      return sendSiteLeadLog({
        event_type: eventType,
        action_label: actionLabel,
        metadata: metadata
      });
    }

    window.sendSiteLeadLog = sendSiteLeadLog;
    window.ctInvestLogLeadEvent = logLeadEvent;

    function maybeLogPageView() {
      safe(function () {
        var path = window.location.pathname || '/';
        var key = 'ctinvest_page_view_' + path;
        var now = Date.now();
        var last = Number(sessionStorage.getItem(key) || '0');
        if (last && now - last < 10000) return;
        sessionStorage.setItem(key, String(now));
        sendSiteLeadLog({
          event_type: 'page_view',
          action_label: 'Visualizou ' + path,
          metadata: { page_title: document.title || '' }
        });
      });
    }

    function appendVisitorIdToAppLinks() {
      safe(function () {
        var visitorId = getVisitorId();
        if (!visitorId) return;
        var links = document.querySelectorAll('a[href*="app.ctinvest.com.br"]');
        Array.prototype.forEach.call(links, function (link) {
          try {
            var href = link.getAttribute('href') || '';
            if (!href) return;
            var url = new URL(href, window.location.href);
            if (url.hostname.indexOf('app.ctinvest.com.br') === -1) return;
            if (!url.searchParams.get('vid')) {
              url.searchParams.set('vid', visitorId);
              link.setAttribute('href', url.toString());
            }
          } catch (e) {}
        });
      });
    }

    function resolveLeadLogFromEl(el) {
      if (!el) return null;
      var explicit = el.getAttribute('data-lead-log-event');
      if (explicit) {
        return {
          event_type: explicit,
          action_label: el.getAttribute('data-lead-log-label') || explicit
        };
      }
      var cta = el.getAttribute('data-analytics-cta') || '';
      if (cta === 'tickmill_open_account') {
        return {
          event_type: 'cta_tickmill_click',
          action_label: 'Clicou em abrir conta na Tickmill'
        };
      }
      if (cta === 'whatsapp_conta_aberta') {
        return {
          event_type: 'cta_account_opened_whatsapp',
          action_label: 'Clicou em Já abri a conta (WhatsApp)'
        };
      }
      var href = el.getAttribute('href') || '';
      if (href.indexOf('app.ctinvest.com.br') !== -1 || cta.indexOf('luigi') !== -1) {
        return {
          event_type: 'cta_click',
          action_label: 'Clicou em acesso Luigi / app'
        };
      }
      if (el.getAttribute('data-analytics-event')) {
        return {
          event_type: 'cta_click',
          action_label: el.getAttribute('data-analytics-cta') || 'Clique em CTA'
        };
      }
      return null;
    }

    function ensureAula1IframeParams() {
      return safe(function () {
        var frame = document.getElementById('yt-aula-1');
        if (!frame) return null;
        var src = frame.getAttribute('src') || '';
        if (!src) return frame;

        var url;
        try {
          url = new URL(src, window.location.href);
        } catch (e) {
          return frame;
        }

        url.searchParams.set('enablejsapi', '1');
        url.searchParams.set('rel', '0');
        if (window.location && window.location.origin) {
          url.searchParams.set('origin', window.location.origin);
        }

        var next = url.toString();
        if (frame.getAttribute('src') !== next) {
          frame.setAttribute('src', next);
        }
        return frame;
      }) || null;
    }

    function markLesson1Started() {
      if (lesson1StartedLogged) return;
      lesson1StartedLogged = true;
      safe(function () {
        sessionStorage.setItem(LESSON1_STARTED_SESSION, '1');
      });
      sendSiteLeadLog({
        event_type: 'lesson_1_started',
        action_label: 'Começou a assistir a Aula 1'
      });
      track('lesson_1_started', { page_path: window.location.pathname || '/' });
    }

    function markLesson1CompletedIfNeeded(current, duration) {
      if (lesson1CompletedLogged) return;
      if (!duration || duration <= 0) return;
      if ((current / duration) <= 0.50) return;

      var visitorId = getVisitorId();
      lesson1CompletedLogged = true;
      markLesson1Completed(visitorId);
      if (lesson1PollId) {
        clearInterval(lesson1PollId);
        lesson1PollId = null;
      }
      sendSiteLeadLog({
        event_type: 'lesson_1_completed',
        action_label: 'Assistiu à Aula 1 completa'
      });
      track('lesson_1_completed', { page_path: window.location.pathname || '/' });
    }

    function startLesson1ProgressPoll() {
      if (lesson1CompletedLogged || lesson1PollId) return;
      lesson1PollId = setInterval(function () {
        safe(function () {
          if (lesson1YtPlayer && typeof lesson1YtPlayer.getCurrentTime === 'function') {
            var duration = lesson1YtPlayer.getDuration ? lesson1YtPlayer.getDuration() : 0;
            var current = lesson1YtPlayer.getCurrentTime();
            markLesson1CompletedIfNeeded(current, duration);
            return;
          }
          markLesson1CompletedIfNeeded(lesson1LastCurrent, lesson1LastDuration);
        });
      }, 2000);
    }

    function postListeningToAula1() {
      safe(function () {
        var frame = document.getElementById('yt-aula-1');
        if (!frame || !frame.contentWindow) return;
        var payload = JSON.stringify({ event: 'listening', id: 'yt-aula-1' });
        frame.contentWindow.postMessage(payload, '*');
      });
    }

    function bindAula1MessageListener() {
      if (lesson1MessageBound) return;
      lesson1MessageBound = true;

      window.addEventListener('message', function (event) {
        safe(function () {
          var origin = String(event && event.origin || '');
          if (
            origin.indexOf('youtube.com') === -1 &&
            origin.indexOf('youtube-nocookie.com') === -1
          ) {
            return;
          }

          var data = event.data;
          if (typeof data === 'string') {
            try { data = JSON.parse(data); } catch (e) { return; }
          }
          if (!data || typeof data !== 'object') return;

          // Play via postMessage (fallback se YT.Player atrasar)
          if (data.event === 'onStateChange' && Number(data.info) === 1) {
            markLesson1Started();
            startLesson1ProgressPoll();
          }

          // Progresso via infoDelivery
          if (data.event === 'infoDelivery' && data.info && typeof data.info === 'object') {
            if (typeof data.info.currentTime === 'number') {
              lesson1LastCurrent = data.info.currentTime;
            }
            if (typeof data.info.duration === 'number') {
              lesson1LastDuration = data.info.duration;
            }
            if (Number(data.info.playerState) === 1) {
              markLesson1Started();
              startLesson1ProgressPoll();
            }
            markLesson1CompletedIfNeeded(lesson1LastCurrent, lesson1LastDuration);
          }
        });
      });
    }

    function startListeningHandshake(frame) {
      if (!frame) return;
      postListeningToAula1();
      frame.addEventListener('load', function () {
        postListeningToAula1();
      });

      if (lesson1ListenPollId) clearInterval(lesson1ListenPollId);
      var attempts = 0;
      lesson1ListenPollId = setInterval(function () {
        attempts += 1;
        postListeningToAula1();
        if (attempts >= 20 || lesson1StartedLogged) {
          clearInterval(lesson1ListenPollId);
          lesson1ListenPollId = null;
        }
      }, 500);
    }

    function initAula1Player() {
      safe(function () {
        var frame = ensureAula1IframeParams();
        if (!frame) return;
        if (lesson1PlayerInited) return;
        if (!window.YT || typeof window.YT.Player !== 'function') return;

        lesson1PlayerInited = true;

        var visitorId = getVisitorId();
        if (hasLesson1Completed(visitorId)) {
          lesson1CompletedLogged = true;
        }
        lesson1StartedLogged = !!safe(function () {
          return sessionStorage.getItem(LESSON1_STARTED_SESSION) === '1';
        });

        lesson1YtPlayer = new window.YT.Player('yt-aula-1', {
          events: {
            onReady: function () {
              postListeningToAula1();
            },
            onStateChange: function (event) {
              safe(function () {
                if (!event || typeof event.data === 'undefined' || !window.YT || !window.YT.PlayerState) return;
                var state = event.data;
                var player = event.target;
                lesson1YtPlayer = player || lesson1YtPlayer;

                if (state === window.YT.PlayerState.PLAYING) {
                  markLesson1Started();
                  startLesson1ProgressPoll();
                }

                if (state === window.YT.PlayerState.ENDED) {
                  markLesson1CompletedIfNeeded(
                    player && player.getCurrentTime ? player.getCurrentTime() : lesson1LastCurrent,
                    player && player.getDuration ? player.getDuration() : lesson1LastDuration
                  );
                }

                if (
                  state === window.YT.PlayerState.PAUSED ||
                  state === window.YT.PlayerState.ENDED
                ) {
                  if (lesson1PollId) {
                    clearInterval(lesson1PollId);
                    lesson1PollId = null;
                  }
                }
              });
            }
          }
        });
      });
    }

    function loadYouTubeApi() {
      safe(function () {
        var frame = ensureAula1IframeParams();
        if (!frame) return;

        bindAula1MessageListener();
        startListeningHandshake(frame);

        var previous = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = function () {
          safe(function () {
            if (typeof previous === 'function') previous();
          });
          initAula1Player();
        };

        if (window.YT && window.YT.Player) {
          initAula1Player();
          return;
        }

        if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
          var tag = document.createElement('script');
          tag.src = 'https://www.youtube.com/iframe_api';
          tag.async = true;
          var first = document.getElementsByTagName('script')[0];
          if (first && first.parentNode) {
            first.parentNode.insertBefore(tag, first);
          } else if (document.head) {
            document.head.appendChild(tag);
          }
        }

        // Retry curto caso a API chegue atrasada sem disparar o callback
        var retries = 0;
        var retryId = setInterval(function () {
          retries += 1;
          if (lesson1PlayerInited || (window.YT && window.YT.Player)) {
            initAula1Player();
            if (lesson1PlayerInited || retries >= 40) clearInterval(retryId);
          } else if (retries >= 40) {
            clearInterval(retryId);
          }
        }, 250);
      });
    }

    function onReady(fn) {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', fn);
      } else {
        fn();
      }
    }

    // Aplica ?lid/?vid o mais cedo possivel (antes do gate e do page_view)
    applyReturnUnlockFromUrl();

    onReady(function () {
      safe(function () {
        applyReturnUnlockFromUrl();
        getVisitorId();
        appendVisitorIdToAppLinks();
        maybeLogPageView();

        track('page_navigation', {
          page_path: window.location.pathname || '/',
          page_title: document.title || '',
          page_location: window.location.href || ''
        });

        document.addEventListener(
          'click',
          function (event) {
            safe(function () {
              var target = event.target;
              if (!target || typeof target.closest !== 'function') return;

              var leadEl = target.closest(
                '[data-lead-log-event], [data-analytics-event], [data-analytics-cta], [data-analytics-destination], a[href*="app.ctinvest.com.br"]'
              );
              if (leadEl) {
                // Garante vid no momento do clique (caso o href tenha mudado)
                if ((leadEl.getAttribute('href') || '').indexOf('app.ctinvest.com.br') !== -1) {
                  appendVisitorIdToAppLinks();
                }
                var leadLog = resolveLeadLogFromEl(leadEl);
                if (leadLog) {
                  sendSiteLeadLog({
                    event_type: leadLog.event_type,
                    action_label: leadLog.action_label,
                    metadata: {
                      href: leadEl.getAttribute('href') || '',
                      cta: leadEl.getAttribute('data-analytics-cta') || ''
                    }
                  });
                }
              }

              var el = target.closest('[data-analytics-event]');
              if (!el) return;

              var eventName = el.getAttribute('data-analytics-event') || 'cta_click';
              var payload = {
                cta_name: el.getAttribute('data-analytics-cta') || '',
                cta_location: el.getAttribute('data-analytics-location') || '',
                cta_destination: el.getAttribute('data-analytics-destination') || '',
                link_url: el.getAttribute('href') || '',
                link_text: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80)
              };

              Array.prototype.forEach.call(el.attributes || [], function (attr) {
                if (!attr || attr.name.indexOf('data-analytics-') !== 0) return;
                var key = attr.name.slice('data-analytics-'.length).replace(/-/g, '_');
                if (key === 'event') return;
                payload[key] = attr.value;
              });

              track(eventName, payload);
            });
          },
          true
        );

        loadYouTubeApi();
      });
    });
  } catch (e) {
    window.ctInvestTrack = function () {};
    window.ctInvestLogLeadEvent = function () { return Promise.resolve(false); };
    window.sendSiteLeadLog = function () { return Promise.resolve(false); };
  }
})();
