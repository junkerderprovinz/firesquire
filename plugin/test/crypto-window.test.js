// The crypto window names each coin the way its tile reads, the ticker first, so a screen reader
// announces "BTC, Bitcoin" for the tile that says BTC. Picking a coin selects its tile alone, and the
// chosen coin and its chosen network wear the coin's colour, so one colour names the pair.
const { read, ok, done, grabFn, rules } = require('./lib');

const info = read('firesquire-info.js');

class N {
  constructor(tag, cls, txt) { this.tagName = tag.toUpperCase(); this.cls = new Set((cls || '').split(' ').filter(Boolean)); this.kids = []; this.attrs = {}; this.style = { setProperty: (k, v) => { this.style[k] = v; } }; this.on = {}; this._t = txt == null ? '' : String(txt); }
  get textContent() { return this.kids.length ? this.kids.map((k) => k.textContent).join('') : this._t; }
  set textContent(v) { this._t = String(v); this.kids = []; }
  get children() { return this.kids; }
  appendChild(k) { this.kids.push(k); return k; }
  querySelector(sel) { return this.all().find((n) => n.cls.has(sel.replace(/^\./, ''))) || null; }
  setAttribute(k, v) { this.attrs[k] = String(v); } getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  addEventListener(t, fn) { (this.on[t] = this.on[t] || []).push(fn); }
  click() { (this.on.click || []).forEach((fn) => fn({ type: 'click' })); }
  focus() {}
  all() { const out = []; const walk = (n) => n.kids.forEach((k) => { out.push(k); walk(k); }); walk(this); return out; }
}

const coins = info.slice(info.indexOf('  var BTC = '), info.indexOf('  ];', info.indexOf('  var COINS = ')) + 4);
const el = (t, c, x) => new N(t, c, x);
const UI = { button: (cls, glyph, label) => { const b = new N('button', cls); b.appendChild(new N('span', 'fs-btn-l', label)); return b; } };
const body = new N('div');
const giveWindow = (o) => o.build(body, new N('div'));
new Function('el', 'UI', 't', 'giveWindow', 'coinMark', 'qrLib', 'shake', 'copyText',
  coins + '\n' + grabFn(info, 'button') + '\n' + grabFn(info, 'openCrypto') + '\nopenCrypto(null);')(
  el, UI, (k) => k, giveWindow, () => new N('svg'), () => new Promise(() => {}), () => {}, () => Promise.resolve());

const tiles = body.all().filter((n) => n.cls.has('fs-coin'));
const label = (sym) => tiles.find((b) => b.kids.some((k) => k.cls.has('fs-coin-tick') && k.textContent === sym)).getAttribute('aria-label');

console.log('\nA coin is named by its ticker first');
ok('Bitcoin reads as BTC, Bitcoin', label('BTC') === 'BTC, Bitcoin', label('BTC'));
ok('USD Coin reads as USDC, USD Coin', label('USDC') === 'USDC, USD Coin', label('USDC'));
ok('every tile opens with the word it shows', tiles.every((b) => b.getAttribute('aria-label').startsWith(b.kids.find((k) => k.cls.has('fs-coin-tick')).textContent + ', ')));

console.log('\nBitcoin also pays out on Lightning');
const COINS = new Function(coins + '\nreturn COINS;')();
const btc = COINS.find((c) => c.id === 'btc');
const ln = btc.networks.find((n) => n.id === 'lightning');
// The wallet looks up a Lightning address of the form name@domain by itself. An on-chain address would go nowhere.
ok('Lightning sits right under Bitcoin', btc.networks.map((n) => n.id).join(' ') === 'bitcoin lightning', btc.networks.map((n) => n.id).join(' '));
ok('Lightning takes a name@domain address', !!ln && /^[a-z0-9._-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(ln.address), ln && ln.address);

console.log('\nPicking a coin');
ok('the first coin starts chosen', tiles[0].getAttribute('aria-selected') === 'true' && tiles.slice(1).every((b) => b.getAttribute('aria-selected') === 'false'));
tiles[3].click();
ok('a click chooses that tile alone', tiles[3].getAttribute('aria-selected') === 'true' && tiles.filter((b) => b.getAttribute('aria-selected') === 'true').length === 1);

console.log('\nThe chosen coin and its chosen network wear the coin\'s colour');
const nets = () => body.all().filter((n) => n.cls.has('fs-net'));
const dressed = (coin) => nets().length === coin.networks.length && nets().every((n) => n.style['--fs-tile'] === coin.tile[0] && n.style['--fs-tile-ink'] === coin.tile[1]);
tiles[0].click();
ok('Bitcoin\'s networks carry Bitcoin\'s orange and its ink', dressed(btc), nets().map((n) => n.style['--fs-tile']).join());
tiles[COINS.findIndex((c) => c.id === 'eth')].click();
ok('after a switch to Ethereum its networks carry Ethereum\'s blue', dressed(COINS.find((c) => c.id === 'eth')), nets().map((n) => n.style['--fs-tile']).join());

const css = rules(read('firesquire-info.css'));
const plain = (r) => !r.at.length && !/tt-popups-on/.test(r.selector);
const chosen = (cls) => css.filter((r) => plain(r) && r.selector.includes('.fs-win') && r.selector.includes(cls) && /\[aria-selected="true"\]$/.test(r.selector) && /background:/.test(r.body));
for (const [cls, what] of [['.fs-net', 'network'], ['.fs-coin', 'coin']]) {
  const r = chosen(cls);
  ok(`the chosen ${what} fills with the coin's colour and takes its ink`, r.length === 1 && /background:\s*var\(--fs-tile\)/.test(r[0].body) && /color:\s*var\(--fs-tile-ink\)/.test(r[0].body), r.map((x) => x.selector + ' { ' + x.body + ' }').join(' | '));
  ok(`the chosen ${what} keeps it in every colour mode, never the page's rainbow position`, r.length === 1 && !/--fs-hue/.test(r[0].body), r.map((x) => x.body).join(' | '));
}
ok('the chosen coin\'s mark takes the ink too', chosen('.fs-coin').some((r) => /--fs-mark-ink:\s*var\(--fs-tile-ink\)/.test(r.body)));
const oled = css.find((r) => /\[data-oled\]/.test(r.selector) && /:is\(\.fs-net, \.fs-coin\)/.test(r.selector) && /--fs-tile-edge:/.test(r.body));
ok('OLED rings a near-black colour such as XRP\'s, below a lightness of 0.3', !!oled && /oklch\(from var\(--fs-tile\) 1 0 0 \/ clamp\(0, calc\(\(0\.3 - l\) \* 100\), 0\.2\)\)/.test(oled.body) && /Theme--black, \.Theme--gray/.test(oled.selector), oled && oled.selector + ' { ' + oled.body + ' }');

done();
