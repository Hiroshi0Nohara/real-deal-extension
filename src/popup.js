/**
 * Real Deal — popup controller.
 */
(function () {
  "use strict";

  const DEFAULTS = {
    enabled: true,
    sensitivity: 1.0,
    mode: "blur",
    blockAllSites: false,
    whitelist: [],
    extraSites: []
  };

  const $ = (id) => document.getElementById(id);

  let host = "";

  function currentHost() {
    return new Promise(function (resolve) {
      chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
        if (!tabs || !tabs[0] || !tabs[0].url) { resolve(""); return; }
        try {
          resolve(new URL(tabs[0].url).hostname);
        } catch (e) {
          resolve("");
        }
      });
    });
  }

  function load() {
    chrome.storage.sync.get(DEFAULTS, function (s) {
      const cfg = Object.assign({}, DEFAULTS, s || {});
      $("enabled").checked = cfg.enabled;
      $("mode").value = cfg.mode;
      $("sensitivity").value = cfg.sensitivity;
      $("sensVal").textContent = Number(cfg.sensitivity).toFixed(1) + "×";
      $("blockAll").checked = cfg.blockAllSites;
      $("extraSites").value = (cfg.extraSites || []).join("\n");
      $("disableSite").checked = (cfg.whitelist || []).indexOf(host) !== -1;
      $("scanSite").checked = (cfg.extraSites || []).indexOf(host) !== -1;
      $("siteHost").textContent = host || "this site";
    });

    chrome.runtime.sendMessage({ type: "rd-getStats" }, function (store) {
      if (chrome.runtime.lastError || !store) return;
      $("statSponsored").textContent = store.sponsored || 0;
      $("statPossible").textContent = store.possible || 0;
      $("statReveals").textContent = store.reveals || 0;

      const list = $("recent");
      list.innerHTML = "";
      const recent = store.recent || [];
      $("emptyRecent").style.display = recent.length ? "none" : "block";
      recent.slice(0, 12).forEach(function (r) {
        const li = document.createElement("li");
        li.className = r.severity === "sponsored" ? "sponsored" : "possible";
        const sev = document.createElement("span");
        sev.className = "sev";
        sev.textContent = r.severity;
        li.appendChild(sev);
        li.appendChild(document.createTextNode(" " + r.text));
        list.appendChild(li);
      });
    });
  }

  function bind() {
    $("enabled").addEventListener("change", function () {
      chrome.storage.sync.set({ enabled: $("enabled").checked });
    });
    $("mode").addEventListener("change", function () {
      chrome.storage.sync.set({ mode: $("mode").value });
    });
    $("sensitivity").addEventListener("input", function () {
      const v = parseFloat($("sensitivity").value);
      $("sensVal").textContent = v.toFixed(1) + "×";
      chrome.storage.sync.set({ sensitivity: v });
    });
    $("blockAll").addEventListener("change", function () {
      chrome.storage.sync.set({ blockAllSites: $("blockAll").checked });
    });
    $("extraSites").addEventListener("change", function () {
      const hosts = $("extraSites").value.split("\n")
        .map(function (h) { return h.trim(); })
        .filter(Boolean);
      chrome.storage.sync.set({ extraSites: hosts }, load);
    });
    $("disableSite").addEventListener("change", function () {
      chrome.storage.sync.get({ whitelist: [] }, function (s) {
        const wl = s.whitelist.slice();
        const i = wl.indexOf(host);
        if ($("disableSite").checked && i === -1) wl.push(host);
        if (!$("disableSite").checked && i !== -1) wl.splice(i, 1);
        chrome.storage.sync.set({ whitelist: wl }, load);
      });
    });
    $("scanSite").addEventListener("change", function () {
      chrome.storage.sync.get({ extraSites: [] }, function (s) {
        const es = s.extraSites.slice();
        const i = es.indexOf(host);
        if ($("scanSite").checked && i === -1) es.push(host);
        if (!$("scanSite").checked && i !== -1) es.splice(i, 1);
        chrome.storage.sync.set({ extraSites: es }, load);
      });
    });
    $("clearStats").addEventListener("click", function () {
      chrome.runtime.sendMessage({ type: "rd-reset" }, function () { load(); });
    });
  }

  currentHost().then(function (h) {
    host = h;
    load();
    bind();
  });
})();
