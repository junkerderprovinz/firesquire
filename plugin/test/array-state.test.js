// The array check reads Unraid's mdcmd status. A stopped array is the safest state to reboot in,
// so it passes, while an array caught starting or stopping still holds the reboot back.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { DIR, read, ok, done } = require('./lib');

const engine = read('firesquire-check.sh');
const block = engine.slice(engine.indexOf('if [ -x "$MDCMD" ]; then'), engine.indexOf('\nmore_unclean\n'));
const PLURAL = engine.match(/^plural\(\) \{.*\}$/m)[0];
const en = JSON.parse(read('lang/en.json'));

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fs-array-'));
const posix = (p) => p.replace(/\\/g, '/');

function array(state, extra = '') {
  const status = path.join(tmp, 'status');
  fs.writeFileSync(status, `mdState=${state}\nmdNumDisabled=0\nmdNumInvalid=0\nmdNumMissing=0\nmdResync=0\n${extra}`);
  const mdcmd = path.join(tmp, 'mdcmd');
  fs.writeFileSync(mdcmd, `#!/bin/bash\ncat "${posix(status)}"\n`, { mode: 0o755 });
  const script = `
set -u
add() { local IFS=$'\\x1f'; printf '%s\\n' "$*"; }
${PLURAL}
MDCMD="${posix(mdcmd)}"
DISKS_READ=0; bad_data=""; bad_parity=""
${block}
`;
  const out = execFileSync('bash', ['-c', script], { encoding: 'utf8' });
  return out.split('\n').filter(Boolean).map((l) => {
    const [tier, id, status, key] = l.split('\x1f');
    return { tier, id, status, key };
  });
}
const find = (r, id) => r.find((c) => c.id === id) || {};

console.log('\nThe state of the array');
let r = array('STOPPED');
ok('a stopped array passes', find(r, 'array_state').status === 'pass' && find(r, 'array_state').key === 'array_stopped', JSON.stringify(r));
ok('a stopped array runs no operation either', find(r, 'array_op').status === 'pass', JSON.stringify(r));
r = array('STARTED');
ok('a started, healthy array passes', find(r, 'array_state').key === 'array_ok' && find(r, 'array_state').status === 'pass', JSON.stringify(r));
r = array('STOPPING');
ok('an array caught stopping still holds the reboot back', find(r, 'array_state').status === 'fail' && find(r, 'array_state').key === 'array_not_started', JSON.stringify(r));
r = array('STARTING');
ok('an array caught starting still holds the reboot back', find(r, 'array_state').status === 'fail', JSON.stringify(r));

console.log('\nEvery language says it');
ok('English has the words for a stopped array', typeof en.array_stopped === 'string' && en.array_stopped.length > 0);
const langs = fs.readdirSync(path.join(DIR, 'lang'));
const missing = langs.filter((f) => typeof JSON.parse(read('lang/' + f)).array_stopped !== 'string');
ok('every language has them', missing.length === 0, missing.join(', '));
ok('the window has the English words to fall back on', /array_stopped: '/.test(read('firesquire.js')));

fs.rmSync(tmp, { recursive: true, force: true });
done();
