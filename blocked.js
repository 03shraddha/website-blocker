// blocked.js — Website Blocker Block Screen Logic
//
// ?url=<encoded> is the page you wanted, set by content.js or background.js.
// ?mode=remove (from the popup) takes the domain off the list for good.
// Otherwise the screen depends on why the site is closed: block, limit, pause or lock.

(async function () {
  const $ = (id) => document.getElementById(id);
  const params   = new URLSearchParams(location.search);
  const removing = params.get("mode") === "remove";
  const textarea = $("intention-input");
  const counter  = $("word-counter");
  const button   = $("submit-btn");
  const errorMsg = $("error-msg");

  $("close-btn").addEventListener("click", async () => {
    const tab = await chrome.tabs.getCurrent();
    chrome.tabs.remove(tab.id);
  });

  // ── 1. Which site, and why it is closed ──────────────────────────────────
  let target = null;
  try {
    const url = new URL(params.get("url"));
    if (/^https?:$/.test(url.protocol)) target = url;
  } catch { /* no usable address */ }

  document.querySelector("main").hidden = false;
  if (!target) {
    $("heading").textContent = "i don't know which website this is.";
    $("blocked-domain-label").hidden = true;
    button.hidden = true;
    return;
  }

  const host    = normalize(target.hostname);
  const state   = await getState();
  const verdict = decide(state, host);
  const reason  = isLocked(state) ? "lock" : removing ? "remove" : verdict?.reason;

  // The site opened again since this page loaded, for example after set hours ended.
  if (!reason) return location.replace(target.href);

  $("blocked-domain-label").textContent = host;
  if (!removing) chrome.runtime.sendMessage({ type: "logStop", host });

  const views = {
    block:  { heading: "you blocked", button: `open for ${UNLOCK_MINUTES} minutes`, footer: `it gets blocked again after ${UNLOCK_MINUTES} minutes` },
    limit:  { heading: `that's your ${verdict?.minutes} min today on`, button: `${UNLOCK_MINUTES} more minutes`, footer: "your limit starts again tomorrow" },
    remove: { heading: "remove", end: " from your list?", button: "remove from list", footer: "this website will stay unblocked" },
    pause:  { heading: "take a breath before", button: `open ${host}`, footer: "" },
    lock:   { heading: "you're locked in.", end: ` opens after ${clockTime(state.lockUntil)}`, footer: "" },
  };
  const view = views[reason];
  $("heading").textContent     = view.heading;
  $("heading-end").textContent = view.end || "";
  $("footer").textContent      = view.footer;
  button.textContent           = view.button || "";
  if (reason === "lock") { button.hidden = true; return; }

  // ── 2. Send the request, then go to the page ─────────────────────────────
  async function submit(message) {
    button.disabled = true;
    errorMsg.textContent = "";
    try {
      const res = await chrome.runtime.sendMessage(message);
      if (!res?.success) throw new Error(res?.error || "no answer from the extension");
      location.replace(target.href);
    } catch (err) {
      errorMsg.textContent = `that didn't work: ${err.message}`;
      button.disabled = false;
    }
  }

  // ── 3. Pause: wait, then open ────────────────────────────────────────────
  if (reason === "pause") {
    $("breath").hidden = false;
    // Counts only while you look at the page, so a background tab can't sit it out.
    let left = PAUSE_SECONDS;
    const show = () => {
      $("breath-text").textContent = left > 0 ? `${left} seconds. do you still want to open it?` : "do you still want to open it?";
      button.disabled = left > 0;
    };
    show();
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      left -= 1;
      show();
      if (left <= 0) clearInterval(timer);
    }, 1000);
    button.addEventListener("click", () => submit({ type: "passPause", host }));
    return;
  }

  // ── 4. Block, limit, remove: type the words ──────────────────────────────
  $("words").hidden = false;
  counter.textContent = `at least ${MIN_WORDS} words`;

  textarea.addEventListener("input", () => {
    const count  = countWords(textarea.value);
    const enough = count >= MIN_WORDS;
    counter.textContent = enough ? `${count} words ✓` : count ? `${count} / ${MIN_WORDS} words` : `at least ${MIN_WORDS} words`;
    counter.classList.toggle("valid", enough);
    button.disabled = !enough;
  });

  button.addEventListener("click", () => submit(
    removing
      ? { type: "removeDomain", domain: host, text: textarea.value }
      : { type: "unlockHost", host, text: textarea.value }
  ));
})();
