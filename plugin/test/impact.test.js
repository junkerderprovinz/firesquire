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
FS_MNT="${T}/mnt"; FS_MOUNTS="${T}/mounts"; FS_DOCKER_CFG="${T}/docker.cfg"; FS_DOMAIN_CFG="${T}/domain.cfg"; FS_DISKS_INI="${T}/disks.ini"; FS_AUTOSTART="${T}/autostart"
${body}
`;
  return execFileSync('bash', ['-c', script], { encoding: 'utf8' }).split('\n').filter(Boolean).map((l) => {
    const [tier, id, status, key, args, message] = l.split('\x1f');
    return { tier, id, status, key, args: args ? args.split('|') : [], message };
  });
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
put('autostart', 'Plex\nNginx\nVPN 10\n');

console.log('\nDocker networks');
const nets = `docker() {
  case "$1" in
    info) return 0 ;;
    network) printf 'bridge\\nhost\\nnone\\nbr0\\nproxynet\\n' ;;
    ps) case "$*" in *format*) printf 'c1 Plex\\nc2 Sonarr\\nc3 Nginx\\nc4 Tunnel\\nabc123 VPN\\n' ;; *) printf 'c1\\nc2\\nc3\\nc4\\n' ;; esac ;;
    inspect) shift 3; for c in "$@"; do case "$c" in
      c1) echo "/Plex br0 br0 " ;;
      c2) echo "/Sonarr proxynet proxynet " ;;
      c3) echo "/Nginx container:VPN " ;;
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


console.log('\nA network borrowed from another container');
const via = (provider, auto) => nets.replace("c3) echo \"/Nginx container:VPN \" ;;", `c3) echo "/Nginx container:${provider} " ;;`).replace('vpnnet vpnnet oldnet', 'bridge bridge')
  + `\nprintf '${auto}' > "${T}/autostart"`;
r = run(`${via('VPN', 'Plex\\nNginx\\nVPN 10\\n')}\nimpact_networks`);
ok('a provider that is there and starts by itself is fine', !r.some((f) => f.key === 'nets_via'), JSON.stringify(r));
r = run(`${via('abc123', 'Plex\\nNginx\\nVPN 10\\n')}\nimpact_networks`);
ok('the provider may be named by its id', !r.some((f) => f.key === 'nets_via'), JSON.stringify(r));
r = run(`${via('Gluetun', 'Plex\\nNginx\\n')}\nimpact_networks`);
let v = r.find((f) => f.key === 'nets_via');
ok('a provider that is gone is worth a warning, with both names', v && v.tier === 'warning' && v.id === 'nets_via' && v.status === 'warn' && same(v.args, [' Nginx:Gluetun', '1']), JSON.stringify(r));
r = run(`${via('VPN', 'Plex\\nNginx\\n')}\nimpact_networks`);
v = r.find((f) => f.key === 'nets_via');
ok('a container that starts by itself on a provider that does not is worth a warning too', v && same(v.args, [' Nginx:VPN', '1']), JSON.stringify(r));
r = run(`${via('VPN', 'Plex\\n')}\nimpact_networks`);
ok('a container nobody starts at boot leaves its provider alone', !r.some((f) => f.key === 'nets_via'), JSON.stringify(r));
put('autostart', 'Plex\\nNginx\\nVPN 10\\n');

