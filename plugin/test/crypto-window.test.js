// The crypto window names each coin the way its tile reads, the ticker first, so a screen reader
// announces "BTC, Bitcoin" for the tile that says BTC. Picking a coin selects its tile alone.
const { read, ok, done, grabFn } = require('./lib');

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
new Function('el', 'UI', 't', 'giveWindow', 'coinMark', 'qrLib', 'hue', 'shake', 'copyText',
  coins + '\n' + grabFn(info, 'button') + '\n' + grabFn(info, 'openCrypto') + '\nopenCrypto(null);')(
  el, UI, (k) => k, giveWindow, () => new N('svg'), () => new Promise(() => {}), () => {}, () => {}, () => Promise.resolve());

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

done();
