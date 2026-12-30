import data from '../../data/brands.json';
const mode = ['off', 'basic', 'detailed'].includes(data.site.tracking) ? data.site.tracking : 'basic';
// Receives page events from app.js in small batches and stores them with what Cloudflare knows about the visit.
const TYPES = /^[a-z_]{2,30}$/;
const device = ua => /iPad|Tablet|Android(?!.*Mobile)/i.test(ua) ? 'tablet' : /Mobi|iPhone|Android/i.test(ua) ? 'phone' : /bot|crawl|spider|preview/i.test(ua) ? 'bot' : 'computer';

export async function onRequestPost({ request, env }) {
  if (mode === 'off') return new Response(null, { status: 204 });
  const url = new URL(request.url), from = request.headers.get('Origin');
  if (from && from !== url.origin) return new Response(null, { status: 403 });
  if (+(request.headers.get('Content-Length') ?? 0) > 64000) return new Response(null, { status: 413 });
  let b;
  try { b = await request.json(); } catch { return new Response(null, { status: 400 }); }
  const ev = Array.isArray(b?.ev) ? b.ev.slice(0, 50) : [];
  if (!ev.length) return new Response(null, { status: 204 });
  const cf = request.cf ?? {}, ua = (request.headers.get('User-Agent') ?? '').slice(0, 400);
  const now = new Date().toISOString(), s = v => (v == null ? null : String(v).slice(0, 200));
  // basic: device and country only. detailed: also IP, browser, region, city and network.
  const full = mode === 'detailed';
  const meta = [full ? s(request.headers.get('CF-Connecting-IP')) : null, full ? ua : null, device(ua), s(cf.country), full ? s(cf.region) : null, full ? s(cf.city) : null, full ? s(cf.asOrganization) : null];
  const stmt = env.DB.prepare('INSERT INTO events (at, visitor, session, path, type, ms, detail, ip, ua, device, country, region, city, network) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14)');
  const rows = ev.filter(e => TYPES.test(e?.e)).map(e => stmt.bind(now, s(b.vid)?.slice(0, 64), s(b.sid)?.slice(0, 64), s(b.path), e.e,
    Number.isFinite(e.ms) ? Math.round(e.ms) : null, e.d ? JSON.stringify(e.d).slice(0, 1000) : null, ...meta));
  try { if (rows.length) await env.DB.batch(rows); } catch (e) { console.error('events not saved:', e.message); }
  return new Response(null, { status: 204 });
}
export const onRequest = () => new Response(null, { status: 405 });
