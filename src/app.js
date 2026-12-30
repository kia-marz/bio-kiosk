// Adds the day counter, the download button, the tip box and visit tracking.
// The pages still work without it: the form posts and the download link is plain.
(() => {
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const main = $('main'), { brand = '', product = '', file = '' } = main.dataset;
const t0 = Date.now();

// ---------- Tracking: what happens on the page, never what is typed ----------
const rid = () => (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36));
const store = n => { try { const s = window[n]; s.setItem('_', '1'); s.removeItem('_'); return s; } catch { return null; } };
const local = store('localStorage'), session = store('sessionStorage');
const keep = (s, k) => { let v = s?.getItem(k); if (!v) { v = rid(); s?.setItem(k, v); } return v; };
const vid = keep(local, 'kv'), sid = keep(session, 'ks');
let queue = [];
const flush = beacon => {
  if (!queue.length) return;
  const body = JSON.stringify({ vid, sid, path: location.pathname, ev: queue.splice(0, 50) });
  if (beacon && navigator.sendBeacon?.('/api/t', new Blob([body], { type: 'application/json' }))) return;
  fetch('/api/t', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
};
const tracking = main.dataset.track !== 'off';
const track = (e, d = {}) => { if (!tracking) return; queue.push({ e, d, ms: Date.now() - t0 }); if (queue.length >= 20) flush(); };
setInterval(flush, 4000);
window.kioskTrack = track;

track('view', {
  ref: document.referrer || null, q: location.search || null, lang: navigator.language,
  tz: Intl.DateTimeFormat().resolvedOptions().timeZone, sw: screen.width, sh: screen.height, vw: innerWidth, vh: innerHeight,
  touch: matchMedia('(pointer: coarse)').matches, back: !!local?.getItem('seen'),
});
local?.setItem('seen', '1');

let maxScroll = 0, scrolled = false;
const marks = [25, 50, 75, 100];
addEventListener('scroll', () => {
  if (!scrolled) { scrolled = true; track('scroll_start'); }
  const h = document.documentElement.scrollHeight, pct = Math.min(100, Math.round((scrollY + innerHeight) / h * 100));
  while (marks.length && pct >= marks[0]) track('scroll', { pct: marks.shift() });
  maxScroll = Math.max(maxScroll, pct);
}, { passive: true });

document.addEventListener('click', e => {
  const el = e.target.closest('a,button,[data-t]');
  if (el) track('click', { what: el.dataset.t || el.getAttribute('aria-label') || el.textContent.trim().slice(0, 60), href: el.getAttribute('href') || undefined });
}, true);

const focusAt = {};
document.addEventListener('focusin', e => { const f = e.target; if (f.matches('input')) { focusAt[f.name] = Date.now(); track('focus', { field: f.name }); } });
document.addEventListener('focusout', e => { const f = e.target; if (f.matches('input')) track('blur', { field: f.name, filled: f.value.trim() !== '', ms: Date.now() - (focusAt[f.name] ?? Date.now()) }); });
const typed = new Set();
document.addEventListener('input', e => { const f = e.target; if (f.matches('input') && !typed.has(f.name)) { typed.add(f.name); track('typing', { field: f.name }); } });

let visibleMs = 0, shownAt = Date.now();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { visibleMs += Date.now() - shownAt; track('hide', { visibleMs, maxScroll }); flush(true); }
  else { shownAt = Date.now(); track('show'); }
});
addEventListener('pagehide', () => flush(true));
addEventListener('error', e => track('js_error', { msg: String(e.message).slice(0, 200), src: (e.filename || '').split('/').pop(), line: e.lineno }));
addEventListener('unhandledrejection', e => track('js_error', { msg: String(e.reason?.message ?? e.reason).slice(0, 200) }));

