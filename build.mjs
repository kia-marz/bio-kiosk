// Builds dist/ from data/brands.json. No dependencies: node build.mjs [--launch] [--tips]
// --launch refuses to finish while a free download is missing, so a dead kit can't go live.
// --tips shows the tip box even when site.tips.on is false (for testing before Stripe is connected).
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const errors0 = [];
const root = dirname(fileURLToPath(import.meta.url));
const at = (...p) => join(root, ...p);
const launch = process.argv.includes('--launch');
const { site, brands } = JSON.parse(readFileSync(at('data/brands.json'), 'utf8'));
// kiosk.json is part of Kiosk itself, not your settings: it names the version and where the code lives.
const K = JSON.parse(readFileSync(at('kiosk.json'), 'utf8'));
const repoOk = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(K.repo ?? '');
const NOTICE = `Kiosk ${K.version}${repoOk ? ` ${K.repo}` : ''} - ${K.license}, https://polyformproject.org/licenses/small-business/1.0.0\nRequired Notice: Copyright ${K.author}${/^https:/.test(K.authorUrl ?? '') ? ` (${K.authorUrl})` : ''}`;
const tips = site.tips && (site.tips.on || process.argv.includes('--tips')) ? site.tips : null;
const tracking = ['off', 'basic', 'detailed'].includes(site.tracking) ? site.tracking : 'basic';
const icon = site.icon ?? brands.find(b => b.image)?.image;
// site.colors (optional) overrides the colours at the top of src/style.css.
const COLOR_VARS = { background: 'bg', card: 'card', line: 'line', text: 'text', soft: 'soft', placeholder: 'placeholder', accent: 'accent', button: 'button', buttonText: 'button-text' };
const colors = site.colors ?? {};
for (const [k, v] of Object.entries(colors)) if (!COLOR_VARS[k] || !/^#[0-9a-fA-F]{6}$/.test(v)) errors0.push(`colors.${k} needs to be one of ${Object.keys(COLOR_VARS).join(', ')} with a colour like #1A2B3C`);
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(',');
const themeCss = Object.keys(colors).length ? `\n:root{${Object.entries(colors).filter(([k]) => COLOR_VARS[k]).map(([k, v]) => `--${COLOR_VARS[k]}:${v};`).join('')}${colors.accent ? `--accent-soft:rgba(${rgb(colors.accent)},.14);` : ''}}\n` : '';
const MAX = 25 * 1024 * 1024; // Cloudflare Pages limit for one file
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => `$${Number.isInteger(+n) ? n : (+n).toFixed(2)}`;
const errors = errors0, warnings = [];
const RESERVED = ['api', 'go', 'thanks', 'privacy', 'downloads', 'assets'];

const seen = new Set();
for (const b of brands) for (const s of [b.slug, ...(b.aliases ?? [])]) {
  if (seen.has(s)) errors.push(`Two brands use the address "/${s}"`);
  seen.add(s);
  if (!/^[a-z0-9-]*$/.test(s) || RESERVED.includes(s) || (s === '' && s !== b.slug)) errors.push(`"${s}" can't be used as an address`);
}
for (const b of brands) {
  const ids = new Set();
  for (const p of b.products ?? []) {
    const where = `${b.name}: ${p.title}`;
    if (!/^[a-z0-9-]+$/.test(p.id ?? '') || RESERVED.includes(p.id)) errors.push(`${where} needs an id of lowercase letters, numbers and dashes`);
    if (ids.has(p.id)) errors.push(`${where}: two products use the id "${p.id}"`);
    ids.add(p.id);
    if (p.stripeLink && !p.stripeLink.startsWith('https://buy.stripe.com/')) errors.push(`${where} needs a link that starts with https://buy.stripe.com/`);
    if (p.stripeLink && !(p.price > 0)) errors.push(`${where} has a Stripe link but no price`);
    for (const x of p.buttons ?? []) if (!x.label || !(x.file ? p.file : /^(https:\/\/|\/)/.test(x.href ?? ''))) errors.push(`${where}: each button needs a label and a link (https://... or /...), or "file": true with a file`);
    if (p.file) {
      const f = at('downloads', p.file);
      p.ready = existsSync(f);
      if (!p.ready) (launch ? errors : warnings).push(`Download missing: downloads/${p.file}. Its page says it isn't up yet.`);
      else if (statSync(f).size > MAX) errors.push(`${p.file} is over the 25 MB limit`);
      else { const n = statSync(f).size; p.size = n < 1e6 ? `${Math.ceil(n / 1000)} KB` : `${(n / 1e6).toFixed(1)} MB`; }
    }
  }
}
for (const [k, v] of Object.entries(site.go ?? {})) if (!/^[a-z0-9-]+$/.test(k) || !/^https:\/\//.test(v)) errors.push(`site.go.${k} needs a lowercase name and a link that starts with https://`);
if (site.footer?.note && !/^(https:\/\/|\/)/.test(site.footer.note.url ?? '')) errors.push('site.footer.note needs a url that starts with https:// or /');
if (errors.length) { console.error('NOT BUILT\n- ' + errors.join('\n- ')); process.exit(1); }

const page = ({ title, desc, body, data = {} }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="theme-color" content="${colors.background ?? '#141517'}">
${icon ? `<link rel="icon" href="/assets/${esc(icon)}">` : ''}
<link rel="preload" href="/assets/poppins-600.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/style.css">
</head>
<body>
<main data-track="${tracking}"${Object.entries(data).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('')}>
${body}
</main>
<script src="/assets/app.js" defer></script>
</body>
</html>
`;
const WHY = site.why ?? 'Your data is never sold. It\'s used only to tell you about new launches and free products.';
// The footer on every page: an optional recommendation (site.footer.note), "follow me" with the main page's socials,
// and a subscribe form. Pages that already ask for an email (download pages) leave the form out.
const F = site.footer ?? {};
const ownerLinks = () => brands.find(x => x.slug === '')?.links ?? [];
const subscribe = b => F.subscribe ? `<form class="sub" id="sub" action="/api/signup" method="post" novalidate>
<h2 class="sub-head">${esc(F.subscribeTitle ?? 'Get new launches by email')}</h2><p>${esc(F.subscribe)}</p>
<input type="hidden" name="brand" value="${esc(b?.slug ?? '')}"><input type="hidden" name="product" value="updates">
<label for="sub-name">Name</label>
<input id="sub-name" name="name" type="text" autocomplete="name" maxlength="100" placeholder="Your name">
<label for="sub-email">Email</label>
<input id="sub-email" name="email" type="email" autocomplete="email" inputmode="email" maxlength="254" placeholder="you@example.com">
<p class="why">${esc(WHY)}</p>
<div class="trap" aria-hidden="true"><label>Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label></div>
<button type="submit" class="sub-go">Subscribe</button>
<p class="sub-msg" role="status"></p>
</form>
<p class="sub-ok" id="subscribed">You're subscribed. Thanks!</p>` : '';
const foot = (b, o = {}) => `<footer>
${b && (F.note || F.follow || F.subscribe) ? `<div class="more">
${F.note ? `<div class="note">${F.note.title ? `<h2>${esc(F.note.title)}</h2>` : ''}<p>${esc(F.note.text)}</p><a class="button alt" href="${esc(F.note.url)}" rel="sponsored" data-t="footer:note">${esc(F.note.label)}</a>${F.note.disclose ? `<p class="disclose">${esc(F.note.disclose)}</p>` : ''}</div>` : ''}
${F.follow ? `<div class="follow"><h2>${esc(F.followTitle ?? 'Follow along')}</h2><p>${esc(F.follow)}</p>${socials({ links: ownerLinks() })}</div>` : ''}
${o.form === false ? '' : subscribe(b)}
</div>` : ''}
<nav class="legal">${b?.slug === '' ? '' : `<a href="/">${esc(site.owner)}</a>`}<a href="/privacy/">Privacy</a></nav>
<p class="made">${repoOk ? `<a href="${esc(K.repo)}" rel="noopener" data-t="made">Made with Kiosk v${esc(K.version)}</a>` : `Made with Kiosk v${esc(K.version)}`}</p>
</footer>`;

const ICONS = {
  instagram: '<rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.4" cy="6.6" r="1.3" fill="currentColor"/>',
  tiktok: '<path fill="currentColor" d="M16.6 3c.3 2.2 1.6 3.6 3.9 3.8v3.1c-1.4.1-2.7-.3-3.9-1.1v5.9c0 3.4-2.4 5.8-5.7 5.8-3.1 0-5.6-2.4-5.6-5.5 0-3.4 2.9-5.9 6.4-5.4v3.2c-1.6-.4-3.1.6-3.1 2.2 0 1.3 1 2.3 2.3 2.3 1.5 0 2.4-1 2.4-2.7V3z"/>',
  youtube: '<rect x="2" y="5" width="20" height="14" rx="4" fill="currentColor"/><path d="M10 9l5.2 3-5.2 3z" style="fill:var(--bg)"/>',
  facebook: '<path fill="currentColor" d="M14 8V6.5c0-.8.3-1.3 1.4-1.3H17V2.2C16.5 2.1 15.4 2 14.3 2 11.9 2 10.5 3.4 10.5 6v2H8v3.2h2.5V22H14V11.2h2.6L17 8z"/>',
  x: '<path fill="currentColor" d="M17.5 3h3l-6.6 7.6L21.7 21h-6l-4.7-6.1L5.6 21h-3l7.1-8.1L2.3 3h6.1l4.2 5.6zm-1 16.2h1.7L7.6 4.7H5.8z"/>',
  github: '<path fill="currentColor" d="M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.3-3.4-1.3-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.6 2.4 1.1 2.9.8.1-.7.4-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.8 1a9.6 9.6 0 0 1 5 0c1.9-1.3 2.8-1 2.8-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.9-2.3 4.7-4.6 5 .4.3.7.9.7 1.9V21c0 .3.2.6.7.5A10 10 0 0 0 12 2z"/>',
};
const label = l => l.label ?? l.type[0].toUpperCase() + l.type.slice(1);
const socials = b => b.links?.length ? `<nav class="socials" aria-label="Social accounts">${b.links.map(l =>
  `<a href="${esc(l.url)}" aria-label="${esc(label(l) + ' ' + (l.detail ?? ''))}" data-t="social:${esc(l.type)}"><svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">${ICONS[l.type] ?? ''}</svg></a>`).join('')}</nav>` : '';
const head = b => `<header class="brand">
${b.image ? `<img class="avatar" src="/assets/${esc(b.image)}" alt="" width="112" height="112">` : ''}
<p class="name">${esc(b.name)}</p>
<h1>${esc(b.headline)}</h1>
${b.intro ? `<p class="intro">${esc(b.intro)}</p>` : ''}
${socials(b)}
</header>`;
const challenge = c => c ? `<div class="challenge" data-start="${c.start}" data-days="${c.days}" data-tz="${c.timezone}" hidden><p></p><div class="track"><i></i></div></div>` : '';

const home = b => `/${b.slug ? b.slug + '/' : ''}`;
// Where a card's button goes: a free download gets its own page, otherwise the product's link.
const target = (b, p) => p.soon ? null : p.file ? `${home(b)}${p.id}/` : p.stripeLink ?? p.href ?? null;
const price = p => p.price > 0 ? `<p class="price">${money(p.price)}${p.was ? ` <s>${money(p.was)}</s>` : ''}</p>` : '';
const thumb = p => p.image ? `<img class="thumb" src="/assets/${esc(p.image)}" alt="" width="80" height="80" loading="lazy">` : `<span class="thumb blank" aria-hidden="true">${esc(p.title[0])}</span>`;
const button = (id, to, words, cls = 'button') => {
  const out = /^https?:/.test(to);
  return `<a class="${cls}" href="${esc(to)}"${out ? ' rel="noopener"' : ''} data-t="card:${esc(id)}">${esc(words)}</a>`;
};
// A card shows one button, or several when p.buttons is set (the first is the main one).
const card = (b, p) => {
  const to = target(b, p);
  const btns = !p.soon && p.buttons?.length
    ? `<div class="buttons">${p.buttons.map((x, i) => button(`${p.id}:${i}`, x.file ? `${home(b)}${p.id}/` : x.href, x.label, i ? 'button alt' : 'button')).join('')}</div>`
    : p.links?.length ? socials({ links: p.links }).replace('class="socials"', 'class="socials in-card"').replace(/data-t="social:/g, `data-t="card:${esc(p.id)}:`)
    : to ? button(p.id, to, p.cta) : p.soon || p.cta ? `<span class="button off">${esc(p.cta ?? 'Coming soon')}</span>` : '';
  const top = p.challenge
    ? `<div class="top"><div><h2>${esc(p.title)}</h2>${p.text ? `<p>${esc(p.text)}</p>` : ''}</div></div>\n${challenge(p.challenge)}`
    : `<div class="top">${thumb(p)}<div><h2>${esc(p.title)}</h2>${p.text ? `<p>${esc(p.text)}</p>` : ''}${price(p)}</div></div>`;
  return `<li class="card${p.challenge ? ' series' : ''}" id="p-${esc(p.id)}">\n${top}\n${btns}\n</li>`;
};
const cards = b => b.products?.length ? `<ul class="cards">${b.products.map(p => card(b, p)).join('\n')}</ul>` : '';

const needs = p => p.needs?.length ? `<div class="needs"><h3>What you'll need</h3><ul>${p.needs.map(n => `<li>${esc(n)}</li>`).join('')}</ul></div>` : '';
const tipBox = () => tips ? `<div class="tip" data-min="${tips.min}" hidden>
<button type="button" class="tip-toggle" aria-expanded="false" aria-controls="tip-panel">Leave a tip <span class="chev" aria-hidden="true"></span></button>
<div class="tip-panel" id="tip-panel" hidden>
<p>It's free. If it helps you, a tip helps me make more.</p>
<div class="chips" role="group" aria-label="Tip amount">${tips.amounts.map((a, i) => `<button type="button" class="chip" data-amount="${a}" aria-pressed="${i === 0}">${money(a)}</button>`).join('')}<button type="button" class="chip" data-amount="custom" aria-pressed="false">Custom</button></div>
<label class="custom" hidden><span>Amount in dollars</span><input type="number" inputmode="decimal" min="${tips.min}" max="500" step="0.01" value="${tips.custom ?? tips.amounts.at(-1)}" name="tip"></label>
<button type="button" class="tip-go">Tip ${money(tips.amounts[0])}</button>
<p class="tip-msg" role="status"></p>
<div class="tip-pay" hidden></div>
</div>
<p class="tip-thanks" hidden>Thank you for the tip! It means a lot.</p>
</div>` : '';
const freePage = (b, p) => {
  const base = `${home(b)}${p.id}/`, file = `/downloads/${encodeURIComponent(p.file)}`;
  return page({
    title: `${p.title} | ${b.name}`, desc: p.text, data: { brand: b.slug, product: p.id, file },
    body: `<a class="back" href="${home(b)}">${esc(b.name)}</a>
<header class="product">${thumb(p)}<h1>${esc(p.title)}</h1><p class="intro">${esc(p.text)}</p></header>
${p.ready ? `<form class="get" id="get" action="/api/signup" method="post" novalidate>
<input type="hidden" name="brand" value="${esc(b.slug)}"><input type="hidden" name="product" value="${esc(p.id)}">
<label for="name">Name</label>
<input id="name" name="name" type="text" autocomplete="name" maxlength="100" placeholder="Your name">
<label for="email">Email</label>
<input id="email" name="email" type="email" autocomplete="email" inputmode="email" maxlength="254" placeholder="you@example.com">
<p class="why">${esc(WHY)}</p>
<div class="trap" aria-hidden="true"><label>Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label></div>
</form>
${tipBox()}
<button class="download" form="get">${esc(p.button ?? 'Download')}</button>
<a class="retry" href="${file}" download hidden aria-disabled="true">Didn't start? Click here to retry</a>
<p class="size">${p.file.endsWith('.zip') ? 'Zip file' : 'File'}, ${p.size}</p>
${p.also ? `<a class="also" href="${esc(p.also.url)}" rel="noopener" data-t="also:${esc(p.id)}">${esc(p.also.label)}</a>` : ''}
${p.computer ? `<p class="phone">On your phone? This is for a computer, so open this page there: <span class="address" data-path="${base}">${base}</span> <button type="button" class="plain" data-copy="${base}" hidden>Copy the link</button></p>` : ''}` : `<p class="notyet">This isn't up yet. Check back soon.</p>`}
${needs(p)}
${foot(b, { form: false })}`,
  });
};

rmSync(at('dist'), { recursive: true, force: true });
const put = (path, html) => { mkdirSync(dirname(at('dist', path)), { recursive: true }); writeFileSync(at('dist', path), html); };
let n = 0;
for (const b of brands) {
  put(join(b.slug, 'index.html'), page({
    title: b.slug ? `${b.name} | ${site.owner}` : b.name, desc: b.headline, data: { brand: b.slug },
    body: [head(b), challenge(b.challenge), b.comingSoon ? `<p class="notyet">${esc(b.comingSoon)}</p>` : '', cards(b), foot(b)].filter(Boolean).join('\n'),
  }));
  for (const p of b.products ?? []) if (p.file) {
    n++;
    put(join(b.slug, p.id, 'index.html'), freePage(b, p));
    // Only used when JavaScript is off: the form posts, then lands here.
    if (p.ready) put(join(b.slug, p.id, 'thanks/index.html'), page({
      title: 'Your download is ready', desc: p.title, data: { brand: b.slug, product: p.id },
      body: `<header class="product"><h1>Your download is ready.</h1><p class="intro" data-note></p></header>
<a class="button" href="/downloads/${encodeURIComponent(p.file)}" download>${esc(p.button ?? 'Download')}</a>
<p class="size">${p.size}</p>
<footer><a href="${home(b)}${p.id}/">Back</a><a href="/privacy/">Privacy</a></footer>`,
    }));
  }
}
const contact = site.contact ? ` Message me on <a href="${esc(site.contact.url)}">${esc(site.contact.label)}</a> and I'll remove them.` : '';
const watched = {
  off: `<p><b>How the site gets used.</b> Nothing. This site doesn't record visits.</p>`,
  basic: `<p><b>How the site gets used.</b> To see what works, the site records what happens on each page: which page, where you came from, your country, whether you're on a phone or computer, how far you scroll, what you tap, which boxes you click into and whether you started a tip. It never records what you type unless you press the button to send it, and it doesn't keep your IP address. A random number in your browser tells repeat visits apart. There are no ads and nothing is shared with advertisers.</p>`,
  detailed: `<p><b>How the site gets used.</b> To see what works, the site records visits and what happens on each page: which page, where you came from, roughly where you are (city and country), your device and browser, your IP address, how far you scroll, what you tap, which boxes you click into and whether you started a tip. It never records what you type unless you press the button to send it. A random number in your browser tells repeat visits apart. There are no ads and nothing is shared with advertisers.</p>`,
}[tracking];
put('privacy/index.html', page({ title: `Privacy | ${site.owner}`, desc: 'What this site collects and why.', body: `<header class="product"><h1>What this site collects</h1></header>
<section class="text">
<p><b>Your name and email</b>, if you give them, with the page you were on and the date. I use them to tell you when I release something new. I don't sell them or give them to anyone to advertise to you. You can download the free stuff without them.</p>
${watched}
<p><b>Tips and purchases</b> go through Stripe. I never see your card number.</p>
<p>Cloudflare hosts the site and stores this for me. Want your details deleted?${contact}</p>
</section>${foot()}` }));
put('404.html', page({ title: 'Page not found', desc: 'Page not found', body: `<script>{const l = location.pathname.toLowerCase(); if (l !== location.pathname) location.replace(l + location.search + location.hash);}</script><header class="product"><h1>That page isn't here.</h1></header><a class="button" href="/">Go to the main page</a>${foot()}` }));
cpSync(at('assets'), at('dist/assets'), { recursive: true });
const banner = `/*! ${NOTICE} */\n`;
writeFileSync(at('dist/assets/app.js'), banner + readFileSync(at('src/app.js'), 'utf8'));
writeFileSync(at('dist/assets/style.css'), banner + readFileSync(at('src/style.css'), 'utf8') + themeCss);
for (const b of brands) for (const p of b.products ?? []) if (p.ready) { mkdirSync(at('dist/downloads'), { recursive: true }); cpSync(at('downloads', p.file), at('dist/downloads', p.file)); }
writeFileSync(at('dist/_routes.json'), JSON.stringify({ version: 1, include: ['/api/*', '/go/*'], exclude: [] }));
// Old or short addresses (aliases) lead to the brand's page.
writeFileSync(at('dist/_redirects'), brands.flatMap(b => (b.aliases ?? []).flatMap(a => [`/${a} /${b.slug}/ 301`, `/${a}/* /${b.slug}/:splat 301`])).join('\n') + '\n');
writeFileSync(at('dist/_headers'), `/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n/downloads/*\n  Content-Disposition: attachment\n  X-Robots-Tag: noindex\n`);
console.log(`Built ${brands.length} brand pages and ${n} download page${n === 1 ? '' : 's'}.${tips ? ' Tips shown.' : ''}` + (warnings.length ? '\nWARNING\n- ' + warnings.join('\n- ') : ''));
