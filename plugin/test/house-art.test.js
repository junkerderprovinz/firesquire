// The house pictures run on GlimStone's motion engine as TowerTorch stamps it: every level answers
// every picture dial, the motion lives inside the reduced-motion gate, no rule names a lively level,
// a part's transform comes to rest at none, and the palette is TowerTorch's under its look.
const { read, ok, done, rules, keyframes } = require('./lib');

const sheet = read('styles/glim-art.css');
const css = rules(sheet);
const NO_PREF = (r) => r.at.some((a) => /prefers-reduced-motion:\s*no-preference/.test(a));
const dials = (r) => [...r.body.matchAll(/(--motion-art-[\w-]+)\s*:/g)].map((m) => m[1]).sort().join(',');

console.log('\nEvery level answers every picture dial');
const still = css.find((r) => r.selector === 'html' && !NO_PREF(r));
ok('the still numbers stand outside the gate', !!still && dials(still).split(',').length === 6, still && dials(still));
for (const sel of ['html', 'html[data-tt-motion="subtle"]', 'html[data-tt-motion="off"]']) {
  const b = css.find((r) => r.selector === sel && NO_PREF(r) && /--motion-art-/.test(r.body));
  ok(`${sel} sets every dial`, b && dials(b) === dials(still), b ? dials(b) : 'missing');
}
const off = css.find((r) => r.selector === 'html[data-tt-motion="off"]' && NO_PREF(r));
ok('off moves nothing', !!off && /--motion-art-dur:\s*0s/.test(off.body) && /--motion-art-idle:\s*0;/.test(off.body));

console.log('\nThe motion lives inside the gate');
const moving = css.filter((r) => /(^|;)\s*animation\s*:/.test(r.body));
ok('every animation is gated', moving.length > 0 && moving.every(NO_PREF), moving.filter((r) => !NO_PREF(r)).map((r) => r.selector).join(' | '));
ok('nothing keys on a lively level', !/data-tt-motion="(wild|storm)"/.test(sheet));
const loops = css.filter((r) => /infinite/.test(r.body));
ok('a round spark circles until off, with nothing turning inside it', css.some((r) => r.selector === 'html:not([data-tt-motion="off"]) .glim-art .glim-art-orbit' && /animation:\s*glim-art-orbit [^;]*infinite/.test(r.body)) && !/orbit-keep/.test(sheet));
ok('a glint twinkles on a beat until off', css.some((r) => r.selector === 'html:not([data-tt-motion="off"]) .glim-art .glim-art-pop.glim-art-twinkle' && /glim-art-twinkle [^,;]*infinite/.test(r.body)));
ok('a small picture in an empty card idles far enough to be seen', css.some((r) => r.selector === 'html:not([data-tt-motion="off"]) .glim-empty-art .glim-art .glim-art-pop.glim-art-idle' && /--art-idle-x:\s*14px/.test(r.body)));
ok('what keeps moving stops at off', loops.length > 0 && loops.every((r) => /^html:not\(\[data-tt-motion="off"\]\) /.test(r.selector)), loops.map((r) => r.selector).join(' | '));

console.log('\nA part comes to rest');
for (const [name, body] of Object.entries(keyframes(sheet))) {
  if (!/transform\s*:|translate\s*:/.test(body)) continue;
  const last = body.slice(body.lastIndexOf('{'));
  ok(`${name} ends at none`, /(transform|translate)\s*:\s*none/.test(last) || name === 'glim-art-idle-y', last.trim());
}
ok('a moving part leans a degree, so Firefox does not snap it to whole pixels', /rotate:\s*1deg/.test(keyframes(sheet)['glim-art-pop']) && /rotate:\s*1deg/.test(keyframes(sheet)['glim-art-depth']));

console.log('\nThe palette');
const tt = css.find((r) => r.selector === 'html.tt-popups-on .glim-art');
ok('under TowerTorch the picture takes its accent, stone, ground and text', !!tt && ['--tt-accent', '--tt-surface-3', '--tt-surface-base', '--tt-text-dim', '--tt-text', '--tt-ok'].every((v) => tt.body.includes(v)));
ok('without it the picture follows Unraid\'s theme', css.some((r) => r.selector === '.glim-art' && /var\(--background-color/.test(r.body)) && css.some((r) => /Theme--white/.test(r.selector)));
for (const sel of ['html:is(.Theme--white, .Theme--azure) .glim-art', 'html.tt-popups-on:is(.Theme--white, .Theme--azure) .glim-art']) {
  const r = css.find((x) => x.selector === sel && /--art-stone/.test(x.body));
  const share = (role, pct) => !!r && new RegExp('--art-' + role + ': color-mix\\([^;]*var\\(--(tt-)?text(-color)?, #[0-9a-f]{6}\\) ' + pct).test(r.body);
  ok(`on a light card a body takes 28% of the text colour and an opening 12%: ${sel}`, share('stone', '28%') && share('deep', '12%'), r && r.body);
}
ok('an empty card\'s picture stands 96px wide', css.some((r) => r.selector === '.glim-empty-art > svg' && /width:\s*96px/.test(r.body)));

done();
