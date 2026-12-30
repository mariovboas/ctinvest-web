/**
 * CT Invest - Worker de borda para /r/<slug>
 * Redireciona HTTP 302 com UTMs do Supabase (short_links) ou fallback local.
 */

const SUPABASE_URL = 'https://lqrxafrhclawggppwaby.supabase.co';
const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxxcnhhZnJoY2xhd2dncHB3YWJ5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODA5NDQzMTAsImV4cCI6MjA5NjUyMDMxMH0.wXz-tSqushuN_tfE1y_kMzOh2NTqYHE2SdzGpy2kTz8';

const FALLBACK = {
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

function normalizeSlug(raw) {
  try {
    return decodeURIComponent(String(raw || '')).trim().toLowerCase();
  } catch {
    return String(raw || '').trim().toLowerCase();
  }
}

function extractSlug(url) {
  const pathMatch = url.pathname.match(/^\/r\/([^/]+)\/?$/i);
  if (pathMatch && pathMatch[1]) {
    return normalizeSlug(pathMatch[1]);
  }

  if (/^\/r\/?$/i.test(url.pathname)) {
    const fromQuery = url.searchParams.get('s');
    if (fromQuery) {
      return normalizeSlug(fromQuery).replace(/^\/+|\/+$/g, '');
    }
  }

  return '';
}

async function fetchShortLink(slug) {
  const endpoint =
    `${SUPABASE_URL}/rest/v1/short_links` +
    `?slug=eq.${encodeURIComponent(slug)}` +
    `&active=eq.true` +
    `&select=*` +
    `&limit=1`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1500);

  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        Accept: 'application/json'
      },
      signal: controller.signal
    });

    if (!res.ok) return null;
    const rows = await res.json();
    if (!Array.isArray(rows) || !rows.length) return null;
    return rows[0];
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function incrementClick(slug) {
  return fetch(`${SUPABASE_URL}/rest/v1/rpc/increment_short_link_click`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`
    },
    body: JSON.stringify({ p_slug: slug })
  }).catch(() => {});
}

function buildTargetUrl(url, record) {
  const targetUrl = new URL(record.destination_path || '/', url.origin);

  url.searchParams.forEach((value, key) => {
    if (key === 's') return;
    if (!targetUrl.searchParams.has(key)) {
      targetUrl.searchParams.set(key, value);
    }
  });

  ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach((key) => {
    if (record[key]) targetUrl.searchParams.set(key, record[key]);
  });

  return targetUrl;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const slug = extractSlug(url);

    if (!slug && !/^\/r(\/|$)/i.test(url.pathname)) {
      return env.ASSETS.fetch(request);
    }

    if (!slug) {
      return Response.redirect(`${url.origin}/`, 302);
    }

    const row = await fetchShortLink(slug);
    let record = null;
    let fromDb = false;

    if (row && row.destination_path) {
      record = {
        destination_path: row.destination_path,
        utm_source: row.utm_source || null,
        utm_medium: row.utm_medium || null,
        utm_campaign: row.utm_campaign || null,
        utm_content: row.utm_content || null,
        utm_term: row.utm_term || null
      };
      fromDb = true;
    } else if (FALLBACK[slug]) {
      record = FALLBACK[slug];
    }

    if (!record) {
      return Response.redirect(`${url.origin}/`, 302);
    }

    if (fromDb) {
      ctx.waitUntil(incrementClick(slug));
    }

    const targetUrl = buildTargetUrl(url, record);
    return Response.redirect(targetUrl.toString(), 302);
  }
};
