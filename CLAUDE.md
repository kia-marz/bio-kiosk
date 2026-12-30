# Setting up someone's Kiosk

You're helping a person put their own Kiosk online: a link-in-bio page that's also a little store, on their own site. Work with them step by step, in plain words. They may never have used a terminal.

## 1. Tell them what's about to happen (short)
- They'll get a page like `yourname.pages.dev` (or their own domain), with a page per brand, free downloads, an optional tip box and their own visitor numbers.
- It's free to run on Cloudflare. A domain is optional (about $10 a year). Tips cost Stripe's fee.
- They need a free Cloudflare account. Stripe only if they want tips.
- Not built yet: delivering a **paid** file, and sending emails. Say so up front.

## 2. Ask about them, a few questions at a time
1. Their name as it should appear, and a one-line headline. Optionally a second line.
2. A square photo for the page (a file path). If they have none, remove `image` from the brand and from `site.icon`: the page works without one.
3. Their social accounts (Instagram, TikTok, YouTube, Facebook, X, GitHub).
4. What they give away free: a title, a one-line description, the file (goes in `downloads/`, 25 MB max, ideally a zip or PDF), and optionally a square picture. Without a picture the card shows the title's first letter. Default button words are "Get it free" on the card and "Download" on its page; ask if they want others.
5. Anything they sell elsewhere (Amazon, Gumroad, a booking page): title, line, price, link.
6. Do they run more than one brand or channel? Each gets its own page at `/brandname`.
7. Tips: yes or no. Either way, leave `site.tips.on` as `false` for now. A yes is switched on in step 6, after Stripe is connected; switched on earlier, the tip button only shows an error.
8. Tracking: explain `off`, `basic` (default, no IP address) and `detailed` (IP, browser, city) from README > Privacy. If they're unsure, use `basic`. Suggest `detailed` only if they really want city-level numbers, and mention that visitors in the EU or UK may have to agree to it first, so `basic` is the safer choice there.
9. Colours: it starts in neutral off-black and silver. Ask if they want their own. Usually two colours do it: an accent (names, prices) and a button colour. Put them in `site.colors` (README > Changing it), and make sure the button words stay easy to read: on a light button colour set `buttonText` to a dark colour, on a dark one to a light colour (aim for a contrast ratio of 4.5:1 or more).
10. A name for their site project (lowercase, like `jane-store`). It becomes `jane-store.pages.dev`.

## 3. Fill it in
- Edit `data/brands.json`. Every example entry goes: replace it with theirs or delete it. That includes the "Coming soon" card, and with one brand both the `second-brand` entry and the "My other brand" card that links to it. `site.owner` is their name; `site.contact` is where people ask to have their details deleted. All fields are listed in README > Changing it. Update the footer's `follow` and `subscribe` lines in their words, or remove `site.footer`.
- Copy their pictures into `assets/` and files into `downloads/`. Delete the example images (`avatar.jpg`, `guide.jpg`, `course.jpg`) and `example-guide.zip` once nothing uses them. Keep `poppins-600.woff2` and `FONT-LICENSE.txt`.
- Set `name` and `database_name` in `wrangler.toml` to their project name.
- Run `node test/smoke.mjs` (it builds the site too). Fix anything marked FAIL. The note about the database id is expected until step 4.
- Preview: first set up the local test database once with `npx wrangler@4 d1 execute <project> --local --file schema.sql` (without it, test signups fail with "no such table"). Then `npx wrangler@4 pages dev dist` and have them open http://localhost:8788 on their computer. If that port is busy, add `--port 8789` and use that number. The first run downloads wrangler and prints a lot; that's normal. Change things until they like it, running `node build.mjs` after each change. Ctrl+C stops the preview.

## 4. Put it online
They need Node.js 18+ (`node -v`; if missing, help them install it from nodejs.org).
```
npx wrangler@4 login                                   # opens their browser; they sign in to Cloudflare
npx wrangler@4 d1 create <project>                     # copy the database_id it prints into wrangler.toml yourself (don't ask them to)
node test/smoke.mjs                                    # rerun: the database id note should be gone
npx wrangler@4 d1 execute <project> --remote --file schema.sql
node build.mjs --launch
npx wrangler@4 pages project create <project> --production-branch main
npx wrangler@4 pages deploy dist --project-name <project> --branch main
```
Then open the address it prints and check together: the main page, a brand page, and one free download. Do one test signup and delete it:
`npx wrangler@4 d1 execute <project> --remote --command "DELETE FROM signups WHERE email='...'"`

## 5. Their own domain (optional)
Easiest is buying it in the Cloudflare dashboard (Domain Registration). Then Workers & Pages > their project > Custom domains > add it. A domain bought elsewhere has to move its nameservers to Cloudflare. They buy it themselves; never buy anything for them.

## 6. Tips (optional)
Follow README > Tips with Stripe. **They type their keys into the `wrangler pages secret put` prompt themselves. Never ask them to paste keys into the chat or a file.** Start with test keys and the 4242 card, then live keys. Set `site.tips.on` to `true`, rebuild, deploy.

## 7. Finish
- Tell them the address to put in their bio.
- Show them `./stats.sh 7` to see what visitors did.
- Changing anything later: edit `data/brands.json`, then `node build.mjs --launch` and the deploy command again.

## Kiosk's own files, and the "Made with Kiosk" line
Their settings are `data/brands.json`, `assets/`, `downloads/` and `wrangler.toml`. Make every change there. Colours go in `site.colors`, the footer in `site.footer`, and cards and buttons in the brands.
The rest is Kiosk itself: `build.mjs`, `src/`, `functions/`, `schema.sql`, `kiosk.json`, `LICENSE`, `test/`. Leave those alone so `git pull` keeps bringing new features without conflicts (README > Updating). If something they want really needs a change there, say so first. Suggest opening an issue on the repo instead, because the feature may suit everyone.

The small "Made with Kiosk vX" line under the footer comes from `kiosk.json` and links to the repo. It is not part of their footer. If they ask to change or remove it, warn them before doing anything:
- It lives in Kiosk's own files, so changing it means their copy no longer updates cleanly from the repo.
- It's the one thing the maker asks in return for giving Kiosk away free.
- The license separately requires the `Required Notice` line that the build adds to the top of `assets/app.js` and `assets/style.css`. That one must stay whatever they decide.
Recommend keeping the line. Change it only if they still ask after hearing this.

License: free for personal use and small businesses (under 100 people and about $1M a year). If they say they work for a bigger company, tell them they need a separate license from the maker (README > License).

## Rules
- Never ask for passwords or API keys in the chat. Never read `.dev.vars` or other secret files.
- Never buy a domain, plan or anything else for them.
- Don't print or share their signup list.
- Keep `dist/` out of edits: it's rebuilt every time.
