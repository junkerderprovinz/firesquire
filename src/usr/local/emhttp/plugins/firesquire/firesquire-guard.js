/* The reboot hook for the pages that do not load the whole of FireSquire. It holds Unraid's
 * reboot and shutdown forms and loads the check, in the page's language, only when one goes out.
 * If the check cannot load, Unraid goes on as it would without FireSquire. */
(function(){
  var me = document.currentScript;
  var web = '/plugins/firesquire/', ver = '?' + (me.src.split('?')[1] || '');
  var lang = me.dataset.lang;
  var send = HTMLFormElement.prototype.submit;
  var loading;

  function toBoot(form){
    return /\/webGui\/include\/Boot\.php$/.test(new URL(form.getAttribute('action') || '', location.href).pathname);
  }
  function bootCmd(form){
    if (!toBoot(form)) return null;
    var c = form.querySelectorAll('[name="cmd"]'), v = c.length ? c[c.length - 1].value : '';
    return v === 'reboot' || v === 'shutdown' ? v : null;
  }

  function script(file){
    return new Promise(function(done, fail){
      var s = document.createElement('script');
      s.src = web + file + ver;
      s.onload = done;
      s.onerror = fail;
      document.head.appendChild(s);
    });
  }
  function table(code){
    return fetch(web + 'lang/' + code + '.json' + ver)
      .then(function(r){ return r.ok ? r.json() : {}; })
      .catch(function(){ return {}; });
  }
  function load(){
    if (!loading) {
      var css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = web + 'firesquire.css' + ver;
      document.head.appendChild(css);
      loading = Promise.all([table('en'), lang === 'en' ? {} : table(lang)])
        .then(function(t){
          window.fireSquireLang = lang;
          window.fireSquireI18n = Object.assign(t[0], t[1]);
          return script('firesquire-glyphs.js');
        })
        .then(function(){ return script('firesquire.js'); });
    }
    return loading;
  }

  function hold(form){
    var cmd = bootCmd(form);
    if (!cmd) return false;
    var go = function(){ send.call(form); };
    load().then(function(){ window.firesquireRun(null, { cmd: cmd, proceed: go }); }, go);
    return true;
  }

  document.addEventListener('DOMContentLoaded', function(){
    Array.prototype.forEach.call(document.querySelectorAll('form'), function(form){
      if (!toBoot(form)) return;
      form.submit = function(){ if (!hold(form)) send.call(form); };
      form.addEventListener('submit', function(e){ if (hold(form)) e.preventDefault(); });
    });
  });
})();
