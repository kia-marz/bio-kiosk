# Kiosk

A link-in-bio page that's also a little store, on your own website. No monthly fee.

- One site, a page for each of your brands: `yoursite.com`, `yoursite.com/otherbrand`
- Product cards with a picture, title, price and a button
- Free downloads: people can leave their name and email, and the download never gets blocked
- A tip box on every free download ($1, $5 or their own amount), paid through Stripe
- Your own visitor numbers: visits, scrolls, taps, downloads, tips started and finished
- Emails saved in your own database, not someone else's
- Runs on Cloudflare's free plan

**Easiest way to set it up:** open this folder in [Claude Code](https://claude.com/claude-code) and say *"set up my Kiosk"*. It reads `CLAUDE.md`, asks about you and does the rest with you.

## What it costs

| | Cost |
|---|---|
| Hosting (Cloudflare Pages) | Free. Page visits are unlimited. |
| Database for emails and visits (Cloudflare D1) | Free up to 5 GB and 100,000 saved rows a day. |
| Your own domain | Optional, about $10 a year for a .com. Without one you get `yourname.pages.dev`. |
| Tips | Stripe's fee, 2.9% + 30¢ a tip in the US. |

The free plan's limits are shared with anything else on your Cloudflare account. Each visit saves a few rows of visitor events, so very busy sites (thousands of visitors a day) should check the D1 limits or turn tracking to `basic` or `off`.

## What works today, and what doesn't

Works: pages, cards, free downloads with name and email, tips (with your own Stripe account), visitor tracking, the privacy page.

**Not built yet:**
- **Selling files.** A card can show a price and link to a Stripe Payment Link, Gumroad or Amazon, but Kiosk doesn't deliver a paid file itself yet. Stripe needs a webhook to confirm payment first.
- **Sending emails.** Addresses are saved but nothing sends them. Add an unsubscribe before you email anyone, and check the email marketing rules where you live.

## Set it up by hand

You need Node.js 18 or newer and a free Cloudflare account.

```
npx wrangler@4 login
npx wrangler@4 d1 create kiosk                    # copy the database_id into wrangler.toml
npx wrangler@4 d1 execute kiosk --remote --file schema.sql
node build.mjs --launch                           # --launch refuses to build if a download file is missing
npx wrangler@4 pages project create kiosk --production-branch main
npx wrangler@4 pages deploy dist --project-name kiosk --branch main
```
Use your own project name in place of `kiosk` everywhere, and set the same name as `name` and `database_name` in `wrangler.toml`. Your page is at `https://<name>.pages.dev`. To use your own domain: Cloudflare dashboard > Workers & Pages > your project > Custom domains.

Preview on your computer: `npx wrangler@4 d1 execute kiosk --local --file schema.sql` once, then `node build.mjs && npx wrangler@4 pages dev dist`, and open http://localhost:8788

## Changing it

Everything on the pages comes from **`data/brands.json`**. Rebuild with `node build.mjs` and deploy again. Never edit `dist/`.

- **A brand** is one entry in `brands`. `slug` is its address (lowercase, `""` for the main page). `aliases` are extra addresses that lead to it.
- **Pictures** go in `assets/`. Use square ones, about 320 px.
- **Socials** are `links` with a `type` of `instagram`, `tiktok`, `youtube`, `facebook`, `x` or `github`.
- **A product card:**
  - `price: 0` with `file` (a file in `downloads/`, 25 MB max) makes a free download page at `/<brand>/<id>/`.
  - `href` sends the button anywhere: Amazon, GitHub, another page.
  - `price` shows a price. `was` adds a struck-out old price.
  - `soon: true` greys the button out.
  - `also: {"label": "...", "url": "..."}` adds a second link under a download.
  - `cta` is the card's button words. `button` is the download page's button words. `needs` is a list shown under the download ("What you'll need"). `computer: true` adds a note for phone visitors that the file is for a computer.
  - `stripeLink` (a `https://buy.stripe.com/...` Payment Link) plus a `price` makes the button go to Stripe. Stripe takes the payment; delivering the file afterwards isn't built yet.
- **A brand page** can also have `comingSoon` (a note under the header) and `challenge` (`{"start": "2026-01-01", "days": 90, "timezone": "America/New_York"}`) for a "Day 4 of 90" bar.
- **Tips:** set `site.tips.on` to `true` once Stripe is connected (below). `amounts` are the preset buttons (the first is picked to start), `min` the smallest tip, and `custom` what the Custom box starts at (the last preset if left out).
- **Tracking:** `site.tracking` is `off`, `basic` or `detailed` (see Privacy).
- **Colours:** it starts in neutral off-black and silver. To use your own, add `site.colors`, for example `"colors": { "accent": "#FF6B6B", "button": "#FFD166" }`. `accent` colours names, prices and the progress bar; `button` is the main buttons. You can also set `background`, `card`, `line`, `text`, `soft`, `placeholder` and `buttonText` (the words on a button). Each is a colour like `#1A2B3C`. The defaults are at the top of `src/style.css`.
- **Footer:** `site.footer` adds things under every page. `follow` is a line above your social icons, and `subscribe` adds a name-and-email form for people who want to hear about new things. `note` adds a recommendation with a button: `{ "text", "label", "url", "disclose" }`. Each part is its own box; set `followTitle`, `subscribeTitle` or `note.title` to change its heading. If its link earns you money, say so in `disclose`.
- **Short links:** `"go": { "shop": "https://..." }` in `site` makes `yoursite.com/go/shop` forward there and counts the clicks (`type='go'` in your stats). Handy for affiliate links you share or put in downloads: change the target once and every old link follows.
- **Several buttons on a card:** `"buttons": [{ "label": "Get the guide", "file": true }, { "label": "See the code", "href": "https://..." }]`. The first is the main one.
- **A progress card:** add `"challenge": { "start": "2026-01-01", "days": 90, "timezone": "America/New_York" }` to a card to show "Day N of 90" and a bar. It updates itself every day.

## Tips with Stripe

1. Make a Stripe account. In the dashboard, copy your **test** publishable key and secret key.
2. Add them to Cloudflare. Type them in when asked, never into a chat or a file:
   ```
   npx wrangler@4 pages secret put STRIPE_SECRET_KEY --project-name kiosk
   npx wrangler@4 pages secret put STRIPE_PUBLISHABLE_KEY --project-name kiosk
   ```
3. Set `site.tips.on` to `true`, rebuild and deploy. Try a tip with the card 4242 4242 4242 4242.
4. Swap in your live keys. For Apple Pay, add your domain in Stripe (Settings > Payment methods).

The checkout opens inside the page, so people never leave it. Card details go straight to Stripe and never touch your code.

## Privacy: what it collects

You're responsible for what your site collects, so here it is plainly.

- **Name and email,** only if the visitor types them and presses download.
- **`site.tracking`:**
  - `off`: nothing.
  - `basic` (the default): page events (views, scrolls, taps, which boxes were clicked into, downloads, tips started and finished), with country and phone/computer. No IP address, no browser details, no city.
  - `detailed`: also the IP address, browser, region, city and network.
- What people type is never recorded unless they press the button to send it.

The privacy page (`/privacy/`) is written from these settings. Read it, and add anything your country requires. If you have visitors in the EU or UK, `detailed` tracking may need their consent first.

See what visitors did: `./stats.sh 7` (last 7 days).

## Files

`build.mjs` builds the pages · `src/` the page script and styles · `functions/api/` signup, tips and tracking · `schema.sql` the database · `test/smoke.mjs` a quick check (`node test/smoke.mjs`)

## Updating

New features land in the repo. Your settings live in `data/brands.json`, `assets/`, `downloads/` and `wrangler.toml`, and everything else is Kiosk itself (`build.mjs`, `src/`, `functions/`, `schema.sql`, `kiosk.json`, `test/`). Keep your changes to your settings files and an update is just:
```
git pull
node build.mjs --launch
npx wrangler@4 pages deploy dist --project-name <project> --branch main
```
Edit Kiosk's own files and `git pull` runs into conflicts, so you'll have to merge every update by hand.

The small "Made with Kiosk" line under the footer comes from `kiosk.json` and links back to this repo. Please leave it there: it's how other people find Kiosk, and it's the only thing asked in return.

## License

Free for personal use and for small businesses (fewer than 100 people and under about $1 million a year in revenue), under the [PolyForm Small Business License 1.0.0](https://polyformproject.org/licenses/small-business/1.0.0). See `LICENSE`. The license requires keeping the `Required Notice` line wherever the code goes. The build adds it to the top of the page's script and styles for you. Bigger companies need a separate license: ask Kia Marz at https://kiamarz.com.

The Poppins font is under the SIL Open Font License, see `assets/FONT-LICENSE.txt`.

Made by [Kia Marz](https://kiamarz.com). Follow along: [TikTok](https://www.tiktok.com/@kia.marz) · [Instagram](https://www.instagram.com/kia.marzz/)
