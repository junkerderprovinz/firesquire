// GlimStone's look in the details TowerTorch switches on. The (i) goes along with the glyph style and
// the shape: filled with the letter cut out, a ring in the line set, its outline the control radius.
// On a light page a glyph keeps the accent unless it is paler than .86, .4 with more contrast, while
// text keeps the ink. The give and help marks take GlimStone's colours for a light button.
const { read, ok, done, rules } = require('./lib');

console.log('\nThe (i) goes along with the glyph style and the shape');
const INFO = [
  ['firesquire.js', 'firesquire.css', 'html.tt-popups-on .fs-info', 'html.tt-popups-on[data-tt-glyphs="line"] .fs-info'],
  ['scripts/notify-card.js', 'styles/notify-card.css', '.glim-nc-info', 'html[data-tt-glyphs="line"] .glim-nc-info'],
];
for (const [script, sheet, sel, line] of INFO) {
  const src = read(script), css = rules(read(sheet));
  ok(`${script}: a filled box with the letter cut out, and the letter alone for the line set`, /<path class="glim-glyph-filled" fill="currentColor" fill-rule="evenodd"/.test(src) && /<g class="glim-glyph-line">/.test(src));
  ok(`${script}: no ring drawn into the glyph`, !/<circle cx="8" cy="8" r="7"/.test(src));
  const box = css.find((r) => r.selector === sel && !r.at.length);
  ok(`${sel} takes half the control radius as its outline`, !!box && /border-radius: calc\(var\(--(fs-r-ctl|tt-radius-control, 12px)\) \/ 2\)/.test(box.body) && /overflow: hidden/.test(box.body), box && box.body);
  ok(`${sel}: the line set turns the box into a ring`, css.some((r) => r.selector === line && /border: 1\.25px solid currentColor/.test(r.body)));
  const hidden = css.filter((r) => /display: none/.test(r.body)).map((r) => r.selector).join('\n');
  ok(`${sel}: each set shows its own drawing`, hidden.includes(sel + ' .glim-glyph-line') && hidden.includes(line + ' .glim-glyph-filled')
    && css.some((r) => r.selector === line + ' .glim-glyph-line' && /display: inline/.test(r.body)), hidden);
}

console.log('\nOn a light page a glyph keeps the accent');
{
  const css = rules(read('firesquire.css') + '\n' + read('firesquire-info.css'));
  const LIGHT = 'html.tt-popups-on:is(.Theme--white, .Theme--azure)';
  const step = css.find((r) => r.selector === LIGHT && !r.at.length && /--fs-glyph-l:/.test(r.body));
  ok('an accent paler than .86 comes down to it', !!step && /--fs-glyph-l: \.86/.test(step.body));
  ok('with more contrast the step is the ink\'s, .4', css.some((r) => r.selector === LIGHT && r.at.some((a) => /prefers-contrast: more/.test(a)) && /--fs-glyph-l: \.4/.test(r.body)));
  const clamp = (hue) => 'oklab(from ' + hue + ' min(l, var(--fs-glyph-l)) calc(a * min(1, var(--fs-glyph-l) / l)) calc(b * min(1, var(--fs-glyph-l) / l)))';
  const accent = 'var(--fs-hue, var(--tt-accent, #FCC419))';
  ok('an idle tab\'s glyph wears the accent as a glyph', css.some((r) => r.selector === LIGHT + ' .fs-tab' && r.body.includes('--fs-glyph: ' + clamp(accent))) && css.some((r) => r.selector === 'html.tt-popups-on .fs-tab .fs-tabico' && /color: var\(--fs-glyph\)/.test(r.body)));
  ok('and the dark page keeps the accent itself', css.some((r) => r.selector === 'html.tt-popups-on .fs-tab' && r.body.includes('--fs-glyph: ' + accent)));
  ok('a button\'s glyph under the pointer takes the same step', css.some((r) => r.selector === LIGHT + ' :is(.fs-win button.fs-win-btn, .fs-win a.fs-f-go, #fs-info .fs-btn)' && r.body.includes('--fs-btn-tint: ' + clamp(accent))));
  ok('while the focus ring and the links keep the ink', /--fs-focus: var\(--tt-accent-ink, #FCC419\)/.test(read('firesquire.css')) && /--fs-link: var\(--tt-accent-ink, #FCC419\)/.test(read('firesquire.css')));
}

console.log('\nThe marks show on a light button');
{
  const sheet = read('firesquire-info.css');
  ok('coffee, PayPal, GitHub and Discord take GlimStone\'s light colours, Bitcoin keeps its orange',
    sheet.includes('html.tt-popups-on:is(.Theme--white, .Theme--azure) #fs-info .fs-rbtn-unit { --fs-brand-coffee: #ffcc00; --fs-brand-paypal: #003087; --fs-brand-github: #181717; --fs-brand-discord: #5865f2; }'));
  ok('GitHub\'s mark reads its colour from the button', sheet.includes('#fs-info .fs-github-mark { color: var(--fs-brand-github); }') && /--fs-brand-github: #fff;/.test(sheet));
  ok('no other light colour is left over', !/#8a6d00|#a85d00/.test(sheet) && !/:not\(:hover\) \.fs-github-mark/.test(sheet));
}

done();
