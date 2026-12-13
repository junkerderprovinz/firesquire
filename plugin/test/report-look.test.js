// The report opens with a warning beacon in the level's colour, drawn as a house picture: a dome lit
// on its upper left half with a bright core, on a stone base, a halo behind it and a beam on each
// side that sweeps out and back for Es glimmt and Feuer am Dach on the motion engine's dial, with a
// glow that breathes on top, lit but still without motion. The window has no head bar and closes from its foot, and its cards keep
// solid surfaces. The verdict names the level alone. Buttons have rounded corners and are never
// pills, in either look. Texts run as one paragraph each, without breaks set by hand.
const fs = require('fs');
const path = require('path');
const { DIR, read, ok, done, rules, keyframes, grabFn } = require('./lib');

const js = read('firesquire.js');
const sheets = read('firesquire.css') + '\n' + read('firesquire-info.css');
const css = rules(sheets);
const NO_PREF = (r) => r.at.some((a) => /prefers-reduced-motion:\s*no-preference/.test(a));
const rule = (sel) => css.find((r) => r.selector === sel);

console.log('\nThe warning beacon');
ok('the verdict starts with the beacon', /'">' \+ lampHTML\(\)/.test(grabFn(js, 'verdictHTML')));
const beacon = grabFn(js, 'lampHTML');
ok('it is decoration for a screen reader', /class="fs-v-lamp" aria-hidden="true"/.test(beacon));
ok('it is a house picture that comes together as the page opens', /<svg viewBox="0 0 144 88" class="glim-art glim-art-scene"/.test(beacon));
const parts = [...beacon.matchAll(/<g data-part="([\w-]+)"( class="([^"]*)")?>/g)];
ok('its halo lies behind the beams, the base, the dome and the core, in that order', parts.map((m) => m[1]).join(',') === 'halo,beams,base,dome,core', parts.map((m) => m[1]).join(','));
ok('each part carries only its layer', parts.every((m) => !m[3] || /^glim-art-l[1-7]$/.test(m[3])) && parts.slice(1).every((m, i) => +m[3].slice(-1) === i + 1));
const partOf = (name) => (beacon.split('data-part="' + name + '"')[1] || '').split('data-part=')[0];
ok('the dome stands in the level\'s colour, lit on its upper left half', /fs-lamp-shade/.test(partOf('dome')) && /fs-lamp-lit/.test(partOf('dome')));
ok('it stands on a stone base', /glim-art-fill-stone-shade/.test(partOf('base')) && /glim-art-fill-stone"/.test(partOf('base')));
ok('its bright core pops once the beacon has landed', /class="glim-art-pop"/.test(partOf('core')) && /fs-lamp-core/.test(partOf('core')));
ok('a beam reaches out on each side of the dome', /fs-lamp-beam fs-lamp-left/.test(partOf('beams')) && /fs-lamp-beam fs-lamp-right/.test(partOf('beams')));
ok('it is drawn in the page, no picture from outside', !/<img|url\(/.test(beacon) && !css.some((r) => /fs-lamp/.test(r.selector) && /url\(/.test(r.body)));
const fill = (sel) => (rule(sel) || {}).body || '';
ok('the lit side is the level\'s colour and the shade the same colour toward black', /fill:\s*var\(--fs-v\)/.test(fill('.fs-lamp-lit')) && /fill:\s*color-mix\(in oklab, var\(--fs-v\) \d+%, black\)/.test(fill('.fs-lamp-shade')));
ok('the core is the level\'s colour toward white', /var\(--fs-v\)/.test(fill('.fs-lamp-core')) && /#fff/.test(fill('.fs-lamp-core')));
const halo = /<circle cx="72" cy="40" r="(\d+)" class="fs-lamp-glow"/.exec(beacon);
ok('the halo lights the surroundings, wider than the dome', !!halo && +halo[1] * 2 > 44 && /fill:\s*var\(--fs-v\)/.test(fill('.fs-lamp-glow')));
ok('the beams shine in the level\'s colour', /fill:\s*var\(--fs-v\)/.test(fill('.fs-lamp-ray')));
ok('flat light, no gradient and no blurred glow', !css.some((r) => /fs-lamp/.test(r.selector) && /gradient\(|box-shadow|blur\(/.test(r.body)));
ok('it shows in both looks', !css.some((r) => /fs-(v-)?lamp/.test(r.selector) && /display:\s*none/.test(r.body)));
const turns = css.filter((r) => /\.fs-lamp-beam$/.test(r.selector) && /animation:\s*fs-beacon /.test(r.body));
ok('the beams sweep round for Es glimmt and Feuer am Dach', turns.length > 0 && turns.every(NO_PREF) && turns.some((r) => r.selector.includes('.fs-v-caution'))
  && turns.some((r) => r.selector.includes('.fs-v-nogo')) && turns.every((r) => /infinite/.test(r.body)), turns.map((r) => r.selector).join(' | '));
ok('and stand still for Alles klar', !turns.some((r) => /fs-v-go\b/.test(r.selector)));
ok('they sweep on the engine\'s dial, faster when the roof burns', turns.every((r) => /var\(--fs-motion-lamp-dur\)/.test(r.body))
  && css.some((r) => /\.fs-v-nogo .fs-lamp-beam$/.test(r.selector) && /animation-duration:\s*calc\(var\(--fs-motion-lamp-dur\) \* \.6\)/.test(r.body) && NO_PREF(r)));
ok('one side reaches out while the other draws in', css.some((r) => /\.fs-lamp-right$/.test(r.selector) && /animation-delay:\s*calc\(var\(--fs-motion-lamp-dur\) \* -\.5\)/.test(r.body) && NO_PREF(r)));
ok('a beam draws into the dome and out again, from and to its full length', /scaleX\(/.test(keyframes(sheets)['fs-beacon'] || '') && /0%\s*,\s*100%\s*\{\s*transform:\s*none/.test(keyframes(sheets)['fs-beacon'] || ''));
ok('a beam leans a degree while it moves, so Firefox does not snap it', turns.every((r) => /rotate:\s*1deg/.test(r.body)));
ok('it stops at off and stays lit', css.some((r) => r.selector.includes('[data-tt-motion="off"]') && r.selector.includes('.fs-lamp-beam') && /animation:\s*none/.test(r.body)));
ok('every level sets the dial', (sheets.match(/--fs-motion-lamp-dur:/g) || []).length === 4);
ok('the beacon draws no cone and no round gradient dome', !/fs-lamp-sweep|fs-lamp-dome|fs-lamp-back|fs-lamp-front|conic-gradient/.test(sheets + js));

const glows = css.filter((r) => /\.fs-lamp-halo/.test(r.selector) && /animation:\s*fs-glow /.test(r.body));
ok('its glow breathes in and out on the engine\'s dial', glows.length > 0 && glows.every(NO_PREF) && glows.every((r) => /var\(--fs-motion-glow-dur\)/.test(r.body) && /infinite/.test(r.body)));
ok('every level sets the glow\'s dial, about two seconds at rest', (sheets.match(/--fs-motion-glow-dur:/g) || []).length === 4 && /--fs-motion-glow-dur:\s*2s/.test(sheets));
const pace = (sel) => css.find((r) => r.selector.includes(sel) && /fs-lamp-halo/.test(r.selector) && /animation-duration/.test(r.body) && NO_PREF(r));
ok('it breathes faster when the roof burns and calmer when all is clear', /\* \.6\)/.test((pace('.fs-v-nogo') || {}).body || '') && /\* 1\.5\)/.test((pace('.fs-v-go') || {}).body || ''));
ok('never more than three times a second', /\* \.6\)/.test((pace('.fs-v-nogo') || {}).body || '') && !/--fs-motion-glow-dur:\s*0?\.[0-4]\d*s/.test(sheets));
ok('the glow stops at off and stays lit', css.some((r) => r.selector.includes('[data-tt-motion="off"]') && r.selector.includes('.fs-lamp-halo') && /animation:\s*none/.test(r.body)));
ok('and rests where it started', /0%\s*,\s*100%/.test(keyframes(sheets)['fs-glow'] || ''));

console.log('\nThe verdict');
const verdict = css.filter((r) => /\.fs-verdict\b/.test(r.selector) && !/\.fs-v-/.test(r.selector));
ok('has no coloured edge', !verdict.some((r) => /box-shadow:\s*inset/.test(r.body)), verdict.map((r) => r.selector).join(' | '));
const vsrc = grabFn(js, 'verdictHTML');
ok('carries the level alone, no name, advice or time', !/fsT\('hc'\)|fsT\('subtitle'\)|fs-v-name|fs-v-adv|generated|fs-v-sub/.test(vsrc));
ok('the advisory texts are gone', !['hc', 'subtitle', 'foot'].some((k) => k in JSON.parse(read('lang/en.json'))));

console.log('\nThe cards');
const cards = css.filter((r) => /^\.fs-f$|^\.fs-verdict$/.test(r.selector) && !r.at.length);
ok('the cards keep solid surfaces', cards.length === 2 && cards.every((r) => /background:\s*var\(--fs-card\)/.test(r.body)) && !css.some((r) => /\.fs-(f|verdict)\b/.test(r.selector) && /background:[^;]*transparent/.test(r.body)));

console.log('\nThe window');
const win = grabFn(js, 'openWindow');
ok('has no head bar', !/fs-win-head(?!ed)|fs-win-name|fs-win-logo/.test(win + sheets));
ok('closes with GlimStone\'s close button, glyph and words, in its foot', /button\('fs-win-btn', 'Close', fsT\('give_close'\)\)/.test(win) && /act\.appendChild\(close\)/.test(win));
ok('and nothing floats in a corner', !/fs-win-x/.test(js + sheets) && !/'×'/.test(win));
ok('the foot shows in both looks', !css.some((r) => /\.fs-win-headed .fs-win-act\b/.test(r.selector) && /display:\s*none/.test(r.body)));
const foot = rule('.fs-win-act');
ok('its buttons stand at the end, as GlimStone\'s dialog actions do', !!foot && /justify-content:\s*flex-end/.test(foot.body));
const btn = css.find((r) => r.selector === '.fs-win button.fs-win-btn' && !r.at.length);
ok('with rounded corners in both looks', !!btn && /border-radius:\s*var\(--fs-r-ctl\)/.test(btn.body));
ok('their glyphs show in Unraid\'s look too', css.some((r) => /\.fs-win-act \.fs-btn-g/.test(r.selector) && !/tt-popups-on/.test(r.selector) && /display:\s*inline-flex/.test(r.body)));
ok('with a visible focus ring', css.some((r) => /\.fs-win button\.fs-win-btn:focus-visible/.test(r.selector) && !/tt-popups-on/.test(r.selector) && /outline:\s*var\(--tt-focus-ring-width, 2px\) solid var\(--fs-focus\)/.test(r.body)));
ok('and Escape closes the window', /e\.key === 'Escape'[^\n]*done\(\)/.test(win));

console.log('\nButtons');
const BUTTON = /\.fs-btn\b|\.fs-win-btn\b|\.fs-f-go\b|\.fs-rbtn(-unit)?\b|\.fs-net\b|\.fs-seg-opt\b|\.fs-coin\b/;
const pills = css.filter((r) => BUTTON.test(r.selector) && /border-radius:\s*(var\(--fs-r-pill\)|var\(--tt-radius-pill|9999px|50%)/.test(r.body));
ok('no button is a pill', pills.length === 0, pills.map((r) => r.selector).join(' | '));
ok('they round with the control radius', css.filter((r) => BUTTON.test(r.selector) && /border-radius:\s*var\(--fs-r-ctl\)/.test(r.body)).length >= 5);

console.log('\nTexts');
const langDir = path.join(DIR, 'lang');
const broken = [];
for (const f of fs.readdirSync(langDir)) {
  for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(path.join(langDir, f), 'utf8')))) {
    if (/\n|<br/i.test([].concat(v).join(''))) broken.push(f + ':' + k);
  }
}
ok('no string breaks a line by hand', broken.length === 0, broken.join(', '));
const changes = (/<CHANGES>([\s\S]*?)<\/CHANGES>/.exec(fs.readFileSync(path.join(__dirname, '..', 'firesquire.plg'), 'utf8')) || [])[1] || '';
const wrapped = changes.split('\n').filter((l) => /^\s{2,}\S/.test(l) && !/^\s*(- |#|---)/.test(l) && !/^\s*[✨🎨⚡🐛🌐]/u.test(l));
ok('every release note is one line', wrapped.length === 0, wrapped.slice(0, 3).join(' / '));

done();
