// timer-popup.js — sets and starts the timer in the "timer" tab of the popup.
// timer.js draws it on the page.

(async function () {
  const byId = (id) => document.getElementById(id);
  const setup = byId("timer-setup");
  const running = byId("timer-on");
  const own = byId("timer-minutes");
  const choices = [...document.querySelectorAll('input[name="timer"]')];
  const picked = () => choices.find((c) => c.checked).value;

  const { watchMinutes = 15 } = await chrome.storage.local.get("watchMinutes");
  const preset = choices.find((c) => c.value === String(watchMinutes));
  (preset || choices.at(-1)).checked = true;
  own.value = watchMinutes;

  const showOwn = () => { byId("timer-own").hidden = picked() !== "own"; };
  choices.forEach((c) => c.addEventListener("change", () => {
    showOwn();
    if (picked() === "own") own.select();
  }));
  showOwn();

  async function render() {
    const { watchTimer: t } = await chrome.storage.local.get("watchTimer");
    const left = !t ? 0 : t.left ?? t.endsAt - Date.now();
    setup.hidden = left > 0;
    running.hidden = left <= 0;
    const minutes = Math.ceil(left / 60000);
    byId("timer-left").textContent = `${minutes} min left` + (t?.left !== undefined ? ", paused" : "");
  }

  setup.addEventListener("submit", async (e) => {
    e.preventDefault(); // the browser has already checked the number
    const minutes = Number(picked() === "own" ? own.value : picked());
    await chrome.storage.local.set({
      watchMinutes: minutes,
      watchTimer: { minutes, endsAt: Date.now() + minutes * 60000 },
    });
    window.close();
  });
  byId("timer-stop").addEventListener("click", () => chrome.storage.local.remove("watchTimer"));

  chrome.storage.onChanged.addListener((changes) => { if (changes.watchTimer) render(); });
  setInterval(render, 1000);
  await render();
})();
