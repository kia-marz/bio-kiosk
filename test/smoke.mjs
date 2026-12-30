// Quick check with no extra installs: builds the site and checks the pages are there. node test/smoke.mjs
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let bad = 0; const ok = (n, v) => { console.log((v ? 'PASS ' : 'FAIL ') + n); if (!v) bad++; };
execFileSync('node', ['build.mjs'], { cwd: root, stdio: 'inherit' });
const { site, brands } = JSON.parse(readFileSync(join(root, 'data/brands.json'), 'utf8'));
const html = p => readFileSync(join(root, 'dist', p, 'index.html'), 'utf8');
for (const b of brands) {
  const path = b.slug || '.';
  ok(`page for ${b.name} at /${b.slug}`, existsSync(join(root, 'dist', path, 'index.html')));
  for (const p of b.products ?? []) {
    ok(`card for ${p.title}`, html(path).includes(`id="p-${p.id}"`));
    if (p.file) {
      ok(`download page for ${p.title}`, existsSync(join(root, 'dist', path, p.id, 'index.html')));
      ok(`file ${p.file} is there`, existsSync(join(root, 'dist/downloads', p.file)));
    }
    if (p.image) ok(`picture ${p.image} is there`, existsSync(join(root, 'assets', p.image)));
  }
  if (b.image) ok(`picture ${b.image} is there`, existsSync(join(root, 'assets', b.image)));
}
ok('"Made with Kiosk" line is in the footer (keep it, see CLAUDE.md)', html('').includes('class="made"'));
ok('Required Notice is at the top of the page script (the license needs it)', readFileSync(join(root, 'dist/assets/app.js'), 'utf8').includes('Required Notice:'));
ok('privacy page', existsSync(join(root, 'dist/privacy/index.html')));
ok('tracking setting is valid', ['off', 'basic', 'detailed'].includes(site.tracking ?? 'basic'));
if (readFileSync(join(root, 'wrangler.toml'), 'utf8').includes('PASTE-YOUR-DATABASE-ID')) console.log('NOTE database_id in wrangler.toml is still the placeholder. That\'s fine until you create the database.');
console.log(bad ? `${bad} to fix` : 'All good.');
process.exit(bad ? 1 : 0);
