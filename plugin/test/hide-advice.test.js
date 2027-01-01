// A container line in the settings advice can be hidden from the Health tab. The key carries the
// container's name and its rights, so the line comes back when they change, and the list lives on
// the flash drive so it survives a reboot.
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { read, ok, done, DIR } = require('./lib');

const LIB = path.join(DIR, 'include', 'fs_health.php').replace(/\\/g, '/');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fs-hide-'));
const file = path.join(tmp, 'hidden').replace(/\\/g, '/');
const php = (code) => JSON.parse(execFileSync('php', ['-r', `require '${LIB}'; echo json_encode(${code});`], { encoding: 'utf8' }));

console.log('\nThe list');
ok('nothing is hidden before the first click', php(`fs_hidden('${file}')`).length === 0);
ok('a container line can be hidden', php(`fs_hide('${file}', 'cfg_risky:homarr:docker')`) === true && php(`fs_hidden('${file}')`).join() === 'cfg_risky:homarr:docker');
php(`fs_hide('${file}', 'cfg_risky:homarr:docker')`);
php(`fs_hide('${file}', 'cfg_risky:Dind:privileged,docker,caps:SYS_ADMIN+SYS_PTRACE')`);
ok('hiding it twice keeps it once', php(`fs_hidden('${file}')`).join('|') === 'cfg_risky:homarr:docker|cfg_risky:Dind:privileged,docker,caps:SYS_ADMIN+SYS_PTRACE');
ok('a key that names no container line is refused', ['cfg_pool_missing:x', 'cfg_risky:a b:docker', "cfg_risky:x:docker\\nmore", 'cfg_risky::docker', '']
  .every((k) => php(`fs_hide('${file}', "${k}")`) === false), fs.readFileSync(file, 'utf8'));
ok('showing them again empties the list', php(`fs_unhide('${file}')`) === true && php(`fs_hidden('${file}')`).length === 0 && php(`fs_unhide('${file}')`) === true);

console.log('\nThe way in');
const api = read('include/FireSquireHealth.php');
ok('the tab learns which lines are hidden', /'hidden' => fs_hidden\(FS_HIDDEN\)/.test(api));
ok('hiding and showing take a POST, which Unraid checks for its form token', /REQUEST_METHOD'\] === 'POST'[\s\S]*?'show'[\s\S]*?fs_unhide\(FS_HIDDEN\)[\s\S]*?fs_hide\(FS_HIDDEN,/.test(api));
ok('the list lives on the flash drive', /const FS_HIDDEN = '\/boot\/config\/plugins\/firesquire\/hidden'/.test(read('include/fs_health.php')));

fs.rmSync(tmp, { recursive: true, force: true });
done();
