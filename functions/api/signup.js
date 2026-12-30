// Saves a name and email if given. Never blocks the download: the page starts it whatever happens here.
// JavaScript sends JSON and gets JSON back. Without JavaScript the form posts and lands on the thanks page.
import data from '../../data/brands.json';
const free = new Set(data.brands.flatMap(b => (b.products ?? []).filter(p => p.file).map(p => `${b.slug}/${p.id}`)));
// The footer's subscribe form sends product "updates" from any brand page.
if (data.site.footer?.subscribe) for (const b of data.brands) free.add(`${b.slug}/updates`);
const EMAIL = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]{2,}$/;

export async function onRequestPost({ request, env }) {
  const url = new URL(request.url);
  const from = request.headers.get('Origin');
  if (from && from !== 'null' && from !== url.origin) return new Response('Not allowed', { status: 403 });
  const json = (request.headers.get('Content-Type') ?? '').includes('application/json');
  let f = {};
  try { f = json ? await request.json() : Object.fromEntries(await request.formData()); } catch {}
  const brand = String(f.brand ?? ''), product = String(f.product ?? '');
  const known = free.has(`${brand}/${product}`);
  const home = `/${brand ? brand + '/' : ''}`, sub = product === 'updates';
  const thanks = !known ? '/' : sub ? home : `${home}${product}/thanks/`;
  const reply = (saved, why) => json
    ? Response.json({ saved, why }, { headers: { 'Cache-Control': 'no-store' } })
    : new Response(null, { status: 303, headers: { Location: sub ? (saved ? `${thanks}#subscribed` : `${thanks}#sub`) : saved ? `${thanks}?joined=1` : thanks, 'Cache-Control': 'no-store' } });
  if (!known) return reply(false, 'unknown');
  if (f.website) return reply(true); // hidden box only bots fill in: pretend it worked
  const email = String(f.email ?? '').trim().toLowerCase();
  const name = String(f.name ?? '').trim().replace(/\s+/g, ' ').slice(0, 100) || null;
  if (!email) return reply(false, 'empty');
  if (email.length > 254 || !EMAIL.test(email)) return reply(false, 'invalid');
  try {
    await env.DB.prepare(`INSERT INTO signups (email, brand, name, product, visitor, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
      ON CONFLICT (email, brand) DO UPDATE SET name = COALESCE(excluded.name, signups.name)`)
      .bind(email, brand, name, product, String(f.vid ?? '').slice(0, 64) || null, new Date().toISOString()).run();
  } catch (e) {
    console.error('signup not saved:', e.message); // never log the address
    return reply(false, 'error');
  }
  return reply(true);
}
export const onRequest = () => new Response(null, { status: 303, headers: { Location: '/' } });
