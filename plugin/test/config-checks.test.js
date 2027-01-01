// Advice on the server's settings, in a group of its own on the Health tab so it never drowns the
// lights: a cache-only share with files on the array, the shares of appdata, docker.img, libvirt
// and the VM disks set to end up on the array, a share that names a pool that does not exist,
// plugins with an update waiting and plugins not made for this Unraid version. Nothing here
// wakes a disk: only array disks Unraid reports awake are looked at.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { DIR, read, ok, done } = require('./lib');

const MORE = path.join(DIR, 'firesquire-more.sh').replace(/\\/g, '/');
const CONFIG = path.join(DIR, 'firesquire-config.sh').replace(/\\/g, '/');
const FIX = path.join(__dirname, 'fixtures').replace(/\\/g, '/');
const en = JSON.parse(read('lang/en.json'));
const PLURAL = read('firesquire-check.sh').match(/^plural\(\) \{.*\}$/m)[0];

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fs-config-'));
const T = tmp.replace(/\\/g, '/');
for (const d of ['mnt/disk1/media', 'mnt/disk2/media', 'mnt/disk1/films', 'pools', 'plugins', 'new']) fs.mkdirSync(path.join(tmp, d), { recursive: true });
fs.writeFileSync(path.join(tmp, 'pools', 'cache.cfg'), '');
for (const p of ['ca.plg', 'old.plg', 'fine.plg', 'unRAIDServer.plg']) fs.writeFileSync(path.join(tmp, 'plugins', p), p);
for (const p of ['ca.plg', 'fine.plg', 'unRAIDServer.plg']) fs.writeFileSync(path.join(tmp, 'new', p), 'new-' + p);
fs.writeFileSync(path.join(tmp, 'unraid-version'), 'version="7.2.0"\n');

