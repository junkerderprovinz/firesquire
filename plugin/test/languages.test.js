// Every language carries every string, with the same placeholders, and every string the
// scripts ask for exists in English.
const fs = require('fs');
const path = require('path');
const { DIR, read, ok, done } = require('./lib');

const langDir = path.join(DIR, 'lang');
const en = JSON.parse(fs.readFileSync(path.join(langDir, 'en.json'), 'utf8'));
// A text with plural forms counts by its other form, the one every language has.
const holes = (s) => (Array.isArray(s) ? s.join('\n') : typeof s === 'object' ? s.other : String(s)).match(/\{\d+\}/g)?.sort().join('') || '';

console.log('\nEvery language is complete');
const files = fs.readdirSync(langDir).filter((f) => f.endsWith('.json'));
ok('26 languages', files.length === 26, files.length);
for (const f of files) {
  const tr = JSON.parse(fs.readFileSync(path.join(langDir, f), 'utf8'));
  const missing = Object.keys(en).filter((k) => !(k in tr));
  const extra = Object.keys(tr).filter((k) => !(k in en));
  const wrong = Object.keys(en).filter((k) => k in tr && holes(en[k]) !== holes(tr[k]));
  ok(`${f} has every key and no other`, !missing.length && !extra.length, missing.concat(extra).join(', '));
  ok(`${f} keeps the placeholders`, !wrong.length, wrong.join(', '));
  ok(`${f} lists seven check groups`, Array.isArray(tr.tools_li) && tr.tools_li.length === 7);
}

console.log('\nThe scripts ask for strings that exist');
const asked = new Set();
for (const [file, re] of [['firesquire.js', /fsT\('([\w-]+)'[,)]/g], ['firesquire-info.js', /\bt\("([\w-]+)"\)/g]]) {
  for (const m of read(file).matchAll(re)) asked.add(m[1]);
}
const unknown = [...asked].filter((k) => !(k in en));
ok('every asked key is in en.json', unknown.length === 0, unknown.join(', '));
const js = read('firesquire.js');
let parses = true;
try { new (require('vm').Script)(js); } catch (e) { parses = e.message; }
ok('the script with the English fallback parses', parses === true, parses);
const fallback = ['err_hint', 'tools_title', 'tools_note', 'retry', 'ver_new', 'notes_title', 'notes_loading', 'notes_none', 'notes_missing', 'notes_failed', 'notes_github', 'ver_check', 'ver_checking', 'ver_unchecked', 'ver_current', 'ver_checked', 'ver_available', 'ver_failed', 'ver_plugins', 'ver_unreleased', 'comp_title', 'comp_design', 'comp_helpers', 'comp_yggdrasil', 'comp_age', 'tools_g_fortress', 'p_fortress', 'fortress_busy', 'fortress_busy_open', 'fortress_unanswered', 'fortress_ok', 'fortress_alone', 'fortress_skip', 'tools_g_health', 'p_pools', 'zfs_degraded', 'zfs_dev_errors', 'zfs_dev_state', 'zfs_ok', 'btrfs_dev_errors', 'btrfs_ok', 'crc_found', 'crc_rose', 'scrutiny_link', 'scrutiny_tip'].filter((k) => !js.includes('    ' + k + ': '));
ok('the English fallback carries the new strings', fallback.length === 0, fallback.join(', '));
const table = js.slice(js.indexOf('var FS_EN = {'), js.indexOf('\n  };', js.indexOf('var FS_EN = {')));
const stale = [...table.matchAll(/^ {4}(\w+):/gm)].map((m) => m[1]).filter((k) => !(k in en));
ok('and none that en.json has dropped', stale.length === 0, stale.join(', '));
const differ = [...table.matchAll(/^ {4}(\w+): '((?:[^'\\]|\\.)*)',?$/gm)].filter((m) => m[1] in en && typeof en[m[1]] === 'string' && en[m[1]] !== m[2].replace(/\\'/g, "'")).map((m) => m[1]);
ok('each the same words as en.json', differ.length === 0, differ.join(', '));

done();