// ---------- Day counter ----------
const c = $('.challenge');
if (c) {
  const { start, days, tz } = c.dataset;
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());
  const day = Math.round((Date.parse(today) - Date.parse(start)) / 864e5) + 1;
  if (day >= 1 && day <= +days) {
    const left = +days - day;
    $('p', c).textContent = `Day ${day} of ${days} · ${left ? `${left} day${left === 1 ? '' : 's'} left` : 'last day'}`;
    $('i', c).style.width = `${(day / days) * 100}%`;
    c.hidden = false;
  }
}

// ---------- This page's address, for phone visitors ----------
const addr = $('[data-path]');
if (addr) addr.textContent = location.host + addr.dataset.path;
const copy = $('[data-copy]');
if (copy && navigator.clipboard) {
  copy.hidden = false;
  copy.onclick = async () => {
    try { await navigator.clipboard.writeText(location.origin + copy.dataset.copy); copy.textContent = 'Copied'; track('copy_link'); }
    catch { copy.textContent = 'Press and hold the address to copy it'; }
  };
}
const note = $('[data-note]');
if (note) {
  const q = new URLSearchParams(location.search);
  if (q.has('joined')) note.textContent = "Thanks, you're on the list.";
}

// ---------- Download: the page never changes ----------
const dlKey = 'dl:' + location.pathname;
let downloaded = !!session?.getItem(dlKey);
const form = $('form.get'), btn = $('.download'), retry = $('.retry');
if (form && btn) {
  const EMAIL = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]{2,}$/;
  const start = () => { const a = document.createElement('a'); a.href = file; a.download = ''; document.body.append(a); a.click(); a.remove(); };
  form.addEventListener('submit', e => {
    e.preventDefault();
    const name = form.elements.namedItem('name').value.trim(), email = form.elements.namedItem('email').value.trim();
    track('download', { hasName: !!name, hasEmail: !!email, emailOk: EMAIL.test(email), again: downloaded });
    if (name || email) {
      fetch('/api/signup', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, keepalive: true,
        body: JSON.stringify({ brand, product, name, email, website: form.elements.namedItem('website').value, vid }),
      }).then(r => r.json()).then(j => track('signup', { saved: !!j.saved })).catch(() => track('signup', { saved: false, failed: true }));
    }
    start();
    downloaded = true; session?.setItem(dlKey, '1');
    btn.textContent = 'Your download should start soon';
    btn.classList.add('started');
    retry.hidden = false; retry.classList.remove('on'); retry.setAttribute('aria-disabled', 'true');
    clearTimeout(retry.t);
    retry.t = setTimeout(() => { retry.classList.add('on'); retry.removeAttribute('aria-disabled'); }, 6000);
    flush();
  });
  retry.addEventListener('click', e => {
    if (!retry.classList.contains('on')) { e.preventDefault(); return; }
    track('download_retry');
  });
}

