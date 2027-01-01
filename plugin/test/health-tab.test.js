// The Health tab: the eight areas, each with its light in words and colour, the findings behind
// it a click away, and a strip of the last 30 days. The advice on the settings stands in a card of
// its own below, without a light. The tab shows the last check and runs one by itself when there
// is none since the server started, and Check now runs one on request.
const vm = require('vm');
const { read, ok, done, rules } = require('./lib');

const en = JSON.parse(read('lang/en.json'));

class El {
  constructor(tag) { this.tagName = tag.toUpperCase(); this.children = []; this.attrs = {}; this.listeners = {}; this.own = ''; this.className = ''; this.disabled = false; }
  appendChild(c) { this.children.push(c); c.parentNode = this; return c; }
  set textContent(v) { this.own = String(v); this.children = []; }
  get textContent() { return this.own + this.children.map((c) => c.textContent).join(''); }
  set innerHTML(v) { this.own = ''; this.children = []; this.html = String(v); }
  addEventListener(t, fn) { (this.listeners[t] = this.listeners[t] || []).push(fn); }
  fire(t) { (this.listeners[t] || []).forEach((fn) => fn({ target: this })); }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  all() { return [this].concat(...this.children.map((c) => c.all())); }
  find(cls) { return this.all().filter((e) => (' ' + e.className + ' ').includes(' ' + cls + ' ')); }
  querySelector(sel) { return this.find(sel.slice(1))[0] || null; }
}

const fill = (s, a) => (a || []).reduce((m, x, i) => m.split('{' + i + '}').join(x), s);
const lights = { disks: 'yellow', array: 'green', docker: 'green', vms: 'grey', flash: 'green', network: 'red', system: 'green', fortress: 'grey' };
const state = {
  last: {
    generated: '2026-11-17 04:30:02', verdict: 'GO',
    areas: Object.fromEntries(Object.entries(lights).map(([k, v]) => [k, { light: v, findings: v === 'grey' ? [] :
      [{ tier: 'health', status: v === 'red' ? 'fail' : v === 'yellow' ? 'warn' : 'pass', key: 'net_ok', args: [k, '1000'] }] }])),
    config: [{ tier: 'config', status: 'warn', key: 'cfg_pool_missing', args: ['scratch', 'fastpool'] }],
  },
  history: Array.from({ length: 30 }, (_, i) => ({ date: `2026-10-${String(i + 1).padStart(2, '0')}`, lights: i === 29 ? lights : {} })),
};

