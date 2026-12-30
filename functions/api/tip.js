// Starts a Stripe Checkout for a tip, embedded in the page. Needs two secrets set in Cloudflare:
// STRIPE_SECRET_KEY and STRIPE_PUBLISHABLE_KEY (test keys first). Card details never touch this code.
import data from '../../data/brands.json';
const t = data.site.tips;

export async function onRequestPost({ request, env }) {
  const url = new URL(request.url), from = request.headers.get('Origin');
  if (from && from !== url.origin) return Response.json({ error: 'not_allowed' }, { status: 403 });
  if (!env.STRIPE_SECRET_KEY || !env.STRIPE_PUBLISHABLE_KEY) return Response.json({ error: 'tips_off' }, { status: 503 });
  let b = {};
  try { b = await request.json(); } catch {}
  const cents = Math.round(Number(b.amount) * 100);
  if (!Number.isFinite(cents) || cents < t.min * 100 || cents > 50000) return Response.json({ error: 'bad_amount' }, { status: 400 });
  const brand = data.brands.find(x => x.slug === String(b.brand ?? ''));
  const product = brand?.products?.find(p => p.id === String(b.product ?? ''));
  const back = `${url.origin}/${brand?.slug ? brand.slug + '/' : ''}${product ? product.id + '/' : ''}`;
  const form = new URLSearchParams({
    ui_mode: 'embedded', mode: 'payment', redirect_on_completion: 'if_required',
    return_url: `${back}?tip=done&session_id={CHECKOUT_SESSION_ID}`,
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': t.currency,
    'line_items[0][price_data][unit_amount]': String(cents),
    'line_items[0][price_data][product_data][name]': `Tip for ${data.site.owner}`,
    'line_items[0][price_data][product_data][description]': product ? `Thanks for ${product.title}` : 'Thank you!',
    'payment_intent_data[description]': 'Tip',
    'metadata[kind]': 'tip', 'metadata[brand]': brand?.slug ?? '', 'metadata[product]': product?.id ?? '',
    'metadata[visitor]': String(b.vid ?? '').slice(0, 64), 'metadata[after_download]': String(!!b.afterDownload),
  });
  const r = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST', body: form,
    headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, 'Content-Type': 'application/x-www-form-urlencoded', 'Stripe-Version': '2024-06-20' },
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { console.error('stripe:', j.error?.type, j.error?.code, j.error?.message); return Response.json({ error: 'stripe_' + (j.error?.code ?? r.status) }, { status: 502 }); }
  return Response.json({ clientSecret: j.client_secret, key: env.STRIPE_PUBLISHABLE_KEY }, { headers: { 'Cache-Control': 'no-store' } });
}
export const onRequest = () => new Response(null, { status: 405 });
