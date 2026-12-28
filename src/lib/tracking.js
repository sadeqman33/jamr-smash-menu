const ATTR_KEY = 'maazab_attribution_v1';
const ATTR_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const initializedMetaIds = new Set();
const initializedTikTokIds = new Set();

function readCookie(name) {
  try {
    const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
    return match ? decodeURIComponent(match[1]) : '';
  } catch {
    return '';
  }
}

export function captureAttributionFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const keys = [
      'utm_source',
      'utm_medium',
      'utm_campaign',
      'utm_content',
      'utm_term',
      'fbclid',
      'ttclid',
      'gclid',
    ];
    const found = {};
    let hasAny = false;
    for (const k of keys) {
      const v = params.get(k);
      if (v && v.trim()) {
        found[k] = v.trim();
        hasAny = true;
      }
    }
    if (hasAny) {
      const existing = getStoredAttribution() || {};
      const next = {
        ...existing,
        ...found,
        referrer: document.referrer || existing.referrer || '',
        landingUrl: window.location.href,
        capturedAt: Date.now(),
      };
      if (found.fbclid) {
        next.fbc = `fb.1.${Date.now()}.${found.fbclid}`;
      }
      localStorage.setItem(ATTR_KEY, JSON.stringify(next));
      return next;
    }
    return getStoredAttribution();
  } catch {
    return null;
  }
}