console.log('\nHost ports');
const ports = (rows) => `docker() {
  case "$1" in
    info) return 0 ;;
    network) printf 'bridge bridge\\nhost host\\nnone null\\nproxynet bridge\\nbr0 macvlan\\n' ;;
    ps) printf '${rows.map((x, i) => 'p' + i).join('\\n')}\\n' ;;
    inspect) shift 3; for c in "$@"; do case "$c" in
${rows.map((x, i) => `      p${i}) echo "${x}" ;;`).join('\n')}
    esac; done ;;
  esac
}`;
const plex = '/Plex true bridge 32400/tcp@@32400 ';
put('autostart', 'Plex\nEmby\nNginx\nVPN 10\n');
r = run(`${ports([plex, '/Emby false proxynet 8096/tcp@0.0.0.0@32400 '])}\nimpact_ports`);
let pc = r.find((f) => f.key === 'ports_clash');
ok('two containers that start at boot on the same host port are worth a warning', pc && pc.tier === 'warning' && pc.id === 'ports' && pc.status === 'warn' && same(pc.args, [' Emby+Plex:32400/tcp', '1']), JSON.stringify(r));
ok('the warning says one of them will not start', /won.t start/.test(pc.message), pc.message);
r = run(`${ports([plex, '/Emby true bridge 32400/udp@@32400 '])}\nimpact_ports`);
ok('the same number over another protocol is no clash', r.length === 1 && r[0].key === 'ports_ok' && r[0].status === 'pass', JSON.stringify(r));
r = run(`${ports(['/A true bridge 80/tcp@192.168.1.5@8080 ', '/B true bridge 80/tcp@192.168.1.6@8080 '])}\nimpact_ports`);
ok('two addresses of the host may share a port', r.length === 1 && r[0].key === 'ports_ok', JSON.stringify(r));
r = run(`${ports(['/A true bridge 80/tcp@192.168.1.5@8080 ', '/B true bridge 80/tcp@@8080 '])}\nimpact_ports`);
ok('one on every address clashes with one on a single address', r.some((f) => f.key === 'ports_clash'), JSON.stringify(r));
r = run(`${ports([plex, '/Jellyfin true br0 32400/tcp@@32400 '])}\nimpact_ports`);
ok('a container with its own address on br0 publishes no host port', r.length === 1 && r[0].key === 'ports_ok', JSON.stringify(r));
r = run(`${ports([plex, '/Old false bridge 32400/tcp@@32400 '])}\nimpact_ports`);
ok('a stopped container nobody starts at boot is left out', r.length === 1 && r[0].key === 'ports_ok', JSON.stringify(r));
r = run(`docker() { return 1; }\nimpact_ports`);
ok('without Docker nothing is said about ports', r.length === 0, JSON.stringify(r));

console.log('\nPaths that are missing');
put('mounts-paths', [`/dev/md1p1 ${T}/mnt/disk1 xfs rw 0 0`, `shfs ${T}/mnt/user fuse.shfs rw 0 0`].join('\n') + '\n');
dir('mnt/user/appdata/plex'); put('mnt/user/isos/win.iso', '');
const paths = (vmList) => `FS_MOUNTS="${T}/mounts-paths"
docker() {
  case "$1" in
    info) return 0 ;;
    ps) case "$*" in *-a*) printf 'r\\ns\\n' ;; *) printf 'r\\n' ;; esac ;;
    inspect) case "$3" in *Name*) case "$4" in r) echo /Plex ;; s) echo /Sonarr ;; esac ;;
      *) case "$4" in
        r) printf '${T}/mnt/user/appdata/plex\\n/var/run/docker.sock\\n' ;;
        s) printf '${T}/mnt/user/appdata/sonarr\\n${T}/mnt/fastcache/downloads\\n' ;;
      esac ;; esac ;;
  esac
}
libvirt_up() { return 0; }
virsh() {
  case "$1" in
    list) printf '${vmList}' ;;
    domblklist) printf ' Type   Device   Target   Source\\n------------------------------------------------\\n file   disk     hdc      ${T}/mnt/user/domains/Windows 11/vdisk1.img\\n file   cdrom    hda      ${T}/mnt/user/isos/win.iso\\n' ;;
  esac
}`;
r = run(`${paths('Windows 11\\n')}\nimpact_paths`);
let pm = r.find((f) => f.key === 'binds_missing');
ok('a stopped container counts too, and so does a VM disk', pm && pm.tier === 'warning' && pm.id === 'binds' && pm.status === 'warn'
  && same(pm.args, [` Sonarr:${T}/mnt/user/appdata/sonarr Windows 11:${T}/mnt/user/domains/Windows 11/vdisk1.img`, '2']), JSON.stringify(r));