// ---------- Tip box: always on screen, payment only once it's opened ----------
const tip = $('.tip');
if (tip) {
  tip.hidden = false;
  const toggle = $('.tip-toggle', tip), panel = $('.tip-panel', tip), chips = $$('.chip', tip), customBox = $('.custom', tip),
    custom = $('input', customBox), go = $('.tip-go', tip), pay = $('.tip-pay', tip), msg = $('.tip-msg', tip), thanks = $('.tip-thanks', tip);
  const min = +tip.dataset.min;
  const money = n => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;
  let amount = +chips[0].dataset.amount, checkout = null, openedAt = 0;
  const ctx = (d = {}) => ({ amount, afterDownload: downloaded, ...d });
  const setOpen = open => { toggle.setAttribute('aria-expanded', open); panel.hidden = !open; };
  toggle.addEventListener('click', () => {
    const open = toggle.getAttribute('aria-expanded') !== 'true';
    setOpen(open);
    if (open) { openedAt = Date.now(); track('tip_open', ctx()); } else track('tip_close', ctx({ openMs: Date.now() - openedAt }));
  });
  const reset = () => { if (checkout) { checkout.destroy(); checkout = null; } pay.hidden = true; pay.replaceChildren(); go.hidden = false; msg.textContent = ''; };
  const label = () => {
    const ok = amount >= min && amount <= 500;
    go.disabled = !ok;
    go.textContent = ok ? `Tip ${money(amount)}` : amount > 500 ? 'The largest tip is $500' : `The smallest tip is ${money(min)}`;
  };
  chips.forEach(ch => ch.addEventListener('click', () => {
    chips.forEach(x => x.setAttribute('aria-pressed', x === ch));
    const isCustom = ch.dataset.amount === 'custom';
    customBox.hidden = !isCustom;
    amount = isCustom ? Math.round(parseFloat(custom.value) * 100) / 100 || 0 : +ch.dataset.amount;
    if (isCustom) custom.focus();
    reset(); label();
    track('tip_amount', ctx({ how: isCustom ? 'custom' : 'preset' }));
  }));
  custom.addEventListener('input', () => { amount = Math.round(parseFloat(custom.value) * 100) / 100 || 0; reset(); label(); });
  custom.addEventListener('change', () => track('tip_amount', ctx({ how: 'custom_typed' })));

  const loadStripe = () => window.Stripe ? Promise.resolve() : new Promise((ok, fail) => {
    const s = document.createElement('script'); s.src = 'https://js.stripe.com/v3/'; s.onload = ok; s.onerror = () => fail(new Error('Stripe script did not load'));
    document.head.append(s);
  });
  const done = () => { reset(); setOpen(false); toggle.hidden = true; thanks.hidden = false; };
  go.addEventListener('click', async () => {
    const paid = amount;
    track('tip_checkout_start', ctx());
    go.disabled = true; go.textContent = 'Loading…'; msg.textContent = '';
    let stage = 'session';
    try {
      const r = await fetch('/api/tip', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ amount: paid, brand, product, vid, afterDownload: downloaded }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.clientSecret) throw new Error(j.error || `HTTP ${r.status}`);
      stage = 'stripe_js'; await loadStripe();
      stage = 'mount';
      const stripe = window.Stripe(j.key);
      checkout = await stripe.initEmbeddedCheckout({
        fetchClientSecret: async () => j.clientSecret,
        onComplete: () => { track('tip_done', ctx({ amount: paid })); flush(); done(); },
      });
      go.hidden = true; pay.hidden = false; checkout.mount(pay);
      track('tip_checkout_shown', ctx());
    } catch (e) {
      track('tip_checkout_error', ctx({ stage, msg: String(e.message).slice(0, 200) }));
      msg.textContent = "Tips aren't working right now. Sorry! Your download still works.";
      reset(); msg.textContent = "Tips aren't working right now. Sorry! Your download still works."; label();
    }
  });
  // Some payment methods leave the page and come back here.
  const q = new URLSearchParams(location.search);
  if (q.get('tip') === 'done') { track('tip_return', { session: q.get('session_id') ? 'yes' : 'no' }); done(); history.replaceState(null, '', location.pathname); }
  label();
}

// ---------- Footer: subscribe for new launches ----------
const sub = $('form.sub');
if (sub) {
  const OK = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]{2,}$/, msg = $('.sub-msg', sub), go = $('.sub-go', sub);
  sub.addEventListener('submit', async e => {
    e.preventDefault();
    const el = n => sub.elements.namedItem(n), name = el('name').value.trim(), email = el('email').value.trim();
    if (!OK.test(email)) { msg.textContent = email ? "That email doesn't look right." : 'Add your email to subscribe.'; track('subscribe_check', { hasEmail: !!email }); el('email').focus(); return; }
    go.disabled = true; msg.textContent = '';
    let saved = false;
    try {
      const r = await fetch('/api/signup', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ brand: el('brand').value, product: 'updates', name, email, website: el('website').value, vid }) });
      saved = !!(await r.json()).saved;
    } catch {}
    track('subscribe', { saved, hasName: !!name });
    if (saved) { sub.hidden = true; $('#subscribed').classList.add('on'); }
    else { go.disabled = false; msg.textContent = "That didn't go through. Please try again."; }
  });
}
})();