export function getStoredAttribution() {
  try {
    const raw = localStorage.getItem(ATTR_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    const valid =
      parsed && (!parsed.capturedAt || Date.now() - parsed.capturedAt <= ATTR_TTL_MS)
        ? parsed
        : null;
    const fbp = readCookie('_fbp');
    const fbc = readCookie('_fbc') || valid?.fbc || '';
    if (!valid && !fbp && !fbc) return null;
    return {
      ...(valid || {}),
      ...(fbp ? { fbp } : {}),
      ...(fbc ? { fbc } : {}),
    };
  } catch {
    return null;
  }
}

export function initPixels({ metaPixelId, tiktokPixelId, enabled = true }) {
  if (!enabled || typeof window === 'undefined') return;

  const cleanMeta = String(metaPixelId || '').replace(/[^0-9]/g, '');
  if (cleanMeta && !initializedMetaIds.has(cleanMeta)) {
    initializedMetaIds.add(cleanMeta);
    if (!window.fbq) {
      /* eslint-disable */
      (function (f, b, e, v, n, t, s) {
        if (f.fbq) return;
        n = f.fbq = function () {
          n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
        };
        if (!f._fbq) f._fbq = n;
        n.push = n;
        n.loaded = !0;
        n.version = '2.0';
        n.queue = [];
        t = b.createElement(e);
        t.async = !0;
        t.src = v;
        s = b.getElementsByTagName(e)[0];
        s.parentNode.insertBefore(t, s);
      })(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
      /* eslint-enable */
    }
    window.fbq('init', cleanMeta);
    window.fbq('track', 'PageView');
  }

  const cleanTikTok = String(tiktokPixelId || '').replace(/[^A-Za-z0-9_-]/g, '');
  if (cleanTikTok && !initializedTikTokIds.has(cleanTikTok)) {
    initializedTikTokIds.add(cleanTikTok);
    if (!window.ttq) {
      /* eslint-disable */
      (function (w, d, t) {
        w.TiktokAnalyticsObject = t;
        var ttq = (w[t] = w[t] || []);
        ttq.methods = [
          'page',
          'track',
          'identify',
          'instances',
          'debug',
          'on',
          'off',
          'once',
          'ready',
          'alias',
          'group',
          'enableCookie',
        ];
        ttq.setAndDefer = function (t, e) {
          t[e] = function () {
            t.push([e].concat(Array.prototype.slice.call(arguments, 0)));
          };
        };
        for (var i = 0; i < ttq.methods.length; i++) ttq.setAndDefer(ttq, ttq.methods[i]);
        ttq.load = function (e) {
          var s = d.createElement('script');
          s.type = 'text/javascript';
          s.async = true;
          s.src = 'https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=' + e + '&lib=' + t;
          var x = d.getElementsByTagName('script')[0];
          x.parentNode.insertBefore(s, x);
        };
      })(window, document, 'ttq');
      /* eslint-enable */
    }
    window.ttq.load(cleanTikTok);
    window.ttq.page();
  }
}

export function trackViewContent(item) {
  if (!item) return;
  try {
    if (window.fbq) {
      window.fbq('track', 'ViewContent', {
        content_ids: [item.id],
        content_name: item.nameAr,
        content_type: 'product',
        value: Number(item.price || 0),
        currency: 'IQD',
      });
    }
    if (window.ttq) {
      window.ttq.track('ViewContent', {
        content_id: item.id,
        content_name: item.nameAr,
        value: Number(item.price || 0),
        currency: 'IQD',
      });
    }
  } catch {
    // ignore pixel block
  }
}

export function trackAddToCart(item, qty = 1, unitPrice = null) {
  if (!item) return;
  const val = Number(unitPrice ?? item.price ?? 0) * Number(qty || 1);
  try {
    if (window.fbq) {
      window.fbq('track', 'AddToCart', {
        content_ids: [item.id],
        content_name: item.nameAr,
        content_type: 'product',
        value: val,
        currency: 'IQD',
      });
    }
    if (window.ttq) {
      window.ttq.track('AddToCart', {
        content_id: item.id,
        content_name: item.nameAr,
        quantity: Number(qty || 1),
        value: val,
        currency: 'IQD',
      });
    }
  } catch {
    // ignore
  }
}

export function trackInitiateCheckout(total, numItems) {
  try {
    if (window.fbq) {
      window.fbq('track', 'InitiateCheckout', {
        value: Number(total || 0),
        num_items: Number(numItems || 1),
        currency: 'IQD',
      });
    }
    if (window.ttq) {
      window.ttq.track('InitiateCheckout', {
        value: Number(total || 0),
        currency: 'IQD',
      });
    }
  } catch {
    // ignore
  }
}

export function trackPurchase(order) {
  if (!order) return;
  const eventId = order.eventId || order.code;
  const contentIds = (order.items || []).map((it) => it.itemId);
  try {
    if (window.fbq) {
      window.fbq(
        'track',
        'Purchase',
        {
          content_ids: contentIds,
          content_type: 'product',
          value: Number(order.total || 0),
          currency: 'IQD',
          num_items: (order.items || []).reduce((s, it) => s + Number(it.quantity || 1), 0),
        },
        { eventID: eventId }
      );
    }
    if (window.ttq) {
      window.ttq.track('CompletePayment', {
        value: Number(order.total || 0),
        currency: 'IQD',
        content_id: contentIds.join(','),
      });
    }
  } catch {
    // ignore
  }
}

export function formatAttributionLabel(attr) {
  if (!attr || typeof attr !== 'object') return null;
  const src = String(attr.utm_source || '').toLowerCase();
  if (attr.fbclid || src === 'ig' || src === 'instagram' || src === 'fb' || src === 'facebook' || src === 'meta') {
    const camp = attr.utm_campaign ? ` · ${attr.utm_campaign}` : '';
    return src === 'ig' || src === 'instagram' ? `Instagram Ad${camp}` : `Meta Ad${camp}`;
  }
  if (attr.ttclid || src === 'tiktok' || src === 'tt') {
    const camp = attr.utm_campaign ? ` · ${attr.utm_campaign}` : '';
    return `TikTok Ad${camp}`;
  }
  if (attr.gclid || src === 'google') {
    return `Google Ad${attr.utm_campaign ? ` · ${attr.utm_campaign}` : ''}`;
  }
  if (src) {
    return `${attr.utm_source}${attr.utm_campaign ? ` · ${attr.utm_campaign}` : ''}`;
  }
  return null;
}
