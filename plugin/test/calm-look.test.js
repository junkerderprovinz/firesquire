// GlimStone 5 keeps the normal case quiet. A group of findings has a plain 15px title, since
// letter-spaced capitals belong to the notch alone, and the way to a finding's fix stays in view
// as a list row's action does. Under TowerTorch a Health area is a row without a line that lights
// under the pointer, its state a mark in the state's colour beside neutral words, and a disabled
// button on the settings page keeps a faint wash and dims only its words.
const { read, ok, done, rules } = require('./lib');

const css = rules(read('firesquire.css') + '\n' + read('firesquire-info.css'));
const find = (sel) => css.filter((r) => r.selector.split(',').map((x) => x.trim()).includes(sel));

console.log('\nThe report');
{
  const head = find('.fs-level-h').filter((r) => !r.at.length);
  const body = head.map((r) => r.body).join(';');
  ok('a group of findings has a 15px title', /font-size:\s*15px/.test(body), body);
  ok('in the text colour, at 600', /color:\s*var\(--fs-text\)/.test(body) && /font-weight:\s*600/.test(body), body);
  ok('without capitals or tracking', !/uppercase/.test(body) && !/letter-spacing:\s*\.14em/.test(body), body);
  const meta = css.filter((r) => /tt-popups-on/.test(r.selector) && /\.fs-level-h/.test(r.selector) && /--tt-text-meta/.test(r.body));
  ok('TowerTorch does not shrink it to the meta size', meta.length === 0, meta.map((r) => r.selector).join(' | '));
  const act = find('.fs-f-act');
  ok('the way to a finding stays in view', act.length > 0 && !act.some((r) => /opacity:\s*0\b/.test(r.body)), act.map((r) => r.body).join(' | '));
  ok('and does not wait for the pointer', !css.some((r) => /\.fs-f:is\(:hover, :focus-within\) \.fs-f-act/.test(r.selector)));
}

console.log('\nThe Health tab under TowerTorch');
{
  const line = css.filter((r) => /html\.tt-popups-on #fs-info \.fs-area$/.test(r.selector));
  ok('an area draws no line', line.some((r) => /border-top:\s*none/.test(r.body)), line.map((r) => r.body).join(' | '));
  const lit = css.filter((r) => /html\.tt-popups-on #fs-info \.fs-area-sum:hover/.test(r.selector));
  ok('its row lights in TowerTorch\'s hover', lit.some((r) => /background(-color)?:\s*var\(--tt-hover/.test(r.body)), lit.map((r) => r.body).join(' | '));
  const row = css.filter((r) => /html\.tt-popups-on #fs-info \.fs-area-sum$/.test(r.selector));
  ok('with the control\'s corners and room inside them', row.some((r) => /border-radius:\s*var\(--fs-r-ctl\)/.test(r.body) && /padding-inline:\s*\d+px/.test(r.body)), row.map((r) => r.body).join(' | '));
  const word = css.filter((r) => /html\.tt-popups-on #fs-info \.fs-area-word$/.test(r.selector));
  ok('the state\'s words are neutral', word.some((r) => /color:\s*var\(--fs-dim\)/.test(r.body)), word.map((r) => r.body).join(' | '));
  ok('and its light keeps the state\'s colour', find('#fs-info .fs-dot').some((r) => /background:\s*var\(--fs-l\)/.test(r.body)));
}

console.log('\nA disabled button on the settings page');
{
  const off = css.filter((r) => r.selector === 'html.tt-popups-on #fs-info .fs-btn:disabled');
  const body = off.map((r) => r.body).join(';');
  ok('keeps a faint wash of the text colour', /background:\s*color-mix\(in srgb, var\(--tt-text, #e6e6e6\) 6%, transparent\) !important/.test(body), body);
  ok('dims its words to 38%', /color:\s*color-mix\(in srgb, var\(--tt-text, #e6e6e6\) 38%, transparent\) !important/.test(body), body);
  ok('and never turns see-through', /opacity:\s*1 !important/.test(body), body);
  ok('its glyph dims with its words', css.some((r) => r.selector === 'html.tt-popups-on #fs-info .fs-btn:disabled .fs-btn-g' && /color:\s*inherit !important/.test(r.body)));
  const acc = css.filter((r) => /\.fs-btn\.fs-acc/.test(r.selector) && /:hover/.test(r.selector));
  ok('the accent button lights only while it can be pressed', acc.length > 0 && acc.every((r) => /:not\(:disabled\)/.test(r.selector)), acc.map((r) => r.selector).join(' | '));
  const at = (sel) => css.findIndex((r) => r.selector === sel);
  ok('and the disabled look wins over the accent', at('html.tt-popups-on #fs-info .fs-btn:disabled') > at('html.tt-popups-on #fs-info .fs-btn.fs-acc'));
}

console.log('\nA channel\'s test on the settings page');
{
  // The settings layer comes first, so its important fill would cover the card's wash.
  const fills = css.filter((r) => r.at.some((a) => /@layer firesquire-settings/.test(a)) && /#fs-info \.fs-btn/.test(r.selector) && /background:/.test(r.body) && !/\.fs-btn\.fs-acc|\.fs-btn:disabled/.test(r.selector));
  ok('the buttons\' fill leaves a test\'s outcome to the card', fills.length > 0 && fills.every((r) => /:not\(\.glim-nc-tone-ok, \.glim-nc-tone-bad\)/.test(r.selector)), fills.map((r) => r.selector).join(' | '));
  const size = css.find((r) => r.selector === 'html.tt-popups-on #fs-info .fs-btn');
  ok('while every button keeps its size and corners', !!size && /height:\s*32px !important/.test(size.body) && /border-radius:\s*var\(--fs-r-ctl\) !important/.test(size.body) && !/background:/.test(size.body), size && size.body);
}

done();