function config(body) {
  const script = `
set -u
source "${MORE}"
source "${CONFIG}"
add() { local IFS=$'\\x1f'; printf '%s\\n' "$*"; }
${PLURAL}
FS_SHARES_INI="${FIX}/shares.ini"; FS_DISKS_INI="${FIX}/disks-config.ini"; FS_MNT="${T}/mnt"; FS_POOLS="${T}/pools"
FS_DOCKER_CFG="${FIX}/docker-paths.cfg"; FS_DOMAIN_CFG="${FIX}/domain-paths.cfg"
FS_PLUGINS="${T}/plugins"; FS_PLUGINS_NEW="${T}/new"; FS_UNRAID_VERSION="${T}/unraid-version"
plg() { case "$1:$(cat "$2")" in
  version:ca.plg) echo 2026.01.01 ;; version:new-ca.plg) echo 2026.03.01 ;;
  version:fine.plg|version:new-fine.plg) echo 1.0 ;;
  version:unRAIDServer.plg) echo 7.2.0 ;; version:new-unRAIDServer.plg) echo 7.3.0 ;;
  version:old.plg) echo 2019.1 ;; max:old.plg) echo 6.12.99 ;;
  min:fine.plg) echo 6.9.0 ;;
  *) echo "plugin: $1 attribute not present" ;; esac; }
${body}
`;
  return execFileSync('bash', ['-c', script], { encoding: 'utf8' }).split('\n').filter(Boolean).map((l) => {
    const [tier, id, status, key, args, message] = l.split('\x1f');
    return { tier, id, status, key, args: args ? args.split('|') : [], message };
  });
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const keyed = (r, k) => r.filter((f) => f.key === k);

console.log('\nShares');
let r = config('config_shares');
ok('every finding is configuration advice, never part of the verdict', r.length > 0 && r.every((f) => f.tier === 'config'), JSON.stringify(r));
let f = keyed(r, 'cfg_cache_only_array');
ok('a cache-only share with files on an awake array disk names the share and the disk', f.length === 1 && same(f[0].args, ['media', 'disk1']) && f[0].status === 'warn', JSON.stringify(f));
ok('a sleeping disk is not looked at', !f.some((x) => x.args[1].includes('disk2')));
ok('a share Unraid keeps on its pool alone needs no look', !r.some((x) => x.args[0] === 'isos'));
f = keyed(r, 'cfg_on_array');
ok('the share of appdata set to move to the array is named with the path it holds',
  f.length === 1 && same(f[0].args, ['appdata', '/mnt/user/appdata/', 'yes']), JSON.stringify(f));
ok('system and domains on their pool are fine', !f.some((x) => x.args[0] === 'system'));
f = keyed(r, 'cfg_pool_missing');
ok('a share naming a pool that does not exist is named with the pool', f.length === 1 && same(f[0].args, ['scratch', 'fastpool']), JSON.stringify(f));

console.log('\nPlugins');
r = config('config_plugins');
f = keyed(r, 'cfg_plugin_update');
ok('plugins with an update waiting are listed, Unraid itself is not', f.length === 1 && same(f[0].args, ['ca', '1']) && f[0].tier === 'config', JSON.stringify(r));
f = keyed(r, 'cfg_plugin_unfit');
ok('a plugin made only up to an older Unraid is named', f.length === 1 && same(f[0].args, ['old', '1', '7.2.0']), JSON.stringify(r));

console.log('\nContainer templates');
const tpl = (name, body) => fs.writeFileSync(path.join(tmp, 'templates', name), body);
fs.mkdirSync(path.join(tmp, 'templates'));
const container = (n, extra = '') => `<?xml version="1.0"?>\n<Container version="2">\n  <Name>${n}</Name>\n  <Network>bridge</Network>\n  <Config Name="WebUI" Target="8080" Default="8080" Mode="tcp" Type="Port" Display="always">8080</Config>\n  <Config Name="Config" Target="/config" Default="" Mode="rw" Type="Path" Display="always">/mnt/user/appdata/${n}</Config>\n${extra}</Container>\n`;
tpl('my-Plex.xml', container('Plex'));
tpl('my-Plex-old.xml', container('Plex'));
tpl('my-Sonarr.xml', container('Sonarr', '  <Config Name="Port" Target="8989" Mode="tcp" Type="Port" Display="always">89x9</Config>\n'));
tpl('my-Radarr.xml', container('Radarr').replace('<Network>bridge</Network>', '<Network>oldnet</Network>'));
tpl('my-Lidarr.xml', container('Lidarr', '  <Config Name="Music" Target="/music" Mode="rw" Type="Path" Display="always">music</Config>\n'));
tpl('my-Broken.xml', '<?xml version="1.0"?>\n<Container><Name>Broken</Name>\n');
tpl('other.xml', '<nope>');
const tplEnv = `FS_TEMPLATES="${T}/templates"
xmllint() { case "$2" in *Broken*) return 1 ;; esac; }
docker() { case "$1" in info) return 0 ;; network) printf 'bridge\\nhost\\nnone\\nproxynet\\n' ;; esac; }`;
r = config(`${tplEnv}\nconfig_templates`);
f = keyed(r, 'cfg_tpl_broken');
ok('a template that is no valid XML is named', f.length === 1 && same(f[0].args, ['my-Broken.xml', '1']) && f[0].tier === 'config' && f[0].status === 'warn', JSON.stringify(r));
f = keyed(r, 'cfg_tpl_dupe');
ok('two templates for one container name are named together', f.length === 1 && same(f[0].args, ['Plex (my-Plex-old.xml, my-Plex.xml)', '1']), JSON.stringify(r));
f = keyed(r, 'cfg_tpl_values');
ok('a port that is no number, a relative path and a network that is gone are named by template and setting',
  f.length === 1 && same(f[0].args, ['my-Lidarr.xml (Music), my-Radarr.xml (oldnet), my-Sonarr.xml (Port)', '3']), JSON.stringify(r));
ok('only my-*.xml counts', !r.some((x) => x.args[0] && x.args[0].includes('other.xml')), JSON.stringify(r));
r = config(`${tplEnv.replace(/docker\(\) \{.*\}/, 'docker() { return 1; }')}\nconfig_templates`);
ok('without Docker a network is not judged', !keyed(r, 'cfg_tpl_values').some((x) => x.args[0].includes('oldnet')), JSON.stringify(r));
for (const n of ['my-Plex-old.xml', 'my-Sonarr.xml', 'my-Radarr.xml', 'my-Lidarr.xml', 'my-Broken.xml']) fs.rmSync(path.join(tmp, 'templates', n));
r = config(`${tplEnv}\nconfig_templates`);
ok('sound templates say nothing', r.length === 0, JSON.stringify(r));

console.log('\nContainers with rights beyond the usual');
const riskEnv = `docker() { case "$1" in
  info) return 0 ;;
  ps) printf 'a1\\nb2\\nc3\\nd4\\ne5\\nf6\\ng7\\nh8\\n' ;;
  inspect) printf '%s\\n' \\
    '/TrialYard|true|||/mnt/user/appdata/trialyard,' \\
    '/homarr|false|||/mnt/user/appdata/homarr,/var/run/docker.sock,' \\
    '/GitHub-Runner|false|||/var/run,/mnt/user/appdata/runner,' \\
    '/CannonCommander|false||NET_ADMIN,SYS_ADMIN,|/mnt/user/appdata/cc,' \\
    '/Glances|false|host|||' \\
    '/BombVault-Test-DinD|true||CAP_SYS_PTRACE,|/run/docker.sock,' \\
    '/Gluetun|false||NET_ADMIN,|/mnt/user/appdata/gluetun,' \\
    '/Plex|false|||/mnt/user/media,/mnt/user/appdata/plex,' ;;
esac; }`;
r = config(`${riskEnv}\nconfig_risky`);
f = keyed(r, 'cfg_risky');
const byName = Object.fromEntries(f.map((x) => [x.args[0], x.args[1]]));
ok('a privileged container is named', byName.TrialYard === 'privileged', JSON.stringify(r));
ok('the Docker socket mounted counts as access to Docker', byName.homarr === 'docker', JSON.stringify(r));
ok('/var/run mounted counts as access to Docker', byName['GitHub-Runner'] === 'docker', JSON.stringify(r));
ok('of the extra rights only the ones that reach into the host are named', byName.CannonCommander === 'caps:SYS_ADMIN', JSON.stringify(r));
ok('sharing the host\'s processes is named', byName.Glances === 'pid', JSON.stringify(r));
ok('every reason of one container stands in one line', byName['BombVault-Test-DinD'] === 'privileged,docker,caps:SYS_PTRACE', JSON.stringify(r));
ok('a container with the usual rights says nothing', !('Gluetun' in byName) && !('Plex' in byName), JSON.stringify(r));
ok('each container gets a line of its own in the settings advice, never a light',
  f.length === 6 && f.every((x) => x.tier === 'config' && x.status === 'warn' && x.id === 'risky'), JSON.stringify(r));
r = config('docker() { return 1; }\nconfig_risky');
ok('without Docker nothing is said', r.length === 0, JSON.stringify(r));

console.log('\nAll in order');
fs.writeFileSync(path.join(tmp, 'shares-ok.ini'), '["isos"]\nname="isos"\nuseCache="only"\ncachePool="cache"\nexclusive="yes"\n');
r = config(`FS_SHARES_INI="${T}/shares-ok.ini"; FS_PLUGINS_NEW="${T}/none"; rm -f "${T}/plugins/old.plg"\nconfig_shares; config_plugins; config_done`);
ok('nothing to change passes once', r.length === 1 && r[0].key === 'cfg_ok' && r[0].status === 'pass' && r[0].tier === 'config', JSON.stringify(r));
fs.rmSync(tmp, { recursive: true, force: true });

console.log('\nThe engine and the texts');
const engine = read('firesquire-check.sh');
ok('the engine runs the configuration checks', /\. "\$HERE\/firesquire-config\.sh"/.test(engine) && ['config_shares', 'config_plugins', 'config_templates', 'config_risky', 'config_done'].every((c) => new RegExp('^' + c + '$', 'm').test(engine)));
const missing = ['cfg_cache_only_array', 'cfg_on_array', 'cfg_pool_missing', 'cfg_plugin_update', 'cfg_plugin_unfit', 'cfg_tpl_broken', 'cfg_tpl_dupe', 'cfg_tpl_values', 'cfg_risky', 'risk_privileged', 'risk_docker', 'risk_pid', 'risk_caps', 'cfg_hide', 'cfg_hidden', 'cfg_unhide', 'cfg_ok'].filter((k) => !(k in en));
ok('every text is in en.json', missing.length === 0, missing.join(', '));
ok('ShellCheck covers the new file', /firesquire-config\.sh/.test(fs.readFileSync(path.join(__dirname, '..', '..', '.github', 'workflows', 'lint.yml'), 'utf8')));

done();