let pp = r.find((f) => f.key === 'binds_pool');
ok('a path on a pool that is not mounted is told apart, with the pool', pp && pp.id === 'binds_pool' && pp.status === 'warn' && same(pp.args, [` Sonarr:${T}/mnt/fastcache/downloads`, '1', 'fastcache']), JSON.stringify(r));
dir('mnt/user/appdata/sonarr'); dir('mnt/user/domains/Windows 11'); put('mnt/user/domains/Windows 11/vdisk1.img', '');
r = run(`${paths('Windows 11\\n').replace(/\n\s*s\) printf '[^']*fastcache[^']*' ;;/, "\n        s) printf '${T}/mnt/user/appdata/sonarr\\\\n' ;;")}\nimpact_paths`);
ok('every path there passes', r.length === 1 && r[0].key === 'binds_ok' && r[0].status === 'pass', JSON.stringify(r));
put('mounts-paths', `/dev/md1p1 ${T}/mnt/disk1 xfs rw 0 0\n`);
fs.rmSync(path.join(tmp, 'mnt/user/appdata/sonarr'), { recursive: true });
r = run(`${paths('')}\nimpact_paths`);
pp = r.find((f) => f.key === 'binds_pool');
ok('with the array stopped the shares count as not mounted', pp && pp.args[2].split(', ').includes('user') && !r.some((f) => f.key === 'binds_missing'), JSON.stringify(r));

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
const pools = '["cache"]\nname="cache"\nfsProfile="raid1"\ndevices="2"\n["fastcache"]\nname="fastcache"\nfsProfile=""\ndevices="1"\n';
const parity = '["parity"]\nname="parity"\ntype="Parity"\nstatus="DISK_OK"\n["disk1"]\nname="disk1"\nstatus="DISK_OK"\n' + pools;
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
  cache && same(cache.args, ['cache', 'pool', 'Plex, Sabnzbd, Quiet', 'Windows 11', '3', '1', '1', '1', 'raid1']), JSON.stringify(cache));
const fast = unit('fastcache');
ok('a mirrored pool says what it rides out', /raid1/.test(cache.message), cache.message);
ok('a pool that holds a mount takes only that container', fast && same(fast.args, ['fastcache', 'pool', 'Sabnzbd', '', '1', '0', '0', '0', '']), JSON.stringify(fast));
ok('with parity the array disks stand together in one line', !unit('disk1') && r.some((f) => f.key === 'impact_parity' && same(f.args, ['2'])), JSON.stringify(r));
ok('the pseudo mounts under /mnt are no storage', !unit('user') && !unit('disks'), JSON.stringify(r));
ok('a pool comes first, the one with most hanging on it on top', r[0].args[0] === 'cache' && r[1].args[0] === 'fastcache', JSON.stringify(r.map((f) => f.args[0])));

put('disks.ini', '["disk1"]\nname="disk1"\nstatus="DISK_OK"\n');
r = run(`${engines}\nimpact_map`);
const d1 = r.find((f) => f.args[0] === 'disk1');
ok('without parity each array disk counts on its own, through the share on it',
  d1 && d1.key === 'impact_unit' && same(d1.args, ['disk1', 'disk', 'Plex', '', '1', '0', '0', '0', '']), JSON.stringify(d1));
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
ok('a full check runs them all', ['impact_networks', 'impact_ports', 'impact_paths'].every((c) => new RegExp('^' + c + '$', 'm').test(engine)) && /^\s*impact_map$/m.test(engine));
ok('the impact tier never moves the verdict', /health:\*\|config:\*\|impact:\*\) ;;/.test(engine));
ok('the reboot window leaves the map out', /AFTERCARE = \{[^}]*impact: 1/.test(read('firesquire.js')));
const health = read('include/fs_health.php');
ok('the networks, ports and paths count for the Docker light', ['nets', 'nets_via', 'ports', 'binds', 'binds_pool'].every((id) => health.includes(`'${id}' => 'docker'`)), health.match(/'nets'.*$/m));
ok('the Health tab keeps the map', /'impact'/.test(health) && /'impact' => \$h\['impact'\]/.test(read('firesquire-history.php')));
const missing = ['nets_missing', 'nets_ok', 'p_nets', 'nets_via', 'ports_clash', 'ports_ok', 'p_ports', 'binds_missing', 'binds_pool', 'binds_ok', 'imp_safe', 'p_impact', 'imp_title', 'imp_lead', 'imp_pool', 'imp_disk', 'imp_ct', 'imp_vm', 'imp_docker', 'imp_libvirt', 'imp_none', 'imp_parity', 'imp_empty']
  .filter((k) => !(k in en));
ok('every text is in en.json', missing.length === 0, missing.join(', '));

done();
