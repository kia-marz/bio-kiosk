import data from '../../data/brands.json';
// Short links: /go/<name> forwards to site.go[name] (a referral link, say) and counts the click.
// Change the target in brands.json and every link already shared or baked into a kit follows.
const links = data.site.go ?? {};
const mode = ['off', 'basic', 'detailed'].includes(data.site.tracking) ? data.site.tracking : 'basic';
const device = ua => /iPad|Tablet|Android(?!.*Mobile)/i.test(ua) ? 'tablet' : /Mobi|iPhone|Android/i.test(ua) ? 'phone' : /bot|crawl|spider|preview/i.test(ua) ? 'bot' : 'computer';

export async function onRequestGet({ request, env, params, waitUntil }) {
  const name = String(params.name ?? '').toLowerCase(), to = links[name];
  if (!to) return new Response(null, { status: 302, headers: { Location: '/' } });
  if (mode !== 'off') {
    const cf = request.cf ?? {}, ua = (request.headers.get('User-Agent') ?? '').slice(0, 400), full = mode === 'detailed';
    const s = v => (v == null ? null : String(v).slice(0, 200));
    const from = request.headers.get('Referer') ? new URL(request.headers.get('Referer')).pathname : null;
    waitUntil(env.DB.prepare('INSERT INTO events (at, path, type, detail, ip, ua, device, country, region, city, network) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11)')
      .bind(new Date().toISOString(), `/go/${name}`, 'go', JSON.stringify({ name, from }), full ? s(request.headers.get('CF-Connecting-IP')) : null,
        full ? ua : null, device(ua), s(cf.country), full ? s(cf.region) : null, full ? s(cf.city) : null, full ? s(cf.asOrganization) : null)
      .run().catch(e => console.error('click not saved:', e.message)));
  }
  return new Response(null, { status: 302, headers: { Location: to, 'Cache-Control': 'no-store' } });
}
