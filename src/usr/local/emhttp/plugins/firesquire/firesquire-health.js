/* The Health tab: how the server stands, area by area. Every full check, the
 * scheduled ones and the one before a reboot alike, leaves its lights behind,
 * and FireSquireHealth.php hands them over with the last 30 days. The advice
 * on the settings stands in a card of its own, without a light, so it never
 * drowns them. The windows and buttons come from firesquire.js. */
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
      '<svg viewBox="48 6 124 136" class="glim-art glim-art-scene" focusable="false">' +
      '<g data-part="light" class="glim-art-l1"><rect x="62" y="12" width="52" height="124" rx="14" class="glim-art-fill-stone-shade"/><path d="M111.49 18A14 14 0 0 0 100 12H76A14 14 0 0 0 62 26V122A14 14 0 0 0 64.51 130Z" class="glim-art-fill-stone"/><circle cx="88" cy="40" r="12" class="glim-art-fill-deep"/><circle cx="88" cy="74" r="12" class="glim-art-fill-deep"/><circle cx="88" cy="108" r="12" class="glim-art-fill-deep"/></g>' +
      '<g data-part="hourglass" class="glim-art-l2"><g class="glim-art-pop glim-art-idle"><path d="M128 79H154Q154 90 144 99Q154 108 154 119H128Q128 108 138 99Q128 90 128 79Z" class="glim-art-fill-deep"/><clipPath id="fs-art-health-c1"><path d="M133 84H149Q147 92 141 96Q135 92 133 84Z"/></clipPath><path d="M133 84H149Q147 92 141 96Q135 92 133 84Z" class="glim-art-fill-accent-shade"/><path d="M133 84H149L133 96Z" clip-path="url(#fs-art-health-c1)" class="glim-art-fill-accent"/><clipPath id="fs-art-health-c2"><path d="M131 117Q133 106 141 104Q149 106 151 117Z"/></clipPath><path d="M131 117Q133 106 141 104Q149 106 151 117Z" class="glim-art-fill-accent-shade"/><path d="M131 104H151L131 117Z" clip-path="url(#fs-art-health-c2)" class="glim-art-fill-accent"/><rect x="124" y="72" width="34" height="8" rx="4" class="glim-art-fill-stone-shade"/><path d="M155.92 72.49A4 4 0 0 0 154 72H128A4 4 0 0 0 124 76V76A4 4 0 0 0 126.08 79.51Z" class="glim-art-fill-stone"/><rect x="124" y="118" width="34" height="8" rx="4" class="glim-art-fill-stone-shade"/><path d="M155.92 118.49A4 4 0 0 0 154 118H128A4 4 0 0 0 124 122V122A4 4 0 0 0 126.08 125.51Z" class="glim-art-fill-stone"/></g></g>' +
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

    var cfg = card(t("h_config"), "fs-card-config");
    cfg.appendChild(el("p", "fs-prose", t("h_config_lead")));
    // A check that finds nothing to change leaves only its pass line, which the picture stands for.
    var found = (last.config || []).filter(function (f) { return f.status !== "pass"; });
    if (found.length) {
      var advice = el("ul", "fs-findings");
      found.forEach(function (f) { advice.appendChild(finding(f)); });
      cfg.appendChild(advice);
    } else {
      cfg.appendChild(empty("config", t("cfg_ok")));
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
