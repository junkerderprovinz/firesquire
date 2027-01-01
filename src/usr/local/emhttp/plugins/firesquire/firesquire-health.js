/* The Health tab: how the server stands, area by area. Every full check, the
 * scheduled ones and the one before a reboot alike, leaves its lights behind,
 * and FireSquireHealth.php hands them over with the last 30 days. The advice
 * on the settings stands in a card of its own, without a light, so it never
 * drowns them, and so does the map of what stops when storage goes away. The windows and buttons come from firesquire.js. */
(function () {
  var root = document.getElementById("fs-health");
  var UI = window.fireSquireUI;
  if (!root || !UI) return;
  var URL = "/plugins/firesquire/include/FireSquireHealth.php";
  var AREAS = ["disks", "array", "docker", "vms", "flash", "network", "system", "fortress"];
  var STATUS = { fail: "red", warn: "yellow", pass: "green", info: "grey" };
  var el = UI.el;
  function t(k, args) { var s = UI.t(k, args); return s == null ? k : s; }

  // The pictures of the tab's empty cards, in GlimStone's house style (styles/glim-art.css).
  var ART = {
    // Not checked yet: the health light with its lamps dark and an hourglass.
    health:
      '<svg viewBox="52 4 129 140" class="glim-art glim-art-scene" focusable="false">' +
      '<g data-part="light" class="glim-art-l1"><rect x="62" y="12" width="52" height="124" rx="14" class="glim-art-fill-stone-shade"/><path d="M111.49 18A14 14 0 0 0 100 12H76A14 14 0 0 0 62 26V122A14 14 0 0 0 64.51 130Z" class="glim-art-fill-stone"/><circle cx="88" cy="40" r="12" class="glim-art-fill-deep"/><circle cx="88" cy="74" r="12" class="glim-art-fill-deep"/><circle cx="88" cy="108" r="12" class="glim-art-fill-deep"/></g>' +
      '<g data-part="hourglass" class="glim-art-l2"><g class="glim-art-pop glim-art-idle"><g transform="translate(91 59) scale(.55)"><rect x="62" y="28" width="10" height="94" rx="5" class="glim-art-fill-stone-shade"/><path d="M71.66 31.19A5 5 0 0 0 67 28H67A5 5 0 0 0 62 33V117A5 5 0 0 0 62.34 118.81Z" class="glim-art-fill-stone"/><rect x="128" y="28" width="10" height="94" rx="5" class="glim-art-fill-stone-shade"/><path d="M137.66 31.19A5 5 0 0 0 133 28H133A5 5 0 0 0 128 33V117A5 5 0 0 0 128.34 118.81Z" class="glim-art-fill-stone"/><clipPath id="fs-art-health-c1"><path d="M76 33H124C124 58 106 66 104 75C106 84 124 92 124 117H76C76 92 94 84 96 75C94 66 76 58 76 33Z"/></clipPath><path d="M76 33H124C124 58 106 66 104 75C106 84 124 92 124 117H76C76 92 94 84 96 75C94 66 76 58 76 33Z" class="glim-art-fill-stone-shade"/><path d="M76 33H124L76 117Z" clip-path="url(#fs-art-health-c1)" class="glim-art-fill-stone"/><clipPath id="fs-art-health-c2"><path d="M82 50H118C115 62 104 68 100 74C96 68 85 62 82 50Z"/></clipPath><path d="M82 50H118C115 62 104 68 100 74C96 68 85 62 82 50Z" class="glim-art-fill-accent-shade"/><path d="M82 50H118L82 74Z" clip-path="url(#fs-art-health-c2)" class="glim-art-fill-accent"/><rect x="98" y="72" width="4" height="34" class="glim-art-fill-accent"/><clipPath id="fs-art-health-c3"><path d="M86 117C89 109 95 104 100 104C105 104 111 109 114 117Z"/></clipPath><path d="M86 117C89 109 95 104 100 104C105 104 111 109 114 117Z" class="glim-art-fill-accent-shade"/><path d="M86 104H114L86 117Z" clip-path="url(#fs-art-health-c3)" class="glim-art-fill-accent"/><rect x="54" y="14" width="92" height="16" rx="8" class="glim-art-fill-stone-shade"/><path d="M141.46 14.79A8 8 0 0 0 138 14H62A8 8 0 0 0 54 22V22A8 8 0 0 0 58.54 29.21Z" class="glim-art-fill-stone"/><rect x="54" y="120" width="92" height="16" rx="8" class="glim-art-fill-stone-shade"/><path d="M141.46 120.79A8 8 0 0 0 138 120H62A8 8 0 0 0 54 128V128A8 8 0 0 0 58.54 135.21Z" class="glim-art-fill-stone"/><circle cx="65" cy="22" r="3.5" class="glim-art-fill-detail"/><circle cx="135" cy="22" r="3.5" class="glim-art-fill-detail"/><circle cx="65" cy="128" r="3.5" class="glim-art-fill-detail"/><circle cx="135" cy="128" r="3.5" class="glim-art-fill-detail"/></g></g></g>' +
      '</svg>',
    // Nothing to change: a panel of set sliders with the green seal.
    config:
      '<svg viewBox="26 16 156 120" class="glim-art glim-art-scene" focusable="false">' +
      '<g data-part="panel" class="glim-art-l1"><rect x="34" y="24" width="112" height="98" rx="12" class="glim-art-fill-stone-shade"/><path d="M142.25 27.28A12 12 0 0 0 134 24H46A12 12 0 0 0 34 36V110A12 12 0 0 0 37.75 118.72Z" class="glim-art-fill-stone"/><rect x="48" y="44" width="84" height="8" rx="4" class="glim-art-fill-deep"/><circle cx="72" cy="48" r="8" class="glim-art-fill-cut"/><rect x="48" y="70" width="84" height="8" rx="4" class="glim-art-fill-deep"/><circle cx="112" cy="74" r="8" class="glim-art-fill-cut"/><rect x="48" y="96" width="84" height="8" rx="4" class="glim-art-fill-deep"/><circle cx="90" cy="100" r="8" class="glim-art-fill-cut"/></g>' +
      '<g data-part="seal" class="glim-art-l2"><g class="glim-art-pop"><circle cx="150" cy="110" r="24" class="glim-art-fill-ok-shade"/><path d="M133.03 126.97A24 24 0 0 1 166.97 93.03Z" class="glim-art-fill-ok"/></g></g>' +
      '<g data-part="check" class="glim-art-l3"><g class="glim-art-pop"><path d="M135.5 109.5L139.7 105.3L146 111.6L160.3 97.3L164.5 101.5L146 120Z" class="glim-art-fill-on-ok"/></g></g>' +
      '<g data-part="glint" class="glim-art-l4"><g class="glim-art-pop glim-art-twinkle"><path d="M172 74Q172 82 180 82Q172 82 172 90Q172 82 164 82Q172 82 172 74Z" class="glim-art-fill-accent"/></g></g>' +
      '</svg>'
  };
  function empty(kind, title) {
    var box = el("div", "glim-empty"), art = el("span", "glim-empty-art");
    art.setAttribute("aria-hidden", "true");
    art.innerHTML = ART[kind];
    box.appendChild(art);
    box.appendChild(el("p", "glim-empty-title", title));
    return box;
  }

  function card(title, cls) {
    var c = el("section", "fs-card" + (cls ? " " + cls : "")), h = el("h3", "fs-h");
    h.appendChild(el("span", null, title));
    c.setAttribute("data-glim", "Card");
    c.setAttribute("data-glim-title", title);
    c.appendChild(h);
    return c;
  }
  function finding(f) {
    var li = el("li", "fs-finding fs-light-" + (STATUS[f.status] || "grey"));
    li.textContent = UI.t(f.key, f.args) || f.message || "";
    return li;
  }
  /* A container with rights beyond the usual: its reasons in words and a button
   that hides the line, since many apps need those rights. The key holds the
   rights too, so the line comes back when they change. */
  function hideKey(f) { return f.key === "cfg_risky" ? "cfg_risky:" + f.args[0] + ":" + f.args[1] : null; }
  function reasons(list) {
    return String(list).split(",").map(function (r) {
      return r.indexOf("caps:") === 0 ? t("risk_caps", [r.slice(5).split("+").join("/")]) : t("risk_" + r);
    }).join(", ");
  }
  function advice(f, state) {
    if (f.key !== "cfg_risky") return finding(f);
    var li = el("li", "fs-finding fs-risky fs-light-" + (STATUS[f.status] || "grey"));
    li.appendChild(el("span", "fs-risky-text", t("cfg_risky", [f.args[0], reasons(f.args[1])])));
    var hide = UI.button("fs-hide", "EyeOff", t("cfg_hide"));
    hide.addEventListener("click", function () { send({ do: "hide", key: hideKey(f) }, state); });
    li.appendChild(hide);
    return li;
  }
  // Url-encoded, since Unraid 7.3's login check stalls a multipart post until it times out.
  function send(fields, state) {
    var f = new URLSearchParams(fields);
    f.append("csrf_token", window.csrf_token || "");
    fetch(URL, { method: "POST", body: f, credentials: "same-origin" })
      .then(function (r) { return r.json(); })
      .then(function (s) {
        if (s && Array.isArray(s.hidden)) state.hidden = s.hidden;
        draw(state);
      });
  }

  function days(history, area) {
    var strip = el("span", "fs-days");
    strip.setAttribute("role", "img");
    strip.setAttribute("aria-label", t("h_days"));
    history.forEach(function (d) {
      var l = (d.lights && d.lights[area]) || "grey", day = el("span", "fs-day fs-light-" + l);
      day.setAttribute("title", t("h_day", [d.date, t("h_light_" + l)]));
      strip.appendChild(day);
    });
    return strip;
  }

  /* The outage map: a row per pool, and per array disk without parity, with
   what stops when it goes away. A row with something on it folds out to the
   names and to why all of Docker or all VMs go along. */
  function impact(rows) {
    var c = card(t("imp_title"), "fs-card-impact");
    c.appendChild(el("p", "fs-prose", t("imp_lead")));
    if (!rows) {
      c.appendChild(el("p", "fs-prose fs-imp-empty", t("imp_empty")));
      return c;
    }
    var list = el("ul", "fs-areas fs-imps");
    rows.forEach(function (f) {
      var a = f.args || [], li = el("li", "fs-area fs-imp"), parity = f.key === "impact_parity";
      var nc = Number(a[4]) || 0, nv = Number(a[5]) || 0, sum = el(parity || !(nc + nv) ? "div" : "summary", "fs-area-sum");
      var words = [];
      if (nc) words.push(t("imp_ct", [nc]));
      if (nv) words.push(t("imp_vm", [nv]));
      sum.appendChild(el("span", "fs-area-name", parity ? t("imp_array") : t(a[1] === "disk" ? "imp_disk" : "imp_pool", [a[0]])));
      sum.appendChild(el("span", "fs-imp-count" + (nc + nv ? " fs-imp-hit" : ""), parity ? t("imp_parity", [a[0]]) : words.length ? words.join(" · ") : t("imp_none")));
      if (a[8]) sum.appendChild(el("span", "fs-imp-safe", t("imp_safe", [a[8]])));
      if (sum.tagName !== "SUMMARY") { li.appendChild(sum); list.appendChild(li); return; }
      var more = el("details", "fs-area-more"), body = el("div", "fs-imp-body");
      more.appendChild(sum);
      if (a[6] === "1") body.appendChild(el("p", "fs-imp-why", t("imp_docker")));
      if (a[7] === "1") body.appendChild(el("p", "fs-imp-why", t("imp_libvirt")));
      [[a[2], "imp_ct", nc], [a[3], "imp_vm", nv]].forEach(function (g) {
        if (!g[2]) return;
        var names = el("ul", "fs-imp-names");
        names.setAttribute("aria-label", t(g[1], [g[2]]));
        g[0].split(", ").forEach(function (n) { names.appendChild(el("li", "fs-imp-name", n)); });
        body.appendChild(names);
      });
      more.appendChild(body);
      li.appendChild(more);
      list.appendChild(li);
    });
    c.appendChild(list);
    return c;
  }

  var run = null;
  function draw(state) {
    root.textContent = "";
    var c = card(t("h_title"), "fs-card-health");
    c.appendChild(el("p", "fs-prose", t("h_lead")));
    var head = el("div", "fs-row");
    var last = state && state.last;
    head.appendChild(el("span", "fs-health-when", !state ? t("h_failed") : last ? t("h_checked", [last.generated]) : ""));
    run = UI.button("fs-health-run", "Check", t("h_check"));
    run.addEventListener("click", function () { load(true); });
    head.appendChild(run);
    c.appendChild(head);
    root.appendChild(c);
    if (state && !last) c.appendChild(empty("health", t("h_never")));
    if (!last) return;

    var list = el("ul", "fs-areas");
    AREAS.forEach(function (name) {
      var a = last.areas[name] || { light: "grey", findings: [] };
      var li = el("li", "fs-area fs-light-" + a.light), more = el("details", "fs-area-more"), sum = el("summary", "fs-area-sum");
      sum.appendChild(el("span", "fs-dot"));
      sum.appendChild(el("span", "fs-area-name", t("h_area_" + name)));
      sum.appendChild(el("span", "fs-area-word", t("h_light_" + a.light)));
      sum.appendChild(days(state.history || [], name));
      more.appendChild(sum);
      var found = el("ul", "fs-findings");
      a.findings.forEach(function (f) { found.appendChild(finding(f)); });
      more.appendChild(found);
      li.appendChild(more);
      list.appendChild(li);
    });
    c.appendChild(list);
    if (!last.impact || last.impact.length) root.appendChild(impact(last.impact));

    var cfg = card(t("h_config"), "fs-card-config");
    cfg.appendChild(el("p", "fs-prose", t("h_config_lead")));
    // A check that finds nothing to change leaves only its pass line, which the picture stands for.
    var hidden = state.hidden || [];
    var all = (last.config || []).filter(function (f) { return f.status !== "pass"; });
    var found = all.filter(function (f) { return hidden.indexOf(hideKey(f)) < 0; });
    if (found.length) {
      var lines = el("ul", "fs-findings");
      found.forEach(function (f) { lines.appendChild(advice(f, state)); });
      cfg.appendChild(lines);
    } else {
      cfg.appendChild(empty("config", t("cfg_ok")));
    }
    if (all.length > found.length) {
      var note = el("p", "fs-prose fs-hidden", t("cfg_hidden", [String(all.length - found.length)]) + " ");
      var back = UI.button("fs-unhide", "Eye", t("cfg_unhide"));
      back.addEventListener("click", function () { send({ do: "show" }, state); });
      note.appendChild(back);
      cfg.appendChild(note);
    }
    root.appendChild(cfg);
  }

  // A check takes a while for the SMART reads, so the button says it is busy.
  function load(fresh) {
    if (run) {
      run.disabled = true;
      run.querySelector(".fs-btn-l").textContent = t("h_checking");
    }
    fetch(URL + (fresh ? "?run=1" : ""), { credentials: "same-origin" })
      .then(function (r) { return r.json(); })
      .then(function (s) {
        var ok = s && typeof s === "object" && Array.isArray(s.history);
        draw(ok ? s : null);
        if (fresh) document.dispatchEvent(new CustomEvent("firesquire:checked"));
        if (ok && !s.last && !fresh) load(true);
      }, function () { draw(null); });
  }
  load(false);
})();
