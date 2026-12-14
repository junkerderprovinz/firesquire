// Servers installed before the 1.x line check plugin/firesquire.plg and compare versions as text,
// so they never take 1.x over 3.x. The bridge at that address carries a higher number, installs
// the current release and then puts plugin/unraid/firesquire.plg on the flash drive.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { ok, done } = require('./lib');

const BRIDGE = path.join(__dirname, '..', 'firesquire.plg');
const REAL = path.join(__dirname, '..', 'unraid', 'firesquire.plg');
const entitiesOf = (plg) => Object.fromEntries([...plg.matchAll(/<!ENTITY\s+(\w+)\s+"([^"]*)">/g)].map((m) => [m[1], m[2]]));
const expand = (s, e) => s.replace(/&(\w+);/g, (m, n) => (n in e ? expand(e[n], e) : m));

const bridge = fs.readFileSync(BRIDGE, 'utf8');
const real = fs.readFileSync(REAL, 'utf8');
const b = entitiesOf(bridge);
const r = entitiesOf(real);
const realURL = expand(r.pluginURL, r);

console.log('\nThe bridge at the old address');
ok('is version 3.9.9', b.version === '3.9.9', b.version);
ok('sorts as text above every 3.x release', ['3.0.0', '3.1.2', '3.2.10'].every((v) => b.version > v));
ok('keeps the old plugin address', expand(b.pluginURL, b) === 'https://raw.githubusercontent.com/junkerderprovinz/firesquire/main/plugin/firesquire.plg', expand(b.pluginURL, b));
ok('installs the package of the current release', b.pkgver === r.version, `${b.pkgver} vs ${r.version}`);
ok('with the same checksum', b.sha256 === r.sha256);
ok('from the same download', expand(b.pkgURL, b) === expand(r.pkgURL, r), expand(b.pkgURL, b));
ok('with the same fortress helpers', ['helperVer', 'fortressSHA', 'notifySHA'].every((k) => b[k] === r[k]));
const body = bridge.slice(bridge.indexOf('<PLUGIN '));
ok('names its own version only in the plugin tag', body.split('&version;').length === 2 && /<PLUGIN[^>]*version="&version;"/.test(body));
const changes = (/<CHANGES>([\s\S]*?)<\/CHANGES>/.exec(bridge) || [])[1] || '';
ok('lists only its own version in CHANGES', [...changes.matchAll(/^##+ (\S+)$/gm)].map((m) => m[1]).join(' ') === '3.9.9', changes.trim().split('\n')[0]);

console.log('\nThe swap');
const swap = (/<FILE Name="\/tmp\/&pkg;-bridge\.sh"[^>]*>\s*<INLINE>([\s\S]*?)<\/INLINE>/.exec(bridge) || [])[1] || '';
ok('fetches the real .plg from plugin/unraid on main', realURL === 'https://raw.githubusercontent.com/junkerderprovinz/firesquire/main/plugin/unraid/firesquire.plg' && swap.includes(`'${realURL}'`), realURL);
ok('acts only while the bridge is on the flash drive', swap.includes(`'ENTITY version +"${b.version.replaceAll('.', '\\.')}"'`));
ok('logs where it moved', swap.includes(`logger -t &pkg; "moved to ${realURL}"`));
ok('runs detached from the plugin manager', /setsid nohup \/tmp\/&pkg;-bridge\.sh /.test(bridge));

console.log('\nThe release workflow');
const yml = fs.readFileSync(path.join(__dirname, '..', '..', '.github', 'workflows', 'release.yml'), 'utf8');
const flip = (/- name: Flip version[^\n]*\n[\s\S]*?run: \|\n([\s\S]*?)\n\s+# The pin is the owner's commit/.exec(yml) || [])[1] || '';
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'fs-bridge-'));
fs.mkdirSync(path.join(root, 'plugin', 'unraid'), { recursive: true });
fs.copyFileSync(REAL, path.join(root, 'plugin', 'unraid', 'firesquire.plg'));
fs.copyFileSync(BRIDGE, path.join(root, 'plugin', 'firesquire.plg'));
const sha = 'ab'.repeat(32);
const script = flip.split('\n').map((l) => l.trim())
  .map((l) => (l.startsWith('ver=') ? 'ver=9.9.9' : l.startsWith('sha=') ? `sha=${sha}` : l)).join('\n');
let flipped = true;
try {
  execFileSync('bash', ['-c', script], { cwd: root, stdio: 'pipe' });
} catch {
  flipped = false;
}
const nb = entitiesOf(fs.readFileSync(path.join(root, 'plugin', 'firesquire.plg'), 'utf8'));
const nr = entitiesOf(fs.readFileSync(path.join(root, 'plugin', 'unraid', 'firesquire.plg'), 'utf8'));
ok('flips both files after a release', flipped && nr.version === '9.9.9' && nr.sha256 === sha);
ok('moves the bridge to the new package and keeps its own version', nb.pkgver === '9.9.9' && nb.sha256 === sha && nb.version === b.version, `${nb.version} ${nb.pkgver}`);
ok('commits the bridge along', /git add plugin\/unraid\/firesquire\.plg plugin\/firesquire\.plg/.test(yml));
fs.rmSync(root, { recursive: true, force: true });

done();
