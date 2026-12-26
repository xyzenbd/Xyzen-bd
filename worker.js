// XYZEN.BD courier check Worker (final)
// Secrets needed in Cloudflare: STEADFAST_API_KEY, STEADFAST_SECRET_KEY, TEST_PASS
//   /check?phone=01XXXXXXXXX          -> {eligible:true|false}   (website only)
//   /?phone=01XXXXXXXXX&pass=TEST_PASS -> full summary            (admin only)

const ALLOWED_ORIGIN = 'https://xyzenbd.github.io';
const API = 'https://portal.packzy.com/api/v1';
const MIN_RATIO = 70; // minimum delivery success % for Full COD
const cache = new Map(); // phone -> { t, data }  (10 minutes)

async function lookup(phone, env) {
  const hit = cache.get(phone);
  if (hit && Date.now() - hit.t < 600000) return hit.data;
  const r = await fetch(API + '/fraud_check/score/' + phone, {
    headers: {
      'Api-Key': env.STEADFAST_API_KEY,
      'Secret-Key': env.STEADFAST_SECRET_KEY,
      'Content-Type': 'application/json',
    },
  });
  if (!r.ok) throw new Error('steadfast ' + r.status);
  const b = await r.json();
  const ratio = b.delivery_ratio == null ? null : Number(b.delivery_ratio);
  const band = b.volume_band || 'none';
  const data = {
    delivery_ratio: Number.isFinite(ratio) ? ratio : null,
    cancellation_ratio: b.cancellation_ratio ?? null,
    volume_band: band,
    volume_range: b.volume_range ?? null,
    total_reports: b.total_reports ?? 0,
  };
  data.eligible = data.delivery_ratio !== null && band !== 'none' && data.delivery_ratio >= MIN_RATIO;
  cache.set(phone, { t: Date.now(), data });
  return data;
}

export default {
  async fetch(req, env) {
    const cors = {
      'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
      'Content-Type': 'application/json',
    };
    const reply = (obj, status = 200) =>
      new Response(JSON.stringify(obj), { status, headers: cors });

    if (req.method === 'OPTIONS') {
      return new Response(null, {
        headers: { ...cors, 'Access-Control-Allow-Methods': 'GET', 'Access-Control-Allow-Headers': '*' },
      });
    }

    const url = new URL(req.url);
    const phone = (url.searchParams.get('phone') || '').replace(/\D/g, '').replace(/^88/, '');
    if (!/^01\d{9}$/.test(phone)) return reply({ error: 'invalid phone number' }, 400);

    // Public check used by the shop checkout: only says eligible or not
    if (url.pathname === '/check') {
      if (req.headers.get('Origin') !== ALLOWED_ORIGIN) return reply({ error: 'forbidden' }, 403);
      try {
        const d = await lookup(phone, env);
        return reply({ eligible: d.eligible });
      } catch (e) {
        return reply({ eligible: false });
      }
    }

    // Admin check: full details, needs the password
    if (!env.TEST_PASS || url.searchParams.get('pass') !== env.TEST_PASS) {
      return reply({ error: 'forbidden' }, 403);
    }
    try {
      const d = await lookup(phone, env);
      return reply({ phone, summary: d });
    } catch (e) {
      return reply({ error: 'could not reach Steadfast: ' + String(e.message || e) }, 502);
    }
  },
};
