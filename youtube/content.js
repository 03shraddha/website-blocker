(() => {
  if (window.__feedTamerLoaded) return;
  window.__feedTamerLoaded = true;

  const root = document.documentElement;
  let settings = Object.assign({}, FT_DEFAULTS);

  // ---------- apply settings as attributes ----------
  function applyAttributes() {
    FT_KEYS.forEach((key) => {
      if (settings.yt_on && settings[key]) root.setAttribute("ft-" + key, "");
      else root.removeAttribute("ft-" + key);
    });
    root.toggleAttribute("ft-on", !!settings.yt_on);
  }

  // ---------- routing ----------
  function targetFor(loc) {
    if (!settings.yt_on) return null;
    const path = loc.pathname;
    const shortsMatch = path.match(/^\/shorts\/([\w-]{6,})/);
    // With Shorts hidden the Shorts player would render blank, so send the visitor somewhere useful.
    if (shortsMatch && settings.shorts) return settings.shorts_page ? "/watch?v=" + shortsMatch[1] : "/";
    if ((path === "/shorts" || path === "/shorts/") && settings.shorts) return "/";
    if (path === "/" && settings.feed && settings.redirect_home && !settings.subs) return "/feed/subscriptions";
    if (settings.subs && path.startsWith("/feed/subscriptions")) return "/";
    if (settings.trending && /^\/feed\/(trending|explore|hype)/.test(path)) return "/";
    return null;
  }

  function route() {
    const target = targetFor(location);
    if (target && target !== location.pathname + location.search) location.replace(target);
  }

  // ---------- Shorts filter chip (text only, so CSS cannot match it) ----------
  function tagShortsChips() {
    document.querySelectorAll("yt-chip-cloud-chip-renderer, chip-shape").forEach((chip) => {
      const isShorts = chip.textContent.trim() === "Shorts";
      if (isShorts && !chip.hasAttribute("ft-shorts-chip")) chip.setAttribute("ft-shorts-chip", "");
    });
  }

  // ---------- notification count in the tab title ----------
  const COUNT = /^\(\d+\)\s+/;
  function cleanTitle() {
    if (settings.yt_on && settings.notifs && COUNT.test(document.title)) {
      document.title = document.title.replace(COUNT, "");
    }
  }

  // ---------- autoplay ----------
  function switchOffAutoplay() {
    if (!settings.yt_on || !settings.autoplay) return;
    const btn = document.querySelector(".ytp-autonav-toggle-button[aria-checked='true']");
    if (btn) btn.click();
    const mobile = document.querySelector(".ytm-autonav-toggle-button-container[aria-pressed='true']");
    if (mobile) mobile.click();
  }

  // ---------- page events ----------
  function onNavigate() {
    route();
    tagShortsChips();
    cleanTitle();
    switchOffAutoplay();
  }
  window.addEventListener("yt-navigate-start", route, true);
  window.addEventListener("yt-navigate-finish", onNavigate, true);
  window.addEventListener("yt-page-data-updated", onNavigate, true);
  window.addEventListener("popstate", route);
  // Safety net for navigations that fire no YouTube event, and for parts of the page that
  // YouTube adds late, such as the autoplay switch.
  let lastHref = location.href;
  setInterval(() => {
    if (location.href !== lastHref) { lastHref = location.href; route(); }
    tagShortsChips();
    cleanTitle();
    switchOffAutoplay();
  }, 700);

  // ---------- settings load and live updates ----------
  chrome.storage.sync.get(null).then((stored) => {
    settings = Object.assign({}, FT_DEFAULTS, stored);
    applyAttributes();
    route();
    switchOffAutoplay();
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync") return;
    Object.keys(changes).forEach((k) => { settings[k] = changes[k].newValue; });
    applyAttributes();
    window.dispatchEvent(new Event("resize")); // the player measures itself again
    route();
    switchOffAutoplay();
  });

  // Defaults apply right away, before the stored values arrive, so nothing flashes.
  applyAttributes();
})();
