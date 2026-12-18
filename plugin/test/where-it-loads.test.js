// FireSquire loads its whole script only where it draws something: the Dashboard, Main and its own
// page. Every other page gets a small hook on Unraid's reboot form, which the update banner sends,
// and the hook loads the check the moment a reboot or shutdown goes out.
const vm = require('vm');
const { execFileSync } = require('child_process');
const { read, ok, done } = require('./lib');

const buttons = read('FireSquireButtons.page');
const guardPage = read('FireSquireGuard.page');
const guardJs = read('firesquire-guard.js');
const header = (page) => page.split('\n---\n')[0];

// Unraid reads the header with parse_ini_string and evaluates Cond, so let PHP do both.
function loadsOn(page, path) {
  const php = `$p = @parse_ini_string(file_get_contents('php://stdin')); $_SERVER['REQUEST_URI'] = '${path}';`
    + ` echo isset($p['Cond']) ? (eval('return ' . $p['Cond'] . ';') ? 'yes' : 'no') : 'always';`;
  try { return execFileSync('php', ['-r', php], { input: header(page) }).toString(); } catch (e) { return 'error'; }
}

console.log('\nWhere the whole script loads');
const own = ['/Dashboard', '/Main', '/Settings/FireSquireTools', '/Main?tab=2'];
const others = ['/Docker', '/Apps', '/Settings/DiskSettings', '/Plugins', '/Main/Device'];
ok('on the Dashboard, Main and FireSquire\'s own page', own.every((p) => loadsOn(buttons, p) === 'yes'), own.map((p) => p + ' ' + loadsOn(buttons, p)).join(', '));
ok('and nowhere else', others.every((p) => loadsOn(buttons, p) === 'no'), others.map((p) => p + ' ' + loadsOn(buttons, p)).join(', '));
// With a Link, Unraid renders a bare div instead of a header entry, which no theme can bring back.
ok('it adds no entry to the header', /^Link="fs-loader-hook"$/m.test(header(buttons)));

console.log('\nThe reboot hook');
ok('every other page gets it', others.every((p) => loadsOn(guardPage, p) === 'yes'));
ok('the pages with the whole script do not', own.every((p) => loadsOn(guardPage, p) === 'no'));
ok('neither does the hook', /^Link="fs-guard-hook"$/m.test(header(guardPage)));
ok('the page hands the hook its language and version', /firesquire-guard\.js\?v=/.test(guardPage) && /data-lang=/.test(guardPage));

// A page as the hook sees it: Unraid's forms, a head that loads what is appended to it, and lang
// files on the server. With scripts 'down' nothing the hook appends ever loads.
function page(opts) {
  const proto = { submit() { this.sent++; } };
  const added = [], fetched = [], runs = [];
  let ready = () => {};
  const forms = (opts.forms || []).map(([action, cmd]) => {
    const f = Object.create(proto);
    const listeners = [];
    Object.assign(f, {
      tagName: 'FORM', sent: 0, listeners,
      getAttribute: (k) => (k === 'action' ? action : null),
      querySelectorAll: (sel) => (sel === '[name="cmd"]' ? [{ value: cmd }] : []),
      addEventListener: (t, fn) => listeners.push({ t, fn }),
    });
    return f;
  });
  const ctx = {
    URL, Promise, Object, Array, JSON, setTimeout,
    location: { href: 'http://tower/Docker' },
    HTMLFormElement: { prototype: proto },
    fetch: (url) => {
      fetched.push(url);
      const file = url.split('?')[0].split('/').pop();
      return Promise.resolve({ ok: !!opts.lang[file], json: () => Promise.resolve(opts.lang[file] || {}) });
    },
    document: {
      currentScript: { src: 'http://tower/plugins/firesquire/firesquire-guard.js?v=7', dataset: { lang: opts.code } },
      createElement: (t) => ({ tagName: t.toUpperCase() }),
      head: {
        appendChild: (el) => {
          added.push(el);
          if (el.tagName !== 'SCRIPT') return;
          setTimeout(() => {
            if (opts.scripts === 'down') return el.onerror();
            if (/\/firesquire\.js\?/.test(el.src)) ctx.firesquireRun = (e, g) => runs.push(g);
            el.onload();
          }, 0);
        },
      },
      querySelectorAll: (sel) => (sel === 'form' ? forms : []),
      addEventListener: (t, fn) => { if (t === 'DOMContentLoaded') ready = fn; },
    },
  };
  ctx.window = ctx;
  vm.runInNewContext(guardJs, ctx);
  ready();
  const submitEvent = (f) => {
    const e = { prevented: false, preventDefault() { this.prevented = true; } };
    f.listeners.filter((l) => l.t === 'submit').forEach((l) => l.fn(e));
    return e;
  };
  return { ctx, forms, added, fetched, runs, submitEvent };
}
const settle = () => new Promise((r) => setTimeout(r, 20));
const LANG = { 'en.json': { a: 'Reboot anyway', b: 'Cancel' }, 'de.json': { a: 'Trotzdem neu starten' } };

(async () => {
  let p = page({ code: 'de', lang: LANG, forms: [['/webGui/include/Boot.php', 'reboot']] });
  const banner = p.forms[0];
  ok('nothing loads before a reboot is asked for', p.added.length === 0 && p.fetched.length === 0);
  banner.submit();
  await settle();
  ok('a reboot from the update banner waits for the check', banner.sent === 0 && p.runs.length === 1 && p.runs[0].cmd === 'reboot');
  if (p.runs[0]) p.runs[0].proceed();
  ok('and goes out once the check lets it', banner.sent === 1);
  const srcs = p.added.map((el) => el.href || el.src);
  ok('the stylesheet, the glyphs and then the script load, each in the page\'s version',
    srcs.length === 3 && /firesquire\.css\?v=7$/.test(srcs[0]) && /firesquire-glyphs\.js\?v=7$/.test(srcs[1]) && /firesquire\.js\?v=7$/.test(srcs[2]), srcs.join(' '));
  ok('the check speaks the user\'s language', p.ctx.fireSquireLang === 'de'
    && p.ctx.fireSquireI18n.a === 'Trotzdem neu starten' && p.ctx.fireSquireI18n.b === 'Cancel');
  banner.submit();
  await settle();
  ok('the next reboot is checked again without loading anything twice', p.runs.length === 2 && p.added.length === 3 && banner.sent === 1);

  p = page({ code: 'en', lang: LANG, forms: [['http://tower/webGui/include/Boot.php', 'shutdown'], ['/update.php', 'reboot'], ['/webGui/include/Boot.php', 'sleep']] });
  const ev = p.submitEvent(p.forms[0]);
  await settle();
  ok('a shutdown sent by a submit event is held as well', ev.prevented && p.runs.length === 1 && p.runs[0].cmd === 'shutdown');
  ok('English needs only its own file', p.fetched.length === 1 && /lang\/en\.json\?v=7$/.test(p.fetched[0]));
  p.forms[1].submit();
  p.forms[2].submit();
  ok('any other form goes out untouched', p.forms[1].sent === 1 && p.forms[1].listeners.length === 0);
  ok('other commands of Boot.php go out untouched', p.forms[2].sent === 1 && p.runs.length === 1);

  p = page({ code: 'de', lang: LANG, scripts: 'down', forms: [['/webGui/include/Boot.php', 'reboot']] });
  p.forms[0].submit();
  await settle();
  ok('when the check cannot load, the reboot still goes out', p.forms[0].sent === 1);

  done();
})();
