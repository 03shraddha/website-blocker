// popup.js — Focus Gate Popup

(async function () {
  const blockBtn      = document.getElementById("block-btn");
  const statusMsg     = document.getElementById("status-msg");
  const currentDomain = document.getElementById("current-domain");
  const domainList    = document.getElementById("domain-list");
  const blockCount    = document.getElementById("block-count");

  const normalize = (h) => h.replace(/^www\./, "");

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
    const { blockedDomains = [] } = await chrome.storage.sync.get("blockedDomains");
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

      const removeBtn = document.createElement("button");
      removeBtn.className = "remove-btn";
      removeBtn.textContent = "[✕]";
      removeBtn.title = `Unblock ${domain}`;
      removeBtn.addEventListener("click", () => openUnblockFlow(domain));

      li.appendChild(bullet);
      li.appendChild(nameSpan);
      li.appendChild(removeBtn);
      domainList.appendChild(li);
    }
  }

  // ── 3. Block the current site ────────────────────────────────────────────────
  blockBtn.addEventListener("click", async () => {
    if (!activeDomain) return;

    const { blockedDomains = [] } = await chrome.storage.sync.get("blockedDomains");
    const normalizedDomain = normalize(activeDomain);

    if (blockedDomains.some((d) => normalize(d) === normalizedDomain)) {
      showStatus("already blocked", false);
      return;
    }

    blockedDomains.push(normalizedDomain);
    await chrome.storage.sync.set({ blockedDomains });

    showStatus("blocked: " + normalizedDomain, false);
    await renderList();
  });

  // ── 4. Open the intention flow to unblock a domain ──────────────────────────
  function openUnblockFlow(domain) {
    const blockUrl =
      chrome.runtime.getURL("blocked.html") +
      "?url=" +
      encodeURIComponent("https://" + domain + "/");
    chrome.tabs.create({ url: blockUrl });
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
