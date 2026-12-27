// youtube/popup.js — the YouTube tab of the popup. Rows come from FT_SETTINGS.

(async function () {
  const optionsEl = document.getElementById("yt-options");
  const masterEl  = document.getElementById("yt_on");
  const statusEl  = document.getElementById("yt-status");
  const state     = Object.assign({}, FT_DEFAULTS, await chrome.storage.sync.get(Object.keys(FT_DEFAULTS)));
  let statusTimer;

  async function save(patch) {
    Object.assign(state, patch);
    render();
    let msg = "saved";
    try { await chrome.storage.sync.set(patch); }
    catch (e) { msg = "could not save: " + e.message; }
    statusEl.textContent = msg;
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => { statusEl.textContent = ""; }, 1500);
  }

  function makeRow(s) {
    const row = document.createElement("label");
    row.className = "yt-row" + (s.parent ? " child" : "");
    const text = document.createElement("span");
    text.textContent = s.label;
    if (s.hint) row.title = s.hint;
    const input = document.createElement("input");
    input.type = "checkbox";
    input.id = s.key;
    input.addEventListener("change", () => save({ [s.key]: input.checked }));
    row.append(text, input);
    return row;
  }

  function build() {
    let group = null;
    for (const s of FT_SETTINGS) {
      if (s.group !== group) {
        group = s.group;
        const h = document.createElement("h2");
        h.textContent = group;
        optionsEl.appendChild(h);
      }
      optionsEl.appendChild(makeRow(s));
    }
  }

  function render() {
    masterEl.checked = state.yt_on;
    optionsEl.classList.toggle("off", !state.yt_on);
    for (const s of FT_SETTINGS) {
      const input = document.getElementById(s.key);
      input.checked  = state[s.key];
      input.disabled = !state.yt_on || Boolean(s.parent && !state[s.parent]);
      input.closest(".yt-row").classList.toggle("dim", input.disabled);
    }
  }

  masterEl.addEventListener("change", () => save({ yt_on: masterEl.checked }));
  document.getElementById("yt-reset").addEventListener("click", () => save(Object.assign({}, FT_DEFAULTS)));
  build();
  render();
})();