function tab(answers) {
  const root = new El('div');
  root.id = 'fs-health';
  const asked = [], sent = [];
  const el = (tag, cls, text) => { const e = new El(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const UI = { el, t: (k, a) => (en[k] == null ? null : fill(typeof en[k] === 'object' ? en[k].other : en[k], a)), hue() {},
    button: (cls, glyph, label) => { const b = el('button', cls); b.glyph = glyph; b.appendChild(el('span', 'fs-btn-l', label)); return b; } };
  let pending = null;
  const ctx = {
    window: { fireSquireUI: UI, csrf_token: 'tok' },
    URLSearchParams,
    document: { getElementById: (id) => (id === 'fs-health' ? root : null), dispatchEvent() {} }, CustomEvent: class { constructor(t) { this.type = t; } },
    fetch: (url, opts) => { asked.push(url); sent.push({ url, opts: opts || {} }); const a = answers.shift(); return new Promise((res) => { pending = () => res({ json: () => Promise.resolve(a) }); }); },
    Object, Array, String, Promise,
  };
  vm.runInNewContext(read('firesquire-health.js'), ctx);
  const answer = async () => { pending(); for (let i = 0; i < 5; i++) await Promise.resolve(); };
  return { root, asked, sent, answer };
}

(async () => {
  console.log('\nThe areas');
  let p = tab([state]);
  await p.answer();
  ok('the tab asks for the last check', /FireSquireHealth\.php$/.test(p.asked[0]), p.asked.join());
  const areas = p.root.find('fs-area');
  ok('eight areas in their order, each named', areas.length === 8 && areas.map((a) => a.find('fs-area-name')[0].textContent).join() ===
    ['disks', 'array', 'docker', 'vms', 'flash', 'network', 'system', 'fortress'].map((k) => en['h_area_' + k]).join(), areas.map((a) => a.textContent).join(' | '));
  ok('each light in colour and in words', areas.every((a, i) => {
    const l = Object.values(lights)[i];
    return a.className.includes('fs-light-' + l) && a.find('fs-area-word')[0].textContent === en['h_light_' + l];
  }));
  ok('the findings behind an area are a click away', areas[0].find('fs-area-more').length === 1 && areas[0].find('fs-finding').length === 1 &&
    areas[0].find('fs-finding')[0].textContent === fill(en.net_ok, ['disks', '1000']));
  const strip = areas[0].find('fs-days')[0];
  ok('a strip of the last 30 days, a day without a check in grey', strip && strip.children.length === 30 && strip.children[0].className.includes('fs-light-grey') &&
    strip.children[29].className.includes('fs-light-yellow'));
  ok('each day names its date and light', strip.children[29].getAttribute('title') === fill(en.h_day, ['2026-10-30', en.h_light_yellow]), strip.children[29].getAttribute('title'));
  ok('the strip reads as a whole to a screen reader', strip.getAttribute('role') === 'img' && strip.getAttribute('aria-label') === en.h_days);
  ok('the time of the last check is shown', p.root.textContent.includes(fill(en.h_checked, ['2026-11-17 04:30:02'])));

  console.log('\nThe settings advice');
  const cfg = p.root.find('fs-card-config')[0];
  ok('stands in a card of its own, without a light', cfg && cfg.find('fs-area').length === 0 && cfg.find('fs-finding')[0].textContent === fill(en.cfg_pool_missing, ['scratch', 'fastpool']));

  console.log('\nChecking');
  const btn = p.root.find('fs-health-run')[0];
  ok('Check now wears the check glyph', btn && btn.glyph === 'Check' && btn.textContent === en.h_check);
  btn.fire('click');
  ok('runs the check and says so while it runs', /run=1/.test(p.asked[1]) && btn.disabled && btn.textContent === en.h_checking, p.asked.join());
  p = tab([{ last: null, history: state.history }, state]);
  await p.answer();
  ok('no check since the server started runs one by itself', /run=1/.test(p.asked[1] || ''), p.asked.join());
  p = tab([null]);
  await p.answer();
  ok('an answer that is no state says the check could not run', p.root.textContent.includes(en.h_failed));
  ok('and shows no picture, since its line is the only explanation', p.root.find('glim-empty').length === 0);

  console.log('\nHiding a container line');
  const risky = (name, why) => ({ tier: 'config', status: 'warn', id: 'risky', key: 'cfg_risky', args: [name, why] });
  const rights = { ...state, hidden: ['cfg_risky:homarr:docker', 'cfg_risky:TrialYard:docker'],
    last: { ...state.last, config: [state.last.config[0], risky('TrialYard', 'privileged'), risky('homarr', 'docker'), risky('Dind', 'privileged,docker,pid,caps:SYS_ADMIN+SYS_PTRACE')] } };
  p = tab([rights, { hidden: ['cfg_risky:homarr:docker', 'cfg_risky:TrialYard:privileged'] }, { hidden: [] }]);
  await p.answer();
  let advice = p.root.find('fs-card-config')[0], lines = advice.find('fs-finding');
  ok('a hidden line stays away, and one whose rights changed since comes back', lines.length === 3 && !advice.textContent.includes('homarr') &&
    advice.textContent.includes('TrialYard'), advice.textContent);
  ok('every reason is said in words', lines[2].find('fs-risky-text')[0].textContent ===
    fill(en.cfg_risky, ['Dind', [en.risk_privileged, en.risk_docker, en.risk_pid, fill(en.risk_caps, ['SYS_ADMIN/SYS_PTRACE'])].join(', ')]), lines[2].textContent);
  ok('each container line carries a button that hides it, the other advice none', lines[0].find('fs-hide').length === 0 &&
    lines.slice(1).every((l) => l.find('fs-hide').length === 1 && l.find('fs-hide')[0].glyph === 'EyeOff' && l.find('fs-hide')[0].textContent === en.cfg_hide));
  let note = advice.find('fs-hidden')[0];
  ok('the card counts the hidden lines and offers them back', note && note.textContent.startsWith(fill(en.cfg_hidden.other, ['1'])) &&
    note.find('fs-unhide')[0].glyph === 'Eye' && note.find('fs-unhide')[0].textContent === en.cfg_unhide, note && note.textContent);
  lines[1].find('fs-hide')[0].fire('click');
  let post = p.sent[p.sent.length - 1];
  ok('hiding sends the line\'s key with the form token, url-encoded', post.opts.body instanceof URLSearchParams && /FireSquireHealth\.php$/.test(post.url) && post.opts.method === 'POST' &&
    post.opts.body.get('do') === 'hide' && post.opts.body.get('key') === 'cfg_risky:TrialYard:privileged' && post.opts.body.get('csrf_token') === 'tok', String(post.opts.body));
  await p.answer();
  advice = p.root.find('fs-card-config')[0];
  ok('the line goes at once and the count follows', !advice.textContent.includes('TrialYard') && advice.find('fs-finding').length === 2 &&
    advice.find('fs-hidden')[0].textContent.startsWith(fill(en.cfg_hidden.other, ['2'])), advice.textContent);
  advice.find('fs-unhide')[0].fire('click');
  post = p.sent[p.sent.length - 1];
  ok('showing them again asks for every line back', post.opts.method === 'POST' && post.opts.body.get('do') === 'show' && post.opts.body.get('csrf_token') === 'tok');
  await p.answer();
  advice = p.root.find('fs-card-config')[0];
  ok('and every line is back, without the count', advice.find('fs-finding').length === 4 && advice.find('fs-hidden').length === 0);
  p = tab([{ ...rights, hidden: ['cfg_risky:TrialYard:privileged'], last: { ...rights.last, config: [risky('TrialYard', 'privileged')] } }]);
  await p.answer();
  advice = p.root.find('fs-card-config')[0];
  ok('with every line hidden the card shows its picture and still the way back', advice.find('glim-empty').length === 1 && advice.find('fs-unhide').length === 1);

  console.log('\nThe empty cards');
  p = tab([{ last: null, history: state.history }]);
  await p.answer();
  const never = p.root.find('glim-empty')[0];
  ok('before the first check the health light stands over the line that none has run', never && never.find('glim-empty-art').length === 1 &&
    never.find('glim-empty-title')[0].textContent === en.h_never && p.root.textContent.split(en.h_never).length === 2, p.root.textContent);
  const clean = { ...state, last: { ...state.last, config: [{ tier: 'config', status: 'pass', key: 'cfg_ok', args: [] }] } };
  p = tab([clean]);
  await p.answer();
  const fine = p.root.find('fs-card-config')[0];
  ok('a check with nothing to change in the settings shows the panel with its seal over that line', fine.find('glim-empty').length === 1 &&
    fine.find('glim-empty-title')[0].textContent === en.cfg_ok && fine.find('fs-finding').length === 0);
  const glass = /<g data-part="hourglass"[^]*?(?=<g data-part=|<\/svg>)/.exec(never.find('glim-empty-art')[0].html)[0];
  ok('the hourglass stands between two posts and two caps, its sand still running from the top', (glass.match(/<rect [^>]*rx=/g) || []).length === 4 &&
    (glass.match(/glim-art-fill-accent"/g) || []).length >= 3, glass);
  for (const [name, box] of [['the health light', never], ['the settings panel', fine.find('glim-empty')[0]]]) {
    const html = box.find('glim-empty-art')[0].html;
    const parts = [...html.matchAll(/<g data-part="([\w-]+)"/g)].map((m) => m[1]);
    ok(`${name} stands on nothing, in flat fills`, parts.length > 1 && !parts.includes('plinth') && !/stroke/.test(html), parts.join(','));
  }

  console.log('\nThe page');
  const page = read('FireSquireTools.page');
  ok('the tools page loads the tab', /firesquire-health\.js/.test(page));
  const info = read('firesquire-info.js');
  ok('the Health tab stands right after General, with GlimStone\'s health glyph', /pane\("general"[\s\S]*?pane\("health", t\("t_health"\), "Health"\)/.test(info));
  ok('the glyph is in FireSquire\'s copy', /^\s+Health: \["/m.test(read('firesquire-glyphs.js')));
  const css = rules(read('firesquire-info.css'));
  const has = (sel, re) => css.some((r) => r.selector.split(',').map((x) => x.trim()).includes(sel) && re.test(r.body));
  ok('the lights take the verdict colours of every theme', has('.fs-light-green', /var\(--fs-go\)/) && has('.fs-light-yellow', /var\(--fs-caution\)/) &&
    has('.fs-light-red', /var\(--fs-nogo\)/) && has('.fs-light-grey', /var\(--fs-neutral\)/));
  ok('the two cards keep the space between cards of every tab', has('#fs-info #fs-health', /gap: 40px/) && has('#fs-info #fs-health', /flex-direction: column/));
  const missing = ['t_health', 'h_title', 'h_lead', 'h_checked', 'h_never', 'h_check', 'h_checking', 'h_failed', 'h_light_green', 'h_light_yellow',
    'h_light_red', 'h_light_grey', 'h_days', 'h_day', 'h_config', 'h_config_lead',
    'cfg_risky', 'risk_privileged', 'risk_docker', 'risk_pid', 'risk_caps', 'cfg_hide', 'cfg_hidden', 'cfg_unhide'].filter((k) => !(k in en));
  ok('every text is in en.json', missing.length === 0, missing.join(', '));
  done();
})();
