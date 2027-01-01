// The About card speaks in GlimStone's words: its two sentences are the design language's own copy,
// with FireSquire as the app, and every language carries its translation of them. The ask stays on
// the card, so a give window goes from its band straight to the giving.
const fs = require('fs');
const path = require('path');
const { read, ok, done } = require('./lib');
const { glimstoneFile } = require('./glimstone-source');

const ROOT = path.join(__dirname, '..', '..');
const plugin = JSON.parse(fs.readFileSync(path.join(ROOT, 'glimstone.json'), 'utf8')).targets.find((t) => t.name === 'plugin');
const langDir = path.join(__dirname, '..', '..', 'src', 'usr', 'local', 'emhttp', 'plugins', 'firesquire', 'lang');
const langs = Object.fromEntries(fs.readdirSync(langDir).filter((f) => f.endsWith('.json')).map((f) => [f.slice(0, -5), JSON.parse(fs.readFileSync(path.join(langDir, f), 'utf8'))]));
const KEYS = { about_body: 'about.body', about_coin: 'about.coffee' };

(async () => {
  console.log('\nThe English copy is GlimStone\'s');
  let doc = '', why = '';
  try {
    doc = (await glimstoneFile(plugin.version, 'docs/design-language.md')).body.toString();
  } catch (e) {
    why = e.message;
  }
  for (const [key, term] of Object.entries(KEYS)) {
    const m = new RegExp('^' + term.replace('.', '\\.') + ':\\s+(.+)$', 'm').exec(doc);
    const want = m ? m[1].trim().split('{{APP}}').join('FireSquire') : null;
    ok(`${key} is ${term} of GlimStone ${plugin.version}`, want !== null && langs.en[key] === want, why || `${JSON.stringify(langs.en[key])} vs ${JSON.stringify(want)}`);
  }

  console.log('\nEvery language tells it in its own words');
  for (const [code, tr] of Object.entries(langs)) {
    if (code === 'en') continue;
    const same = Object.keys(KEYS).filter((k) => tr[k] === langs.en[k]);
    ok(`${code} translates the card`, same.length === 0, same.join(', '));
    ok(`${code} names FireSquire in both sentences of the card`, /FireSquire/.test(tr.about_body) && /FireSquire/.test(tr.about_coin));
  }
  const appeal = Object.entries(langs).filter(([, tr]) => /;|\u2013|\u2014/.test(tr.about_body + tr.about_coin)).map(([c]) => c);
  ok('no dash or semicolon in the copy', appeal.length === 0, appeal.join(', '));

  console.log('\nThe card and the windows use them');
  const info = read('firesquire-info.js');
  ok('the card reads the body, then the coin above its buttons', /prose\(cAbout, t\("about_body"\)\);\s*prose\(cAbout, t\("about_coin"\)\);\s*\/\/[^\n]*\n\s*rbtnRow\(cAbout, "fs-give"/.test(info));
  ok('a give window goes from its band straight to the giving', !/give_appeal|coffee_intro|paypal_intro|crypto_intro|giveWindow/.test(info) &&
    ['fs-win-coffee', 'fs-win-paypal', 'fs-win-crypto'].every((c) => new RegExp('UI\\.openWindow\\(\\{\\s*cls: "' + c + '"').test(info)));
  const left = Object.entries(langs).filter(([, tr]) => ['give_appeal', 'coffee_intro', 'paypal_intro', 'crypto_intro'].some((k) => k in tr)).map(([c]) => c);
  ok('and no language keeps the sentences it dropped', left.length === 0, left.join(', '));
  done();
})();
