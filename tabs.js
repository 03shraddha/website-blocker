// tabs.js — switches the popup between sites, plan, YouTube and the timer.
// Opens on YouTube when the current tab is YouTube.

(async function () {
  const tabs = [...document.querySelectorAll('[role="tab"]')];

  function select(tab) {
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute("aria-selected", on);
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
    }
    document.querySelector(".tabs").dataset.active = tabs.indexOf(tab);
  }

  tabs.forEach((t, i) => {
    t.addEventListener("click", () => select(t));
    t.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      const next = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
      select(next);
      next.focus();
    });
  });

  const [current] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (/^https:\/\/(www|m)\.youtube\.com\//.test(current?.url || "")) select(document.getElementById("tab-youtube"));
})();
