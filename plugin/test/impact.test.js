// What hangs on the storage: a container whose Docker network is gone will not start after a
// reboot, and the outage map says which running containers and VMs stop when a pool or an array
// disk goes away. The tests build a stand-in /mnt and /proc/mounts in a temporary folder and
// answer docker and virsh from shell functions.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { DIR, read, ok, done } = require('./lib');

const MORE = path.join(DIR, 'firesquire-more.sh').replace(/\\/g, '/');
const IMPACT = path.join(DIR, 'firesquire-impact.sh').replace(/\\/g, '/');
const en = JSON.parse(read('lang/en.json'));
const PLURAL = read('firesquire-check.sh').match(/^plural\(\) \{.*\}$/m)[0];

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fs-impact-'));
const T = tmp.replace(/\\/g, '/');
const put = (rel, text) => {
  const f = path.join(tmp, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, text);
};
const dir = (rel) => fs.mkdirSync(path.join(tmp, rel), { recursive: true });

function run(body) {
  const script = `
set -u
source "${MORE}"
source "${IMPACT}"
add() { local IFS=$'\x1f'; printf '%s\n' "$*"; }
have() { declare -F "$1" >/dev/null || command -v "$1" >/dev/null 2>&1; }
${PLURAL}
FS_MNT="${T}/mnt"; FS_MOUNTS="${T}/mounts"; FS_DOCKER_CFG="${T}/docker.cfg"; FS_DOMAIN_CFG="${T}/domain.cfg"; FS_DISKS_INI="${T}/disks.ini"
${body}
`;
  return execFileSync('bash', ['-c', script], { encoding: 'utf8' }).split('\n').filter(Boolean).map((l) => {
    const [tier, id, status, key, args, message] = l.split('\x1f');
    return { tier, id, status, key, args: args ? args.split('|') : [], message };
  });
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

console.log('\nDocker networks');
const nets = `docker() {
  case "$1" in
    info) return 0 ;;
    network) printf 'bridge\\nhost\\nnone\\nbr0\\nproxynet\\n' ;;
    ps) printf 'c1\\nc2\\nc3\\nc4\\n' ;;
    inspect) shift 3; for c in "$@"; do case "$c" in
      c1) echo "/Plex br0 br0 " ;;
      c2) echo "/Sonarr proxynet proxynet " ;;
      c3) echo "/Nginx container:abc " ;;
      c4) echo "/Tunnel vpnnet vpnnet oldnet " ;;
    esac; done ;;
  esac
}`;
let r = run(`${nets}\nimpact_networks`);
ok('a container on a network that is gone is worth a warning, by name and network',
  r.length === 1 && r[0].tier === 'warning' && r[0].id === 'nets' && r[0].status === 'warn' && r[0].key === 'nets_missing' && same(r[0].args, [' Tunnel:vpnnet Tunnel:oldnet', '2']), JSON.stringify(r));
ok('the warning says it will not start', /won.t start/.test(r[0].message), r[0].message);
r = run(`${nets.replace('vpnnet vpnnet oldnet', 'bridge bridge')}\nimpact_networks`);
ok('every network there passes', r.length === 1 && r[0].key === 'nets_ok' && r[0].status === 'pass', JSON.stringify(r));
r = run(`docker() { return 1; }\nimpact_networks`);
ok('without Docker nothing is said', r.length === 0, JSON.stringify(r));

console.log('\nThe outage map');
put('mounts', [
  `/dev/md1p1 ${T}/mnt/disk1 xfs rw 0 0`,
  `/dev/md2p1 ${T}/mnt/disk2 xfs rw 0 0`,
  `/dev/nvme1n1p1 ${T}/mnt/cache xfs rw 0 0`,
  `/dev/nvme0n1p1 ${T}/mnt/fastcache xfs rw 0 0`,
  `shfs ${T}/mnt/user fuse.shfs rw 0 0`,
  `tmpfs ${T}/mnt/disks tmpfs rw 0 0`,
  `cache/appdata ${T}/mnt/cache/appdata zfs rw 0 0`,
].join('\n') + '\n');
['mnt/cache/appdata', 'mnt/cache/system', 'mnt/cache/domains', 'mnt/fastcache/downloads', 'mnt/disk1/media', 'mnt/disk2/media', 'mnt/user'].forEach(dir);
put('docker.cfg', `DOCKER_ENABLED="yes"\nDOCKER_IMAGE_FILE="${T}/mnt/user/system/docker/docker.img"\n`);
put('domain.cfg', `IMAGE_FILE="${T}/mnt/user/system/libvirt/libvirt.img"\n`);
const parity = '["parity"]\nname="parity"\ntype="Parity"\nstatus="DISK_OK"\n["disk1"]\nname="disk1"\nstatus="DISK_OK"\n';
const engines = `docker() {
  case "$1" in
    info) return 0 ;;
    ps) printf 'p\\ns\\nq\\n' ;;
    inspect) case "$3" in *Name*) case "$4" in p) echo /Plex ;; s) echo /Sabnzbd ;; q) echo /Quiet ;; esac ;;
      *) case "$4" in
        p) printf '${T}/mnt/user/appdata/plex\\n${T}/mnt/user/media\\n${T}/mnt/cache/appdata/plex-cache\\n' ;;
        s) printf '${T}/mnt/fastcache/downloads\\n' ;;
        q) printf '/tmp\\n' ;;
      esac ;; esac ;;
  esac
}
libvirt_up() { return 0; }
virsh() {
  case "$1" in
    list) printf 'Windows 11\\n\\n' ;;
    domblklist) printf ' Type   Device   Target   Source\\n------------------------------------------------\\n file   disk     hdc      ${T}/mnt/user/domains/Windows 11/vdisk1.img\\n file   cdrom    hda      ${T}/mnt/disks/iso/win.iso\\n block  disk     hdd      /dev/disk/by-id/ata-X\\n' ;;
  esac
}`;
put('disks.ini', parity);
r = run(`${engines}\nimpact_map`);
const unit = (name) => r.find((f) => f.key === 'impact_unit' && f.args[0] === name);
ok('the map lands on its own tier', r.length > 0 && r.every((f) => f.tier === 'impact' && f.id === 'impact' && f.status === 'info'), JSON.stringify(r));
const cache = unit('cache');
ok('a pool that holds docker.img and libvirt.img takes every container and VM with it',
  cache && same(cache.args, ['cache', 'pool', 'Plex, Sabnzbd, Quiet', 'Windows 11', '3', '1', '1', '1']), JSON.stringify(cache));
const fast = unit('fastcache');
ok('a pool that holds a mount takes only that container', fast && same(fast.args, ['fastcache', 'pool', 'Sabnzbd', '', '1', '0', '0', '0']), JSON.stringify(fast));
ok('with parity the array disks stand together in one line', !unit('disk1') && r.some((f) => f.key === 'impact_parity' && same(f.args, ['2'])), JSON.stringify(r));
ok('the pseudo mounts under /mnt are no storage', !unit('user') && !unit('disks'), JSON.stringify(r));
ok('a pool comes first, the one with most hanging on it on top', r[0].args[0] === 'cache' && r[1].args[0] === 'fastcache', JSON.stringify(r.map((f) => f.args[0])));

put('disks.ini', '["disk1"]\nname="disk1"\nstatus="DISK_OK"\n');
r = run(`${engines}\nimpact_map`);
const d1 = r.find((f) => f.args[0] === 'disk1');
ok('without parity each array disk counts on its own, through the share on it',
  d1 && d1.key === 'impact_unit' && same(d1.args, ['disk1', 'disk', 'Plex', '', '1', '0', '0', '0']), JSON.stringify(d1));
ok('the English line names what stops', /Plex/.test(d1.message) && /disk1/.test(d1.message), d1.message);
put('docker.cfg', `DOCKER_IMAGE_FILE="/var/lib/docker.img"\n`);
r = run(`${engines}\nimpact_map`);
const f2 = r.find((f) => f.args[0] === 'fastcache');
ok('a pool nothing runs from says so', r.some((f) => f.args[0] === 'cache' && f.args[2] === 'Plex'), JSON.stringify(r));
ok('and keeps its line', f2 && f2.args[2] === 'Sabnzbd', JSON.stringify(f2));
r = run(`docker() { return 1; }\nlibvirt_up() { return 1; }\nimpact_map`);
const quiet = r.find((f) => f.args[0] === 'cache');
ok('with nothing running every pool still shows, with nothing on it', quiet && quiet.args[4] === '0' && quiet.args[5] === '0' && /nothing/.test(quiet.message), JSON.stringify(quiet));
fs.rmSync(tmp, { recursive: true, force: true });

console.log('\nThe engine, the Health tab and the texts');
const engine = read('firesquire-check.sh');
ok('the engine loads the checks', engine.includes('. "$HERE/firesquire-impact.sh"'));
ok('a full check runs both', /^impact_networks$/m.test(engine) && /^\s*impact_map$/m.test(engine));
ok('the impact tier never moves the verdict', /health:\*\|config:\*\|impact:\*\) ;;/.test(engine));
ok('the reboot window leaves the map out', /AFTERCARE = \{[^}]*impact: 1/.test(read('firesquire.js')));
const health = read('include/fs_health.php');
ok('the networks count for the Docker light', /'nets' => 'docker'/.test(health));
ok('the Health tab keeps the map', /'impact'/.test(health) && /'impact' => \$h\['impact'\]/.test(read('firesquire-history.php')));
const missing = ['nets_missing', 'nets_ok', 'p_nets', 'p_impact', 'imp_title', 'imp_lead', 'imp_pool', 'imp_disk', 'imp_ct', 'imp_vm', 'imp_docker', 'imp_libvirt', 'imp_none', 'imp_parity', 'imp_empty']
  .filter((k) => !(k in en));
ok('every text is in en.json', missing.length === 0, missing.join(', '));

done();
