/**
 * CT Invest - Redirecionador de links curtos /r/<slug>
 *
 * Roda de forma sincrona no <head>. Em Workers Static Assets, rotas /r/<slug>
 * inexistentes caem no index.html (ou 404.html); este script intercepta antes
 * de renderizar a Home.
 */
(function () {
  'use strict';

  var FIRST_TOUCH_KEY = 'ctinvest_first_touch_attribution';
  var LAST_TOUCH_KEY = 'ctinvest_last_touch_attribution';
  var UTM_KEY = 'ctinvest_utm';

  var FALLBACK = {
    forex: {
      destination_path: '/aprenda-forex/',
      utm_source: 'instagram',
      utm_medium: 'auto_reply',
      utm_campaign: 'post_forex',
      utm_content: 'forex'
    },
    copy: {
      destination_path: '/copy-b3/',
      utm_source: 'instagram',
      utm_medium: 'auto_reply',
      utm_campaign: 'post_copy_b3',
      utm_content: 'copy'
    },
    global: {
      destination_path: '/luigi/',
      utm_source: 'instagram',
      utm_medium: 'auto_reply',
      utm_campaign: 'post_global',
      utm_content: 'global'
    }
  };

  function safe(fn) {
    try {
      return fn();
    } catch (e) {
      return undefined;
    }
  }

  function extractSlug() {
    var path = String(window.location.pathname || '');
    var pathMatch = path.match(/^\/r\/([^/?#]+)/i);
    if (pathMatch && pathMatch[1]) {
      try {
        return decodeURIComponent(pathMatch[1]).trim().toLowerCase();
      } catch (e) {
        return String(pathMatch[1]).trim().toLowerCase();
      }
    }

    var normalized = path.replace(/\/+$/, '') || '/';
    if (normalized.toLowerCase() === '/r') {
      var params = new URLSearchParams(window.location.search || '');
      var fromQuery = String(params.get('s') || '').trim();
      if (!fromQuery) return '';
      try {
        return decodeURIComponent(fromQuery).trim().toLowerCase().replace(/^\/+|\/+$/g, '');
      } catch (e) {
        return fromQuery.trim().toLowerCase().replace(/^\/+|\/+$/g, '');
      }
    }

    return '';
  }

  var slug = extractSlug();
  if (!slug) return;

  document.documentElement.style.visibility = 'hidden';

  function nowIso() {
    try {
      return new Date().toISOString();
    } catch (e) {
      return String(Date.now());
    }
  }

  function buildAttribution(link, linkSlug) {
    return {
      slug: linkSlug || null,
      destination_path: link.destination_path || '/',
      utm_source: link.utm_source || null,
      utm_medium: link.utm_medium || null,
      utm_campaign: link.utm_campaign || null,
      utm_content: link.utm_content || null,
      utm_term: link.utm_term || null,
      captured_at: nowIso()
    };
  }

  function saveAttribution(attr) {
    safe(function () {
      var utm = {};
      ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach(function (key) {
        if (attr[key]) utm[key] = attr[key];
      });
      if (Object.keys(utm).length) {
        sessionStorage.setItem(UTM_KEY, JSON.stringify(utm));
        localStorage.setItem(UTM_KEY, JSON.stringify(utm));
      }
      localStorage.setItem(LAST_TOUCH_KEY, JSON.stringify(attr));
      if (!localStorage.getItem(FIRST_TOUCH_KEY)) {
        localStorage.setItem(FIRST_TOUCH_KEY, JSON.stringify(attr));
      }
    });
  }

  function mergeQuery(destinationPath, link, incomingSearch) {
    var url;
    try {
      url = new URL(destinationPath, window.location.origin);
    } catch (e) {
      url = new URL('/', window.location.origin);
    }

    var incoming = new URLSearchParams(incomingSearch || '');
    incoming.forEach(function (value, key) {
      if (key === 's' || key === 'lid' || key === 'vid') return;
      if (!url.searchParams.has(key)) url.searchParams.set(key, value);
    });

    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach(function (key) {
      if (link[key]) url.searchParams.set(key, link[key]);
    });

    return url.pathname + (url.search || '') + (url.hash || '');
  }

  function fetchWithTimeout(resource, options, timeoutMs) {
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () {
      if (controller) controller.abort();
    }, timeoutMs || 1500);
    var opts = options || {};
    if (controller) opts.signal = controller.signal;
    return fetch(resource, opts).finally(function () {
      clearTimeout(timer);
    });
  }

  function fetchShortLink(linkSlug) {
    var base = String(window.LUIGI_SUPABASE_URL || '').replace(/\/$/, '');
    var key = String(window.LUIGI_SUPABASE_ANON_KEY || '');
    if (!base || !key) return Promise.resolve(null);

    var endpoint = base + '/rest/v1/short_links'
      + '?slug=eq.' + encodeURIComponent(linkSlug)
      + '&active=eq.true'
      + '&select=*'
      + '&limit=1';

    return fetchWithTimeout(endpoint, {
      method: 'GET',
      headers: {
        apikey: key,
        Authorization: 'Bearer ' + key,
        Accept: 'application/json'
      },
      mode: 'cors',
      credentials: 'omit'
    }, 1500).then(function (res) {
      if (!res || !res.ok) return null;
      return res.json();
    }).then(function (rows) {
      if (!rows || !rows.length) return null;
      return rows[0];
    }).catch(function () {
      return null;
    });
  }

  function incrementClick(linkSlug) {
    safe(function () {
      var base = String(window.LUIGI_SUPABASE_URL || '').replace(/\/$/, '');
      var key = String(window.LUIGI_SUPABASE_ANON_KEY || '');
      if (!base || !key || !linkSlug) return;
      fetch(base + '/rest/v1/rpc/increment_short_link_click', {
        method: 'POST',
        headers: {
          apikey: key,
          Authorization: 'Bearer ' + key,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal'
        },
        body: JSON.stringify({ p_slug: linkSlug }),
        keepalive: true,
        mode: 'cors',
        credentials: 'omit'
      }).catch(function () {});
    });
  }

  function restoreVisibility() {
    safe(function () {
      document.documentElement.style.visibility = '';
    });
  }

  function redirectTo(link, linkSlug, fromDb) {
    var attr = buildAttribution(link, linkSlug);
    saveAttribution(attr);
    if (fromDb) incrementClick(linkSlug);
    var finalUrl = mergeQuery(link.destination_path || '/', link, window.location.search);
    window.location.replace(finalUrl);
  }

  function goHome() {
    restoreVisibility();
    window.location.replace('/');
  }

  var fallback = FALLBACK[slug]
    ? {
        destination_path: FALLBACK[slug].destination_path,
        utm_source: FALLBACK[slug].utm_source,
        utm_medium: FALLBACK[slug].utm_medium,
        utm_campaign: FALLBACK[slug].utm_campaign,
        utm_content: FALLBACK[slug].utm_content
      }
    : null;

  fetchShortLink(slug).then(function (row) {
    if (row && row.destination_path) {
      redirectTo({
        destination_path: row.destination_path,
        utm_source: row.utm_source || null,
        utm_medium: row.utm_medium || null,
        utm_campaign: row.utm_campaign || null,
        utm_content: row.utm_content || null,
        utm_term: row.utm_term || null
      }, slug, true);
      return;
    }
    if (fallback) {
      redirectTo(fallback, slug, false);
      return;
    }
    goHome();
  });
})();
