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

    function loadStoredUtms() {
      return safe(function () {
        var raw = sessionStorage.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) : {};
      }) || {};
    }

    function storeUtms(utm) {
      safe(function () {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(utm));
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

    function onReady(fn) {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', fn);
      } else {
        fn();
      }
    }

    onReady(function () {
      safe(function () {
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
      });
    });
  } catch (e) {
    window.ctInvestTrack = function () {};
  }
})();
