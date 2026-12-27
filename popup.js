// popup.js — Website Blocker Popup

(async function () {
  const blockBtn      = document.getElementById("block-btn");
  const statusMsg     = document.getElementById("status-msg");
  const currentDomain = document.getElementById("current-domain");
  const domainList    = document.getElementById("domain-list");
  const blockCount    = document.getElementById("block-count");

  // ── 1. Detect current tab's domain ──────────────────────────────────────────
  let activeDomain = null;

  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });

  if (tab && tab.url && (tab.url.startsWith("http://") || tab.url.startsWith("https://"))) {
    try {
      activeDomain = new URL(tab.url).hostname;
      currentDomain.textContent = activeDomain;
      currentDomain.classList.remove("na");
      blockBtn.disabled = false;
    } catch {
      currentDomain.textContent = "ERR:INVALID_URL";
      currentDomain.classList.add("na");
    }
  } else {
    currentDomain.textContent = "NOT_A_WEBPAGE";
    currentDomain.classList.add("na");
    blockBtn.disabled = true;
  }

  // ── 2. Render the blocked domains list ──────────────────────────────────────
  async function renderList() {
    const { blockedDomains, unlocks } = await getState();
    domainList.innerHTML = "";
    blockCount.textContent = blockedDomains.length;

    if (blockedDomains.length === 0) {
      const li = document.createElement("li");
      li.className = "empty-state";
      li.textContent = "no active blocks";
      domainList.appendChild(li);
      return;
    }

    for (const domain of blockedDomains) {
      const li = document.createElement("li");

      const bullet = document.createElement("span");
      bullet.className = "li-bullet";
      bullet.textContent = "▸";

      const nameSpan = document.createElement("span");
      nameSpan.className = "domain-name";
      nameSpan.textContent = domain;
      nameSpan.title = domain;

      const state = document.createElement("span");
      if (isUnlocked(unlocks, domain)) {
        const minutes = Math.ceil((unlocks[domain] - Date.now()) / 60000);
        state.className = "state open";
        state.textContent = `open ${minutes} min`;
      } else {
        state.className = "state";
        state.textContent = "blocked";
      }

      const removeBtn = document.createElement("button");
      removeBtn.className = "remove-btn";
      removeBtn.textContent = "[✕]";
      removeBtn.title = `Remove ${domain} from the list`;
      removeBtn.addEventListener("click", () => openRemoveFlow(domain));

      li.appendChild(bullet);
      li.appendChild(nameSpan);
      li.appendChild(state);
      li.appendChild(removeBtn);
      domainList.appendChild(li);
    }
  }

  // ── 3. Block the current site ────────────────────────────────────────────────
  blockBtn.addEventListener("click", async () => {
    if (!activeDomain) return;

    const state = await getState();
    if (isBlocked(state, activeDomain)) {
      showStatus("already blocked", false);
      return;
    }

    const res = await chrome.runtime.sendMessage({ type: "blockDomain", domain: activeDomain });
    if (!res || !res.success) {
      showStatus("could not block: " + (res?.error || "no response"), true);
      return;
    }

    showStatus("blocked: " + normalize(activeDomain), false);
    await renderList();
  });

  // ── 4. Open the intention flow to remove a domain ──────────────────────────
  function openRemoveFlow(domain) {
    chrome.tabs.create({ url: blockPageUrl("https://" + domain + "/") + "&mode=remove" });
    window.close();
  }

  // ── 5. Status helper ─────────────────────────────────────────────────────────
  function showStatus(msg, isError) {
    statusMsg.textContent = msg;
    statusMsg.className = isError ? "error" : "";
    setTimeout(() => { statusMsg.textContent = ""; }, 2500);
  }

  await renderList();
})();
