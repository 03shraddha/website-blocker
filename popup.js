// popup.js — the "sites" tab of the popup

(async function () {
  const blockBtn      = document.getElementById("block-btn");
  const statusMsg     = document.getElementById("status-msg");
  const currentDomain = document.getElementById("current-domain");
  const domainList    = document.getElementById("domain-list");
  const blockCount    = document.getElementById("block-count");
  const addRule       = document.getElementById("add-rule");
  const addMode       = document.getElementById("add-mode");
  const addMins       = document.getElementById("add-mins");
  const addMinutes    = document.getElementById("add-minutes");

  // ── 1. Detect current tab's domain ──────────────────────────────────────────
  let activeDomain = null;
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (/^https?:/.test(tab?.url || "")) {
    activeDomain = normalize(new URL(tab.url).hostname);
    currentDomain.textContent = activeDomain;
  } else {
    currentDomain.textContent = "a page that can't be blocked";
  }

  // ── 2. The current site ─────────────────────────────────────────────────────
  function renderCurrent(state) {
    const covering = activeDomain ? coveringDomains(state.blockedDomains, activeDomain) : [];
    const open = covering.some((d) => isForever(state.unlocks, d) || (isUnlocked(state.unlocks, d) && ruleFor(state, d).mode !== "pause"));
    addRule.hidden = !activeDomain || covering.length > 0;
    blockBtn.disabled = !activeDomain || (covering.length > 0 && !open);
    blockBtn.textContent = open ? "block it again now" : covering.length > 0 ? "already on your list" : "add to my list";
  }

  addMode.addEventListener("change", () => { addMins.hidden = addMode.value !== "limit"; });

  blockBtn.addEventListener("click", async () => {
    try {
      await send({
        type: "blockDomain",
        domain: activeDomain,
        rule: { mode: addMode.value, minutes: addMinutes.value },
      });
      const state = await getState();
      const free = !isLocked(state) && !insideHours(state.schedule);
      showStatus(statusMsg, free ? "on your list. your set hours haven't started, so it's open for now" : "done");
    } catch (e) {
      showStatus(statusMsg, e.message, true);
    }
    await render();
  });

  // ── 3. The list ─────────────────────────────────────────────────────────────
  function describe(state, domain) {
    const { mode, minutes } = ruleFor(state, domain);
    if (isLocked(state)) return ["lavender", "locked"];
    if (!insideHours(state.schedule)) return ["yellow", "open, outside your hours"];
    if (isForever(state.unlocks, domain)) return ["yellow", "open until you block it"];
    if (isUnlocked(state.unlocks, domain) && mode !== "pause") {
      return ["yellow", `open ${Math.ceil((state.unlocks[domain] - Date.now()) / 60000)} min`];
    }
    if (mode === "limit") {
      const used = Math.min(minutes, Math.floor(secondsToday(state, domain) / 60));
      return [used >= minutes ? "peach" : "yellow", `${used} of ${minutes} min`];
    }
    return mode === "pause" ? ["blue", "pauses"] : ["peach", "blocked"];
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function makeRow(state, domain) {
    const rule = ruleFor(state, domain);
    const locked = isLocked(state);
    const li = el("li");

    const top = el("div", "row");
    const name = el("span", "domain-name", domain);
    name.title = domain;
    const [color, label] = describe(state, domain);
    top.append(el("span", "star", "★"), name, el("span", `state mark ${color}`, label));

    const bottom = el("div", "row");
    const mode = addMode.cloneNode(true);
    mode.removeAttribute("id");
    mode.setAttribute("aria-label", `what to do with ${domain}`);
    mode.value = rule.mode;
    const mins = el("label", "mins");
    const minutes = el("input");
    Object.assign(minutes, { type: "number", min: 1, max: 600, value: rule.minutes });
    mins.append(minutes, " min");
    mins.hidden = rule.mode !== "limit";
    const remove = el("button", "text-btn remove-btn", "remove");
    remove.title = `remove ${domain} from the list`;
    mode.disabled = minutes.disabled = remove.disabled = locked;

    const change = async () => {
      const next = cleanRule({ mode: mode.value, minutes: minutes.value });
      try {
        const text = isLooserRule(rule, next) ? await askWhy(li) : "";
        if (text !== null) await send({ type: "setRule", domain, rule: next, text });
        showStatus(statusMsg, "");
      } catch (e) {
        showStatus(statusMsg, e.message, true);
      }
      await render();
    };
    mode.addEventListener("change", change);
    minutes.addEventListener("change", change);
    remove.addEventListener("click", () => {
      chrome.tabs.create({ url: blockPageUrl("https://" + domain + "/") + "&mode=remove" });
      window.close();
    });

    bottom.append(mode, mins, remove);
    li.append(top, bottom);
    return li;
  }

  async function render() {
    const state = await getState();
    renderCurrent(state);
    blockCount.textContent = state.blockedDomains.length;
    domainList.replaceChildren(
      ...(state.blockedDomains.length
        ? state.blockedDomains.map((d) => makeRow(state, d))
        : [el("li", "empty-state", "nothing on it yet")])
    );
  }

  document.addEventListener("plan-changed", render);
  await render();
})();
